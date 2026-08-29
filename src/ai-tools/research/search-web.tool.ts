import { Injectable, Logger } from '@nestjs/common';
import { AiTool } from '../ai-tool.interface';
import { AiToolContext, AiToolDefinition, AiToolResult } from '../ai-tool.types';

@Injectable()
export class SearchWebTool implements AiTool {
  name = 'search_web';
  private readonly logger = new Logger(SearchWebTool.name);

  getDefinition(): AiToolDefinition {
    return {
      name: this.name,
      description: 'Search the web for official documentation or deployment guides when the project runtime/framework is unfamiliar.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'The search query (e.g. "how to deploy laravel on ubuntu", "flask production deployment docker").'
          }
        },
        required: ['query']
      }
    };
  }

  async execute(input: any, context: AiToolContext): Promise<AiToolResult> {
    const { query } = input;
    
    if (!query) {
      return { success: false, error: { code: 'INVALID_QUERY', message: 'Query is required.' } };
    }

    this.logger.log(`AI is searching the web for: ${query}`);

    // For MVP, we will try to use the free DuckDuckGo HTML search if no API key is present.
    // Or we can just mock a response advising the AI to assume standard linux commands.
    // Let's do a simple DuckDuckGo HTML scrape (lite version).
    
    try {
      const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`);
      const text = await response.text();
      
      // Extremely basic regex to extract result snippets from DDG HTML
      const results: { title: string; snippet: string; }[] = [];
      const regex = /<a class="result__snippet[^>]*>([\s\S]*?)<\/a>/g;
      const titleRegex = /<h2 class="result__title">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h2>/g;
      
      let match;
      let titleMatch;
      
      while ((match = regex.exec(text)) !== null && results.length < 5) {
        titleMatch = titleRegex.exec(text);
        const snippet = match[1].replace(/<[^>]*>?/gm, '').trim();
        const title = titleMatch ? titleMatch[1].replace(/<[^>]*>?/gm, '').trim() : 'Search Result';
        results.push({ title, snippet });
      }

      if (results.length === 0) {
        return {
          success: true,
          data: {
            message: "No web results found. Please rely on standard Linux/Docker knowledge or official framework norms.",
            results: []
          }
        };
      }

      return {
        success: true,
        data: {
          message: "Web search results retrieved successfully. Prioritize official documentation.",
          results
        }
      };
    } catch (error) {
      this.logger.error(`Web search failed: ${error.message}`);
      return {
        success: false,
        error: {
          code: 'SEARCH_FAILED',
          message: 'Failed to search the web. Please rely on your internal knowledge.'
        }
      };
    }
  }
}
