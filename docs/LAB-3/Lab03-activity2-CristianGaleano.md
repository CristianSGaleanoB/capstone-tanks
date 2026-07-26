# Lab 03 - ACT 2

**Cristian Galeano**
**26-07-2026**

## 1. Modelo del campo de batalla (SignalStore)

**Archivo:** `src/app/store/map.store.ts`

Creé un `MapStore` separado del `GameStore`, con su propio estado: una grilla de 20 columnas por
15 filas donde cada celda es `0` (vacía), `1` (pared indestructible) o `2` (pared destructible).
Los bordes del mapa son siempre indestructibles, y las 4 esquinas de spawn de los tanques quedan
libres:

```typescript
export type CellType = 0 | 1 | 2;

export interface MapState {
  cols: number;
  rows: number;
  cells: CellType[][];
}

function buildInitialMap(): CellType[][] {
  const cols = 20;
  const rows = 15;
  const cells: CellType[][] = [];

  for (let y = 0; y < rows; y++) {
    const row: CellType[] = [];
    for (let x = 0; x < cols; x++) {
      const isBorder = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
      row.push(isBorder ? 1 : 0);
    }
    cells.push(row);
  }

  [[3, 3], [3, 11], [16, 3], [16, 11], [10, 7]].forEach(([x, y]) => {
    cells[y][x] = 2;
  });

  return cells;
}

export const MapStore = signalStore(
  { providedIn: 'root' },
  withState<MapState>({ cols: 20, rows: 15, cells: buildInitialMap() }),
  withMethods((store) => ({
    destroyBlock(x: number, y: number): void {
      const cells = store.cells().map((row) => [...row]);
      if (cells[y]?.[x] === 2) {
        cells[y][x] = 0;
        patchState(store, { cells });
      }
    },
  }))
);
```

## 2. Renderizado del campo de batalla en el canvas

**Archivo:** `src/app/game-canvas/game-canvas.ts`

Dentro de `draw()`, antes de dibujar los tanques, recorro `mapStore.cells()` y pinto cada celda
según su tipo: gris para las paredes indestructibles y café para las destructibles. Las celdas
vacías no se dibujan, así se ve el fondo verde del campo.

```typescript
for (const [y, row] of this.mapStore.cells().entries()) {
  for (const [x, cell] of row.entries()) {
    if (cell === 0) continue;
    const px = x * 40;
    const py = y * 40;
    ctx.fillStyle = cell === 1 ? '#666666' : '#a1662f';
    ctx.fillRect(px, py, 40, 40);
    ctx.strokeStyle = '#000';
    ctx.strokeRect(px, py, 40, 40);
  }
}
```

![alt text](image-2.png)

## 3. Destrucción de bloques

**Archivo:** `src/app/game-canvas/game-canvas.ts`

Para probar `destroyBlock` sin tener todavía las balas de la Actividad 3, agregué una tecla
temporal (`Q`) que destruye el bloque justo arriba del tanque del jugador actual:

```typescript
} else if (event.key === 'q' || event.key === 'Q') {
  const me = this.store.players().find(p => p.name === this.gameService.playerName());
  if (me) this.mapStore.destroyBlock(me.x, me.y - 1);
}
```

Como el `MapStore` está en `providedIn: 'root'`, el cambio se refleja para todos los jugadores
conectados en el mismo cliente, no solo para el que presiona la tecla.

![alt text](image-3.png)

## Pruebas unitarias

**Archivo:** `src/app/store/map.store.spec.ts`

| Prueba | Qué verifica |
|---|---|
| Tamaño del mapa | La grilla tiene 20 columnas y 15 filas |
| Bordes | Las 4 esquinas del mapa son paredes indestructibles |
| Esquinas de spawn | Las 4 esquinas de spawn de los tanques quedan vacías |
| `destroyBlock` en pared destructible | Convierte la celda en vacía |
| `destroyBlock` en pared indestructible | No la modifica |
| `destroyBlock` en celda ya vacía | No la modifica |
| `destroyBlock` no afecta otros bloques | Solo cambia la celda indicada |

```bash
pnpm test
```
![alt text](image-4.png)
