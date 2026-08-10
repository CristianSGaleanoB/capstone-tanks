import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3000);
const httpServer = createServer();
const io = new Server(httpServer, { cors: { origin: '*' } });
httpServer.on('request', createApp(io));
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);
  socket.on('disconnect', (reason) => console.log(`Client disconnected: ${socket.id} (${reason})`));
});
httpServer.listen(port, () => console.log(`Realtime notifications backend listening on http://localhost:${port}`));
