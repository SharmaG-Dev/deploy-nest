export type DeploymentStatus =
  | 'PENDING'
  | 'UPLOADING'
  | 'EXTRACTING'
  | 'ANALYZING'
  | 'CONFIGURATION_REQUIRED'
  | 'CONFIGURED'
  | 'DEPLOYING'
  | 'BUILDING'
  | 'STARTING'
  | 'HEALTH_CHECKING'
  | 'RUNNING'
  | 'STOPPING'
  | 'STOPPED'
  | 'FAILED';

export type IngestionStatus =
  | 'PENDING'
  | 'EXTRACTING'
  | 'INDEXING'
  | 'READY'
  | 'FAILED';

export type MessageSender = 'USER' | 'AI' | 'SYSTEM';

export interface Attachment {
  id: string;
  messageId: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  createdAt: string;
}

export interface Message {
  id: string;
  deploymentId: string;
  sender: MessageSender;
  content: string;
  createdAt: string;
  attachments?: Attachment[];
}

export interface DeploymentLog {
  id: string;
  deploymentId: string;
  message: string;
  timestamp: string;
}

export interface Deployment {
  id: string;
  projectId: string;
  userId: string;
  status: DeploymentStatus;
  logs?: string | null;
  commitHash?: string | null;
  createdAt: string;
  updatedAt: string;
  ingestionStatus: IngestionStatus;
  projectManifest?: any;
  containerId?: string | null;
  containerName?: string | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  stoppedAt?: string | null;
  port?: number | null;
  deployedUrl?: string | null;
}
