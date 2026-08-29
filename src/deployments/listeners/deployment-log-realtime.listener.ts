import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SocketService } from '../../socket/socket.service';
import { DeploymentLogAddedEvent } from '../events/deployment-log-added.event';

@Injectable()
export class DeploymentLogRealtimeListener {
  private readonly logger = new Logger(DeploymentLogRealtimeListener.name);

  constructor(private readonly socketService: SocketService) {}

  @OnEvent('deployment.log.added')
  handleDeploymentLogAddedEvent(event: DeploymentLogAddedEvent) {
    this.socketService.emitToRoom(event.deploymentId, 'deployment:log', {
      id: event.id,
      deploymentId: event.deploymentId,
      message: event.message,
      timestamp: event.timestamp,
    });
  }
}
