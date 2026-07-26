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

  it('should give each player a distinct spawn point when set from a list', () => {
    const store = setup();

    store.setPlayers(['A', 'B', 'C']);

    expect(store.players()[0]).toMatchObject({ x: 1, y: 1 });
    expect(store.players()[1]).toMatchObject({ x: 18, y: 1 });
    expect(store.players()[2]).toMatchObject({ x: 1, y: 13 });
  });

  describe('addScore', () => {
    it('should add points to the matching player', () => {
      const store = setup();
      store.addPlayer('Player1');
      store.addPlayer('Player2');

      store.addScore('Player1', 10);

      expect(store.players()[0].score).toBe(10);
      expect(store.players()[1].score).toBe(0);
    });

    it('should accumulate score across multiple calls', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.addScore('Player1', 10);
      store.addScore('Player1', 5);

      expect(store.players()[0].score).toBe(15);
    });
  });

  describe('damageTank', () => {
    it('should reduce health by the given amount', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.damageTank('Player1', 2);

      expect(store.players()[0].health).toBe(3);
    });

    it('should mark the tank as hurt when health drops but stays above zero', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.damageTank('Player1', 2);

      expect(store.players()[0].tankState).toBe('hurt');
    });

    it('should mark the tank as destroyed when health reaches zero', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.damageTank('Player1', 5);

      expect(store.players()[0].health).toBe(0);
      expect(store.players()[0].tankState).toBe('destroyed');
    });

    it('should not let health go below zero', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.damageTank('Player1', 999);

      expect(store.players()[0].health).toBe(0);
    });

    it('should not affect other players', () => {
      const store = setup();
      store.addPlayer('Player1');
      store.addPlayer('Player2');

      store.damageTank('Player1', 2);

      expect(store.players()[1].health).toBe(5);
    });
  });

  describe('useAmmo', () => {
    it('should reduce ammo by 1', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.useAmmo('Player1');

      expect(store.players()[0].ammo).toBe(2);
    });

    it('should not let ammo go below 0', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.useAmmo('Player1');
      store.useAmmo('Player1');
      store.useAmmo('Player1');
      store.useAmmo('Player1');

      expect(store.players()[0].ammo).toBe(0);
    });
  });

  describe('regenAmmo', () => {
    it('should add 1 ammo to every player', () => {
      const store = setup();
      store.addPlayer('Player1');
      store.addPlayer('Player2');
      store.useAmmo('Player1');

      store.regenAmmo();

      expect(store.players()[0].ammo).toBe(3);
      expect(store.players()[1].ammo).toBe(3);
    });

    it('should not let ammo go above maxAmmo', () => {
      const store = setup();
      store.addPlayer('Player1');

      store.regenAmmo();

      expect(store.players()[0].ammo).toBe(3);
    });
  });
});
