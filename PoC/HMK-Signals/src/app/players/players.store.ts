import {
  signalStore,
  withState,
  withMethods,
  withComputed,
  patchState,
} from '@ngrx/signals';
import { computed } from '@angular/core';

export interface Player {
  id: number;
  name: string;
  score: number;
  health: number;
  x: number;
  y: number;
}

export interface PlayersState {
  players: Player[];
  selectedId: number | null;
}

const initialState: PlayersState = {
  players: [],
  selectedId: null,
};

export const PlayersStore = signalStore(
  { providedIn: 'root' },

  withState(initialState),

  withComputed((store) => ({
    playerCount: computed(() => store.players().length),
    selectedPlayer: computed(() => {
      const id = store.selectedId();
      if (id === null) return null;
      return store.players().find((p) => p.id === id) ?? null;
    }),
    topPlayer: computed(() => {
      if (store.players().length === 0) return null;
      return store.players().reduce((best, curr) =>
        curr.score > best.score ? curr : best
      );
    }),
  })),

  withMethods((store) => ({
    addPlayer(name: string): void {
      const newPlayer: Player = {
        id: store.players().length > 0
          ? Math.max(...store.players().map((p) => p.id)) + 1
          : 1,
        name,
        score: 0,
        health: 100,
        x: 0,
        y: 0,
      };
      patchState(store, { players: [...store.players(), newPlayer] });
    },

    removePlayer(id: number): void {
      patchState(store, {
        players: store.players().filter((p) => p.id !== id),
        selectedId: store.selectedId() === id ? null : store.selectedId(),
      });
    },

    selectPlayer(id: number | null): void {
      patchState(store, { selectedId: id });
    },

    updateScore(id: number, score: number): void {
      patchState(store, {
        players: store.players().map((p) =>
          p.id === id ? { ...p, score } : p
        ),
      });
    },

    updateHealth(id: number, health: number): void {
      patchState(store, {
        players: store.players().map((p) =>
          p.id === id ? { ...p, health: Math.max(0, health) } : p
        ),
      });
    },

    movePlayer(id: number, x: number, y: number): void {
      patchState(store, {
        players: store.players().map((p) =>
          p.id === id ? { ...p, x: p.x + x, y: p.y + y } : p
        ),
      });
    },
  }))
);
