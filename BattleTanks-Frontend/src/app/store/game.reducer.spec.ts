import { gameReducer, initialState, GameState } from './game.reducer';
import { addPlayer, movePlayer, removePlayer, shootPlayer } from './game.actions';

describe('GameReducer', () => {
  it('should add a player with addPlayer', () => {
    const action = addPlayer({ playerName: 'TestPlayer' });
    const state = gameReducer(initialState, action);

    expect(state.players).toHaveLength(1);
    expect(state.players[0].name).toBe('TestPlayer');
    expect(state.players[0].x).toBe(5);
    expect(state.players[0].y).toBe(3);
  });

  it('should move the player up with movePlayer', () => {
    const baseState: GameState = {
      players: [{ name: 'TestPlayer', x: 0, y: 0 }]
    };

    const action = movePlayer({ playerName: 'TestPlayer', direction: 'up' });
    const state = gameReducer(baseState, action);

    expect(state.players[0].x).toBe(0);
    expect(state.players[0].y).toBe(-1);
  });

  it('should move the player down with movePlayer', () => {
    const baseState: GameState = {
      players: [{ name: 'TestPlayer', x: 0, y: 0 }]
    };

    const action = movePlayer({ playerName: 'TestPlayer', direction: 'down' });
    const state = gameReducer(baseState, action);

    expect(state.players[0].x).toBe(0);
    expect(state.players[0].y).toBe(1);
  });

  it('should move the player left with movePlayer', () => {
    const baseState: GameState = {
      players: [{ name: 'TestPlayer', x: 0, y: 0 }]
    };

    const action = movePlayer({ playerName: 'TestPlayer', direction: 'left' });
    const state = gameReducer(baseState, action);

    expect(state.players[0].x).toBe(-1);
    expect(state.players[0].y).toBe(0);
  });

  it('should move the player right with movePlayer', () => {
    const baseState: GameState = {
      players: [{ name: 'TestPlayer', x: 0, y: 0 }]
    };

    const action = movePlayer({ playerName: 'TestPlayer', direction: 'right' });
    const state = gameReducer(baseState, action);

    expect(state.players[0].x).toBe(1);
    expect(state.players[0].y).toBe(0);
  });

  it('should remove a player with removePlayer', () => {
    const baseState: GameState = {
      players: [
        { name: 'Player1', x: 0, y: 0 },
        { name: 'Player2', x: 0, y: 0 }
      ]
    };

    const action = removePlayer({ playerName: 'Player1' });
    const state = gameReducer(baseState, action);

    expect(state.players).toHaveLength(1);
    expect(state.players[0].name).toBe('Player2');
  });

  it('should not modify state with shootPlayer', () => {
    const baseState: GameState = {
      players: [{ name: 'TestPlayer', x: 0, y: 0 }]
    };

    const action = shootPlayer({ playerName: 'TestPlayer' });
    const state = gameReducer(baseState, action);

    expect(state.players).toHaveLength(1);
    expect(state.players[0].x).toBe(0);
    expect(state.players[0].y).toBe(0);
  });
});
