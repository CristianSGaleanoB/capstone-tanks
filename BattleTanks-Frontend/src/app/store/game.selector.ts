import { createFeatureSelector, createSelector } from "@ngrx/store";
import { GameState } from "./game.reducer";

export const selectGameState = createFeatureSelector<GameState>("game");

export const selectPlayers = createSelector(
    selectGameState,
    (state) => state.players
);
