import { Injectable, Logger } from '@nestjs/common';
import { ProjectManifest } from './manifest.schema';

@Injectable()
export class ManifestSecurityValidator {
  private readonly logger = new Logger(ManifestSecurityValidator.name);

  // A strict blocklist of dangerous shell commands
  private readonly DANGEROUS_COMMANDS = new Set([
    'sudo', 'su', 'chmod', 'chown', 'rm', 'mkfs', 'mount', 'umount',
    'shutdown', 'reboot', 'docker', 'kubectl', 'curl', 'wget', 'nc', 'ncat'
  ]);

  // A strict blocklist of dangerous shell operators or patterns that shouldn't appear in structured commands/args
  private readonly DANGEROUS_PATTERNS = [
    /\|/,       // Pipes
    />/, /</,   // Redirection
    /&/,        // Background/AND
    /;/,        // Command separation
    /\$\(/,     // Command substitution
    /`/,        // Command substitution
  ];

  validate(manifest: ProjectManifest): void {
    this.logger.log(`Validating manifest security for ${manifest.project.runtime} project`);

    // Validate Install Step
    if (manifest.build.install) {
      this.checkCommand(manifest.build.install.command, manifest.build.install.args, 'install');
    }

    // Validate Build Step
    if (manifest.build.build) {
      this.checkCommand(manifest.build.build.command, manifest.build.build.args, 'build');
    }

    // Validate Start Step
    this.checkCommand(manifest.build.start.command, manifest.build.start.args, 'start');
  }

  private checkCommand(command: string, args: string[], stepName: string): void {
    if (!command) {
      throw new Error(`Security Validation Failed: ${stepName} step is missing a command.`);
    }

    const baseCommand = command.toLowerCase().trim();
    if (this.DANGEROUS_COMMANDS.has(baseCommand)) {
      throw new Error(`Security Validation Failed: Dangerous command '${baseCommand}' is strictly prohibited in step '${stepName}'.`);
    }

    const allParts = [command, ...args];
    for (const part of allParts) {
      for (const pattern of this.DANGEROUS_PATTERNS) {
        if (pattern.test(part)) {
          throw new Error(`Security Validation Failed: Dangerous shell pattern detected in step '${stepName}' ('${part}'). Shell operators (|, >, <, &, ;, \`\`) are not allowed.`);
        }
      }
    }
  }
}
