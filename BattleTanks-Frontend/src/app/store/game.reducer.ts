import { createReducer, on } from "@ngrx/store";
import { addPlayer, movePlayer, removePlayer, shootPlayer } from "./game.actions";

export interface Player {
  name: string;
  x: number;
  y: number;
}

export interface GameState {
  players: Player[];
}

export const initialState: GameState = {
  players: []
};

export const gameReducer = createReducer(
  initialState,
  on(addPlayer, (state, { playerName }) => ({
    ...state,
    players: [...state.players, { name: playerName, x: 5, y: 3 }]
  })),
  on(movePlayer, (state, { playerName, direction }) => ({
    ...state,
    players: state.players.map(player =>
      player.name === playerName
        ? { ...player, x: player.x + (direction === "right" ? 1 : direction === "left" ? -1 : 0), y: player.y + (direction === "up" ? -1 : direction === "down" ? 1 : 0) }
        : player
    )
  })),
  on(shootPlayer, (state, {playerName}) => ({
    ...state
  })),
  on(removePlayer, (state, { playerName }) => ({
    ...state,
    players: state.players.filter(player => player.name !== playerName)
  }))
);