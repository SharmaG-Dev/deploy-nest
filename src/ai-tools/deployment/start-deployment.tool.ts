import { Injectable } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolResult, AiToolDefinition } from '../ai-tool.types';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StartDeploymentTool implements AiTool {
  name = 'start_deployment';
  description = 'Trigger the deployment process (installing dependencies, building, and starting the server) for a project. Call this ONLY after you have gathered all necessary environment variables and saved them.';
  
  inputSchema = {
    type: 'object',
    properties: {}, 
  };

  constructor(
    @InjectQueue('deployment') private deploymentQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  getDefinition(): AiToolDefinition {
    return {
      name: this.name,
      description: this.description,
      inputSchema: this.inputSchema,
    };
  }

  async execute(input: any, context: AiToolContext): Promise<AiToolResult> {
    try {
      if (!context.deploymentId) {
        return { success: false, error: { code: 'NO_DEPLOYMENT_ID', message: 'Deployment ID is required' } };
      }

      const deployment = await this.prisma.deployment.findUnique({
        where: { id: context.deploymentId },
      });

      if (!deployment) {
        return { success: false, error: { code: 'NOT_FOUND', message: 'Deployment not found.' } };
      }

      if (deployment.status === 'RUNNING') {
        return { success: true, data: { message: 'Deployment is already running.' } };
      }

      if (deployment.status === 'STARTING' || deployment.status === 'BUILDING') {
        return { success: true, data: { message: 'Deployment is currently starting/building. Please wait.' } };
      }

      await this.deploymentQueue.add('START_APP', {
        deploymentId: context.deploymentId,
        projectId: deployment.projectId,
      });

      return {
        success: true,
        data: { message: 'Started deployment job successfully. The server is now starting in the background. The user will be notified when it is running.' }
      };
    } catch (error) {
      return { success: false, error: { code: 'EXECUTION_ERROR', message: error.message } };
    }
  }
}
