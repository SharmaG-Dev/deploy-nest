import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectParserService } from './project-parser.service';
import { VectorDbService } from './vector-db.service';
import { AiService } from '../ai/ai.service';
import { IngestionStatus, DeploymentStatus, MessageSender } from '@prisma/client';
import { IngestProjectPayload, DocumentChunk } from '../types';
import { Inject, forwardRef } from '@nestjs/common';
import { DeploymentsService } from '../deployments/deployments.service';

import { SETTINGS } from '../config/settings';

@Processor(SETTINGS.QUEUES.INGESTION)
export class IngestionProcessor extends WorkerHost {
  private readonly logger = new Logger(IngestionProcessor.name);

  constructor(
    private prisma: PrismaService,
    private parser: ProjectParserService,
    private vectorDb: VectorDbService,
    private aiService: AiService,
    @Inject(forwardRef(() => DeploymentsService))
    private deploymentsService: DeploymentsService,
  ) {
    super();
  }

  async process(job: Job<IngestProjectPayload, any, string>): Promise<any> {
    const { deploymentId, s3Url } = job.data;
    this.logger.log(`Starting ingestion for deployment: ${deploymentId}`);
    await this.deploymentsService.emitLog(deploymentId, `[System] Starting ingestion process...`);

    let extractDir: string | null = null;
    try {
      await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: { status: DeploymentStatus.EXTRACTING, ingestionStatus: IngestionStatus.EXTRACTING },
      });
      await this.deploymentsService.emitLog(deploymentId, `[Ingestion] Downloading and extracting project files...`);
      extractDir = await this.parser.downloadAndExtract(s3Url, deploymentId);
      
      await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: { status: DeploymentStatus.ANALYZING, ingestionStatus: IngestionStatus.INDEXING },
      });
      await this.deploymentsService.emitLog(deploymentId, `[Ingestion] Parsing directory structure...`);
      const { files, tree } = await this.parser.parseDirectory(extractDir);
      this.logger.log(`Parsed ${files.length} valid files for deployment ${deploymentId}`);
      await this.deploymentsService.emitLog(deploymentId, `[Ingestion] Parsed ${files.length} files successfully.`);
      const criticalFiles = files.filter(f => ['package.json', 'Dockerfile', 'docker-compose.yml', 'requirements.txt'].includes(f.path.split('/').pop() || ''));
      let criticalFilesStr = criticalFiles.map(f => `--- ${f.path} ---\n${f.content.substring(0, 1000)}`).join('\n\n');

      const allChunks: DocumentChunk[] = [];
      for (const file of files) {
        const chunks = await this.vectorDb.chunkCode(file.content, file.path);
        allChunks.push(...chunks);
      }
      
      if (allChunks.length > 0) {
        try {
          await this.deploymentsService.emitLog(deploymentId, `[VectorDB] Generating and storing embeddings for ${allChunks.length} chunks...`);
          await this.vectorDb.storeDocuments(deploymentId, allChunks);
          await this.deploymentsService.emitLog(deploymentId, `[VectorDB] Embeddings stored successfully.`);
        } catch (e) {
          this.logger.warn(`Failed to store vector embeddings: ${e.message}`);
          await this.deploymentsService.emitLog(deploymentId, `[VectorDB] Warning: Failed to store some embeddings.`);
        }
      }

      await this.deploymentsService.emitLog(deploymentId, `[AI] Analyzing project requirements...`);
      const analysis = await this.aiService.analyzeProjectRequirements(tree, criticalFilesStr);
      let nextStatus: DeploymentStatus = DeploymentStatus.CONFIGURED;
      
      if (analysis && analysis.envVars && analysis.envVars.filter(e => e.required).length > 0) {
        nextStatus = DeploymentStatus.CONFIGURATION_REQUIRED;
        const requiredVars = analysis.envVars.filter(e => e.required);
        
        const aiMessage = await this.prisma.message.create({
          data: {
            deploymentId,
            sender: MessageSender.AI,
            content: `I've analyzed your codebase. It looks like a ${analysis.project?.framework || 'custom'} project.\n\nTo proceed with the deployment, I'll need the following environment variables. Please provide them here:\n- ${requiredVars.map(e => e.name).join('\n- ')}`,
          },
          include: { attachments: true }
        });
        
        if (this.deploymentsService.emitNewMessage) {
          this.deploymentsService.emitNewMessage(deploymentId, aiMessage);
        }
      }

      await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: {
          status: nextStatus,
          ingestionStatus: IngestionStatus.READY,
          projectManifest: analysis as any,
        }
      });
      this.logger.log(`Ingestion completed for deployment ${deploymentId}`);
      await this.deploymentsService.emitLog(deploymentId, `[Ingestion] Completed successfully.`);
    } catch (error) {
      this.logger.error(`Ingestion failed for deployment ${deploymentId}: ${error.message}`);
      await this.deploymentsService.emitLog(deploymentId, `[Error] Ingestion failed: ${error.message}`);
      await this.prisma.deployment.update({
        where: { id: deploymentId },
        data: { status: DeploymentStatus.FAILED, ingestionStatus: IngestionStatus.FAILED },
      });
      throw error;
    } finally {
      if (extractDir) {
        await this.parser.cleanup(extractDir);
      }
    }
  }

  private async updateStatus(deploymentId: string, status: IngestionStatus) {
    await this.prisma.deployment.update({
      where: { id: deploymentId },
      data: { ingestionStatus: status },
    });
  }

  @OnWorkerEvent('active')
  onActive(job: Job) {
    this.logger.log(`Processing job ${job.id} of type ${job.name}`);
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
