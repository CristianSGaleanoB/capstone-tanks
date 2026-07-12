# Capstone Tanks

Juego multijugador de tanques en tiempo real con SignalR, Angular y .NET.

## Requisitos

- [.NET 9 SDK](https://dotnet.microsoft.com/download)
- [pnpm](https://pnpm.io/installation)
- Node.js 20+

## Iniciar el backend

```bash
cd BattleTanks-Backend
dotnet run
```

El backend corre en `http://localhost:5157`.
El hub SignalR está en `http://localhost:5157/gamehub`.

## Iniciar el frontend

```bash
cd BattleTanks-Frontend
pnpm install
pnpm start
```

El frontend corre en `http://localhost:4200`.

## Arquitectura

```
Frontend (Angular 21) ── SignalR ──> Backend (.NET 9)
     │                                      │
     ▼                                      ▼
  NgRx Store                         GameHub (SignalR)
     │                               - JoinGame
     ▼                               - Move
  Componentes                        - Shoot
  - Tank (teclado + canvas)
```

## Actividad 3 — Comunicación en tiempo real

- [x] Conexión SignalR frontend-backend
- [x] Componente tanque con movimiento por teclado
- [x] NgRx store para estado de jugadores
- [ ] Pruebas unitarias básicas
