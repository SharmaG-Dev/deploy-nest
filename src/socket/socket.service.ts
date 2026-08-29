import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';

@Injectable()
export class SocketService {
  private readonly logger = new Logger(SocketService.name);
  public server: Server;

  setServer(server: Server) {
    this.server = server;
  }

  emitToRoom(room: string, event: string, data: any) {
    if (this.server) {
      this.server.to(room).emit(event, data);
    } else {
      this.logger.warn(`Cannot emit to room ${room}: Server not initialized`);
    }
  }

  emitToClient(clientId: string, event: string, data: any) {
    if (this.server) {
      this.server.to(clientId).emit(event, data);
    } else {
      this.logger.warn(`Cannot emit to client ${clientId}: Server not initialized`);
    }
  }

  broadcast(event: string, data: any) {
    if (this.server) {
      this.server.emit(event, data);
    } else {
      this.logger.warn(`Cannot broadcast event: Server not initialized`);
    }
  }
}
