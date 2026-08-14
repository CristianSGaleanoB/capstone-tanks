import { signalStore, withState, withMethods, patchState } from '@ngrx/signals';

export interface Bullet {
  id: string;
  ownerPlayerName: string;
  x: number;
  y: number;
  direction: 'up' | 'down' | 'left' | 'right';
}

export const BulletsStore = signalStore(
  { providedIn: 'root' },
  withState<{ bullets: Bullet[] }>({ bullets: [] }),
  withMethods((store) => ({
    addBullet(bullet: Bullet): void {
      patchState(store, { bullets: [...store.bullets(), bullet] });
    },
    removeBullet(id: string): void {
      patchState(store, { bullets: store.bullets().filter((b) => b.id !== id) });
    },
    updateBullet(id: string, x: number, y: number): void {
      patchState(store, {
        bullets: store.bullets().map((b) => (b.id === id ? { ...b, x, y } : b)),
      });
    },
    reset(): void {
      patchState(store, { bullets: [] });
    },
  })),
);
