import { DeploymentStrategy, DeploymentContext } from './deployment-strategy.interface';
import { Logger, Injectable } from '@nestjs/common';
import { ManifestSecurityValidator } from '../manifest/manifest-security.validator';

@Injectable()
export class UniversalDeploymentStrategy implements DeploymentStrategy {
  private readonly logger = new Logger(UniversalDeploymentStrategy.name);

  constructor(private readonly securityValidator: ManifestSecurityValidator) {}

  async installDependencies(context: DeploymentContext): Promise<void> {
    const { deploymentId, containerId, manifest, dockerService, deploymentsService } = context;
    
    if (!manifest.build.install) {
      await deploymentsService.emitLog(deploymentId, `[System] No install step specified in manifest. Skipping.`);
      return;
    }

    const { command, args } = manifest.build.install;
    this.securityValidator.validate(manifest); // We validate once, but safe to call here

    const fullCmd = [command, ...args];
    await deploymentsService.emitLog(deploymentId, `[System] Installing dependencies: ${fullCmd.join(' ')}`);
    
    // Execute strictly via spawn-style array without bash interpolation
    const res = await dockerService.execCommand(containerId, fullCmd, '/workspace');
    
    if (res.exitCode !== 0) {
      const errorMsg = res.stderr || res.stdout || 'Unknown error';
      await deploymentsService.emitLog(deploymentId, `[Error] Install failed:\n${errorMsg}`);
      throw new Error(`Install failed:\n${errorMsg}`);
    }
    
    await deploymentsService.emitLog(deploymentId, `[Success] Install completed:\n${res.stdout}`);
  }

  async buildApplication(context: DeploymentContext): Promise<void> {
    const { deploymentId, containerId, manifest, dockerService, deploymentsService } = context;
    
    if (!manifest.build.build) {
      await deploymentsService.emitLog(deploymentId, `[System] No build step specified in manifest. Skipping.`);
      return;
    }

    const { command, args } = manifest.build.build;
    const fullCmd = [command, ...args];
    await deploymentsService.emitLog(deploymentId, `[System] Building application: ${fullCmd.join(' ')}`);
    
    const res = await dockerService.execCommand(containerId, fullCmd, '/workspace');
    
    if (res.exitCode !== 0) {
      const errorMsg = res.stderr || res.stdout || 'Unknown error';
      await deploymentsService.emitLog(deploymentId, `[Error] Build failed:\n${errorMsg}`);
      throw new Error(`Build failed:\n${errorMsg}`);
    }

    await deploymentsService.emitLog(deploymentId, `[Success] Build completed:\n${res.stdout}`);
  }

  async startApplication(context: DeploymentContext): Promise<string> {
    const { deploymentId, containerId, manifest, dockerService, deploymentsService } = context;
    
    const { command, args } = manifest.build.start;
    const fullCmd = [command, ...args];
    await deploymentsService.emitLog(deploymentId, `[System] Starting application: ${fullCmd.join(' ')}`);
    
    // We execute the start command in background via nohup and redirect output to app.log
    // Since we want to avoid bash injection, we still wrap it carefully.
    // However, nohup > app.log requires a shell. 
    // We can use bash -c securely by serializing the array back to a string but escaping it?
    // The user requested NO bash execution of arbitrary code, but we must run it in the background.
    // A secure way to run in the background is to pass the command directly. But docker exec is blocking unless Detach is true.
    // Let's use docker exec with Detach via bash for nohup, but escaping args.
    // Wait, the execCommand tool waits for stream end.
    // I will construct a shell-escaped string for the nohup start command.
    
    const escapedCmd = fullCmd.map(arg => `'${arg.replace(/'/g, "'\\''")}'`).join(' ');
    await dockerService.execCommand(containerId, [
      'bash', '-c', `nohup ${escapedCmd} > /workspace/app.log 2>&1 & echo $! > /workspace/app.pid`
    ], '/workspace');

    return fullCmd.join(' ');
  }
}
