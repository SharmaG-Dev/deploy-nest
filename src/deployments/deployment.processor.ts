import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DockerService } from '../docker/docker.service';
import { DeploymentStatus, MessageSender } from '@prisma/client';
import { DeploymentsService } from './deployments.service';
import { DeploymentPipelineService } from './deployment-pipeline.service';
import { DeploymentUrlService } from './deployment-url.service';
import { DeploymentContext } from './strategies/deployment-strategy.interface';
import { UniversalDeploymentStrategy } from './strategies/universal-deployment.strategy';
import { ProjectManifest } from './manifest/manifest.schema';

import { SETTINGS } from '../config/settings';

@Processor(SETTINGS.QUEUES.DEPLOYMENT)
export class DeploymentProcessor extends WorkerHost {
  private readonly logger = new Logger(DeploymentProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dockerService: DockerService,
    private readonly deploymentsService: DeploymentsService,
    private readonly pipelineService: DeploymentPipelineService,
    private readonly urlService: DeploymentUrlService,
    private readonly universalStrategy: UniversalDeploymentStrategy
  ) {
    super();
  }

  async process(job: Job<{ deploymentId: string; projectId: string }, any, string>): Promise<any> {
    if (job.name === 'CREATE_CONTAINER') {
      return this.handleCreateContainer(job);
    } else if (job.name === 'START_APP') {
      return this.handleStartApp(job);
    } else if (job.name === 'STOP_APP') {
      return this.handleStopApp(job);
    }
  }

  private async handleCreateContainer(job: Job<{ deploymentId: string; projectId: string }, any, string>) {
    const { deploymentId, projectId } = job.data;
    this.logger.log(`Starting container deployment job for: ${deploymentId}`);
    await this.deploymentsService.emitLog(deploymentId, `[System] Starting container deployment...`);

    try {
      const deployment = await this.prisma.deployment.findUnique({ 
        where: { id: deploymentId },
        include: { project: true }
      });
      if (!deployment) throw new Error('Deployment not found');

      if (deployment.containerId) {
        const existingContainer = await this.dockerService.inspectContainer(deployment.containerId);
        if (existingContainer) {
          this.logger.log(`Container ${deployment.containerId} already exists, skipping creation.`);
          await this.deploymentsService.emitLog(deploymentId, `[Docker] Container already exists: ${deployment.containerId}. Skipping creation.`);
          
          if (!existingContainer.State.Running) {
            await this.deploymentsService.emitLog(deploymentId, `[Docker] Starting stopped container...`);
            await this.dockerService.startContainer(deployment.containerId);
          }
          
          return { status: 'reused' };
        }
      }

      await this.updateStatus(deploymentId, DeploymentStatus.DEPLOYING);
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Creating new isolated environment...`);
      
      const containerName = `deploy_${deploymentId.replace(/-/g, '')}`;
      
      const container = await this.dockerService.createWorkspaceContainer(
        containerName,
        deploymentId,
        projectId,
        deployment.userId,
        deployment.port
      );
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Container created with ID: ${container.id.substring(0, 12)}`);

      await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: { containerId: container.id, containerName },
      });
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Starting container...`);
      await this.dockerService.startContainer(container.id);
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Container started successfully.`);

      if (deployment.project.projectUrl) {
        await this.updateStatus(deploymentId, DeploymentStatus.EXTRACTING);
        await this.pipelineService.hydrateWorkspace(deploymentId, container.id, deployment.project.projectUrl);
      }
      
      await this.updateStatus(deploymentId, DeploymentStatus.CONFIGURED);
      this.logger.log(`Deployment ${deploymentId} is CONFIGURED and waiting for AI to start.`);
      await this.deploymentsService.emitLog(deploymentId, `[System] Deployment is CONFIGURED. AI will start it shortly.`);
      
    } catch (error) {
      this.logger.error(`Deployment failed: ${error.message}`);
      await this.deploymentsService.emitLog(deploymentId, `[Error] Deployment failed: ${error.message}`);
      await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: { status: DeploymentStatus.FAILED, errorMessage: error.message },
      });
      throw error;
    }
  }

  private async handleStartApp(job: Job<{ deploymentId: string; projectId: string }, any, string>) {
    const { deploymentId } = job.data;
    try {
      const deployment = await this.prisma.deployment.findUnique({
        where: { id: deploymentId },
        include: { secrets: true }
      });
      if (!deployment || !deployment.containerId) throw new Error('Deployment or container not found');

      if (deployment.status === DeploymentStatus.RUNNING) {
        await this.deploymentsService.emitLog(deploymentId, `[System] Application is already RUNNING.`);
        return { status: 'already_running' };
      }

      await this.updateStatus(deploymentId, DeploymentStatus.STARTING);
      await this.deploymentsService.emitLog(deploymentId, `[System] Analyzing project configuration...`);

      if (deployment.secrets && deployment.secrets.length > 0) {
        await this.pipelineService.injectSecrets(deploymentId, deployment.containerId, deployment.secrets);
      }

      const manifest = deployment.projectManifest as unknown as ProjectManifest;
      if (!manifest || !manifest.project || !manifest.project.runtime) {
        throw new Error('Invalid or missing project manifest.');
      }
      
      const context: DeploymentContext = {
        deploymentId,
        containerId: deployment.containerId,
        manifest,
        dockerService: this.dockerService,
        deploymentsService: this.deploymentsService,
      };

      await this.universalStrategy.installDependencies(context);
      
      await this.updateStatus(deploymentId, DeploymentStatus.BUILDING);
      await this.universalStrategy.buildApplication(context);
      
      await this.updateStatus(deploymentId, DeploymentStatus.STARTING);
      await this.universalStrategy.startApplication(context);

      await this.updateStatus(deploymentId, DeploymentStatus.HEALTH_CHECKING);
      await this.deploymentsService.emitLog(deploymentId, `[System] Waiting for application to respond to health checks...`);

      let healthy = false;
      // We assume port 3000 for now, but this should eventually be read from the manifest
      const targetPort = manifest.ports && manifest.ports.length > 0 ? manifest.ports[0] : 3000;
      
      for (let i = 0; i < 30; i++) {
        await new Promise(res => setTimeout(res, 1000));
        const healthCheck = await this.dockerService.execCommand(deployment.containerId, [
          'bash', '-c', `curl -s http://localhost:${targetPort} > /dev/null && echo "OK"`
        ]);
        if (healthCheck.stdout.includes('OK')) {
          healthy = true;
          break;
        }
      }

      if (!healthy) {
        const appLogs = await this.dockerService.execCommand(deployment.containerId, ['bash', '-c', 'tail -n 30 /workspace/app.log']);
        await this.deploymentsService.emitLog(deploymentId, `[Error] Application failed to start or bind to port ${targetPort} within timeout. Recent logs:\n${appLogs.stdout}`);
        throw new Error('Health check failed. The application did not start correctly.');
      }

      const previewUrl = this.urlService.getPreviewUrl(deploymentId);
      await this.deploymentsService.emitLog(deploymentId, `[Success] Application is RUNNING and accessible at: ${previewUrl}`);

      await this.updateStatus(deploymentId, DeploymentStatus.RUNNING, { 
        startedAt: new Date(),
        deployedUrl: previewUrl
      });

    } catch (error) {
      await this.updateStatus(deploymentId, DeploymentStatus.FAILED, { errorMessage: error.message });
      
      // Notify the user in the chat about the failure
      try {
        await this.prisma.message.create({
          data: {
            deploymentId,
            sender: MessageSender.AI,
            content: `Oops, the deployment failed! ❌\n\nHere is the error log:\n\`\`\`\n${error.message}\n\`\`\`\n\nPlease check these logs, fix the issue in your code, and let me know when you're ready to try again!`
          }
        });
      } catch (e) {
        this.logger.error('Failed to send failure message to chat', e);
      }
      
      throw error;
    }
  }

  private async handleStopApp(job: Job<{ deploymentId: string; projectId: string }, any, string>) {
    const { deploymentId } = job.data;
    try {
      const deployment = await this.prisma.deployment.findUnique({
        where: { id: deploymentId }
      });
      if (!deployment || !deployment.containerId) throw new Error('Deployment or container not found');

      await this.updateStatus(deploymentId, DeploymentStatus.STOPPING);
      await this.deploymentsService.emitLog(deploymentId, `[System] Stopping application...`);

      await this.dockerService.execCommand(deployment.containerId, [
        'bash', '-c', 'kill -9 $(cat /workspace/app.pid 2>/dev/null) 2>/dev/null || true; pkill -f "node|npm|pnpm|yarn|bun" || kill -9 $(ls /proc | grep -E "^[0-9]+$" | grep -v 1) 2>/dev/null || true'
      ]);

      await this.updateStatus(deploymentId, DeploymentStatus.STOPPED, { stoppedAt: new Date() });
      await this.deploymentsService.emitLog(deploymentId, `[System] Application stopped successfully.`);
    } catch (error) {
      await this.updateStatus(deploymentId, DeploymentStatus.FAILED, { errorMessage: error.message });
      throw error;
    }
  }

  private async updateStatus(deploymentId: string, status: DeploymentStatus, extraData: any = {}) {
    await this.prisma.deployment.update({
      where: { id: deploymentId },
      data: { status, ...extraData },
    });
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job) {
    this.logger.log(`Job ${job.id} completed successfully`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error) {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
  }
}
