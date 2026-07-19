import { TestBed } from '@angular/core/testing';
import { GameStore } from './game.store';

describe('GameStore', () => {
  function setup() {
    return TestBed.inject(GameStore);
  }

  it('should add a player', () => {
    const store = setup();

    store.addPlayer('Player1');

    expect(store.players().length).toBe(1);
    expect(store.players()[0].name).toBe('Player1');
  });

  it('should not add a duplicate player', () => {
    const store = setup();

    store.addPlayer('Player1');
    store.addPlayer('Player1');

    expect(store.players().length).toBe(1);
  });

  it('should assign spawn point based on index', () => {
    const store = setup();

    store.addPlayer('Player1');
    store.addPlayer('Player2');
    store.addPlayer('Player3');

    expect(store.players()[0]).toMatchObject({ name: 'Player1', x: 1, y: 1 });
    expect(store.players()[1]).toMatchObject({ name: 'Player2', x: 18, y: 1 });
    expect(store.players()[2]).toMatchObject({ name: 'Player3', x: 1, y: 13 });
  });

  it('should move player up', () => {
    const store = setup();
    store.addPlayer('Player1');

    store.movePlayer('Player1', 'up');

    expect(store.players()[0].y).toBe(0);
  });

  it('should move player down', () => {
    const store = setup();
    store.addPlayer('Player1');

    store.movePlayer('Player1', 'down');

    expect(store.players()[0].y).toBe(2);
  });

  it('should move player left', () => {
    const store = setup();
    store.addPlayer('Player1');

    store.movePlayer('Player1', 'left');

    expect(store.players()[0].x).toBe(0);
  });

  it('should move player right', () => {
    const store = setup();
    store.addPlayer('Player1');

    store.movePlayer('Player1', 'right');

    expect(store.players()[0].x).toBe(2);
  });

  it('should remove a player', () => {
    const store = setup();
    store.addPlayer('Player1');
    store.addPlayer('Player2');

    store.removePlayer('Player1');

    expect(store.players().length).toBe(1);
    expect(store.players()[0].name).toBe('Player2');
  });

  it('should set players from a list', () => {
    const store = setup();

    store.setPlayers(['A', 'B']);

    expect(store.players().length).toBe(2);
    expect(store.players()[0].name).toBe('A');
    expect(store.players()[1].name).toBe('B');
  });

  it('should compute playerCount', () => {
    const store = setup();

    expect(store.playerCount()).toBe(0);

    store.addPlayer('Player1');
    expect(store.playerCount()).toBe(1);

    store.addPlayer('Player2');
    expect(store.playerCount()).toBe(2);
  });

  it('should compute gameStarted when 2+ players', () => {
    const store = setup();

    // Initially no players
    expect(store.players().length).toBe(0);
    expect(store.playerCount()).toBe(0);
    expect(store.gameStarted()).toBe(false);

    store.addPlayer('Player1');
    expect(store.players().length).toBe(1);
    expect(store.playerCount()).toBe(1);
    expect(store.gameStarted()).toBe(false);

    store.addPlayer('Player2');
    expect(store.players().length).toBe(2);
    expect(store.playerCount()).toBe(2);
    // gameStarted should be true when 2+ players
    expect(store.gameStarted()).toBe(true);
  });
});
