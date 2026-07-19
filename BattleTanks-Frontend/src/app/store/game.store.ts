import { computed } from '@angular/core';
import {
  signalStore,
  withState,
  withComputed,
  withMethods,
  patchState,
} from '@ngrx/signals';

export interface Player {
  name: string;
  x: number;
  y: number;
}

export interface GameState {
  players: Player[];
}

const SPAWN_POINTS = [
  { x: 1, y: 1 },
  { x: 18, y: 1 },
  { x: 1, y: 13 },
  { x: 18, y: 13 },
];

const initialState: GameState = {
  players: [],
};

function spawnPointFor(index: number): { x: number; y: number } {
  return SPAWN_POINTS[index] ?? { x: 5, y: 3 };
}

export const GameStore = signalStore(
  { providedIn: 'root' },

  withState(initialState),

  withComputed(({ players }) => ({
    playerCount: computed(() => players().length),
    gameStarted: computed(() => players().length >= 2),
  })),

  withMethods((store) => ({
    addPlayer(playerName: string): void {
      if (store.players().some((p) => p.name === playerName)) return;

      patchState(store, {
        players: [
          ...store.players(),
          { name: playerName, ...spawnPointFor(store.players().length) },
        ],
      });
    },

    removePlayer(playerName: string): void {
      patchState(store, {
        players: store.players().filter((p) => p.name !== playerName),
      });
    },

    movePlayer(playerName: string, direction: string): void {
      patchState(store, {
        players: store.players().map((p) =>
          p.name === playerName
            ? {
                ...p,
                x:
                  p.x +
                  (direction === 'right' ? 1 : direction === 'left' ? -1 : 0),
                y:
                  p.y +
                  (direction === 'up' ? -1 : direction === 'down' ? 1 : 0),
              }
            : p
        ),
      });
    },

    setPlayers(playerNames: string[]): void {
      patchState(store, {
        players: playerNames.map((name, i) => ({
          name,
          ...spawnPointFor(i),
        })),
      });
    },
  }))
);
