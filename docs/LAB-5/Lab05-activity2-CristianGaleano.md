# Lab 05 - ACT 2

**Cristian Galeano**
**08-08-2026**

## 1. Aclaración: SignalStore en vez de NgRx clásico

La guía pide conectar Angular a SignalR y actualizar el estado "mediante NgRx", con un
`players.reducer.ts`. En este capstone esa parte ya se resolvió distinto: en LB-2 migré la
gestión de estado de NgRx clásico a `@ngrx/signals` (SignalStore), y en HMK-3 comparé las dos
opciones a propósito (`PoC/HMK-Signals` y el informe de esa tarea). La razón fue que SignalStore
da signals reactivos nativos de Angular sin el boilerplate de actions/reducers/effects por
separado, y el proyecto ya venía usando signals en los componentes standalone.

Así que donde la actividad pide `players.reducer.ts`, el equivalente real en este proyecto es
`BattleTanks-Frontend/src/app/store/game.store.ts` (mismo rol: estado de los jugadores), más
`bullet.store.ts` y `map.store.ts` para balas y bloques destruidos. Documento la integración con
esos archivos en vez de reducers clásicos, porque es lo que efectivamente corre en el capstone.

## 2. game.service.ts: el cliente de SignalR

Ya existía desde labs anteriores. Envuelve un `HubConnection` de `@microsoft/signalr` y expone:

- Métodos para invocar al Hub: `startConnection`, `joinGame`, `leaveGame`, `sendMove`,
  `sendShoot`, `sendMessage`.
- Un método `on*` por cada evento del Hub (`onTankMoved`, `onBulletSpawned`, `onPlayerMessage`,
  etc.), cada uno como un wrapper delgado sobre `connection.on(...)` para no exponer el objeto
  `HubConnection` completo al resto de la app.

## 3. Los stores (SignalStore)

Cada store sigue el mismo patrón: `signalStore(withState(...), withMethods(...))`, con métodos
puntuales para cada tipo de actualización (`upsertPlayer`, `movePlayer`, `damageTank`,
`setAmmo`, `addScore` en `game.store.ts`; `addBullet`, `updateBullet`, `removeBullet` en
`bullet.store.ts`; `destroyBlock` en `map.store.ts`).

## 4. Quién conecta todo: app.ts

`BattleTanks-Frontend/src/app/app.ts` es el punto donde SignalR y los stores se encuentran.
En `ngOnInit`, después de `gameService.startConnection()`, registra un callback por cada evento
del Hub, y cada callback llama al método correspondiente del store:

```typescript
this.gameService.onTankMoved((playerName, x, y, direction) => {
  this.store.movePlayer(playerName, x, y, direction);
});
```

`game-canvas.component.ts` no sabe nada de SignalR: solo lee los signals de los stores para
dibujar el mapa, y llama a `gameService.sendMove`/`sendShoot` cuando el jugador aprieta una
tecla. Esa separación es la que permite testear los stores sin levantar SignalR (ver punto 5).

## 5. Flujo SignalR → SignalStore → UI

```mermaid
sequenceDiagram
    participant K as Teclado
    participant Canvas as game-canvas.ts
    participant Svc as game.service.ts
    participant Hub as GameHub (backend)
    participant App as app.ts
    participant Store as game.store.ts / bullet.store.ts

    K->>Canvas: keydown (mover/disparar)
    Canvas->>Svc: sendMove(playerName, direction)
    Svc->>Hub: connection.invoke("Move", ...)
    Hub->>Hub: GameRoomService valida y mueve el tanque
    Hub-->>App: connection.on("TankMoved", ...)
    App->>Store: store.movePlayer(...)
    Store-->>Canvas: signal actualizado (reactivo)
    Canvas->>Canvas: re-render con la nueva posición
```

## 6. Pruebas unitarias

Los stores tienen sus propios specs (`game.store.spec.ts`, `bullet.store.spec.ts`,
`map.store.spec.ts`, y ahora también `power-up.store.spec.ts`, `chat.store.spec.ts` y
`latency.store.spec.ts` de la actividad 3). Corren con Vitest:

```bash
npx ng test --watch=false
```

```
Test Files  6 passed (6)
     Tests  49 passed (49)
```

Cada spec valida que el método del store deja el signal de estado en la forma esperada después
de simular el evento correspondiente (por ejemplo, que `movePlayer` efectivamente cambia `x`/`y`
del jugador correcto y no toca a los demás), que es la forma de validar "los eventos SignalR
actualizan correctamente el store" sin necesidad de un browser real.

![alt text](image-1.png)

## Referencias

- [NgRx SignalStore](https://ngrx.io/guide/signals/signal-store)
- [Angular Signals](https://angular.dev/guide/signals)
- [@microsoft/signalr client](https://learn.microsoft.com/aspnet/core/signalr/javascript-client)
- [Vitest](https://vitest.dev)

## Conclusión

La integración SignalR-estado-UI ya era sólida antes de esta actividad, gracias al trabajo de
LB-2 y HMK-3. Lo que aporté fue documentar esa arquitectura con precisión (incluyendo por qué no
es NgRx clásico) y confirmar con las pruebas unitarias que el contrato entre `app.ts` y los
stores sigue siendo correcto después de sumar los eventos de power-up de la actividad 3.
