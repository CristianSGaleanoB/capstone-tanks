import { computed } from '@angular/core';
import { signalStore, withState, withComputed, withMethods, patchState } from '@ngrx/signals';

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

  [
    [3, 3],
    [3, 11],
    [16, 3],
    [16, 11],
    [10, 7],
  ].forEach(([x, y]) => {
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

    applyDestroyedBlocks(blocks: { x: number; y: number }[]): void {
      const cells = store.cells().map((row) => [...row]);
      for (const { x, y } of blocks) {
        if (cells[y]?.[x] === 2) {
          cells[y][x] = 0;
        }
      }
      patchState(store, { cells });
    },

    reset(): void {
      patchState(store, { cells: buildInitialMap() });
    },
  })),
);
