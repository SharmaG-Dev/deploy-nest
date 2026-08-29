# Chapter 07: Universal Deployment Strategy & Security Validator

## 1. Core Architectural Philosophy

### "The AI decides what the project needs; the backend decides what is allowed to execute."

Arbitrary AI-generated shell commands are dangerous. An LLM could hallucinate destructive commands like `rm -rf /` or be tricked via prompt injection into running cryptocurrency miners.

To solve this, the platform introduces two layers of defense:
1. **`ManifestSecurityValidator`**: A strict AST validator that inspects commands before execution.
2. **`UniversalDeploymentStrategy`**: An execution engine that runs commands using array tokens (spawn-style) directly in Docker without passing them through an arbitrary shell interpreter.

---

## 2. Manifest Security Validator

### File Location: [`src/deployments/manifest/manifest-security.validator.ts`](file:///c:/Abhishek/deploy-nest/src/deployments/manifest/manifest-security.validator.ts)

### 1. Command Blocklist
The validator strictly forbids commands that alter host permissions, manage system services, or attempt arbitrary networking:

```typescript
private readonly DANGEROUS_COMMANDS = new Set([
  'sudo', 'su', 'chmod', 'chown', 'rm', 'mkfs', 'mount', 'umount',
  'shutdown', 'reboot', 'docker', 'kubectl', 'curl', 'wget', 'nc', 'ncat'
]);
```

### 2. Dangerous Shell Pattern Detection
Commands and arguments are scanned using regular expressions to detect shell injection attacks:

```typescript
private readonly DANGEROUS_PATTERNS = [
  /\|/,       // Pipes
  />/, /</,   // File redirection
  /&/,        // Background or AND operators
  /;/,        // Command chaining
  /\$\(/,     // Subshell command substitution
  /`/,        // Backtick command substitution
];
```

If any rule is violated, validation throws an immediate error and aborts the deployment.

---

## 3. Universal Deployment Strategy

### File Location: [`src/deployments/strategies/universal-deployment.strategy.ts`](file:///c:/Abhishek/deploy-nest/src/deployments/strategies/universal-deployment.strategy.ts)

Instead of maintaining brittle framework-specific classes (e.g. `NextJsStrategy`, `LaravelStrategy`, `DjangoStrategy`), the `UniversalDeploymentStrategy` handles all runtimes generically and safely.

### Execution Methods:

#### 1. `installDependencies(context)`
Executes the validated installation command inside `/workspace`:
```typescript
const { command, args } = manifest.build.install;
const fullCmd = [command, ...args];
const res = await dockerService.execCommand(containerId, fullCmd, '/workspace');

if (res.exitCode !== 0) {
  const errorMsg = res.stderr || res.stdout || 'Unknown error';
  throw new Error(`Install failed:\n${errorMsg}`);
}
```

#### 2. `buildApplication(context)`
Executes the validated build command inside `/workspace`:
```typescript
const { command, args } = manifest.build.build;
const fullCmd = [command, ...args];
const res = await dockerService.execCommand(containerId, fullCmd, '/workspace');

if (res.exitCode !== 0) {
  const errorMsg = res.stderr || res.stdout || 'Unknown error';
  throw new Error(`Build failed:\n${errorMsg}`);
}
```

#### 3. `startApplication(context)`
Starts the server in the background, redirecting stdout/stderr to `/workspace/app.log`:
```typescript
const { command, args } = manifest.build.start;
const fullCmd = [command, ...args];
const escapedCmd = fullCmd.map(arg => `'${arg.replace(/'/g, "'\\''")}'`).join(' ');

await dockerService.execCommand(containerId, [
  'bash', '-c', `nohup ${escapedCmd} > /workspace/app.log 2>&1 &`
], '/workspace');
```
