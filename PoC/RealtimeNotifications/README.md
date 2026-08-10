# Realtime Notifications PoC

An independent Node.js + Angular proof of concept: a browser submits a notification over HTTP, while the backend broadcasts it to every connected browser over Socket.IO. The frontend keeps a session-only history.

## Quick path

```bash
pnpm install
pnpm dev:backend
# in a second terminal
pnpm dev:frontend
```

Open `http://localhost:4200` in two browser tabs and submit a message. Both tabs should receive it. The backend listens on `http://localhost:3000`.

## Structure

| Area | Responsibility |
|---|---|
| `backend/src/app.js` | Express routes and notification validation |
| `backend/src/server.js` | HTTP server, Socket.IO lifecycle, connection logs |
| `backend/test` | API and broadcast tests |
| `frontend/src/app` | Standalone Angular UI and Socket.IO client service |
| `frontend/src/app/app.component.spec.ts` | Minimal Angular component test |

## API

`POST /notify` expects `{ "message": "text" }`. It returns `201` with `id`, `message`, and `createdAt`, and emits that object as the `notification` Socket.IO event. Empty messages and messages longer than 500 characters return `400`.

## Verification

```bash
pnpm test
pnpm build:frontend
```

## Architecture

The browser uses HTTP for the command (submit a notification) and one persistent Socket.IO connection for server push. Express owns request validation and Socket.IO owns fan-out. The frontend service isolates transport details from the standalone component; the component owns presentation and the in-memory session history.

## Screenshot placeholders

![alt text](imgs/image-1.png)

![alt text](imgs/image.png)

## Reflection: HTTP, WebSockets, scalability, and Socket.IO

HTTP is a strong fit for a client command such as “create a notification”. It is stateless, easy to inspect, straightforward to authorize, and naturally maps to a `POST` endpoint. Polling could let a client discover new notifications over HTTP, but it adds repeated requests, latency, and unnecessary work when there is no new data.

WebSockets provide a long-lived, bidirectional channel. After the handshake, the server can push an event immediately without waiting for another request. That makes them a better fit for live notification delivery, although the application must handle connection lifecycle, reconnects, authentication, backpressure, and stale clients. This PoC deliberately keeps history in browser memory, so refreshing a page loses it; durable history would require a database and an API to load it. Socket.IO is not just a raw WebSocket wrapper. It adds an event model, reconnection behavior, fallbacks, acknowledgements, rooms, and a mature client/server protocol. Those conveniences reduce application code and make a PoC easier to evolve. The trade-off is additional protocol and library overhead, plus a client that must speak Socket.IO rather than a generic WebSocket endpoint. Pure WebSocket can be smaller and more interoperable when the team is prepared to implement these concerns explicitly.

Scaling beyond one backend process changes the design. A notification emitted by process A is not automatically visible to clients connected to process B. A production deployment therefore needs sticky sessions when required by the transport and a shared Socket.IO adapter, commonly backed by Redis or another pub/sub system. It also needs rate limiting, observability, authentication, message persistence if delivery matters, and a clear policy for offline users. The PoC isolates the boundary so those concerns can be added without changing the UI contract.
