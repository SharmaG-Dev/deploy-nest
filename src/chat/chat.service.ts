import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../common/services/s3.service';
import { AiService } from '../ai/ai.service';
import { SendMessageDto } from './dto/send-message.dto';
import { MessageSender } from '@prisma/client';
import { VectorDbService } from '../ingestion/vector-db.service';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3Service: S3Service,
    private readonly aiService: AiService,
    private readonly vectorDb: VectorDbService,
  ) {}

  async getMessages(deploymentId: string, userId: string) {
    const deployment = await this.prisma.deployment.findFirst({
      where: { id: deploymentId, userId },
    });
    if (!deployment) throw new NotFoundException('Deployment not found');

    return this.prisma.message.findMany({
      where: { 
        deploymentId,
        sender: { not: MessageSender.SYSTEM }
      },
      include: { attachments: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(deploymentId: string, userId: string, dto: SendMessageDto, file?: Express.Multer.File) {
    const deployment = await this.prisma.deployment.findFirst({
      where: { id: deploymentId, userId },
      include: { project: true },
    });
    if (!deployment) throw new NotFoundException('Deployment not found');

    let fileUrl: string | null = null;
    let fileName: string | null = null;
    let fileType: string | null = null;
    if (file) {
      fileUrl = await this.s3Service.uploadFile(file);
      fileName = file.originalname;
      fileType = file.mimetype;
    }

    
    const userMessage = await this.prisma.message.create({
      data: {
        deploymentId,
        sender: MessageSender.USER,
        content: dto.content || (file ? `Attached a file: ${fileName}` : ''),
        attachments: fileUrl ? {
          create: {
            fileUrl,
            fileName: fileName!,
            fileType: fileType!,
          }
        } : undefined,
      },
      include: { attachments: true },
    });

    
    const history = await this.prisma.message.findMany({
      where: { deploymentId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    history.reverse();

    
    const manifestContext = deployment.projectManifest 
      ? `\n\n### Project Context (Manifest) ###\n${JSON.stringify(deployment.projectManifest, null, 2)}` 
      : '';

    
    let ragContext = '';
    if (dto.content) {
      const relevantDocs = await this.vectorDb.similaritySearch(deploymentId, dto.content, 4);
      if (relevantDocs.length > 0) {
        ragContext = `\n\n### Relevant Code Snippets ###\n` + relevantDocs.map(doc => `--- File: ${doc.metadata.fileName || 'Unknown'} ---\n${doc.content}`).join('\n\n');
      }
    }

    const systemPrompt = `
You are an expert AI DevOps and deployment assistant. You are responsible for deploying the user's project into an isolated Docker container.
The user will provide their code (via zip or github). You have tools to analyze the project, get its details, execute terminal commands inside its container, and save secrets.

Deployment ID: ${deploymentId}
Project ID: ${deployment.projectId}
Project Name: ${deployment.project.name}
Current Deployment Status: ${deployment.status}

IMPORTANT RULES:
1. You MUST rely on the provided Project Context (Manifest) to understand the project architecture.
2. ONLY ask the user for environment variables that are explicitly declared as "required: true" in the manifest's envVars array. Do not ask for generic variables (like DATABASE_URL or API_KEY) unless they are required.
3. If no required variables exist, proceed directly to start_deployment.
4. When the user provides a secret/environment variable, immediately use the 'save_deployment_secret' tool to securely save it. Do NOT repeat the secret value back to the user in the chat response. Instead, confirm it was saved securely.
5. ONCE ALL REQUIRED CONFIGURATION IS GATHERED AND SAVED: You MUST autonomously call the 'start_deployment' tool. Do not ask the user if they want to start it, just start it!
6. The 'start_deployment' tool will handle injecting the secrets into a .env file and deploying based on the manifest. Do not try to run these commands yourself via execute_terminal_command.
7. If the user explicitly asks to stop the deployment, use the 'stop_deployment' tool.
8. If the user explicitly asks to restart, use the 'restart_deployment' tool.
9. If a deployment fails (status becomes FAILED), use 'execute_terminal_command' to read logs from /workspace/app.log and help the user debug.
10. Use 'search_web' if you are unsure about the deployment process for a specific framework. Always prioritize official documentation.
11. Keep your responses concise, friendly, and helpful.

${manifestContext}${ragContext}`;

    const aiResult = await this.aiService.getChatResponse(history, systemPrompt, {
      userId,
      projectId: deployment.projectId,
      deploymentId
    });
    
    if (aiResult) {
      if (aiResult.toolCalls && aiResult.toolCalls.length > 0) {
        for (const call of aiResult.toolCalls) {
          let resultStr = JSON.stringify(call.result);
          if (call.toolName === 'save_deployment_secret') {
            resultStr = '{"message": "Secret securely saved and redacted from history"}';
          } else if (resultStr && resultStr.length > 1000) {
            resultStr = resultStr.substring(0, 1000) + '... [Truncated for brevity]';
          }
          await this.prisma.message.create({
            data: {
              deploymentId,
              sender: MessageSender.SYSTEM,
              content: `[System] Tool '${call.toolName}' executed.\nResult: ${resultStr}`,
            }
          });
        }
      }

      const aiMessage = await this.prisma.message.create({
        data: {
          deploymentId,
          sender: MessageSender.AI,
          content: aiResult.response,
        },
        include: { attachments: true },
      });
      return { userMessage, aiMessage };
    } else {
      const aiMessage = await this.prisma.message.create({
        data: {
          deploymentId,
          sender: MessageSender.SYSTEM,
          content: "Sorry, I am currently unavailable. Please check the OpenRouter API Key.",
        },
        include: { attachments: true },
      });
      return { userMessage, aiMessage };
    }
  }
}
