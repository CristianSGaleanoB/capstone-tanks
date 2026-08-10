import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';

export function createApp(io) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.post('/notify', (request, response) => {
    const message = typeof request.body?.message === 'string' ? request.body.message.trim() : '';
    if (!message) return response.status(400).json({ error: 'message must be a non-empty string' });
    if (message.length > 500) return response.status(400).json({ error: 'message must be 500 characters or fewer' });
    const notification = { id: randomUUID(), message, createdAt: new Date().toISOString() };
    io.emit('notification', notification);
    return response.status(201).json(notification);
  });
  return app;
}
