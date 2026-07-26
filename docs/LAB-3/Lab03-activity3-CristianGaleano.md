# Lab 03 - ACT 3

**Cristian Galeano**
**26-07-2026**

## 1. Tanque principal y movimiento orientado

**Archivo:** `src/app/game-canvas/game-canvas.ts`

El cañón del tanque ahora rota según `player.direction` en vez de apuntar siempre hacia arriba:

```typescript
const barrelLength = 12;
const dirVectors: Record<string, [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const [dx, dy] = dirVectors[player.direction];

ctx.beginPath();
ctx.moveTo(px + 20, py + 20);
ctx.lineTo(px + 20 + dx * barrelLength, py + 20 + dy * barrelLength);
ctx.stroke();
```

`movePlayer` en `game.store.ts` guarda la dirección junto con la posición, así el cañón siempre
refleja hacia dónde se movió el tanque por última vez.

Antes de enviar un movimiento al servidor, valido localmente contra el mapa y contra los demás
tanques, para no atravesar paredes ni superponerme con otro jugador:

```typescript
private canMoveTo(x: number, y: number): boolean {
  const cell = this.mapStore.cells()[y]?.[x];
  if (cell === undefined || cell === 1 || cell === 2) return false;
  return !this.store.players().some(p => p.x === x && p.y === y);
}
```

![alt text](image-5.png)

## 2. Disparo con munición limitada

**Archivo:** `src/app/store/game.store.ts`

La munición se resta al disparar y no baja de 0:

```typescript
useAmmo(playerName: string): void {
  patchState(store, {
    players: store.players().map((p) =>
      p.name === playerName
        ? { ...p, ammo: p.ammo <= 0 ? p.ammo : p.ammo - 1 }
        : p
    ),
  });
},
```

Y se regenera 1 cada 2 segundos, sin pasarse del máximo:

```typescript
regenAmmo(): void {
  patchState(store, {
    players: store.players().map((p) => ({
      ...p,
      ammo: Math.min(p.maxAmmo, p.ammo + 1),
    })),
  });
},
```

## 3. Balas: modelo, colisión y sincronización multijugador

**Archivo:** `src/app/store/bullet.store.ts`

Cada bala vive en su propio `BulletsStore`, separado del `GameStore` y del `MapStore`:

```typescript
export interface Bullet {
  id: string;
  ownerPlayerName: string;
  x: number;
  y: number;
  direction: 'up' | 'down' | 'left' | 'right';
}
```

**Archivo:** `src/app/game-canvas/game-canvas.ts`

Cada 150 ms, `tickBullets()` avanza las balas una celda en su dirección y revisa qué encuentran:
una pared indestructible o el borde del mapa las elimina, una pared destructible se destruye y
suma 10 puntos a quien disparó, y un tanque rival pierde 1 de vida (y si queda en 0, suma 50
puntos extra a quien disparó).

Para que las dos pantallas conectadas vean exactamente lo mismo, agregué 6 métodos al `GameHub`
(`SpawnBullet`, `MoveBullet`, `RemoveBullet`, `DestroyBlock`, `TankHit`, `UpdateScore`). Cada uno
retransmite el evento a los demás clientes del grupo (`Clients.OthersInGroup`), y solo la pestaña
de quien disparó la bala calcula su física; las demás solo reciben y aplican el resultado:

```typescript
private tickBullets(): void {
  const myName = this.gameService.playerName();
  for (const bullet of this.bulletsStore.bullets()) {
    if (bullet.ownerPlayerName !== myName) continue;
    // calcula la siguiente posición, colisión con pared o tanque,
    // y transmite el resultado con this.gameService.moveBullet / destroyBlock / tankHit
  }
}
```

![alt text](image-6.png)

## Pruebas unitarias

**Archivos:** `src/app/store/game.store.spec.ts`, `src/app/store/bullet.store.spec.ts`

| Método probado | Qué verifica |
|---|---|
| `useAmmo` | Reduce la munición en 1 y no baja de 0 |
| `regenAmmo` | Suma 1 de munición a todos los jugadores sin pasar el máximo |
| `BulletsStore.addBullet` | Agrega una bala nueva a la lista |
| `BulletsStore.removeBullet` | Elimina solo la bala indicada por id |
| `BulletsStore.updateBullet` | Actualiza la posición de una bala sin afectar a las demás |

```bash
pnpm test
```

![alt text](image-7.png)
