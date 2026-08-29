import { Injectable } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolResult, AiToolDefinition } from '../ai-tool.types';
import { PrismaService } from '../../prisma/prisma.service';
import { DeploymentStatus } from '@prisma/client';

@Injectable()
export class UpdateDeploymentStatusTool implements AiTool {
  name = 'update_deployment_status';
  description = 'Updates the status of a deployment. Use this to change the status to CONFIGURED once all required environment variables have been securely saved.';
  
  inputSchema = {
    type: 'object',
    properties: {
      status: {
        type: 'string',
        enum: ['CONFIGURED', 'FAILED'],
        description: 'The new status for the deployment',
      }
    },
    required: ['status'],
  };

  getDefinition(): AiToolDefinition {
    return {
      name: this.name,
      description: this.description,
      inputSchema: this.inputSchema,
    };
  }

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async execute(input: any, context: AiToolContext): Promise<AiToolResult> {
    try {
      if (!context.deploymentId) {
        return { success: false, error: { code: 'NO_DEPLOYMENT_ID', message: 'Deployment ID is required' } };
      }

      const { status } = input;
      
      const deployment = await this.prisma.deployment.update({
        where: { id: context.deploymentId },
        data: { status: status as DeploymentStatus },
      });

      return {
        success: true,
        data: { message: `Deployment status updated to ${status}` },
      };
    } catch (error) {
      return { success: false, error: { code: 'EXECUTION_ERROR', message: error.message } };
    }
  }
}
