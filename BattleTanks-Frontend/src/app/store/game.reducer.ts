import { createReducer, on } from "@ngrx/store";
import { addPlayer, movePlayer, removePlayer, setPlayers, shootPlayer } from "./game.actions";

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

export const initialState: GameState = {
  players: []
};

function spawnPointFor(index: number): { x: number; y: number } {
  return SPAWN_POINTS[index] ?? { x: 5, y: 3 };
}

export const gameReducer = createReducer(
  initialState,
  on(addPlayer, (state, { playerName }) => ({
    ...state,
    players: state.players.some(p => p.name === playerName)
      ? state.players
      : [...state.players, { name: playerName, ...spawnPointFor(state.players.length) }]
  })),
  on(movePlayer, (state, { playerName, direction }) => ({
    ...state,
    players: state.players.map(player =>
      player.name === playerName
        ? { ...player, x: player.x + (direction === "right" ? 1 : direction === "left" ? -1 : 0), y: player.y + (direction === "up" ? -1 : direction === "down" ? 1 : 0) }
        : player
    )
  })),
  on(shootPlayer, (state) => state),
  on(removePlayer, (state, { playerName }) => ({
    ...state,
    players: state.players.filter(player => player.name !== playerName)
  })),
  on(setPlayers, (state, { playerNames }) => ({
    ...state,
    players: playerNames.map((name, i) => ({ name, ...spawnPointFor(i) }))
  }))
);