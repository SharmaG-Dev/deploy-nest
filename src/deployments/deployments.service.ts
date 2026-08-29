import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDeploymentDto } from './dto/create-deployment.dto';
import { UpdateDeploymentStatusDto } from './dto/update-deployment-status.dto';
import { DeploymentStatus } from '@prisma/client';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as net from 'net';
import { SocketService } from '../socket/socket.service';
import { DeploymentLogStreamService } from '../redis/deployment-log-stream.service';
import { SETTINGS } from '../config/settings';
import { Logger } from '@nestjs/common';

@Injectable()
export class DeploymentsService {
  private readonly logger = new Logger(DeploymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(SETTINGS.QUEUES.INGESTION) private ingestionQueue: Queue,
    @InjectQueue(SETTINGS.QUEUES.DEPLOYMENT) private deploymentQueue: Queue,
    private readonly socketService: SocketService,
    private readonly logStreamService: DeploymentLogStreamService,
  ) {}

  async emitLog(deploymentId: string, message: string) {
    this.logger.log(`[Deployment ${deploymentId}] ${message}`);
    await this.logStreamService.emitLog(deploymentId, message);
  }

  async sendInitialLogs(deploymentId: string) {
    const dbLogs = await this.prisma.deploymentLog.findMany({
      where: { deploymentId },
      orderBy: { timestamp: 'asc' },
    });

    const redisLogs = await this.logStreamService.getActiveLogs(deploymentId);

    const lastDbLogTime = dbLogs.length > 0 ? dbLogs[dbLogs.length - 1].timestamp.getTime() : 0;
    
    const filteredRedisLogs = redisLogs.filter(log => log.timestamp.getTime() > lastDbLogTime);
    
    const allLogs = [
      ...dbLogs.map(l => ({ id: l.id, deploymentId: l.deploymentId, message: l.message, timestamp: l.timestamp })),
      ...filteredRedisLogs.map(l => ({ id: l.id, deploymentId: l.deploymentId, message: l.message, timestamp: l.timestamp }))
    ];

    this.socketService.emitToRoom(deploymentId, 'deployment:logs:initial', allLogs);
  }

  emitNewMessage(deploymentId: string, message: any) {
    this.socketService.emitToRoom(deploymentId, 'newMessage', message);
  }

  async create(userId: string, dto: CreateDeploymentDto) {
    const project = await this.prisma.project.findFirst({
      where: { id: dto.projectId, userId },
    });

    if (!project) {
      throw new NotFoundException('Project not found or unauthorized');
    }

    const existingDeployment = await this.prisma.deployment.findFirst({
      where: {
        projectId: dto.projectId,
        userId,
      },
      orderBy: { createdAt: 'desc' }
    });

    if (existingDeployment) {
      
      await this.deploymentQueue.add('CREATE_CONTAINER', {
        deploymentId: existingDeployment.id,
        projectId: dto.projectId,
      });
      return existingDeployment;
    }

    const port = await this.allocatePort();

    const deployment = await this.prisma.deployment.create({
      data: {
        projectId: dto.projectId,
        userId,
        commitHash: dto.commitHash,
        port,
        status: DeploymentStatus.PENDING,
        logs: 'Initializing deployment build process...\n',
        messages: {
          create: {
            sender: 'SYSTEM',
            content: 'Hello, I am your AI deployer. How can I help you deploy this project today?',
          },
        },
      },
    });

    if (project.projectUrl) {
      await this.ingestionQueue.add('INGEST_PROJECT', {
        deploymentId: deployment.id,
        s3Url: project.projectUrl,
      });
      await this.deploymentQueue.add('CREATE_CONTAINER', {
        deploymentId: deployment.id,
        projectId: dto.projectId,
      });
    }

    return deployment;
  }

  async findAll(userId: string) {
    return this.prisma.deployment.findMany({
      where: { userId },
      include: {
        project: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByProject(userId: string, projectId: string) {
    return this.prisma.deployment.findMany({
      where: { projectId, userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, userId: string) {
    const deployment = await this.prisma.deployment.findFirst({
      where: { id, userId },
      include: {
        project: true,
      },
    });

    if (!deployment) {
      throw new NotFoundException('Deployment not found');
    }

    return deployment;
  }

  async updateStatus(
    id: string,
    userId: string,
    dto: UpdateDeploymentStatusDto,
  ) {
    await this.findOne(id, userId);

    return this.prisma.deployment.update({
      where: { id },
      data: {
        status: dto.status,
        logs: dto.logs,
      },
    });
  }

  async remove(id: string, userId: string) {
    await this.findOne(id, userId);

    return this.prisma.deployment.delete({
      where: { id },
    });
  }

  async allocatePort(): Promise<number> {
    const deploymentWithMaxPort = await this.prisma.deployment.findFirst({
      orderBy: { port: 'desc' },
      where: { port: { not: null } },
    });
    let port = deploymentWithMaxPort?.port && deploymentWithMaxPort.port >= 3001 ? deploymentWithMaxPort.port + 1 : 3001;
    
    
    while (!(await this.isPortFree(port))) {
      port++;
    }
    
    return port;
  }

  private isPortFree(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const server = net.createServer();
      server.unref();
      server.on('error', () => {
        resolve(false);
      });
      server.listen(port, () => {
        server.close(() => {
          resolve(true);
        });
      });
    });
  }
}
