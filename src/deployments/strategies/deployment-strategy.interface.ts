import { ProjectManifest } from '../manifest/manifest.schema';
import { DockerService } from '../../docker/docker.service';
import { DeploymentsService } from '../deployments.service';

export interface DeploymentContext {
  deploymentId: string;
  containerId: string;
  manifest: ProjectManifest;
  dockerService: DockerService;
  deploymentsService: DeploymentsService;
}

export interface DeploymentStrategy {
  installDependencies(context: DeploymentContext): Promise<void>;
  buildApplication(context: DeploymentContext): Promise<void>;
  startApplication(context: DeploymentContext): Promise<string>;
}
