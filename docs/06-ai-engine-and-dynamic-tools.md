# Chapter 06: AI Engine & Dynamic Tool Registry

## 1. Overview

The AI layer powers two key workflows:
1. **Automated Project Discovery**: Automatically inspects project files and generates a validated `ProjectManifest` using OpenAI Structured Outputs.
2. **Pair-Programming & Agentic Execution**: Interacts with users via live chat and executes backend actions through a strictly controlled **Dynamic Tool Registry**.

---

## 2. Manifest Schema & OpenAI Structured Outputs

### File Location: [`src/deployments/manifest/manifest.schema.ts`](file:///c:/Abhishek/deploy-nest/src/deployments/manifest/manifest.schema.ts)

OpenAI's strict Structured Outputs mode requires all schema fields to be required or explicitly `.nullable()` (no `.optional()` or `.default()`):

```typescript
export const ManifestSchema = z.object({
  project: z.object({
    name: z.string().describe("Name of the project"),
    language: z.string().describe("Primary programming language (TypeScript, Python, PHP, etc.)"),
    runtime: SupportedRuntimes.describe("Runtime environment required")
  }),
  packageManager: z.string().nullable().describe("Package manager (npm, pnpm, pip, composer, etc.)"),
  build: z.object({
    install: z.object({
      command: z.string(),
      args: z.array(z.string()),
    }).nullable().describe("Install dependencies command. e.g. command: 'npm', args: ['ci']"),
    build: z.object({
      command: z.string(),
      args: z.array(z.string()),
    }).nullable().describe("Build command. e.g. command: 'npm', args: ['run', 'build']"),
    start: z.object({
      command: z.string(),
      args: z.array(z.string()),
    }).describe("Foreground start command. e.g. command: 'node', args: ['dist/main.js']")
  }),
  ports: z.array(
    z.object({
      port: z.number().describe("Internal port number application listens on (e.g., 3000)"),
      protocol: z.enum(["HTTP", "TCP"]).describe("Protocol used")
    })
  ).describe("Ports exposed by application"),
  env: z.array(
    z.object({
      key: z.string().describe("Environment variable name"),
      description: z.string().describe("Explanation of what this variable does"),
      required: z.boolean().describe("Whether deployment fails without it"),
      defaultValue: z.string().nullable().describe("Default fallback value")
    })
  ).describe("Environment variables required by project")
});
```

---

## 3. Dynamic Tool Registry Engine

### File Location: [`src/ai-tools/ai-tool.registry.ts`](file:///c:/Abhishek/deploy-nest/src/ai-tools/ai-tool.registry.ts)

The Tool Registry manages all tools that the AI can call. It automatically formats their schemas for LangChain and handles secure execution.

```typescript
@Injectable()
export class AiToolRegistry {
  private tools = new Map<string, AiTool>();

  registerTool(tool: AiTool) {
    this.tools.set(tool.name, tool);
  }

  getLangChainTools(context: AiToolContext): StructuredTool[] {
    return Array.from(this.tools.values()).map(tool => {
      const def = tool.getDefinition();
      return tool(async (input: any) => {
        const result = await tool.execute(input, context);
        return JSON.stringify(result);
      }, {
        name: def.name,
        description: def.description,
        schema: def.inputSchema,
      });
    });
  }
}
```

---

## 4. Master List of Registered AI Tools

| Tool Name | Class & Location | Function |
| :--- | :--- | :--- |
| `start_deployment` | [`StartDeploymentTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/deployment/start-deployment.tool.ts) | Queues `START_APP` job in BullMQ queue to start the server. |
| `stop_deployment` | [`StopDeploymentTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/deployment/stop-deployment.tool.ts) | Queues `STOP_APP` job to stop all runtime processes in container. |
| `restart_deployment`| [`RestartDeploymentTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/deployment/restart-deployment.tool.ts) | Executes sequential Stop -> Start sequence. |
| `get_deployment_status`| [`GetDeploymentStatusTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/deployment/get-deployment-status.tool.ts) | Checks database status, container health, and assigned ports. |
| `get_deployment_logs` | [`GetDeploymentLogsTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/deployment/get-deployment-logs.tool.ts) | Fetches the last 50 execution logs from PostgreSQL. |
| `view_file` | [`ViewFileTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/deployment/view-file.tool.ts) | Reads a specific file inside `/workspace` via container exec. |
| `search_web` | [`SearchWebTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/research/search-web.tool.ts) | Conducts live web searches for framework deployment recipes. |
| `execute_terminal_command` | [`ExecuteTerminalCommandTool`](file:///c:/Abhishek/deploy-nest/src/ai-tools/terminal/execute-terminal-command.tool.ts) | Runs safe diagnostic commands inside the container. |

---

## 5. Live Chat Service: `ChatService`

### File Location: [`src/chat/chat.service.ts`](file:///c:/Abhishek/deploy-nest/src/chat/chat.service.ts)

When a user submits a message:
1. Stores the message in the database.
2. Ingests any attached image/file into S3 and saves as an `Attachment`.
3. Performs ChromaDB vector search to fetch the top 5 relevant code chunks.
4. Binds all dynamic tools to the LangChain `ChatOpenAI` instance.
5. Executes the model with tool invocation capabilities.
6. Automatically executes any requested tools and returns the final AI response.
7. Emits real-time messages to the client over WebSockets.
