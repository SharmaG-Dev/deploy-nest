# Chapter 04: Redis & BullMQ Distributed Background Queues

## 1. Component Overview

The application utilizes **Redis 7** as an in-memory datastore and **BullMQ v6** as the asynchronous job queue management system.

### Why Background Queues?
Heavy CPU-bound and I/O-bound operations must never block the main NestJS HTTP thread:
1. Downloading and decompressing multi-megabyte ZIP archives.
2. Generating high-dimensional vector embeddings for hundreds of code chunks.
3. Querying LLM models (which can take 5–15 seconds).
4. Running `npm install`, `composer install`, or `pip install` inside Docker containers.

---

## 2. Queue Topology & Processors

```
 ┌──────────────────────────────────────────────────────────────────────────┐
 │                            BULLMQ PRODUCERS                              │
 └───────────────────────┬──────────────────────────┬───────────────────────┘
                         │                          │
                         ▼                          ▼
               ┌───────────────────┐      ┌───────────────────┐
               │  INGESTION QUEUE  │      │ DEPLOYMENT QUEUE  │
               │   ('ingestion')   │      │   ('deployment')  │
               └─────────┬─────────┘      └─────────┬─────────┘
                         │                          │
                         ▼                          ▼
               ┌───────────────────┐      ┌───────────────────┐
               │ IngestionProcessor│      │DeploymentProcessor│
               │    WorkerHost     │      │    WorkerHost     │
               └───────────────────┘      └───────────────────┘
```

---

## 3. Queue 1: `ingestion` Queue

### File Location: [`src/ingestion/ingestion.processor.ts`](file:///c:/Abhishek/deploy-nest/src/ingestion/ingestion.processor.ts)

### Job Data: `IngestProjectPayload`
* `deploymentId`: UUID of the deployment.
* `s3Url`: S3 path to the uploaded project ZIP.

### Lifecycle & Step-by-Step Flow:
1. **Status Update**: Updates deployment to `EXTRACTING` and `IngestionStatus.EXTRACTING`.
2. **Decompression**: Downloads and extracts ZIP to local scratch directory via `ProjectParserService`.
3. **Directory Traversal**: Generates a recursive file tree and reads content of all code files.
4. **Vector Chunking**: Breaks code files into 1000-character chunks with `RecursiveCharacterTextSplitter`.
5. **ChromaDB Indexing**: Generates embeddings and stores them in Chroma collection `deployment_<id>`.
6. **AI Analysis**: Passes project file structure and critical configuration files (`package.json`, `Dockerfile`, etc.) to `AiService.extractManifest()`.
7. **Container Creation**: Calls `DockerService.createWorkspaceContainer()` with detected ports.
8. **Workspace Hydration**: `DeploymentPipelineService.hydrateWorkspace()` streams files directly into `/workspace` inside the container.
9. **Status Update**: Transitions deployment status to `CONFIGURED` (ready for AI or user start).

---

## 4. Queue 2: `deployment` Queue

### File Location: [`src/deployments/deployment.processor.ts`](file:///c:/Abhishek/deploy-nest/src/deployments/deployment.processor.ts)

### Supported Jobs:
1. **`START_APP`**:
   - Updates status to `BUILDING`.
   - Injects environment secrets into `/workspace/.env`.
   - Executes `universalStrategy.installDependencies()`.
   - Executes `universalStrategy.buildApplication()`.
   - Updates status to `STARTING`.
   - Executes `universalStrategy.startApplication()` (foreground command detached via `nohup`).
   - Updates status to `RUNNING` and records `startedAt`.
   - Sends success notification message to the AI chat.

2. **`STOP_APP`**:
   - Updates status to `STOPPING`.
   - Executes `pkill -f "node|npm|pnpm|yarn|bun"` inside the container.
   - Updates status to `STOPPED` and records `stoppedAt`.

3. **`RESTART_APP`**:
   - Queues `STOP_APP` immediately followed by `START_APP` with a 3-second delay.

---

## 5. Failure Handling & Chat Feedback

When a job fails (e.g. build failure or syntax error), the `DeploymentProcessor`:
1. Transitions the deployment status to `FAILED`.
2. Captures stdout/stderr from the failed command.
3. Automatically inserts an AI message into the chat database:
   ```typescript
   await this.prisma.message.create({
     data: {
       deploymentId,
       sender: MessageSender.AI,
       content: `Oops, the deployment failed! ❌\n\nHere is the error log:\n\`\`\`\n${error.message}\n\`\`\`\n\nPlease check these logs, fix the issue in your code, and let me know when you're ready to try again!`
     }
   });
   ```
4. Emits real-time error logs over WebSockets to the frontend.
