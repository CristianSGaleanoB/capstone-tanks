import { computed } from '@angular/core';
import { signalStore, withState, withComputed, withMethods, patchState } from '@ngrx/signals';

type Direction = 'up' | 'down' | 'left' | 'right';
type TankState = 'alive' | 'destroyed' | 'hurt' | 'respawning';

const MAX_HEALTH = 5;
const MAX_AMMO = 3;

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
  ammoBoostExpiresAt: string | null;
  invulnerabilityExpiresAt: string | null;
}

export interface PlayerSnapshot {
  playerName: string;
  x: number;
  y: number;
  direction: string;
  health: number;
  ammo: number;
  score: number;
  ammoBoostExpiresAt?: string | null;
  invulnerabilityExpiresAt?: string | null;
}

export interface FinalScore {
  playerName: string;
  score: number;
}

export interface GameState {
  players: Player[];
  winnerPlayerName: string | null;
  finalScores: FinalScore[] | null;
}

const initialState: GameState = {
  players: [],
  winnerPlayerName: null,
  finalScores: null,
};

function playerFromSnapshot(snapshot: PlayerSnapshot): Player {
  return {
    name: snapshot.playerName,
    x: snapshot.x,
    y: snapshot.y,
    direction: snapshot.direction as Direction,
    health: snapshot.health,
    maxHealth: MAX_HEALTH,
    ammo: snapshot.ammo,
    maxAmmo: MAX_AMMO,
    score: snapshot.score,
    tankState: snapshot.health <= 0 ? 'destroyed' : snapshot.health < MAX_HEALTH ? 'hurt' : 'alive',
    ammoBoostExpiresAt: snapshot.ammoBoostExpiresAt ?? null,
    invulnerabilityExpiresAt: snapshot.invulnerabilityExpiresAt ?? null,
  };
}

export const GameStore = signalStore(
  { providedIn: 'root' },

  withState(initialState),

  withComputed(({ players }) => ({
    playerCount: computed(() => players().length),
    gameStarted: computed(() => players().length >= 2),
  })),

  withMethods((store) => ({
    hydratePlayers(snapshots: PlayerSnapshot[]): void {
      patchState(store, { players: snapshots.map(playerFromSnapshot) });
    },

    upsertPlayer(snapshot: PlayerSnapshot): void {
      const player = playerFromSnapshot(snapshot);
      const exists = store.players().some((p) => p.name === player.name);
      patchState(store, {
        players: exists
          ? store.players().map((p) => (p.name === player.name ? player : p))
          : [...store.players(), player],
      });
    },

    removePlayer(playerName: string): void {
      patchState(store, {
        players: store.players().filter((p) => p.name !== playerName),
      });
    },

    movePlayer(playerName: string, x: number, y: number, direction: string): void {
      patchState(store, {
        players: store
          .players()
          .map((p) =>
            p.name === playerName ? { ...p, x, y, direction: direction as Direction } : p,
          ),
      });
    },

    addScore(playerName: string, score: number): void {
      patchState(store, {
        players: store.players().map((p) => (p.name === playerName ? { ...p, score } : p)),
      });
    },

    setAmmo(playerName: string, ammo: number): void {
      patchState(store, {
        players: store.players().map((p) => (p.name === playerName ? { ...p, ammo } : p)),
      });
    },

    damageTank(playerName: string, health: number): void {
      patchState(store, {
        players: store.players().map((p) => {
          if (p.name !== playerName) return p;
          return {
            ...p,
            health,
            tankState: health <= 0 ? 'destroyed' : health < p.maxHealth ? 'hurt' : 'alive',
          };
        }),
      });
    },

    setBuffExpiry(
      playerName: string,
      buff: 'ammoBoost' | 'invulnerability',
      expiresAt: string | null,
    ): void {
      patchState(store, {
        players: store.players().map((p) => {
          if (p.name !== playerName) return p;
          return buff === 'ammoBoost'
            ? { ...p, ammoBoostExpiresAt: expiresAt }
            : { ...p, invulnerabilityExpiresAt: expiresAt };
        }),
      });
    },

    setWinner(playerName: string, finalScores: FinalScore[]): void {
      patchState(store, { winnerPlayerName: playerName, finalScores });
    },

    reset(): void {
      patchState(store, { players: [], winnerPlayerName: null, finalScores: null });
    },
  })),
);
