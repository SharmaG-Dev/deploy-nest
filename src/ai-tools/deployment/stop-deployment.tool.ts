import { Injectable } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolResult, AiToolDefinition } from '../ai-tool.types';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StopDeploymentTool implements AiTool {
  name = 'stop_deployment';
  description = 'Stop a currently running deployment. Use this when the user asks to stop their application.';
  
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

      if (deployment.status === 'STOPPED') {
        return { success: true, data: { message: 'Deployment is already stopped.' } };
      }

      await this.deploymentQueue.add('STOP_APP', {
        deploymentId: context.deploymentId,
        projectId: deployment.projectId,
      });

      return {
        success: true,
        data: { message: 'Stop deployment job initiated successfully.' }
      };
    } catch (error) {
      return { success: false, error: { code: 'EXECUTION_ERROR', message: error.message } };
    }
  }
}
