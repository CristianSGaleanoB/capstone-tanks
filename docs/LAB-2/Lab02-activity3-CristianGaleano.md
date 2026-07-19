# Lab 02 - ACT 3

**Cristian Galeano**  
**19-07-2026**

## 1. SignalStore

**Archivo:** `src/app/store/game.store.ts`

Reemplacé los 4 archivos de NgRx (reducer, actions, selector y spec) por un solo SignalStore con `providedIn: 'root'`.

El store tiene:
- `withState` -  el estado `players: Player[]` igual que antes
- `withComputed` - `playerCount` (cantidad de jugadores) y `gameStarted` (true cuando hay 2 o más)
- `withMethods` - `addPlayer`, `removePlayer`, `movePlayer`, `setPlayers`

```typescript
export const GameStore = signalStore(
  { providedIn: 'root' },
  withState({ players: [] }),
  withComputed(({ players }) => ({
    playerCount: computed(() => players().length),
    gameStarted: computed(() => players().length >= 2),
  })),
  withMethods((store) => ({
    addPlayer(playerName) {
      if (store.players().some(p => p.name === playerName)) return;
      patchState(store, {
        players: [...store.players(), { name: playerName, ...spawnPointFor(store.players().length) }]
      });
    },
    removePlayer(playerName) {
      patchState(store, {
        players: store.players().filter(p => p.name !== playerName)
      });
    },
    movePlayer(playerName, direction) {
      patchState(store, {
        players: store.players().map(p =>
          p.name === playerName
            ? { ...p, x: p.x + (direction === 'right' ? 1 : direction === 'left' ? -1 : 0), y: p.y + (direction === 'up' ? -1 : direction === 'down' ? 1 : 0) }
            : p
        )
      });
    },
    setPlayers(playerNames) {
      patchState(store, {
        players: playerNames.map((name, i) => ({ name, ...spawnPointFor(i) }))
      });
    }
  }))
);
```

## 2. Eliminación de NgRx

**Archivos eliminados:**
- `src/app/store/game.reducer.ts` - el reducer con `createReducer`
- `src/app/store/game.actions.ts` - las 5 acciones (`addPlayer`, `movePlayer`, `shootPlayer`, `removePlayer`, `setPlayers`)
- `src/app/store/game.selector.ts` - el selector `selectPlayers`
- `src/app/store/game.reducer.spec.ts` - las pruebas del reducer (6 tests)

Ya no se necesitan porque todo está dentro del SignalStore.

## 3. Cambios en componentes

**Archivo:** `src/app/app.config.ts`

Quité `provideStore` y la importación del reducer. El SignalStore se registra solo con `providedIn: 'root'`.

**Archivo:** `src/app/app.ts`

Antes usaba `inject(Store)` y llamaba `this.store.dispatch(addPlayer({ playerName }))`. Ahora inyecta `GameStore` y llama directo:

```typescript
// Antes
this.store.dispatch(addPlayer({ playerName }));

// Después
this.store.addPlayer(playerName);
```

Lo mismo para `movePlayer`, `removePlayer`, `setPlayers`. También eliminé `shootPlayer` porque no se usa.

**Archivo:** `src/app/app.html`

Cambié `@if (gameStarted())` por `@if (store.gameStarted())`.

**Archivo:** `src/app/game-canvas/game-canvas.ts`

Antes tenía `this.store.selectSignal(selectPlayers)`. Ahora lee directo de `this.store.players()`.

**Archivo:** `src/app/waiting-room/waiting-room.ts`

Igual que game-canvas: eliminé `Store`, `selectPlayers` y el `computed` de `gameStarted`. Ahora usa `this.store.players()`, `this.store.playerCount()`, `this.store.gameStarted()`.

**Archivo:** `src/app/waiting-room/waiting-room.html`

- `players()` → `store.players()`
- `players().length` → `store.playerCount()`
- `gameStarted()` → `store.gameStarted()`

## 4. Pruebas unitarias

**Archivo:** `src/app/store/game.store.spec.ts`

11 pruebas que verifican el SignalStore:

| Test | Descripción |
|---|---|
| addPlayer | Agrega un jugador al array |
| duplicate prevention | No permite agregar el mismo nombre dos veces |
| spawn points | Asigna posición inicial según el índice |
| movePlayer up | Y decrementa en 1 |
| movePlayer down | Y incrementa en 1 |
| movePlayer left | X decrementa en 1 |
| movePlayer right | X incrementa en 1 |
| removePlayer | Elimina solo al jugador indicado |
| setPlayers | Reemplaza todos los jugadores desde una lista |
| playerCount computed | Devuelve la cantidad correcta |
| gameStarted computed | True cuando hay 2 o más jugadores |

```bash
pnpm test
```
![alt text](images/Pasted%20image%2020260719164053.png)

## 5. Resultado

- Bundle bajó de **290 kB a 275 kB** (NgRx pesaba ~15 kB)
- Build sin errores
- 11/11 pruebas pasando
- Se eliminaron ~180 líneas de código NgRx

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
