import { signalStore, withState, withMethods, patchState } from '@ngrx/signals';

export type PowerUpType = 'AmmoBoost' | 'HealthRegen' | 'Invulnerability';

export interface PowerUp {
  id: string;
  type: PowerUpType;
  x: number;
  y: number;
}

export const PowerUpsStore = signalStore(
  { providedIn: 'root' },
  withState<{ powerUps: PowerUp[] }>({ powerUps: [] }),
  withMethods((store) => ({
    hydratePowerUps(powerUps: PowerUp[]): void {
      patchState(store, { powerUps });
    },
    addPowerUp(powerUp: PowerUp): void {
      patchState(store, { powerUps: [...store.powerUps(), powerUp] });
    },
    removePowerUp(id: string): void {
      patchState(store, { powerUps: store.powerUps().filter((p) => p.id !== id) });
    },
    reset(): void {
      patchState(store, { powerUps: [] });
    },
  })),
);
