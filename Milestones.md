# Project Milestones: Autonomous AI Deployment Assistant

This document outlines the milestones for building a fully production-ready AI-powered deployment platform where users provide their code, and an AI agent handles the deployment via conversational chat, asking for requirements and executing deployment tasks.

## 🏁 Phase 0: Foundation (Completed)
The core architecture and infrastructure are already set up.
- [x] **Backend Framework**: NestJS boilerplate initialized.
- [x] **Database & ORM**: Prisma with PostgreSQL configured. Core models created (`User`, `Project`, `Deployment`, `Message`, `Attachment`).
- [x] **Background Jobs**: BullMQ integrated for handling heavy asynchronous tasks (downloading, extracting, indexing).
- [x] **AI & Vector DB**: ChromaDB and LangChain set up for code ingestion and RAG capabilities.
- [x] **Container Management**: Dockerode integration for programmatic Docker container creation and management.
- [x] **Real-time Communication**: WebSockets (Socket.io) configured for real-time chat and deployment status updates.

---

## 🚀 Milestone 1: AI Code Analysis & Requirements Gathering (Completed)
*Goal: The system can ingest code, let AI analyze it, and ask the user for missing deployment requirements (like `.env` variables) via chat.*

- [x] **Repository Download & Extraction Flow**: Implement the BullMQ processor to download a user's GitHub repo or zip file and extract it to a temporary workspace.
- [x] **Code Ingestion & Indexing**: Use LangChain to parse the extracted code, split it into chunks, and store embeddings in ChromaDB.
- [x] **AI Project Analyzer Tool**: Build an AI prompt/agent that reads the ingested code (or `package.json`/`Dockerfile`) to determine the tech stack and identify required environment variables or open ports.
- [x] **Proactive AI Chat Trigger**: If the AI detects missing configuration (e.g., requires `DATABASE_URL`), it automatically sends a message to the user in the deployment chat asking for the values.

---

## 🛠️ Milestone 2: Conversational Deployment Control (Current Phase)
*Goal: The user can provide requirements in chat, and the AI agent can trigger actual Docker deployments and manage them.*

- [ ] **Contextual AI Chat Agent**: Integrate LangChain agent that maintains chat history and understands when the user has provided the requested requirements.
- [ ] **Deployment Action Tools**: Create callable tools for the AI agent:
  - `start_deployment`: Triggers Dockerode to build/run the container with the gathered env vars.
  - `stop_deployment`: Stops a running container.
  - `restart_deployment`: Restarts the container.
- [ ] **Real-time Log Streaming**: Stream Docker build and runtime logs back to the user via WebSockets so they can see progress.
- [ ] **Status Synchronization**: Ensure database `DeploymentStatus` (STARTING, READY, FAILED) stays in sync with actual Docker states and reflects in the UI.

---

## 🧠 Milestone 3: Advanced AI Debugging & Maintenance
*Goal: The AI becomes a true assistant, helping the user debug failed deployments and manage updates.*

- [ ] **AI Error Analysis**: If a Docker deployment fails or crashes, pipe the error logs to the AI agent. The AI should automatically explain the error to the user in the chat and suggest fixes.
- [ ] **Interactive File Editing / Config Updates**: Allow the user to ask the AI to change configuration (e.g., "Change the port to 8080") and have the AI update the project manifest and redeploy.
- [ ] **Redeploy on Demand**: Allow the user to say "Pull latest changes from main and redeploy", triggering the whole pipeline again smoothly.

---

## 🛡️ Milestone 4: Production Readiness & Security
*Goal: Make the platform secure, scalable, and ready for public users.*

- [ ] **Authentication & Security**: Complete JWT-based auth flow, ensuring users can only access their own projects and chat sessions.
- [ ] **Docker Resource Limits**: Enforce CPU and Memory limits on user containers via Dockerode so one user's app doesn't crash the host server.
- [ ] **Secrets Management**: Securely encrypt and store the environment variables provided by the user; never expose them in plain text in the database or chat logs.
- [ ] **Rate Limiting & Cost Control**: Implement rate limiting for AI chat to control OpenAI API costs.
- [ ] **CI/CD Webhooks**: Allow GitHub webhook integration so pushing to a branch automatically triggers the AI deployment flow.
