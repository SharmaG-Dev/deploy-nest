import { Injectable, Logger } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolDefinition, AiToolResult } from '../ai-tool.types';
import { PrismaService } from '../../prisma/prisma.service';
import { DockerService } from '../../docker/docker.service';
import { DeploymentStatus } from '@prisma/client';

@Injectable()
export class ListDirectoryStructureTool implements AiTool {
  name = 'list_directory_structure';
  private readonly logger = new Logger(ListDirectoryStructureTool.name);

  constructor(
    private prisma: PrismaService,
    private dockerService: DockerService,
  ) {}

  getDefinition(): AiToolDefinition {
    return {
      name: this.name,
      description: 'List the directory structure (files and folders) inside the container to understand where the project is located.',
      inputSchema: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'The path to list. Defaults to the current working directory (/workspace or /).',
            default: '/workspace'
          },
          depth: {
            type: 'number',
            description: 'How deep to list the directory. Defaults to 2.',
            default: 2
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

    if (deployment.status !== DeploymentStatus.RUNNING) {
      return { success: false, error: { code: 'DEPLOYMENT_NOT_READY', message: 'Deployment must be RUNNING.' } };
    }

    if (!deployment.containerId) {
      return { success: false, error: { code: 'CONTAINER_NOT_FOUND', message: 'No container is attached to this deployment.' } };
    }

    const targetPath = input?.path || '/workspace';
    const depth = input?.depth || 2;

    try {
      this.logger.log(`Listing directory ${targetPath} for deployment ${deployment.id}`);
      
      const result = await this.dockerService.execCommand(deployment.containerId, [
        'find', targetPath, '-maxdepth', depth.toString(), '-ls'
      ]);
      
      if (result.exitCode !== 0 && !result.stdout) {
         
         const lsResult = await this.dockerService.execCommand(deployment.containerId, ['ls', '-la', targetPath]);
         if (lsResult.exitCode !== 0) {
            throw new Error(lsResult.stderr || result.stderr);
         }
         return { success: true, data: { structure: lsResult.stdout } };
      }

      return {
        success: true,
        data: {
          structure: result.stdout || result.stderr
        }
      };
    } catch (e) {
      this.logger.error(`Error listing directory structure: ${e.message}`);
      return {
        success: false,
        error: {
          code: 'DIR_LIST_FAILED',
          message: e.message
        }
      };
    }
  }
}
