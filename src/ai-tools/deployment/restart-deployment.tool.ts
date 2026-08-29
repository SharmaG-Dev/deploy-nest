import { Injectable } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolResult, AiToolDefinition } from '../ai-tool.types';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RestartDeploymentTool implements AiTool {
  name = 'restart_deployment';
  description = 'Restart a deployment by stopping it and starting it again. Use this when the user asks to restart or redeploy their app.';
  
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

      await this.deploymentQueue.add('STOP_APP', {
        deploymentId: context.deploymentId,
        projectId: deployment.projectId,
      });
      
      await this.deploymentQueue.add('START_APP', {
        deploymentId: context.deploymentId,
        projectId: deployment.projectId,
      }, { delay: 3000 });

      return {
        success: true,
        data: { message: 'Restart deployment sequence (Stop -> Start) initiated successfully.' }
      };
    } catch (error) {
      return { success: false, error: { code: 'EXECUTION_ERROR', message: error.message } };
    }
  }
}
