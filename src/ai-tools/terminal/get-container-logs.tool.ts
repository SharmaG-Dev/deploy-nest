import { Injectable, Logger } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolDefinition, AiToolResult } from '../ai-tool.types';
import { PrismaService } from '../../prisma/prisma.service';
import { DockerService } from '../../docker/docker.service';

@Injectable()
export class GetContainerLogsTool implements AiTool {
  name = 'get_container_logs';
  private readonly logger = new Logger(GetContainerLogsTool.name);

  constructor(
    private prisma: PrismaService,
    private dockerService: DockerService,
  ) {}

  getDefinition(): AiToolDefinition {
    return {
      name: this.name,
      description: 'Fetch the raw console logs (stdout/stderr) from the running Docker container of the deployment.',
      inputSchema: {
        type: 'object',
        properties: {
          tail: {
            type: 'number',
            description: 'The number of lines to fetch from the end of the logs. Defaults to 500.',
            default: 500
          }
        }
      }
    };
  }

  async execute(input: any, context: AiToolContext): Promise<AiToolResult> {
    const deployment = await this.prisma.deployment.findUnique({
      where: { id: context.deploymentId },
    });

    if (!deployment) {
      return { success: false, error: { code: 'DEPLOYMENT_NOT_FOUND', message: 'Deployment not found.' } };
    }

    if (deployment.userId !== context.userId) {
      return { success: false, error: { code: 'PERMISSION_DENIED', message: 'You do not own this deployment.' } };
    }

    if (!deployment.containerId) {
      return { success: false, error: { code: 'CONTAINER_NOT_FOUND', message: 'No container is attached to this deployment.' } };
    }

    const tail = input?.tail || 500;

    try {
      this.logger.log(`Fetching container logs for deployment ${deployment.id}`);
      
      const logs = await this.dockerService.getContainerLogs(deployment.containerId, tail);
      
      return {
        success: true,
        data: {
          logs
        }
      };
    } catch (e) {
      this.logger.error(`Error fetching container logs: ${e.message}`);
      return {
        success: false,
        error: {
          code: 'LOG_FETCH_FAILED',
          message: e.message
        }
      };
    }
  }
}
