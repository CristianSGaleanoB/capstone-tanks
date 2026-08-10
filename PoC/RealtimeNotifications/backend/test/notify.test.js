import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { afterEach, test } from 'node:test';
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import request from 'supertest';
import { createApp } from '../src/app.js';

const resources = [];
afterEach(async () => {
  await Promise.all(resources.splice(0).map(async ({ client, io, server }) => {
    client?.close();
    io?.close();
    await new Promise((resolve) => server?.close(resolve));
  }));
});

test('POST /notify rejects an empty message', async () => {
  const response = await request(createApp({ emit() {} })).post('/notify').send({ message: '  ' });
  assert.equal(response.status, 400);
});

test('POST /notify emits a notification to connected clients', async () => {
  const server = createServer();
  const io = new Server(server, { cors: { origin: '*' } });
  server.on('request', createApp(io));
  await new Promise((resolve) => server.listen(0, resolve));
  const client = connect(`http://localhost:${server.address().port}`, { transports: ['websocket'] });
  resources.push({ client, io, server });
  await new Promise((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
  const received = new Promise((resolve) => client.once('notification', resolve));
  const response = await request(`http://localhost:${server.address().port}`).post('/notify').send({ message: 'Hello' });
  const notification = await received;
  assert.equal(response.status, 201);
  assert.equal(notification.message, 'Hello');
  assert.equal(notification.id, response.body.id);
});
