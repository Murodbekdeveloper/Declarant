/**
 * WebSocket connection manager — har bir job_id uchun bitta active connection saqlaydi
 * (Python `websocket_manager.py` + `api/ws.py`).
 *
 * Frontend POST /api/upload qiladi → job_id oladi → /ws/process/{job_id} ga ulanib progress oladi.
 * Ulanish hali ochilmagan bo'lsa eventlar bufferda saqlanadi va ulanganda darhol yuboriladi.
 *
 * Socket.IO emas, oddiy (native) WebSocket — frontend `new WebSocket(url)` ishlatadi.
 */
import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { IncomingMessage, Server } from 'http';
import type { Duplex } from 'stream';
import { WebSocket, WebSocketServer } from 'ws';
import { buildWsEvent, WsEvent, WsEventInput } from './ws-event';

const WS_PATH_RE = /^\/ws\/process\/([^/?#]+)\/?$/;

@Injectable()
export class WsManagerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('WebSocket');
  private readonly wss = new WebSocketServer({ noServer: true });
  private readonly connections = new Map<string, WebSocket>();
  private readonly buffered = new Map<string, WsEvent[]>();

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  onApplicationBootstrap(): void {
    const server: Server = this.adapterHost.httpAdapter.getHttpServer();
    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const m = WS_PATH_RE.exec(url.pathname);
      if (!m) {
        socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
        socket.destroy();
        return;
      }
      const jobId = decodeURIComponent(m[1]);
      this.wss.handleUpgrade(req, socket, head, (ws) => this.onConnection(jobId, ws));
    });
    this.logger.log('WebSocket endpoint tayyor: /ws/process/:jobId');
  }

  onApplicationShutdown(): void {
    for (const ws of this.connections.values()) ws.close();
    this.wss.close();
  }

  private onConnection(jobId: string, ws: WebSocket): void {
    this.connections.set(jobId, ws);
    this.logger.log(`WS connected: ${jobId}`);

    // Buffer'da kutib turgan eventlarni darrov yuborish
    const pending = this.buffered.get(jobId) ?? [];
    this.buffered.delete(jobId);
    for (const ev of pending) this.sendRaw(ws, ev);

    // Client'dan kelayotgan ping'ga pong — connection alive saqlaydi
    ws.on('message', (raw) => {
      if (raw.toString() === 'ping') ws.send('pong');
    });
    ws.on('close', () => {
      this.logger.log(`WS disconnected: ${jobId}`);
      if (this.connections.get(jobId) === ws) this.connections.delete(jobId);
    });
    ws.on('error', (err) => this.logger.warn(`WS error for ${jobId}: ${err.message}`));
  }

  private sendRaw(ws: WebSocket, event: WsEvent): void {
    ws.send(JSON.stringify(event));
  }

  private buffer(jobId: string, event: WsEvent): void {
    const list = this.buffered.get(jobId) ?? [];
    list.push(event);
    this.buffered.set(jobId, list);
  }

  /** Event'ni yuborish. Agar connection hali ochilmagan bo'lsa — buffer'ga qo'shadi. */
  async send(jobId: string, input: WsEventInput): Promise<void> {
    const event = buildWsEvent(input);
    const ws = this.connections.get(jobId);
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      this.buffer(jobId, event);
      return;
    }
    try {
      this.sendRaw(ws, event);
    } catch (e) {
      this.logger.warn(`WS send failed for ${jobId}: ${(e as Error).message}`);
      this.connections.delete(jobId);
      // Saqlab qolamiz, qayta ulansa qaytaramiz
      this.buffer(jobId, event);
    }
  }
}
