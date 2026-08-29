# 📚 Production-Ready Universal AI Cloud Platform — Master Documentation

Welcome to the comprehensive, storybook-style technical documentation for the **AI-Driven Universal Cloud Deployment Platform**.

This documentation details every module, service, third-party integration, background worker, security validator, and architectural pattern used across the codebase.

---

## 📑 Chapters & Navigation

| Chapter | Title | Focus Area |
| :--- | :--- | :--- |
| **[Chapter 01](./01-architecture-overview.md)** | **System Architecture & Topology** | High-level system diagram, end-to-end request flow, component interactions |
| **[Chapter 02](./02-docker-orchestration-and-traefik.md)** | **Docker Engine & Traefik Routing** | Container lifecycle, resource limits, bridge networking, Traefik zero-config routing |
| **[Chapter 03](./03-postgresql-and-prisma.md)** | **PostgreSQL & Prisma ORM v7** | Schema design, models, migrations, relationships, connection management |
| **[Chapter 04](./04-redis-and-bullmq-queues.md)** | **Redis & BullMQ Background Workers** | Asynchronous task processing, Ingestion & Deployment queue lifecycles |
| **[Chapter 05](./05-code-ingestion-and-chromadb-rag.md)** | **Code Ingestion & ChromaDB RAG** | ZIP parsing, AST file traversal, LangChain chunking, semantic code embeddings |
| **[Chapter 06](./06-ai-engine-and-dynamic-tools.md)** | **AI Engine & Dynamic Tool Registry** | LLM integration, OpenAI structured outputs, Zod Manifest, Tool Execution Engine |
| **[Chapter 07](./07-universal-deployment-strategy-and-security.md)** | **Universal Strategy & Security Validator** | Safe multi-runtime deployment execution, command whitelist, anti-injection policies |
| **[Chapter 08](./08-websockets-and-interactive-terminal.md)** | **WebSockets & Interactive Terminal** | Real-time log broadcasting, xterm.js client, bidirectional Docker TTY streaming |
| **[Chapter 09](./09-auth-users-and-crypto-security.md)** | **Auth, Identity & Cryptography** | JWT dual-token flow, AES-256 encryption at rest, guards, user management |
| **[Chapter 10](./10-environment-variables-and-configuration.md)** | **Environment Configuration & S3/MinIO** | Master `.env` reference, MinIO blob storage, pre-signed download URLs |
| **[Chapter 11](./11-production-deployment-and-scaling.md)** | **Production Hardening & Scaling Roadmap** | Rootless Docker, Wildcard SSL/ACME, pre-built base images, enterprise scaling |

---

## 🛠️ Technology Stack at a Glance

* **Backend Framework**: [NestJS v11](https://nestjs.com/) (TypeScript)
* **Container Runtime**: [Docker Engine](https://www.docker.com/) via [Dockerode](https://github.com/apocas/dockerode)
* **Dynamic Edge Routing**: [Traefik v2.11](https://traefik.io/traefik/)
* **Database & ORM**: [PostgreSQL 15](https://www.postgresql.org/) + [Prisma ORM v7](https://www.prisma.io/)
* **Queue & Cache**: [Redis 7](https://redis.io/) + [BullMQ v6](https://bullmq.io/)
* **Vector Database & RAG**: [ChromaDB](https://www.trychroma.com/) + [LangChain](https://js.langchain.com/)
* **Object Storage**: [MinIO](https://min.io/) / AWS S3 SDK v3
* **AI & LLM Integration**: [OpenRouter / OpenAI](https://openrouter.ai/) (GPT-4o, Gemini 2.5)
* **Real-time WebSockets**: [Socket.IO v4](https://socket.io/) + [xterm.js](https://xtermjs.org/)
* **Frontend UI**: [EJS](https://ejs.co/) + [TailwindCSS v4](https://tailwindcss.com/)
