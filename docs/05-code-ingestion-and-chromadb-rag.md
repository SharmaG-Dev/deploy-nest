# Chapter 05: Code Ingestion & ChromaDB Vector RAG

## 1. Overview

The Code Ingestion and Retrieval-Augmented Generation (RAG) subsystem transforms raw source code into structured vector embeddings. This allows the AI pair programmer to answer developer questions, diagnose build errors, and inspect specific files with semantic understanding.

---

## 2. Ingestion Pipeline Breakdown

```
 ┌────────────────┐
 │ S3 Project ZIP │
 └───────┬────────┘
         │
         ▼
 ┌────────────────────────────────────────────────────────┐
 │ ProjectParserService.downloadAndExtract()             │
 │ - Downloads from S3 presigned URL                      │
 │ - Extracts ZIP into local scratch directory            │
 └───────────────────────┬────────────────────────────────┘
                         │
                         ▼
 ┌────────────────────────────────────────────────────────┐
 │ ProjectParserService.parseDirectory()                  │
 │ - Filters out ignored files (.git, node_modules, dist) │
 │ - Generates full project tree                          │
 │ - Reads all code files into memory                     │
 └───────────────────────┬────────────────────────────────┘
                         │
                         ▼
 ┌────────────────────────────────────────────────────────┐
 │ VectorDbService.chunkCode()                            │
 │ - RecursiveCharacterTextSplitter (1000 char, 200 ovlp) │
 │ - Appends file metadata (path, chunk index)            │
 └───────────────────────┬────────────────────────────────┘
                         │
                         ▼
 ┌────────────────────────────────────────────────────────┐
 │ VectorDbService.storeEmbeddings()                      │
 │ - Inserts vectors into ChromaDB collection             │
 │   (`deployment_<id>`)                                  │
 └────────────────────────────────────────────────────────┘
```

---

## 3. Deep Code Breakdown

### 1. Project Parser: [`src/ingestion/project-parser.service.ts`](file:///c:/Abhishek/deploy-nest/src/ingestion/project-parser.service.ts)

Filters out heavy, non-source directories using an ignore set:
```typescript
private readonly IGNORED_DIRS = new Set([
  'node_modules', '.git', '.next', 'dist', 'build', 'vendor',
  '.idea', '.vscode', '__pycache__', '.pytest_cache', 'target'
]);

private readonly IGNORED_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'composer.lock',
  '.DS_Store', 'Thumbs.db'
]);
```

### 2. Vector DB Service: [`src/ingestion/vector-db.service.ts`](file:///c:/Abhishek/deploy-nest/src/ingestion/vector-db.service.ts)

#### Chunking Strategy:
Uses LangChain's `RecursiveCharacterTextSplitter` configured for code:
```typescript
async chunkCode(content: string, filePath: string): Promise<DocumentChunk[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });

  const docs = await splitter.createDocuments([content]);
  return docs.map((doc, index) => ({
    id: `${filePath}#chunk-${index}`,
    content: doc.pageContent,
    metadata: {
      filePath,
      chunkIndex: index,
      totalChunks: docs.length,
    },
  }));
}
```

#### Storing & Querying Embeddings:
```typescript
async storeEmbeddings(chunks: DocumentChunk[], deploymentId: string): Promise<void> {
  const collectionName = `deployment_${deploymentId.replace(/-/g, '_')}`;
  const collection = await this.client.getOrCreateCollection({ name: collectionName });

  const ids = chunks.map(c => c.id);
  const documents = chunks.map(c => c.content);
  const metadatas = chunks.map(c => c.metadata);

  await collection.add({ ids, documents, metadatas });
}

async searchCode(query: string, deploymentId: string, limit = 5): Promise<DocumentChunk[]> {
  const collectionName = `deployment_${deploymentId.replace(/-/g, '_')}`;
  const collection = await this.client.getOrCreateCollection({ name: collectionName });

  const results = await collection.query({
    queryTexts: [query],
    nResults: limit,
  });

  // Maps and returns relevant code chunks
  return this.formatResults(results);
}
```

---

## 4. How the AI Uses RAG During Live Chat

When a user chats with the AI in `ChatService`:
1. `ChatService` extracts the user query.
2. `VectorDbService.searchCode(userMessage, deploymentId)` runs semantic vector similarity against the ChromaDB collection.
3. The top 5 relevant code chunks are retrieved and injected into the LLM system prompt under `[Relevant Project Code Context]`.
4. The AI answers with full context of the user's specific codebase.
