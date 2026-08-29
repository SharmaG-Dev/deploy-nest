# Chapter 08: WebSockets & Interactive Terminal Gateway

## 1. Overview

The platform provides a real-time developer experience via two WebSocket channels:
1. **Live Deployment Log Streaming**: Broadcasts build logs and system events to the browser in real time.
2. **Interactive In-Browser SSH Terminal**: Full duplex interactive bash TTY session inside the running container powered by `xterm.js` and `Dockerode`.

---

## 2. WebSockets Architecture

```
 ┌────────────────────────────────────────────────────────┐
 │                    BROWSER CLIENT                      │
 │                                                        │
 │   xterm.js Terminal ◀──────────────▶ Socket.IO Client  │
 └────────────────────────────┬───────────────────────────┘
                              │ WebSockets (Socket.IO)
                              ▼
 ┌────────────────────────────────────────────────────────┐
 │        DeploymentsGateway (NestJS WebSocketGateway)    │
 └─────────────┬────────────────────────────┬─────────────┘
               │                            │
               ▼                            ▼
 ┌──────────────────────────┐  ┌──────────────────────────┐
 │   Real-Time Log Events   │  │ Interactive TTY Session  │
 │  `joinDeployment` room   │  │  `startTerminal`         │
 │  `deployment:log`        │  │  `terminalInput`         │
 │  `deployment:logs:initial│  │  `terminalOutput`        │
 └──────────────────────────┘  │  `terminalResize`        │
                               └────────────┬─────────────┘
                                            │ Duplex Stream
                                            ▼
                               ┌──────────────────────────┐
                               │  Docker Container Bash   │
                               │  (TTY enabled, PTY exec) │
                               └──────────────────────────┘
```

---

## 3. Deployments Gateway Implementation

### File Location: [`src/deployments/deployments.gateway.ts`](file:///c:/Abhishek/deploy-nest/src/deployments/deployments.gateway.ts)

### 1. Room Management & Initial Log Hydration
When the client connects, it joins a specific deployment room:
```typescript
@SubscribeMessage('joinDeployment')
async handleJoinDeployment(@MessageBody() deploymentId: string, @ConnectedSocket() client: Socket) {
  client.join(deploymentId);

  // Fetch past logs from PostgreSQL to hydrate terminal immediately
  const pastLogs = await this.prisma.deploymentLog.findMany({
    where: { deploymentId },
    orderBy: { timestamp: 'asc' },
    take: 100,
  });

  client.emit('deployment:logs:initial', pastLogs);
}
```

### 2. Interactive Terminal Streaming
Spawns an interactive bash TTY session inside the Docker container and pipes raw I/O:
```typescript
@SubscribeMessage('startTerminal')
async handleStartTerminal(
  @MessageBody() data: { deploymentId: string; cols: number; rows: number },
  @ConnectedSocket() client: Socket
) {
  const deployment = await this.prisma.deployment.findUnique({
    where: { id: data.deploymentId }
  });

  await this.dockerService.attachInteractiveTerminal(
    deployment.containerId,
    (output) => {
      client.emit('terminalOutput', output);
    },
    () => {
      client.emit('terminalOutput', '\r\n[Session closed]\r\n');
    }
  );
}

@SubscribeMessage('terminalInput')
handleTerminalInput(@MessageBody() input: string, @ConnectedSocket() client: Socket) {
  this.dockerService.writeToTerminal(client.id, input);
}

@SubscribeMessage('terminalResize')
handleTerminalResize(@MessageBody() size: { cols: number; rows: number }, @ConnectedSocket() client: Socket) {
  this.dockerService.resizeTerminal(client.id, size.cols, size.rows);
}
```

---

## 4. Frontend Terminal Integration: `xterm.js`

### File Location: [`views/deployment.ejs`](file:///c:/Abhishek/deploy-nest/views/deployment.ejs)

```javascript
function initTerminal() {
  term = new Terminal({
    theme: {
      background: 'transparent',
      foreground: '#e2e8f0',
      cursor: '#38bdf8',
    },
    fontFamily: '"Fira Code", monospace',
    fontSize: 14,
    cursorBlink: true
  });

  fitAddon = new FitAddon.FitAddon();
  term.loadAddon(fitAddon);
  term.open(document.getElementById('terminal-container'));
  fitAddon.fit();

  socket = io(window.location.origin);
  socket.emit('joinDeployment', deploymentId);

  socket.on('deployment:log', (log) => {
    term.writeln(`\x1b[38;5;244m${log.message}\x1b[0m`);
  });

  socket.on('terminalOutput', (data) => {
    term.write(data);
  });

  term.onData((input) => {
    socket.emit('terminalInput', input);
  });
}
```
