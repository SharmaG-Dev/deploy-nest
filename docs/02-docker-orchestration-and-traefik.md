# Chapter 02: Docker Orchestration & Traefik Edge Routing

## 1. Component Overview

The containerization and routing infrastructure consists of two primary engines:
1. **Docker Engine via `Dockerode`**: Spawns and manages isolated Linux workspace containers programmatically.
2. **Traefik v2.11 Edge Proxy**: Automatically detects new containers on the Docker bridge network and dynamically routes incoming HTTP requests based on container labels.

---

## 2. Docker Architecture (`DockerService`)

### Why Dockerode?
Instead of spawning CLI child processes (`exec('docker run ...')`), the application uses `Dockerode`, an asynchronous Node.js client that speaks directly to the Docker daemon REST API over a Unix Domain Socket (`/var/run/docker.sock`) or Windows Named Pipe (`//./pipe/docker_engine`).

### Container Resource Quotas & Security Guardrails
Every workspace container is spawned with strict hardware and security limits to prevent denial-of-service or crypto-mining attacks:

| Parameter | Configuration | Purpose |
| :--- | :--- | :--- |
| **Base Image** | `ubuntu:24.04` | Clean, standardized Linux environment |
| **Memory Limit** | `512 MB` (`536870912` bytes) | Prevents container OOM from killing the host |
| **CPU Quota** | `50,000` (`CpuPeriod: 100000`) | Caps container CPU usage at 0.5 CPU core |
| **Process Limit (PidsLimit)** | `100` | Defends against fork bombs |
| **Network** | `deploy_nest_net` | Isolated Docker bridge network shared only with Traefik |
| **Working Directory** | `/workspace` | Dedicated folder for all project source files |

---

## 3. Traefik Dynamic Reverse Proxy Integration

### How Traefik Discovers Containers
Traefik is configured with `--providers.docker=true` and `--providers.docker.exposedbydefault=false`.
When `DockerService.createWorkspaceContainer()` is invoked, it dynamically injects Traefik labels into the container specification:

```typescript
const containerName = `deploy_${deploymentId.replace(/-/g, '')}`;
const cleanDeploymentId = deploymentId.replace(/-/g, '');

const labels = {
  'traefik.enable': 'true',
  [`traefik.http.routers.${containerName}.rule`]: `Host(\`${cleanDeploymentId}.localhost\`)`,
  [`traefik.http.routers.${containerName}.entrypoints`]: 'web',
  [`traefik.http.services.${containerName}.loadbalancer.server.port`]: `${port}`,
  'traefik.docker.network': 'deploy_nest_net',
};
```

### Routing Sequence
```
1. Client requests: http://a9b4a1d64314426d94cfd1ffb53e5d5f.localhost/
2. Request hits Traefik on port 80.
3. Traefik matches the `Host` header against active router rules.
4. Traefik proxies the request directly to the internal IP of the container on port 3000 (over `deploy_nest_net`).
```

---

## 4. Deep Code Breakdown: `DockerService`

### File Location: [`src/docker/docker.service.ts`](file:///c:/Abhishek/deploy-nest/src/docker/docker.service.ts)

### Key Methods

#### `createWorkspaceContainer(containerName, port, deploymentId)`
Provisions the container with labels, memory limits, and starts it in detached mode with an idle bash process (`Cmd: ['/bin/bash'], Tty: true`).

#### `execCommand(containerId, cmd, workingDir = '/')`
Executes a structured command inside the container and multiplexes stdout and stderr streams:
```typescript
async execCommand(containerId: string, cmd: string[], workingDir: string = '/'): Promise<{ stdout: string, stderr: string, exitCode: number }> {
  const container = this.docker.getContainer(containerId);
  const exec = await container.exec({
    Cmd: cmd,
    WorkingDir: workingDir,
    AttachStdout: true,
    AttachStderr: true,
  });

  return new Promise((resolve, reject) => {
    exec.start({ Detach: false }, (err, stream) => {
      if (err) return reject(err);
      let stdout = '';
      let stderr = '';

      container.modem.demuxStream(stream, {
        write: (data: Buffer) => { stdout += data.toString(); }
      }, {
        write: (data: Buffer) => { stderr += data.toString(); }
      });

      stream.on('end', async () => {
        const inspect = await exec.inspect();
        resolve({ stdout, stderr, exitCode: inspect.ExitCode || 0 });
      });
    });
  });
}
```

#### `attachInteractiveTerminal(containerId, onData, onExit)`
Spawns an interactive bash TTY session with raw input/output duplex streaming, enabling the web-based SSH terminal in the browser.

---

## 5. Docker Compose Definitions

### 1. Main Services Compose: [`docker-compose.yml`](file:///c:/Abhishek/deploy-nest/docker-compose.yml)
Runs PostgreSQL, Redis, and ChromaDB:
* `postgres`: Port `5434:5432` with persistent volume `postgres_data`.
* `redis`: Port `6379:6379`.
* `chromadb`: Port `8000:8000` with persistent volume `chroma_data`.

### 2. Traefik Proxy Compose: [`docker-compose.traefik.yml`](file:///c:/Abhishek/deploy-nest/docker-compose.traefik.yml)
```yaml
services:
  traefik:
    image: traefik:v2.11
    container_name: traefik
    command:
      - "--api.insecure=true"
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--entrypoints.web.address=:80"
      - "--providers.docker.network=deploy_nest_net"
    ports:
      - "80:80"
      - "8080:8080"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
    networks:
      - deploy_nest_net
```
