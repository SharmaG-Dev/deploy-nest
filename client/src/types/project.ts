export interface NestedDeployment {
  id: string;
  status: string;
  deployedUrl?: string | null;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  repositoryUrl: string;
  branch: string;
  projectUrl?: string | null;
  liveUrl?: string | null;
  isDeployed: boolean;
  userId: string;
  deployments?: NestedDeployment[];
  createdAt: string;
  updatedAt: string;
}
