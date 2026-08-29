# Chapter 03: PostgreSQL & Prisma ORM v7

## 1. Database Architecture & Engine Overview

The relational data tier uses **PostgreSQL 15** managed through **Prisma ORM v7** with the `@prisma/adapter-pg` driver adapter.

### Why Prisma v7?
* Type-safe database queries with zero runtime type bugs.
* Declarative database migrations.
* Native connection pooling with Node-Postgres (`pg`).
* First-class support for complex JSON structures (`ProjectManifest`).

---

## 2. Entity-Relationship Model (ERD)

```
 ┌──────────────────────┐         1:N         ┌──────────────────────┐
 │        users         │────────────────────▶│       projects       │
 │──────────────────────│                     │──────────────────────│
 │ id (UUID, PK)        │                     │ id (UUID, PK)        │
 │ email (Unique)       │                     │ name                 │
 │ password (Hash)      │                     │ repositoryUrl        │
 │ encryptedRefreshToken│                     │ projectUrl (S3 link) │
 │ createdAt            │                     │ userId (FK -> users) │
 └──────────┬───────────┘                     └──────────┬───────────┘
            │                                            │
            │ 1:N                                        │ 1:N
            ▼                                            ▼
 ┌───────────────────────────────────────────────────────────────────┐
 │                            deployments                            │
 │───────────────────────────────────────────────────────────────────│
 │ id (UUID, PK)                                                     │
 │ projectId (FK -> projects)                                        │
 │ userId (FK -> users)                                              │
 │ status (Enum: PENDING, CONFIGURED, RUNNING, FAILED, etc.)         │
 │ ingestionStatus (Enum: PENDING, EXTRACTING, INDEXING, READY)      │
 │ projectManifest (JSON - Language, commands, ports)                │
 │ containerId, containerName                                        │
 │ port, deployedUrl, startedAt, stoppedAt                           │
 └───────┬───────────────────────────────┬───────────────────────────┘
         │ 1:N                           │ 1:N
         ▼                               ▼
 ┌──────────────────────┐        ┌──────────────────────┐
 │   deployment_logs    │        │       messages       │
 │──────────────────────│        │──────────────────────│
 │ id (PK)              │        │ id (UUID, PK)        │
 │ deploymentId (FK)    │        │ deploymentId (FK)    │
 │ message (Text)       │        │ sender (USER/AI/SYS) │
 │ timestamp (Indexed)  │        │ content (Text)       │
 └──────────────────────┘        └──────────┬───────────┘
                                            │ 1:N
                                            ▼
                                 ┌──────────────────────┐
                                 │     attachments      │
                                 │──────────────────────│
                                 │ id (UUID, PK)        │
                                 │ messageId (FK)       │
                                 │ fileUrl, fileName    │
                                 └──────────────────────┘
```

---

## 3. Schema Models & Enum Definitions

### File Location: [`prisma/schema.prisma`](file:///c:/Abhishek/deploy-nest/prisma/schema.prisma)

### 1. `DeploymentStatus` Enum
Defines the state-machine transitions of a deployment:
* `PENDING`: Initial state upon upload.
* `UPLOADING` / `EXTRACTING` / `ANALYZING`: Ingestion and AST indexing.
* `CONFIGURATION_REQUIRED`: Missing required environment variables.
* `CONFIGURED`: Analysis complete, container provisioned, ready to start.
* `BUILDING` / `STARTING`: Running install, build, and foreground commands.
* `RUNNING`: Application server actively running and bound to port.
* `STOPPING` / `STOPPED`: Container execution halted.
* `FAILED`: Build, install, or runtime error occurred.

### 2. `DeploymentSecret` Model
Stores encrypted environment variables per deployment:
```prisma
model DeploymentSecret {
  id           String     @id @default(uuid())
  deploymentId String
  deployment   Deployment @relation(fields: [deploymentId], references: [id], onDelete: Cascade)
  key          String
  value        String
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  @@unique([deploymentId, key])
  @@map("deployment_secrets")
}
```

### 3. `DeploymentLog` Model
Stores timestamped execution logs for real-time and historical display:
```prisma
model DeploymentLog {
  id           String     @id
  deploymentId String
  message      String
  timestamp    DateTime

  deployment   Deployment @relation(fields: [deploymentId], references: [id], onDelete: Cascade)

  @@index([deploymentId, timestamp])
  @@map("deployment_logs")
}
```

---

## 4. Prisma Service Integration

### File Location: [`src/prisma/prisma.service.ts`](file:///c:/Abhishek/deploy-nest/src/prisma/prisma.service.ts)

```typescript
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

---

## 5. Migrations & Database Reset

* **Apply Migrations**: `pnpm prisma migrate dev`
* **Generate Client**: `pnpm prisma generate`
* **Open Prisma Studio**: `pnpm prisma studio`
* **Reset Database (Dev Only)**: `node reset.js` (cleans S3, Chroma, Redis, Postgres, and Docker containers).
