import { Injectable } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolResult, AiToolDefinition } from '../ai-tool.types';
import { PrismaService } from '../../prisma/prisma.service';
import { S3Service } from '../../common/services/s3.service';

@Injectable()
export class GetProjectDetailsTool implements AiTool {
  name = 'get_project_details';
  description = 'Fetch the project details, including the project name, branch, and secure URLs for the source code. If the AI needs to clone or download the code inside the container, this tool will provide the secure download URL.';
  
  inputSchema = {
    type: 'object',
    properties: {}, 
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
    private readonly s3Service: S3Service,
  ) {}

  async execute(input: any, context: AiToolContext): Promise<AiToolResult> {
    try {
      if (!context.deploymentId) {
        return { success: false, error: { code: 'NO_DEPLOYMENT_ID', message: 'Deployment ID is required' } };
      }

      const deployment = await this.prisma.deployment.findUnique({
        where: { id: context.deploymentId },
        include: { project: true }
      });

      if (!deployment) {
        return { success: false, error: { code: 'DEPLOYMENT_NOT_FOUND', message: 'Deployment not found' } };
      }

      let downloadUrl: string | null = null;
      let wgetInstruction = "No zip upload found. Try using git clone with repositoryUrl.";
      
      if (deployment.project.projectUrl) {
        const presigned = await this.s3Service.getPresignedDownloadUrl(deployment.project.projectUrl);
        const originalHost = new URL(presigned).host;
        downloadUrl = presigned.replace(/localhost/g, 'host.docker.internal').replace(/127\.0\.0\.1/g, 'host.docker.internal');
        wgetInstruction = `You can download the code inside the container using: wget --header="Host: ${originalHost}" -qO project.zip "${downloadUrl}" && unzip project.zip`;
      }

      return {
        success: true,
        data: { 
          projectId: deployment.projectId,
          projectName: deployment.project.name,
          repositoryUrl: deployment.project.repositoryUrl,
          branch: deployment.project.branch,
          projectDownloadUrl: downloadUrl, 
          instructions: wgetInstruction
        },
      };
    } catch (error) {
      return { success: false, error: { code: 'EXECUTION_ERROR', message: error.message } };
    }
  }
}
