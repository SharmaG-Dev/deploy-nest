# Chapter 10: Environment Configuration & Storage Setup

## 1. Master `.env` Configuration Reference

The platform centralizes all environment variables through [`src/config/env.config.ts`](file:///c:/Abhishek/deploy-nest/src/config/env.config.ts) and validates required keys at startup:

```typescript
const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};
```

---

## 2. Complete Key-by-Key Environment Dictionary

| Environment Key | Required | Default / Example Value | Detailed Description |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `4000` | HTTP port where the main NestJS server listens. |
| `DATABASE_URL` | **Yes** | `postgresql://postgres:postgres@localhost:5434/deploy_nest?schema=public` | PostgreSQL connection string with Prisma Pg adapter. |
| `REDIS_HOST` | No | `localhost` | Redis server hostname for BullMQ queue management. |
| `REDIS_PORT` | No | `6379` | Redis server port. |
| `CHROMA_PATH` | No | `http://localhost:8000` | Endpoint of the ChromaDB vector database instance. |
| `S3_ENDPOINT` | No | `http://localhost:9000` | S3 API endpoint (MinIO or AWS S3). |
| `S3_BUCKET` | No | `lets-deploy` | Primary bucket where project archives and attachments are stored. |
| `S3_REGION` | No | `us-east-1` | S3 bucket region. |
| `S3_ACCESS_KEY_ID` | **Yes** | `minioadmin` | S3 / MinIO access key ID. |
| `S3_SECRET_ACCESS_KEY`| **Yes** | `minioadmin` | S3 / MinIO secret access key. |
| `S3_FORCE_PATH_STYLE` | No | `true` | Required for MinIO path-style bucket routing (`http://endpoint/bucket/key`). |
| `JWT_ACCESS_SECRET` | **Yes** | `supersecretaccesstokenkey12345678` | Cryptographic secret for signing short-lived/long-lived access JWTs. |
| `JWT_REFRESH_SECRET` | **Yes** | `supersecretrefreshtokenkey12345678` | Cryptographic secret for signing refresh JWTs. |
| `ENCRYPTION_SECRET` | **Yes** | `01234567890123456789012345678901` | Exactly 32-character string used as the AES-256 encryption key. |
| `OPENROUTER_API_KEY` | No | `sk-or-v1-...` | API key for OpenRouter / OpenAI LLM queries and manifest discovery. |

---

## 3. MinIO / S3 Object Storage Service

### File Location: [`src/common/services/s3.service.ts`](file:///c:/Abhishek/deploy-nest/src/common/services/s3.service.ts)

### 1. Bucket Initialization
Ensures the bucket exists automatically on startup:
```typescript
async onModuleInit() {
  try {
    await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucketName }));
  } catch (error: any) {
    if (error.$metadata?.httpStatusCode === 404 || error.name === 'NotFound') {
      await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucketName }));
    }
  }
}
```

### 2. Pre-signed Download URLs
Generates secure, temporary URLs with 1-hour expiration so that Docker containers can hydrate files directly:
```typescript
async getPresignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: this.bucketName,
    Key: key,
  });
  return getSignedUrl(this.s3Client, command, { expiresIn });
}
```
