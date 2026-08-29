import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;
const listeners = new Map<string, Set<(...args: any[]) => void>>();

export const socketService = {
  connect(): Socket {
    if (socket && socket.connected) {
      return socket;
    }

    if (!socket) {

      const socketUrl = import.meta.env.VITE_API_URL || window.location.origin;
      socket = io(socketUrl, {
        autoConnect: false,
        reconnection: true,
      });


      socket.onAny((event, ...args) => {
        const eventListeners = listeners.get(event);
        if (eventListeners) {
          eventListeners.forEach((listener) => listener(...args));
        }
      });


      socket.on('connect', () => {
        listeners.get('connect')?.forEach((l) => l());
      });
      socket.on('disconnect', (reason) => {
        listeners.get('disconnect')?.forEach((l) => l(reason));
      });
    }

    socket.connect();
    return socket;
  },

  disconnect() {
    if (socket) {
      socket.disconnect();
    }
  },

  joinDeployment(deploymentId: string) {
    this.connect();
    socket?.emit('joinDeployment', deploymentId);
  },

  startTerminal(deploymentId: string, cols: number, rows: number) {
    socket?.emit('startTerminal', { deploymentId, cols, rows });
  },

  sendTerminalInput(input: string) {
    socket?.emit('terminalInput', input);
  },

  sendTerminalResize(cols: number, rows: number) {
    socket?.emit('terminalResize', { cols, rows });
  },

  on(event: string, callback: (...args: any[]) => void) {
    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }
    listeners.get(event)!.add(callback);
  },

  off(event: string, callback: (...args: any[]) => void) {
    const eventListeners = listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(callback);
      if (eventListeners.size === 0) {
        listeners.delete(event);
      }
    }
  },

  clearListeners() {
    listeners.clear();
  }
};
