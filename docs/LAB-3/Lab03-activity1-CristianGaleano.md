# Lab 03 - ACT 1

**Cristian Galeano**
**26-07-2026**

Este documento sigue los 3 puntos de la guía de la actividad.

## 1. Componente principal del juego

**Archivo:** `src/app/game-canvas/game-canvas.ts`

Este componente standalone ya existía desde el Lab 2 con el nombre `GameCanvas`
(`game-canvas.ts`) en vez de `game.component.ts`, pero cumple el mismo rol: no está declarado en
ningún módulo y contiene el canvas donde se dibuja el campo de batalla.

```html
<canvas #gameCanvas width="800" height="600"></canvas>
```

El canvas se redibuja automáticamente con un `effect()` de Angular cada vez que cambia el estado
de los jugadores en el `GameStore`.

Los estados de cada jugador ("Vivo", "Herido", "Muerto") se muestran con `@for` y `@switch` en el
panel del jugador, descrito en el punto 2.

## 2. Panel del jugador (HUD)

**Archivo:** `src/app/game-canvas/game-canvas.html`

Agregué un panel lateral que itera la lista de jugadores del `GameStore` y muestra, por cada
tanque, el nombre, la vida en corazones, la munición, la puntuación y el estado:

```html
<aside class="hud">
  @for (player of store.players(); track player.name) {
    <div class="hud-card">
      <h4>{{ player.name }}</h4>
      <p class="hearts">
        @for (i of [1,2,3,4,5]; track i) {
          <span>{{ i <= player.health ? '♥' : '♡' }}</span>
        }
      </p>
      <p>Munición: {{ player.ammo }} / {{ player.maxAmmo }}</p>
      <p>Puntos: {{ player.score }}</p>
      @switch (player.tankState) {
        @case ('alive') { <p class="state alive">Vivo</p> }
        @case ('hurt') { <p class="state hurt">Herido</p> }
        @case ('destroyed') { <p class="state destroyed">Muerto</p> }
      }
    </div>
  }
</aside>
```

El estilo retro (fondo oscuro, bordes duros, tipografía monoespaciada, colores planos para vida,
munición y estado) está en `game-canvas.scss`.

![alt text](image.png)

## 3. Sistema de puntuación visual

**Archivo:** `src/app/store/game.store.ts`

El modelo del jugador en el SignalStore incluye vida, munición, puntuación, dirección y estado:

```typescript
type Direction = 'up' | 'down' | 'left' | 'right';
type TankState = 'alive' | 'destroyed' | 'hurt' | 'respawning';

export interface Player {
  name: string;
  direction: Direction;
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  ammo: number;
  maxAmmo: number;
  score: number;
  tankState: TankState;
}
```

La creación de un jugador nuevo está centralizada en `createPlayer`, para que `addPlayer` y
`setPlayers` no repitan los mismos valores por defecto:

```typescript
function createPlayer(name: string, index: number): Player {
  return {
    name,
    ...spawnPointFor(index),
    direction: 'up',
    health: 5,
    maxHealth: 5,
    ammo: 3,
    maxAmmo: 3,
    score: 0,
    tankState: 'alive',
  };
}
```

Y el método que suma puntos:

```typescript
addScore(playerName: string, points: number): void {
  patchState(store, {
    players: store.players().map((p) =>
      p.name === playerName
        ? { ...p, score: p.score + points }
        : p
    ),
  });
},
```

Para incrementar la puntuación al destruir un obstáculo simulado, agregué en `game-canvas.ts` un
disparador de teclado: presionar `E` llama a `addScore` con el jugador actual y suma 10 puntos,
que se reflejan de inmediato en el HUD gracias al `GameStore`.

```typescript
} else if (event.key === 'e' || event.key === 'E') {
  this.store.addScore(this.gameService.playerName(), 10);
}
```



## Pruebas unitarias

**Archivo:** `src/app/store/game.store.spec.ts`

| Método probado | Qué verifica |
|---|---|
| `addScore` | Suma puntos al jugador correcto y acumula en llamadas sucesivas |
| `damageTank` | Reduce la vida, marca `'hurt'` y `'destroyed'` según corresponda, no baja de 0, no afecta a otros jugadores |
| `setPlayers` | Cada jugador recibe un punto de spawn distinto según su posición en la lista |

```bash
pnpm test
```

![alt text](image-1.png)
