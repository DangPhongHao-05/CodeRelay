import { Injectable, inject } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { TokenStorageService } from '../../../core/services/token-storage.service';

export interface RoomRealtimeEvent {
  type: 'ROOM_UPDATED' | 'LOBBY_UPDATED' | 'PONG' | string;
  event?: string;
  room_code?: string;
  timestamp?: string;
}

@Injectable({ providedIn: 'root' })
export class RoomRealtimeService {
  private readonly tokenStorage = inject(TokenStorageService);

  connectRoom(
    roomCode: string,
    onEvent: (event: RoomRealtimeEvent) => void,
    onReconnect?: () => void
  ): () => void {
    const normalized = roomCode.trim().toUpperCase();
    return this.openSocket(`/api/ws/rooms/${encodeURIComponent(normalized)}`, onEvent, onReconnect);
  }

  connectLobby(
    onEvent: (event: RoomRealtimeEvent) => void,
    onReconnect?: () => void
  ): () => void {
    return this.openSocket('/api/ws/rooms', onEvent, onReconnect);
  }

  private openSocket(
    path: string,
    onEvent: (event: RoomRealtimeEvent) => void,
    onReconnect?: () => void
  ): () => void {
    let closedByClient = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let backoffMs = 1000;
    let hasConnectedOnce = false;

    const clearTimers = (): void => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer) {
        clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const connect = (): void => {
      if (closedByClient) return;
      const token = this.tokenStorage.getAccessToken();
      if (!token) {
        reconnectTimer = setTimeout(connect, 2000);
        return;
      }

      const wsUrl = this.buildWebSocketUrl(path, token);
      const ws = new WebSocket(wsUrl);
      socket = ws;

      ws.onopen = () => {
        backoffMs = 1000;
        if (hasConnectedOnce) {
          onReconnect?.();
        }
        hasConnectedOnce = true;

        if (pingTimer) {
          clearInterval(pingTimer);
        }
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'PING' }));
          }
        }, 25000);
      };

      ws.onmessage = (messageEvent) => {
        try {
          const parsed = JSON.parse(String(messageEvent.data)) as RoomRealtimeEvent;
          if (parsed?.type === 'PONG') {
            return;
          }
          onEvent(parsed);
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (closedByClient) return;
        const delay = backoffMs;
        backoffMs = Math.min(backoffMs * 2, 10000);
        reconnectTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      closedByClient = true;
      clearTimers();
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        socket.close();
      }
      socket = null;
    };
  }

  private buildWebSocketUrl(path: string, token: string): string {
    const apiBase = environment.apiUrl.replace(/\/+$/, '');
    let wsBase: string;
    if (apiBase && /^https?:\/\//i.test(apiBase)) {
      wsBase = apiBase.replace(/^http/i, 'ws');
    } else {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      wsBase = `${protocol}//${window.location.host}${apiBase}`;
    }
    return `${wsBase}${path}?token=${encodeURIComponent(token)}`;
  }
}
