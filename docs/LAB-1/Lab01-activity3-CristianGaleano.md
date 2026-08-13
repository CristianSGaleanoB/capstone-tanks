# Lab 01 - Actividad 3: Comunicación en Tiempo Real

**Cristian Galeano**  
**12-07-2026**

## 1. Conexión SignalR

Servicio Angular que conecta al hub de SignalR del backend .NET y expone métodos para enviar y recibir mensajes entre clientes.

**Archivo:** `src/app/game.service.ts`

- `startConnection()` — inicia la conexión WebSocket con el hub
- `joinGame(playerName)` — envía el nombre al servidor para unirse a la sala
- `sendMove(playerName, direction)` — envía movimiento al servidor
- `sendShoot(playerName)` — envía disparo al servidor
- `onPlayerJoined`, `onPlayerMoved`, `onPlayerShot` — callbacks que se disparan al recibir eventos del servidor

**Archivo:** `src/app/config.ts`

```typescript
export const HUB_URL = "http://localhost:5157/gamehub";
```

**Backend:** `Hubs/GameHub.cs`

Hub de SignalR con métodos `JoinGame`, `Move` y `Shoot`. Usa `Clients.Group("GameRoom")` para broadcast a todos los jugadores conectados.

## 2. Simulación de eventos de juego

**Archivo:** `src/app/tank/tank.ts`

Componente que representa el  tanque. Escucha teclado (flechas direccionales) y envía movimientos al servidor:

```typescript
readonly directionKey: Record<string, string> = {
  'ArrowUp': 'up',
  'ArrowDown': 'down',
  'ArrowLeft': 'left',
  'ArrowRight': 'right'
};

@HostListener('document:keydown', ['$event'])
handleKeyDown(event: KeyboardEvent): void {
  const direction = this.directionKey[event.key];
  if(direction){
    this.gameService.sendMove("TestPlayer", direction);
  }
}
```

**Archivo:** `src/app/tank/tank.html`

Campo de batalla visual que renderiza cada jugador como un cuadrado de color posicionado según sus coordenadas x/y del store.

**Archivo:** `src/app/tank/tank.scss`

Estilos del campo de batalla (verde oscuro) y los tanques (naranja brillante con glow).

## 3. NgRx para estado compartido

**Archivo:** `src/app/store/game.actions.ts`

```typescript
export const addPlayer = createAction("[Game] Add Player", props<{ playerName: string }>());
export const movePlayer = createAction("[Game] Move Player", props<{ playerName: string; direction: string }>());
export const removePlayer = createAction("[Game] Remove Player", props<{ playerName: string }>());
export const shootPlayer = createAction("[Game] Shoot Player", props<{ playerName: string }>());
```

**Archivo:** `src/app/store/game.reducer.ts`

Reducer puro que maneja cada acción sin mutar el estado. Las coordenadas se actualizan con spread operator y map.

**Archivo:** `src/app/store/game.selector.ts`

```typescript
export const selectGameState = (state: { game: GameState }) => state.game;
export const selectPlayers = createSelector(selectGameState, (state) => state.players);
```

**Archivo:** `src/app/app.config.ts`

Registra `provideStore({ game: gameReducer })` para que el store esté disponible en toda la app.

**Archivo:** `src/app/app.ts`

Punto de entrada. Inicia la conexión SignalR, une al jugador al grupo y registra los listeners que disparan acciones del store cuando llegan eventos del servidor.


## 4. Pruebas unitarias

**Archivo:** `src/app/store/game.reducer.spec.ts`

7 pruebas que verifican:

| Test | Descripción |
|---|---|
| addPlayer | Agrega jugador con nombre y posición inicial |
| movePlayer up | Coordenada Y decrementa en 1 |
| movePlayer down | Coordenada Y incrementa en 1 |
| movePlayer left | Coordenada X decrementa en 1 |
| movePlayer right | Coordenada X incrementa en 1 |
| removePlayer | Elimina jugador del array |
| shootPlayer | No modifica el estado |

```bash
pnpm test

 Test Files  1 passed (1)
      Tests  7 passed (7)
```

## 5. Capturas de consola

### Conexión SignalR establecida

![alt text](images/16.png)

### Eventos de jugador uniéndose y moviéndose

![alt text](images/17.png)


### Pruebas unitarias pasando

![alt text](images/18.png)

## Cómo ejecutar

```bash
# Terminal 1 — Backend
cd BattleTanks-Backend
dotnet run

# Terminal 2 — Frontend
cd BattleTanks-Frontend
pnpm start

# Tests
pnpm test
```

Backend: `http://localhost:5157`  
Frontend: `http://localhost:4200`
