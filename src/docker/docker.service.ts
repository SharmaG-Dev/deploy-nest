import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import Docker from 'dockerode';
import * as path from 'path';
import * as stream from 'stream';

@Injectable()
export class DockerService implements OnModuleInit {
  private docker: Docker;
  private readonly logger = new Logger(DockerService.name);
  private readonly DEFAULT_MEMORY_LIMIT = 2 * 1024 * 1024 * 1024; 
  private readonly DEFAULT_CPU_QUOTA = 150000; 
  private readonly DEFAULT_PIDS_LIMIT = 500;
  private readonly NETWORK_NAME = 'deploy_nest_net';

  constructor() {
    this.docker = new Docker();
  }

  async onModuleInit() {
    try {
      const networks = await this.docker.listNetworks();
      const networkExists = networks.some(net => net.Name === this.NETWORK_NAME);
      
      if (!networkExists) {
        this.logger.log(`Creating Docker network: ${this.NETWORK_NAME}`);
        await this.docker.createNetwork({
          Name: this.NETWORK_NAME,
          Driver: 'bridge',
        });
        this.logger.log(`Network ${this.NETWORK_NAME} created successfully.`);
      } else {
        this.logger.log(`Docker network ${this.NETWORK_NAME} already exists.`);
      }
    } catch (error) {
      this.logger.error(`Failed to initialize Docker network: ${error.message}`);
    }
  }

  async ping() {
    return this.docker.ping();
  }

  async createWorkspaceContainer(
    containerName: string,
    deploymentId: string,
    projectId: string,
    userId: string,
    port?: number | null,
  ): Promise<Docker.Container> {
    try {
      this.logger.log(`Creating container ${containerName} for deployment ${deploymentId}`);
      const imageName = 'ubuntu:24.04';
      try {
        await this.docker.getImage(imageName).inspect();
      } catch (e) {
        this.logger.log(`Image ${imageName} not found locally. Pulling from Docker Hub...`);
        await new Promise((resolve, reject) => {
          this.docker.pull(imageName, (err, stream) => {
            if (err) return reject(err);
            this.docker.modem.followProgress(stream, onFinished, onProgress);
            
            function onFinished(err, output) {
              if (err) return reject(err);
              resolve(output);
            }
            function onProgress(event) {
              
            }
          });
        });
        this.logger.log(`Successfully pulled image ${imageName}`);
      }
      
      const container = await this.docker.createContainer({
        Image: 'ubuntu:24.04',
        name: containerName,
        Tty: true,
        Cmd: ['/bin/bash'],
        Labels: {
          'app': 'shippl',
          'deploymentId': deploymentId,
          'projectId': projectId,
          'userId': userId,
          'traefik.enable': 'true',
          'traefik.docker.network': 'deploy_nest_net',
          [`traefik.http.routers.${deploymentId.replace(/-/g, '')}.rule`]: `Host(\`${deploymentId.replace(/-/g, '')}.localhost\`)`,
          [`traefik.http.services.${deploymentId.replace(/-/g, '')}.loadbalancer.server.port`]: '3000',
        },
        HostConfig: {
          Memory: this.DEFAULT_MEMORY_LIMIT,
          CpuQuota: this.DEFAULT_CPU_QUOTA,
          PidsLimit: this.DEFAULT_PIDS_LIMIT,
          NetworkMode: 'deploy_nest_net',
        },
        ExposedPorts: {
          '3000/tcp': {}
        },
      });

      return container;
    } catch (error) {
      this.logger.error(`Failed to create container ${containerName}: ${error.message}`);
      throw error;
    }
  }

  async startContainer(containerId: string): Promise<void> {
    const container = this.docker.getContainer(containerId);
    await container.start();
  }

  async stopContainer(containerId: string): Promise<void> {
    const container = this.docker.getContainer(containerId);
    try {
      const info = await container.inspect();
      if (info.State.Running) {
        await container.stop();
      }
    } catch (error) {
      if (error.statusCode !== 404 && error.statusCode !== 304) {
        throw error;
      }
    }
  }

  async removeContainer(containerId: string): Promise<void> {
    const container = this.docker.getContainer(containerId);
    try {
      await container.remove({ force: true });
    } catch (error) {
      if (error.statusCode !== 404) {
        throw error;
      }
    }
  }

  async inspectContainer(containerId: string): Promise<Docker.ContainerInspectInfo | null> {
    const container = this.docker.getContainer(containerId);
    try {
      return await container.inspect();
    } catch (error) {
      if (error.statusCode === 404) return null;
      throw error;
    }
  }

  async getContainerLogs(containerId: string, tail: number = 500): Promise<string> {
    const container = this.docker.getContainer(containerId);
    try {
      const logs = await container.logs({
        stdout: true,
        stderr: true,
        tail: tail,
        timestamps: true,
      });
      return logs.toString('utf-8');
    } catch (error) {
      this.logger.error(`Error fetching logs for container ${containerId}: ${error.message}`);
      throw error;
    }
  }

  async execCommand(containerId: string, cmd: string[], workingDir: string = '/'): Promise<{ stdout: string, stderr: string, exitCode: number }> {
    const container = this.docker.getContainer(containerId);
    const exec = await container.exec({
      Cmd: cmd,
      WorkingDir: workingDir,
      AttachStdout: true,
      AttachStderr: true,
    });
    
    return new Promise((resolve, reject) => {
      exec.start({ Detach: false }, (err, stream) => {
        if (err) return reject(err);
        if (!stream) return reject(new Error('Stream is undefined'));
        
        let stdout = '';
        let stderr = '';
        
        container.modem.demuxStream(stream, {
          write: (data: Buffer) => { stdout += data.toString(); }
        }, {
          write: (data: Buffer) => { stderr += data.toString(); }
        });
        
        stream.on('end', async () => {
          const inspect = await exec.inspect();
          resolve({ stdout, stderr, exitCode: inspect.ExitCode || 0 });
        });
      });
    });
  }

  private activeStreams: Map<string, stream.Duplex> = new Map();
  private activeExecs: Map<string, any> = new Map();

  async createTerminalSession(containerId: string, cols: number, rows: number) {
    const container = this.docker.getContainer(containerId);
    const exec = await container.exec({
      Cmd: ['/bin/bash'],
      AttachStdin: true,
      AttachStdout: true,
      AttachStderr: true,
      Tty: true,
      Env: ['TERM=xterm'],
    });

    const execStream = await new Promise<any>((resolve, reject) => {
      exec.start({ Detach: false, Tty: true, hijack: true, stdin: true }, (err, str) => {
        if (err) return reject(err);
        if (!str) return reject(new Error('Failed to start exec stream'));
        resolve(str);
      });
    });

    await exec.resize({ w: cols, h: rows });

    return { exec, stream: execStream };
  }

  async startTerminalSession(client: any, containerId: string, cols: number, rows: number) {
    const { exec, stream } = await this.createTerminalSession(containerId, cols || 80, rows || 24);

    this.activeStreams.set(client.id, stream as any);
    this.activeExecs.set(client.id, exec);

    stream.on('data', (chunk: any) => {
      client.emit('terminalOutput', chunk.toString('utf-8'));
    });

    stream.on('end', () => {
      client.emit('terminalOutput', '\r\nTerminal session ended.\r\n');
      this.cleanupTerminalSession(client.id);
    });
  }

  writeToTerminal(clientId: string, input: string) {
    const stream = this.activeStreams.get(clientId);
    if (stream) {
      stream.write(input);
    }
  }

  async resizeTerminal(clientId: string, cols: number, rows: number) {
    const exec = this.activeExecs.get(clientId);
    if (exec) {
      try {
        await exec.resize({ w: cols, h: rows });
      } catch (err) {
        this.logger.error(`Error resizing terminal: ${err.message}`);
      }
    }
  }

  cleanupTerminalSession(clientId: string) {
    const stream = this.activeStreams.get(clientId);
    if (stream) {
      stream.end();
      this.activeStreams.delete(clientId);
      this.activeExecs.delete(clientId);
    }
  }
}
