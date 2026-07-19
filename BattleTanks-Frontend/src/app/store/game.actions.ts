import { createAction, props } from "@ngrx/store";

export const addPlayer = createAction(
  "[Game] Add Player",
  props<{ playerName: string }>()
);

export const movePlayer = createAction(
  "[Game] Move Player",
  props<{ playerName: string; direction: string }>()
);

export const shootPlayer = createAction(
  "[Game] Shoot Player",
  props<{ playerName: string }>()
);

export const removePlayer = createAction(
  "[Game] Remove Player",
  props<{ playerName: string }>()
);

export const setPlayers = createAction(
  "[Game] Set Players",
  props<{ playerNames: string[] }>()
);
