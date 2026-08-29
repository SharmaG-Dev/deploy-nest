import { Injectable } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolResult, AiToolDefinition } from '../ai-tool.types';
import { PrismaService } from '../../prisma/prisma.service';
import { SecretsService } from '../../deployments/secrets.service';
import { DeploymentStatus } from '@prisma/client';

@Injectable()
export class SaveDeploymentSecretTool implements AiTool {
  name = 'save_deployment_secret';
  description = 'Saves an environment variable secret for a deployment. Use this when the user provides required environment variables like DATABASE_URL or API keys. After saving all required secrets, you MUST also call the update_deployment_status tool to set the status to CONFIGURED if all requirements are met.';
  
  inputSchema = {
    type: 'object',
    properties: {
      key: {
        type: 'string',
        description: 'The name of the environment variable (e.g. DATABASE_URL)',
      },
      value: {
        type: 'string',
        description: 'The value of the environment variable provided by the user',
      }
    },
    required: ['key', 'value'],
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
    private readonly secretsService: SecretsService,
  ) {}

  async execute(input: any, context: AiToolContext): Promise<AiToolResult> {
    try {
      if (!context.deploymentId) {
        return { success: false, error: { code: 'NO_DEPLOYMENT_ID', message: 'Deployment ID is required' } };
      }

      const { key, value } = input;
      
      await this.secretsService.saveSecret(context.deploymentId, key, value);

      return {
        success: true,
        data: { message: `Secret ${key} saved securely.` },
      };
    } catch (error) {
      return { success: false, error: { code: 'EXECUTION_ERROR', message: error.message } };
    }
  }
}
