// ============================================================================
// AURORA WebSocket Client
// ============================================================================

import { io, Socket } from 'socket.io-client';
import type { RealtimeUpdate, WSMessage } from '@/types/aurora';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000';

export type WSEventHandler = (data: unknown) => void;

class AuroraWebSocket {
  private socket: Socket | null = null;
  private handlers: Map<string, Set<WSEventHandler>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  connect(experimentId: string): void {
    if (this.socket?.connected) {
      console.warn('WebSocket already connected');
      return;
    }

    this.socket = io(WS_URL, {
      path: '/ws/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: this.maxReconnectAttempts,
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
      // Subscribe to experiment updates after connection
      this.socket?.emit('subscribe_experiment', { experiment_id: experimentId });
      this.emit('connection', { status: 'connected' });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      this.emit('connection', { status: 'disconnected', reason });
    });

    this.socket.on('error', (error) => {
      console.error('WebSocket error:', error);
      this.emit('error', error);
    });

    this.socket.on('reconnect_attempt', (attempt) => {
      this.reconnectAttempts = attempt;
      console.log(`Reconnection attempt ${attempt}/${this.maxReconnectAttempts}`);
    });

    // Listen for subscription confirmation
    this.socket.on('subscribed', (data: unknown) => {
      const d = data as { experiment_id: string };
      console.log('Subscribed to experiment:', d.experiment_id);
    });

    // Listen for realtime updates
    this.socket.on('update', (update: RealtimeUpdate) => {
      this.emit(update.type, update.data);
      this.emit('update', update);
    });

    // Listen for specific event types
    ['signal', 'embedding', 'cluster', 'transition', 'state', 'agent_log'].forEach((eventType) => {
      this.socket!.on(eventType, (data: unknown) => {
        this.emit(eventType, data);
      });
    });
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.handlers.clear();
    }
  }

  subscribe(channel: string): void {
    if (!this.socket?.connected) {
      console.warn('Cannot subscribe: WebSocket not connected');
      return;
    }

    const message: WSMessage = {
      type: 'subscribe',
      channel,
      payload: {},
      timestamp: Date.now(),
    };

    this.socket.emit('subscribe', message);
  }

  unsubscribe(channel: string): void {
    if (!this.socket?.connected) {
      return;
    }

    const message: WSMessage = {
      type: 'unsubscribe',
      channel,
      payload: {},
      timestamp: Date.now(),
    };

    this.socket.emit('unsubscribe', message);
  }

  on(event: string, handler: WSEventHandler): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)!.add(handler);

    // Return unsubscribe function
    return () => this.off(event, handler);
  }

  off(event: string, handler: WSEventHandler): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.handlers.delete(event);
      }
    }
  }

  private emit(event: string, data: unknown): void {
    const handlers = this.handlers.get(event);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Error in handler for event ${event}:`, error);
        }
      });
    }
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }
}

// Singleton instance
export const websocket = new AuroraWebSocket();
export default websocket;
