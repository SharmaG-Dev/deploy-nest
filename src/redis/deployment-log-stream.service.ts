import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';
import { redisConfig, SETTINGS } from '../config';
import { DeploymentLogAddedEvent } from '../deployments/events/deployment-log-added.event';

@Injectable()
export class DeploymentLogStreamService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeploymentLogStreamService.name);
  public readonly redisClient: Redis;

  constructor(private readonly eventEmitter: EventEmitter2) {
    this.redisClient = new Redis({
      host: redisConfig.host,
      port: redisConfig.port,
    });
  }

  onModuleInit() {
    this.logger.log('Redis connected for streams');
  }

  onModuleDestroy() {
    this.redisClient.quit();
  }

  async emitLog(deploymentId: string, message: string): Promise<void> {
    const id = uuidv4();
    const timestamp = new Date();
    const streamKey = SETTINGS.REDIS.STREAM_KEY(deploymentId);

    try {
      await this.redisClient.xadd(
        streamKey,
        '*',
        'id', id,
        'deploymentId', deploymentId,
        'message', message,
        'timestamp', timestamp.toISOString()
      );

      this.eventEmitter.emit(
        'deployment.log.added',
        new DeploymentLogAddedEvent(id, deploymentId, message, timestamp)
      );
    } catch (error) {
      this.logger.error(`Failed to push log to Redis Stream for deployment ${deploymentId}`, error.stack);
    }
  }

  async getActiveLogs(deploymentId: string): Promise<DeploymentLogAddedEvent[]> {
    const streamKey = SETTINGS.REDIS.STREAM_KEY(deploymentId);
    try {
      const results = await this.redisClient.xrange(streamKey, '-', '+');
      return results.map((result) => {
        const [streamId, fields] = result;
        const data: Record<string, string> = {};
        for (let i = 0; i < fields.length; i += 2) {
          data[fields[i]] = fields[i + 1];
        }
        return new DeploymentLogAddedEvent(
          data.id,
          data.deploymentId,
          data.message,
          new Date(data.timestamp)
        );
      });
    } catch (error) {
      this.logger.error(`Failed to retrieve logs from stream ${streamKey}`, error.stack);
      return [];
    }
  }
}
