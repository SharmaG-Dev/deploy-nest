import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { SocketService } from '../socket/socket.service';
import { DockerService } from '../docker/docker.service';
import { PrismaService } from '../prisma/prisma.service';

import { DeploymentsService } from './deployments.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class DeploymentsGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(DeploymentsGateway.name);

  constructor(
    private readonly socketService: SocketService,
    private readonly dockerService: DockerService,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => DeploymentsService)) private readonly deploymentsService: DeploymentsService,
  ) {}

  afterInit(server: Server) {
    this.socketService.setServer(server);
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.dockerService.cleanupTerminalSession(client.id);
  }

  @SubscribeMessage('joinDeployment')
  async handleJoinDeployment(client: Socket, deploymentId: string) {
    client.join(deploymentId);
    this.logger.log(`Client ${client.id} joined room: ${deploymentId}`);
    
    await this.deploymentsService.sendInitialLogs(deploymentId);
    
    return { event: 'joined', data: deploymentId };
  }

  @SubscribeMessage('leaveDeployment')
  handleLeaveDeployment(client: Socket, deploymentId: string) {
    client.leave(deploymentId);
    this.logger.log(`Client ${client.id} left room: ${deploymentId}`);
    return { event: 'left', data: deploymentId };
  }

  @SubscribeMessage('startTerminal')
  async handleStartTerminal(client: Socket, payload: { deploymentId: string, cols: number, rows: number }) {
    const { deploymentId, cols, rows } = payload;
    
    try {
      const deployment = await this.prisma.deployment.findUnique({
        where: { id: deploymentId },
      });

      if (!deployment || !deployment.containerId) {
        client.emit('terminalOutput', `\r\nError: Container not found for deployment ${deploymentId}\r\n`);
        return;
      }

      this.logger.log(`Starting interactive terminal for container ${deployment.containerId} (Client: ${client.id})`);
      await this.dockerService.startTerminalSession(client, deployment.containerId, cols, rows);
    } catch (error) {
      this.logger.error(`Failed to start terminal: ${error.message}`);
      client.emit('terminalOutput', `\r\nFailed to start terminal: ${error.message}\r\n`);
    }
  }

  @SubscribeMessage('terminalInput')
  handleTerminalInput(client: Socket, input: string) {
    this.dockerService.writeToTerminal(client.id, input);
  }

  @SubscribeMessage('terminalResize')
  async handleTerminalResize(client: Socket, payload: { cols: number, rows: number }) {
    await this.dockerService.resizeTerminal(client.id, payload.cols, payload.rows);
  }
}
