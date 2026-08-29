import { Injectable, Logger } from '@nestjs/common';
import { ChatOpenAI } from '@langchain/openai';
import { BaseMessage, HumanMessage, SystemMessage, AIMessage, ToolMessage } from '@langchain/core/messages';
import { chatModel } from '../config';
import { MessageSender } from '@prisma/client';
import { ChatMessage } from '../types';
import { AiToolRegistry } from '../ai-tools/ai-tool.registry';
import { AiToolContext } from '../ai-tools/ai-tool.types';
import { z } from 'zod';
import { ManifestSchema } from '../deployments/manifest/manifest.schema';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(private readonly registry: AiToolRegistry) {}

  async getChatResponse(
    messages: ChatMessage[], 
    systemPrompt?: string, 
    context?: AiToolContext
  ): Promise<{ response: string; toolCalls: { toolName: string; args: any; result: any }[] } | null> {
    const langChainMessages: BaseMessage[] = messages.map((msg) => {
      if (msg.sender === MessageSender.SYSTEM) return new SystemMessage(msg.content);
      if (msg.sender === MessageSender.AI) return new AIMessage(msg.content);
      return new HumanMessage(msg.content);
    });

    if (systemPrompt) {
      langChainMessages.unshift(new SystemMessage(systemPrompt));
    }

    const toolDefinitions = this.registry.getDefinitions();
    let modelWithTools = chatModel;
    
    if (toolDefinitions.length > 0 && context) {
      const formattedTools = toolDefinitions.map(def => ({
        type: 'function' as const,
        function: {
          name: def.name,
          description: def.description,
          parameters: def.inputSchema,
        }
      }));
      modelWithTools = chatModel.bindTools(formattedTools) as any;
    }

    try {
      let response = await modelWithTools.invoke(langChainMessages);
      
      let toolCallCount = 0;
      const MAX_TOOL_CALLS = 10;
      const executedToolCalls: { toolName: string; args: any; result: any }[] = [];

      while (response.tool_calls && response.tool_calls.length > 0 && toolCallCount < MAX_TOOL_CALLS) {
        toolCallCount++;
        langChainMessages.push(response);

        for (const toolCall of response.tool_calls) {
          const toolResult = await this.registry.execute(toolCall.name, toolCall.args, context!);
          
          executedToolCalls.push({
            toolName: toolCall.name,
            args: toolCall.args,
            result: toolResult.success ? toolResult.data : { error: toolResult.error }
          });

          const contentStr = toolResult.success 
            ? JSON.stringify(toolResult.data) 
            : JSON.stringify({ error: toolResult.error });

          langChainMessages.push(new ToolMessage({
            tool_call_id: toolCall.id!,
            content: contentStr,
          }));
        }

        response = await modelWithTools.invoke(langChainMessages);
      }

      return {
        response: response.content.toString(),
        toolCalls: executedToolCalls,
      };
    } catch (error) {
      this.logger.error('AI Error:', error);
      return null; 
    }
  }



  async analyzeProjectRequirements(tree: string, criticalFilesStr: string) {
    const modelWithStructuredOutput = chatModel.withStructuredOutput(ManifestSchema);
    
    const prompt = `Analyze this project structure and critical files. 
Return a strictly formatted JSON object matching the provided schema.

RULES:
1. Prioritize existing configuration (package.json, composer.json, requirements.txt, Dockerfile) over inventing commands.
2. If official build scripts exist (e.g. "build": "next build"), use them: command: "npm", args: ["run", "build"].
3. DO NOT use shell operators like |, >, &, ; in commands or args.
4. The start command MUST run in the foreground and bind to 0.0.0.0.

Project Tree:
${tree}

Critical Files:
${criticalFilesStr}
`;

    try {
      const response = await modelWithStructuredOutput.invoke([
        new SystemMessage("You are an expert deployment planner. Extract precise configuration metadata and deployment commands from the codebase."),
        new HumanMessage(prompt)
      ]);
      return response;
    } catch (e) {
      this.logger.error('Failed to analyze project requirements:', e);
      throw e;
    }
  }
}
