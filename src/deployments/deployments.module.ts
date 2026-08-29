import { Module, forwardRef } from '@nestjs/common';
import { DeploymentsService } from './deployments.service';
import { DeploymentsController } from './deployments.controller';
import { IngestionModule } from '../ingestion/ingestion.module';
import { BullModule } from '@nestjs/bullmq';
import { DeploymentProcessor } from './deployment.processor';
import { DockerModule } from '../docker/docker.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { S3Service } from '../common/services/s3.service';
import { DeploymentUrlService } from './deployment-url.service';
import { DeploymentsGateway } from './deployments.gateway';
import { DeploymentPipelineService } from './deployment-pipeline.service';
import { DeploymentLogRealtimeListener } from './listeners/deployment-log-realtime.listener';
import { DeploymentLogSyncWorker } from './workers/deployment-log-sync.worker';
import { SETTINGS } from '../config/settings';
import { ManifestSecurityValidator } from './manifest/manifest-security.validator';
import { UniversalDeploymentStrategy } from './strategies/universal-deployment.strategy';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    forwardRef(() => IngestionModule),
    DockerModule,
    BullModule.registerQueue(
      { name: SETTINGS.QUEUES.DEPLOYMENT },
      { name: SETTINGS.QUEUES.INGESTION }
    ),
  ],
  controllers: [DeploymentsController],
  providers: [
    DeploymentsService, 
    DeploymentProcessor, 
    S3Service, 
    DeploymentUrlService, 
    DeploymentsGateway, 
    DeploymentPipelineService,
    DeploymentLogRealtimeListener,
    DeploymentLogSyncWorker,
    ManifestSecurityValidator,
    UniversalDeploymentStrategy
  ],
  exports: [DeploymentsService, DeploymentUrlService, DeploymentsGateway],
})
export class DeploymentsModule {}
