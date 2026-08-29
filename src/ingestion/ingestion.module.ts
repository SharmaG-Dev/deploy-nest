import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { IngestionProcessor } from './ingestion.processor';
import { ProjectParserService } from './project-parser.service';
import { VectorDbService } from './vector-db.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AiModule } from '../ai/ai.module';
import { SETTINGS } from '../config/settings';
import { DeploymentsModule } from '../deployments/deployments.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: SETTINGS.QUEUES.INGESTION,
    }),
    PrismaModule,
    AiModule,
    forwardRef(() => DeploymentsModule),
  ],
  providers: [IngestionProcessor, ProjectParserService, VectorDbService],
  exports: [BullModule, ProjectParserService, VectorDbService],
})
export class IngestionModule {}
