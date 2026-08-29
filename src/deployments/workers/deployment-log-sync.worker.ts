import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DeploymentLogStreamService } from '../../redis/deployment-log-stream.service';
import { SETTINGS } from '../../config/settings';

@Injectable()
export class DeploymentLogSyncWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeploymentLogSyncWorker.name);
  private isRunning = false;
  private workerPromise: Promise<void> | null = null;
  private readonly CONSUMER_GROUP = SETTINGS.REDIS.LOG_SYNC_CONSUMER_GROUP;
  private readonly CONSUMER_NAME = SETTINGS.REDIS.LOG_SYNC_CONSUMER_NAME;
  private readonly BATCH_SIZE = 500;

  constructor(
    private readonly prisma: PrismaService,
    private readonly streamService: DeploymentLogStreamService,
  ) {}

  async onModuleInit() {
    this.isRunning = true;
    this.workerPromise = this.startWorker();
  }

  async onModuleDestroy() {
    this.isRunning = false;
    if (this.workerPromise) {
      await this.workerPromise;
    }
  }

  private async startWorker() {
    this.logger.log(`Starting DB Sync Worker: ${this.CONSUMER_NAME}`);
    while (this.isRunning) {
      try {
        await this.syncLogs();
      } catch (error) {
        this.logger.error(`Error in log sync worker: ${error.message}`, error.stack);
        await new Promise(res => setTimeout(res, 2000));
      }
    }
  }

  private async syncLogs() {
    const activeDeployments = await this.prisma.deployment.findMany({
      where: {
        status: {
          in: ['PENDING', 'UPLOADING', 'EXTRACTING', 'ANALYZING', 'CONFIGURATION_REQUIRED', 'CONFIGURED', 'DEPLOYING', 'BUILDING', 'STARTING', 'HEALTH_CHECKING', 'RUNNING', 'STOPPING']
        }
      },
      select: { id: true }
    });

    if (activeDeployments.length === 0) {
      await new Promise(res => setTimeout(res, 1000));
      return;
    }

    for (const deployment of activeDeployments) {
      if (!this.isRunning) break;
      const streamKey = SETTINGS.REDIS.STREAM_KEY(deployment.id);
      
      try {
        await this.streamService.redisClient.xgroup('CREATE', streamKey, this.CONSUMER_GROUP, '0', 'MKSTREAM');
      } catch (e) {
        if (!e.message.includes('BUSYGROUP')) {
          this.logger.error(`Failed to create group for ${streamKey}: ${e.message}`);
          continue;
        }
      }

      const results = await this.streamService.redisClient.xreadgroup(
        'GROUP', this.CONSUMER_GROUP, this.CONSUMER_NAME,
        'COUNT', this.BATCH_SIZE,
        'BLOCK', 10,
        'STREAMS', streamKey,
        '>'
      );

      if (results && results.length > 0) {
        const [_, messages] = results[0] as [string, any[]];
        if (messages.length > 0) {
          await this.processBatch(streamKey, messages);
        }
      }
    }
  }

  private async processBatch(streamKey: string, messages: any[]) {
    const logsToInsert: any[] = [];
    const messageIds: string[] = [];

    for (const msg of messages) {
      const [msgId, fields] = msg;
      const data: Record<string, string> = {};
      for (let i = 0; i < fields.length; i += 2) {
        data[fields[i]] = fields[i + 1];
      }
      
      messageIds.push(msgId);
      logsToInsert.push({
        id: data.id,
        deploymentId: data.deploymentId,
        message: data.message,
        timestamp: new Date(data.timestamp),
      });
    }

    if (logsToInsert.length > 0) {
      try {
        await this.prisma.deploymentLog.createMany({
          data: logsToInsert,
          skipDuplicates: true,
        });

        await this.streamService.redisClient.xack(streamKey, this.CONSUMER_GROUP, ...messageIds);
      } catch (err) {
        this.logger.error(`Failed to bulk insert logs: ${err.message}`);
      }
    }
  }
}
