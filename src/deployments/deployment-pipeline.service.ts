import { Injectable, Logger } from '@nestjs/common';
import { DockerService } from '../docker/docker.service';
import { S3Service } from '../common/services/s3.service';
import { DeploymentsService } from './deployments.service';
import { DeploymentUrlService } from './deployment-url.service';
import { buildEnvString } from '../common/utils/env-parser.util';
import { detectPackageManagerCommand, getInstallCommand, getStartCommand } from '../common/utils/package-manager.util';

@Injectable()
export class DeploymentPipelineService {
  private readonly logger = new Logger(DeploymentPipelineService.name);

  constructor(
    private readonly dockerService: DockerService,
    private readonly s3Service: S3Service,
    private readonly deploymentsService: DeploymentsService,
    private readonly urlService: DeploymentUrlService,
  ) {}

  async hydrateWorkspace(deploymentId: string, containerId: string, projectUrl: string) {
    await this.deploymentsService.emitLog(deploymentId, `[System] Hydrating workspace with project files...`);
    try {
      const presignedUrl = await this.s3Service.getPresignedDownloadUrl(projectUrl);
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Installing unzip, wget, curl and build tools...`);
      const aptRes = await this.dockerService.execCommand(containerId, ['bash', '-c', 'apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y wget unzip curl git build-essential']);
      if (aptRes.exitCode !== 0) {
        await this.deploymentsService.emitLog(deploymentId, `[Docker Error] apt-get failed: ${aptRes.stderr || aptRes.stdout}`);
        throw new Error(`apt-get failed: ${aptRes.stderr || aptRes.stdout}`);
      }
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Installing Node.js & npm...`);
      await this.dockerService.execCommand(containerId, ['bash', '-c', 'curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt-get install -y nodejs']);
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Downloading project from secure S3 link...`);
      await this.dockerService.execCommand(containerId, ['bash', '-c', 'mkdir -p /workspace']);
      
      const originalHost = new URL(presignedUrl).host;
      const dockerAccessibleUrl = presignedUrl.replace(/localhost/g, 'host.docker.internal').replace(/127\.0\.0\.1/g, 'host.docker.internal');
      
      const wgetRes = await this.dockerService.execCommand(containerId, ['bash', '-c', `wget --header="Host: ${originalHost}" -O /workspace/project.zip "${dockerAccessibleUrl}"`]);
      if (wgetRes.exitCode !== 0) {
        await this.deploymentsService.emitLog(deploymentId, `[Docker Error] wget failed: ${wgetRes.stderr || wgetRes.stdout}`);
        throw new Error(`wget failed: ${wgetRes.stderr || wgetRes.stdout}`);
      }
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Extracting project files...`);
      const unzipRes = await this.dockerService.execCommand(containerId, ['bash', '-c', 'unzip -q /workspace/project.zip -d /workspace']);
      if (unzipRes.exitCode !== 0) {
        await this.deploymentsService.emitLog(deploymentId, `[Docker Error] unzip failed: ${unzipRes.stderr || unzipRes.stdout}`);
        throw new Error(`unzip failed: ${unzipRes.stderr || unzipRes.stdout}`);
      }
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Cleaning up ZIP archive...`);
      await this.dockerService.execCommand(containerId, ['bash', '-c', 'rm -f /workspace/project.zip']);
      
      await this.deploymentsService.emitLog(deploymentId, `[Docker] Organizing project files...`);
      await this.dockerService.execCommand(containerId, ['bash', '-c', 'DIR=$(dirname "$(find /workspace -maxdepth 2 -name \'package.json\' | head -n 1)"); if [ "$DIR" != "/workspace" ] && [ -n "$DIR" ]; then shopt -s dotglob; mv "$DIR"/* /workspace/ 2>/dev/null; rmdir "$DIR" 2>/dev/null || true; fi']);
      
      await this.deploymentsService.emitLog(deploymentId, `[System] Workspace hydration complete.`);
    } catch (e) {
      this.logger.error(`Failed to hydrate container workspace: ${e.message}`);
      await this.deploymentsService.emitLog(deploymentId, `[System] Warning: Failed to hydrate workspace: ${e.message}`);
    }
  }

  async injectSecrets(deploymentId: string, containerId: string, secrets: { key: string; value: string }[]) {
    await this.deploymentsService.emitLog(deploymentId, `[System] Injecting environment variables securely...`);
    const envString = buildEnvString(secrets);
    await this.dockerService.execCommand(containerId, [
      'bash', '-c', `echo -e "${envString}" > /workspace/.env`
    ]);
  }


}
