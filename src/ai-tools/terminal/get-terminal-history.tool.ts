import { Injectable, Logger } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolDefinition, AiToolResult } from '../ai-tool.types';
import { PrismaService } from '../../prisma/prisma.service';
import { DockerService } from '../../docker/docker.service';
import { DeploymentStatus } from '@prisma/client';

@Injectable()
export class GetTerminalHistoryTool implements AiTool {
  name = 'get_terminal_history';
  private readonly logger = new Logger(GetTerminalHistoryTool.name);

  constructor(
    private prisma: PrismaService,
    private dockerService: DockerService,
  ) {}

  getDefinition(): AiToolDefinition {
    return {
      name: this.name,
      description: 'Fetch the bash history (~/.bash_history) of the container to see what interactive commands were run.',
      inputSchema: {
        type: 'object',
        properties: {},
        required: []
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

    if (deployment.status !== DeploymentStatus.RUNNING) {
      return { success: false, error: { code: 'DEPLOYMENT_NOT_READY', message: 'Deployment must be RUNNING.' } };
    }

    if (!deployment.containerId) {
      return { success: false, error: { code: 'CONTAINER_NOT_FOUND', message: 'No container is attached to this deployment.' } };
    }

    try {
      this.logger.log(`Fetching bash history for deployment ${deployment.id}`);
      
      const result = await this.dockerService.execCommand(deployment.containerId, ['cat', '/root/.bash_history']);
      
      if (result.exitCode !== 0) {
         if (result.stderr.includes('No such file or directory')) {
             return { success: true, data: { history: 'No history found (file does not exist).' } };
         }
         throw new Error(result.stderr);
      }

      return {
        success: true,
        data: {
          history: result.stdout
        }
      };
    } catch (e) {
      this.logger.error(`Error fetching terminal history: ${e.message}`);
      return {
        success: false,
        error: {
          code: 'HISTORY_FETCH_FAILED',
          message: e.message
        }
      };
    }
  }
}
