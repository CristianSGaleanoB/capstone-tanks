# Lab 05 - ACT 3

**Cristian Galeano**
**08-08-2026**

## 1. Movimiento, disparo y chat desde el canvas

`game-canvas.component.ts` ya enviaba movimiento y disparo por SignalR desde labs anteriores
(`@HostListener('document:keydown')` llamando a `gameService.sendMove`/`sendShoot`). Lo que era
nuevo para esta actividad era el chat: hasta LB-4, el chat vivía en un signal local de
`waiting-room.ts`, así que una vez que la partida arrancaba y el jugador pasaba al canvas, el
historial de chat desaparecía de la vista.

Moví esa suscripción a `onPlayerMessage` a `app.ts` (el mismo lugar donde se conectan todos los
demás eventos del Hub) y creé `ChatStore`, un SignalStore más, para que el historial de mensajes
sea compartido entre la sala de espera y la partida en curso. `waiting-room.ts` y
`game-canvas.ts` ahora leen del mismo store en vez de tener cada uno su propia copia del chat.

## 2. Power-ups: AmmoBoost, HealthRegen, Invulnerability

Esta era la parte que realmente faltaba: el backend ya tenía munición, vida y colisiones, pero no
existían power-ups en ningún lado del proyecto. La implementación es servidor-autoritativa,
siguiendo el mismo patrón que ya usa el juego para balas y bloques:

- `GameLoopBackgroundService` genera un power-up cada 8 segundos (hasta un máximo de 3 activos a
  la vez) en una posición libre del mapa, y lo transmite con `PowerUpSpawned`.
- En cada tick, si la posición de un tanque coincide con la de un power-up, se aplica el efecto y
  se transmite `PowerUpCollected`:
  - **AmmoBoost**: munición infinita durante 10 segundos (el chequeo de munición se saltea
    mientras el buff está activo).
  - **HealthRegen**: restaura la vida al máximo de una sola vez.
  - **Invulnerability**: durante 8 segundos, los impactos de bala no le bajan vida ni cuentan
    como `TankHit` para el jugador (la bala igual se destruye al pegar, pero no hay daño).
- Cuando un efecto con duración vence, se transmite `PowerUpEffectEnded`.

En el frontend, `PowerUpsStore` mantiene los power-ups activos en el mapa (se hidrata desde
`GameStateSnapshot` al entrar y se actualiza con los eventos de spawn/recolección), y
`game.store.ts` guarda por jugador si tiene un buff activo y hasta cuándo. `game-canvas.ts`
dibuja los power-ups en el mapa y un anillo de color alrededor del tanque que tiene un buff activo
(cian para invulnerabilidad, amarillo para munición infinita).

Verifiqué el flujo completo conectándome directamente al Hub (sin pasar por Angular) y dejándolo
correr el tiempo suficiente para ver aparecer power-ups reales:

```
PowerUpSpawned ["cd75c5c5-...","HealthRegen",11,6]
PowerUpSpawned ["837636db-...","Invulnerability",18,2]
PowerUpSpawned ["df04735b-...","HealthRegen",11,4]
```

![alt text](image-2.png)

## 3. Sincronización de estado completa

Con esto, los tres tipos de estado que pide la actividad (posiciones, chat, power-ups) viajan por
el mismo canal y llegan a todos los clientes conectados al grupo de la sala: posiciones y balas
desde labs anteriores, chat ahora visible durante toda la partida (no solo en la sala de espera),
y power-ups nuevos de punta a punta. Un jugador que se une a mitad de partida recibe los tres en
el mismo `GameStateSnapshot` inicial, así que no hay estado "perdido" por haberse conectado tarde
(excepto el historial de chat previo, que no persiste, es solo de la sesión).

## 4. Benchmarking de eventos SignalR

Hasta LB-4 solo se medían tiempos de la API REST (crear sala, unirse). Para esta actividad
extendí esa idea a los eventos en tiempo real: `LatencyStore` guarda un timestamp
(`performance.now()`) cada vez que se invoca `sendMove` o `sendShoot`, y cuando llega el evento
eco correspondiente para el propio jugador (`TankMoved`/`BulletSpawned` con mi propio nombre de
jugador), calcula la diferencia. Guarda las últimas 20 muestras y expone el promedio.

```typescript
gameCanvas.sendMove(direction) {
  this.latencyStore.markMoveSent();
  this.gameService.sendMove(this.playerName, direction);
}
```

El promedio se muestra en la barra de herramientas del canvas. En localhost, con backend y
frontend en la misma máquina, los valores son de un solo dígito de milisegundos la mayoría de las
veces; la referencia real (capturada jugando, con más de un jugador conectado) va en la captura
de pantalla.

![alt text](image-3.png)

## Referencias

- [SignalR: mensajes y streaming](https://learn.microsoft.com/aspnet/core/signalr/streaming)
- [MDN: Performance.now()](https://developer.mozilla.org/es/docs/Web/API/Performance/now)
- [NgRx SignalStore](https://ngrx.io/guide/signals/signal-store)

## Conclusiones del avance del capstone

Con este laboratorio, Battle Tanks pasa de sincronizar solo posiciones y balas a sincronizar todo
el estado relevante de una partida en tiempo real: movimiento, disparos, colisiones, chat y ahora
power-ups, todo servidor-autoritativo y transmitido por los mismos grupos de SignalR que separan
cada sala desde LB-4. La arquitectura elegida en LB-2 (SignalStore en vez de NgRx clásico) se
sostuvo bien al escalar: agregar un tercer tipo de estado sincronizado (power-ups) no requirió
tocar cómo funcionan los stores existentes, solo sumar uno nuevo con el mismo patrón. Lo que
queda pendiente para el capstone es medir esta latencia bajo carga real con varios jugadores
simultáneos, no solo en localhost con un cliente de prueba.
