# Battle Tanks

A real-time multiplayer tank battle game. Two or more players join a room, drive tanks around a destructible map, and shoot each other while a background game loop resolves movement, collisions and power-ups on the server. Built as a capstone project to demonstrate a full real-time architecture: WebSockets, caching, pub/sub messaging, authentication, and load testing, all wired together rather than used in isolation.

## Tech stack

**Frontend**
- Angular 21 (zoneless, signal-based components, `OnPush` change detection)
- `@ngrx/signals` (`signalStore`) for reactive state — no classic NgRx actions/reducers
- `keycloak-angular` for authentication
- `@microsoft/signalr` client for the real-time game connection
- `mqtt.js` for the browser-side MQTT telemetry feed
- Angular Router with lazy-loaded routes (`/`, `/profile`, `/ranking`)

**Backend**
- ASP.NET Core 9 / C#
- SignalR for the authoritative real-time game hub
- Entity Framework Core 9 + Npgsql (PostgreSQL), with a pooled `DbContext`
- StackExchange.Redis for caching and event history
- MQTTnet for publishing/archiving game events
- JWT Bearer authentication against Keycloak
- Swagger / Swashbuckle for the REST API
- MiniProfiler for request-level profiling

**Infrastructure** (all via Docker Compose)
- PostgreSQL 17 — primary data store (players, rooms, scores)
- Redis 7 — ranking cache and room event history
- Keycloak 26 — identity provider (OpenID Connect)
- Eclipse Mosquitto 2 — MQTT broker (raw MQTT + WebSocket listener)
- InfluxDB 1.8 + Grafana — load test metrics and dashboards

**Load & performance testing**
- k6 — SignalR and MQTT load tests (hand-rolled WebSocket/MQTT clients), plus HTTP scripts
- Apache JMeter — Keycloak authentication load tests
- Artillery — MQTT load test

## Architecture

```
                         ┌─────────────────────────┐
                         │   Angular 21 Frontend    │
                         │  (Signal Store, Router)  │
                         └───────┬─────────┬────────┘
                                 │         │
                    SignalR (WS)│         │MQTT (WS, :9001)
                                 │         │
                         ┌───────▼───┐   ┌─▼───────────┐
                         │  GameHub  │   │  Mosquitto  │
                         │ (ASP.NET) │   │   broker    │
                         └───┬───┬───┘   └──────┬──────┘
                             │   │              │
              REST API (JWT)│   │Game loop      │archives to
                             │   │(150ms tick)   │
                    ┌────────▼┐ │        ┌───────▼────────┐
                    │Controllers│ │        │ Redis (cache + │
                    └────┬────┘ │        │  event history)│
                         │       │        └────────────────┘
              ┌──────────▼───────▼─────────┐
              │   PostgreSQL (EF Core)     │
              │ Players / GameSessions /   │
              │ RoomPlayers / Scores       │
              └─────────────────────────────┘

              Keycloak issues the JWT that both the REST API
              and the SignalR connection validate on every call.
```

Real-time gameplay (movement, shooting, power-ups) never touches the database directly — it lives in an in-memory `GameRoomService` and is only persisted (as a match result: wins, total score) once a match actually ends. Room lifecycle (creating, joining, leaving a lobby) goes through the REST API and Postgres. Chat is delivered live over SignalR and, separately, published to MQTT so it gets archived in Redis alongside power-up and collision events for replay.

## Prerequisites

- [.NET 9 SDK](https://dotnet.microsoft.com/download)
- [Node.js 20+](https://nodejs.org/)
- [pnpm](https://pnpm.io/installation)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## Setup

### 1. Start the infrastructure

```bash
docker compose up -d
```

This starts PostgreSQL, Redis, Keycloak, Mosquitto, InfluxDB and Grafana.

### 2. Configure Keycloak

Keycloak has no automated realm import in this repo, so it needs a one-time manual setup at `http://localhost:8080` (admin / admin):

1. Create a realm named `battle-tanks`.
2. Create a public client `battle-tanks-frontend` with:
   - Valid redirect URI: `http://localhost:4200/*`
   - Web origins: `http://localhost:4200`
3. Create at least one user to log in with (e.g. `testuser1` / a password of your choice), or import users via the admin API.

### 3. Apply database migrations

```bash
cd BattleTanks-Backend
dotnet tool install --global dotnet-ef   # if not already installed
dotnet ef database update
```

### 4. Run the backend

```bash
cd BattleTanks-Backend
dotnet run --urls "http://localhost:5157"
```

### 5. Run the frontend

```bash
cd BattleTanks-Frontend
pnpm install
pnpm start
```

The app is served at `http://localhost:4200`.

## URLs reference

| Service | URL |
|---|---|
| Frontend | http://localhost:4200 |
| Backend API | http://localhost:5157/api |
| SignalR hub | http://localhost:5157/gamehub |
| Swagger UI | http://localhost:5157/swagger |
| MiniProfiler | http://localhost:5157/profiler |
| Keycloak | http://localhost:8080 |
| Grafana | http://localhost:3000 |

## Running the load tests

The backend and the Docker infrastructure (Postgres, Redis, Keycloak, Mosquitto) must be running before any of these.

**k6 — SignalR** (20 concurrent players joining a room, moving and shooting for ~3.5 min):

```bash
cd BattleTanks-Backend/Tests/k6
k6 run signalr-load-test.js
```

**k6 — MQTT** (up to 50 concurrent publishers on the power-up/collision topics for ~3.5 min; k6 auto-compiles the MQTT extension on first run):

```bash
k6 run mqtt-load-test.js
```

**k6 — Redis-backed ranking endpoint** (hits the cached `/api/ranking` endpoint and writes latency to InfluxDB, for the Grafana alert):

```bash
k6 run redis-ranking-latency.js
```

**JMeter — Keycloak authentication** (100 concurrent logins against the real Keycloak token endpoint; opens a results file you can turn into an HTML dashboard):

```bash
cd ../jmeter
jmeter -n -t auth-load-test.jmx -l results.jtl
jmeter -g results.jtl -o report-html   # generates the HTML dashboard in report-html/
```

For the 1000-user version used in the benchmarking activity:

```bash
jmeter -n -t auth-load-test-1000.jmx -l results-1000.jtl
```

**Artillery — MQTT** (ramps 5 → 10 → 10 → 0 arrivals/sec over ~3.5 min against the Mosquitto broker):

```bash
cd ../artillery
artillery run mqtt-load-test.yml
```

**Apache Bench alternative** — `ab` isn't installed in this environment (needs admin rights on Windows). `autocannon` is a drop-in equivalent for a quick HTTP load burst against the ranking endpoint:

```bash
npx autocannon -c 50 -a 1000 http://localhost:5157/api/ranking
```

## Project structure

```
BattleTanks-Backend/
  Application/      business logic, background services, caching, MQTT publishers
  Controllers/      REST endpoints (rooms, players, ranking, benchmarks)
  Domain/           entities (Player, GameSession, RoomPlayer, Score)
  Hubs/             GameHub (SignalR)
  Infrastructure/   EF Core DbContext and repositories
  Migrations/       EF Core migrations
  Tests/            k6, JMeter and Artillery load tests

BattleTanks-Frontend/
  src/app/
    game-canvas/    canvas rendering, tank drawing, HUD
    store/          @ngrx/signals stores (game, bullets, map, chat, power-ups, latency)
    waiting-room/    lobby: room list, join/create, chat
    profile/        player profile page
    ranking/        Hall of Fame leaderboard

docs/               lab and homework write-ups, database model diagram
```
