import http from 'http';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from './src/shared/types';
import { RoomManager } from './src/server/roomManager';
import { registerSocketHandlers } from './src/server/socketHandlers';

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOST ?? '0.0.0.0';
const port = Number(process.env.PORT ?? 3000);

const useWebpack = dev && process.platform === 'darwin' && process.arch === 'x64';
const app = next({ dev, hostname, port, webpack: useWebpack });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = http.createServer((req, res) => {
    handle(req, res);
  });

  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    path: '/socket.io',
    cors: {
      origin: '*',
    },
  });

  const roomManager = new RoomManager();
  registerSocketHandlers(io, roomManager);

  httpServer.listen(port, hostname, () => {
    console.log(`> Ma Sói 1 Đêm server ready on http://${hostname}:${port}`);
  });

  const shutdown = () => {
    io.close();
    httpServer.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
});
