import { AiToolContext, AiToolDefinition, AiToolResult } from './ai-tool.types';

export interface AiTool {
  
  name: string;

  
  getDefinition(): AiToolDefinition;

  
  execute(input: any, context: AiToolContext): Promise<AiToolResult>;
}
