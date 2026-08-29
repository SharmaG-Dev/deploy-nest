# Chapter 01: System Architecture & Topology

## 1. Executive Summary

This platform is a **Self-Healing, AI-Driven Universal Cloud Deployment Platform** built on top of NestJS, Docker, Traefik, PostgreSQL, Redis, BullMQ, ChromaDB, and LangChain.

It bridges the gap between raw cloud infrastructure and developer intent:
1. Developers upload any codebase (ZIP archive or repository link).
2. The platform ingests, chunks, and semantically indexes the code into a Vector Database (ChromaDB).
3. An AI Reasoning Engine analyzes the project structure and generates a strict, secure `ProjectManifest`.
4. A dedicated Linux container is provisioned with strict CPU/RAM/PID resource quotas.
5. Traefik automatically discovers the container and exposes it on a custom subdomain (`http://<subdomain>.localhost`).
6. A pair-programming AI assistant provides live terminal debugging, log analysis, and lifecycle controls.

---

## 2. Global Architecture Diagram

```
                                  ┌─────────────────────────────────────────┐
                                  │             CLIENT BROWSER              │
                                  │   (Dashboard, Live Chat, SSH Terminal)  │
                                  └───────────────┬──────────────────▲──────┘
                                                  │ HTTP / Multer    │ WebSockets (Socket.IO)
                                                  ▼                  │
                        ┌────────────────────────────────────────────┴─────┐
                        │              NESTJS MAIN APPLICATION             │
                        │                                                  │
                        │  Controllers ──▶ Services ──▶ BullMQ Producers   │
                        │  WebSockets Gateway ──▶ Dockerode TTY Stream     │
                        └───────┬──────────────┬──────────────┬────────────┘
                                │              │              │
             ┌──────────────────┴───┐   ┌──────┴──────┐  ┌────┴──────┐
             │  MinIO / AWS S3      │   │  PostgreSQL │  │   Redis   │
             │  (Raw ZIP Archives)  │   │  (Prisma v7)│  │  (BullMQ) │
             └──────────────────────┘   └─────────────┘  └─────┬─────┘
                                                               │
                                ┌──────────────────────────────┴──────────────┐
                                │             BULLMQ ASYNC WORKERS            │
                                │                                             │
                                │  1. IngestionProcessor (RAG & Manifest)     │
                                │  2. DeploymentProcessor (Container Engine)  │
                                └──────────────────────┬──────────────────────┘
                                                       │ Dockerode API
                                                       ▼
        ┌─────────────────────────────────────────────────────────────────────────────┐
        │                      DOCKER ENGINE / RUNTIME ISOLATION                      │
        │                                                                             │
        │  ┌─────────────────────────┐           ┌─────────────────────────────────┐  │
        │  │   TRAEFIK PROXY (:80)   │──────────▶│ DEPLOYMENT WORKSPACE CONTAINER  │  │
        │  │ (Dynamic Subdomain Host │           │ (ubuntu:24.04, Node, Python,    │  │
        │  │  Routing via Labels)    │           │  PHP, isolated /workspace)      │  │
        │  └─────────────────────────┘           └─────────────────────────────────┘  │
        │                                                                             │
        │                      Docker Bridge: `deploy_nest_net`                       │
        └─────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. End-to-End Request Lifecycle

### Phase 1: Project Upload & Ingestion Initiation
1. **User Action**: The developer uploads a ZIP archive (e.g. Next.js, FastAPI, Laravel, Express) via the `/projects` dashboard.
2. **File Persistence**: `ProjectsController` passes the multipart file to `S3Service.uploadFile()`, which saves it in the `lets-deploy` S3/MinIO bucket.
3. **Database Record**: Prisma inserts a new `Project` record and a corresponding `Deployment` record with status `PENDING`.
4. **Queue Dispatch**: `IngestionService` enqueues a job into the BullMQ `ingestion` queue (`INGEST_PROJECT`).

### Phase 2: Code Analysis, AST Traversal & ChromaDB Indexing
1. **Worker Consumption**: `IngestionProcessor` picks up the job.
2. **Extraction**: `ProjectParserService` downloads the ZIP from S3 and extracts it to a local scratch directory.
3. **Directory Tree Parsing**: Recursively analyzes the file tree, ignoring heavy/unnecessary folders (`node_modules`, `.git`, `dist`, `vendor`).
4. **Vector Chunking**: `VectorDbService` uses `RecursiveCharacterTextSplitter` to slice all source files into 1000-char chunks and stores embeddings in ChromaDB.
5. **AI Manifest Generation**: `AiService` submits the project tree + key configuration files (`package.json`, `composer.json`, `requirements.txt`, etc.) to the LLM.
6. **Structured Output**: OpenAI returns a strict, type-safe `ProjectManifest` detailing language, runtime, install command, build command, start command, and exposed ports.
7. **Container Provisioning**: `DockerService` creates an isolated `ubuntu:24.04` container attached to the `deploy_nest_net` network with dynamic Traefik routing labels.
8. **Workspace Hydration**: `DeploymentPipelineService` downloads the project directly into `/workspace` inside the container.
9. **Status Transition**: Deployment status transitions to `CONFIGURED`.

### Phase 3: Deployment Execution & Container Startup
1. **Trigger**: User clicks "Deploy" or instructs the AI in chat ("deploy my project").
2. **Queue Dispatch**: `DeploymentsService` queues a `START_APP` job in the BullMQ `deployment` queue.
3. **Security Validation**: `ManifestSecurityValidator` inspects the manifest to ensure no dangerous shell commands (`sudo`, `rm`, `mkfs`, `curl`, `wget`) or shell operators (`;`, `|`, `&`, `$()`) exist.
4. **Universal Strategy Execution**:
   - Executes `manifest.build.install` (e.g. `npm install` or `pip install -r requirements.txt`).
   - Executes `manifest.build.build` (e.g. `npm run build`).
   - Executes `manifest.build.start` in background via `nohup` redirecting output to `/workspace/app.log`.
5. **Port Binding & Health Checks**: Reads the listening port and verifies container status.
6. **Status Transition**: Deployment status transitions to `RUNNING`.
7. **Live URL Ready**: Traefik automatically routes `http://<deploymentId>.localhost` to the container port.

---

## 4. Architectural Rules & Design Principles

1. **Decoupled Planning vs Execution**:
   * **The AI decides WHAT the project needs** (manifest discovery).
   * **The Backend decides WHAT is allowed to execute** (security validator & spawn-style execution).
2. **Zero Shell Injection Risk**: Commands are strictly passed as array tokens (`['npm', 'run', 'build']`) directly to Docker exec rather than evaluated in raw shell strings.
3. **Multi-Tenant Runtime Isolation**: Every deployment runs in its own container with independent filesystems, memory caps, and process limits.
4. **Observable by Default**: Every command, log line, and container event is emitted in real time over WebSockets to the client UI.
