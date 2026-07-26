import { computed } from '@angular/core';
import {
  signalStore,
  withState,
  withComputed,
  withMethods,
  patchState,
} from '@ngrx/signals';

type Direction = 'up' | 'down' | 'left' | 'right' ;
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
  }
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
          createPlayer(playerName, store.players().length)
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
                direction: direction as Direction,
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
        players: playerNames.map((name, i) => createPlayer(name, i)),
      });
    },

    addScore(playerName: string, points: number): void {
      patchState(store, {
        players: store.players().map((p) =>
          p.name === playerName
            ? { ...p, score: p.score + points }
            : p
        ),
      });
    },

    useAmmo(playerName: string): void {
      patchState(store, {
        players: store.players().map((p) =>
          p.name === playerName
            ? { 
              ...p, 
              ammo: p.ammo <= 0 ? p.ammo : p.ammo - 1 }
            : p
        ),
      });
    },

    regenAmmo(): void {
      patchState(store, {
        players: store.players().map((p) => ({
          ...p,
          ammo: Math.min(p.maxAmmo, p.ammo + 1),
        })),
      });
    },


    damageTank(playerName: string, amount: number): void {
      patchState(store, {
        players: store.players().map((p) => {
          if (p.name !== playerName) return p;
          const health = Math.max(0, p.health - amount);
          return {
            ...p,
            health,
            tankState: health <= 0 ? 'destroyed' : health < p.maxHealth ? 'hurt' : p.tankState,
          };
        }),
      });
    },
  }))
);
