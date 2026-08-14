import { TestBed } from '@angular/core/testing';
import { GameStore, PlayerSnapshot } from './game.store';

function snapshot(playerName: string, overrides: Partial<PlayerSnapshot> = {}): PlayerSnapshot {
  return {
    playerName,
    x: 1,
    y: 1,
    direction: 'up',
    health: 5,
    ammo: 3,
    score: 0,
    ...overrides,
  };
}

describe('GameStore', () => {
  function setup() {
    return TestBed.inject(GameStore);
  }

  describe('hydratePlayers', () => {
    it('should populate players from a full snapshot', () => {
      const store = setup();

      store.hydratePlayers([
        snapshot('Player1', { x: 1, y: 1 }),
        snapshot('Player2', { x: 18, y: 1 }),
      ]);

      expect(store.players().length).toBe(2);
      expect(store.players()[0]).toMatchObject({ name: 'Player1', x: 1, y: 1 });
      expect(store.players()[1]).toMatchObject({ name: 'Player2', x: 18, y: 1 });
    });

    it('should replace any previous players', () => {
      const store = setup();
      store.hydratePlayers([snapshot('Old')]);

      store.hydratePlayers([snapshot('New')]);

      expect(store.players().length).toBe(1);
      expect(store.players()[0].name).toBe('New');
    });

    it('should derive tankState from health', () => {
      const store = setup();

      store.hydratePlayers([
        snapshot('Alive', { health: 5 }),
        snapshot('Hurt', { health: 2 }),
        snapshot('Destroyed', { health: 0 }),
      ]);

      expect(store.players()[0].tankState).toBe('alive');
      expect(store.players()[1].tankState).toBe('hurt');
      expect(store.players()[2].tankState).toBe('destroyed');
    });
  });

  describe('upsertPlayer', () => {
    it('should add a new player', () => {
      const store = setup();

      store.upsertPlayer(snapshot('Player1'));

      expect(store.players().length).toBe(1);
      expect(store.players()[0].name).toBe('Player1');
    });

    it('should overwrite an existing player with the given state', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1', { health: 5, score: 0 }));

      store.upsertPlayer(snapshot('Player1', { health: 2, score: 10 }));

      expect(store.players().length).toBe(1);
      expect(store.players()[0]).toMatchObject({ health: 2, score: 10 });
    });

    it('should not affect other players', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));
      store.upsertPlayer(snapshot('Player2'));

      store.upsertPlayer(snapshot('Player1', { health: 1 }));

      expect(store.players()[1].health).toBe(5);
    });
  });

  it('should move a player to the confirmed position', () => {
    const store = setup();
    store.upsertPlayer(snapshot('Player1'));

    store.movePlayer('Player1', 5, 6, 'up');

    expect(store.players()[0]).toMatchObject({ x: 5, y: 6, direction: 'up' });
  });

  it('should not affect other players when moving one', () => {
    const store = setup();
    store.upsertPlayer(snapshot('Player1'));
    store.upsertPlayer(snapshot('Player2', { x: 18, y: 1 }));

    store.movePlayer('Player1', 5, 6, 'up');

    expect(store.players()[1]).toMatchObject({ x: 18, y: 1 });
  });

  it('should remove a player', () => {
    const store = setup();
    store.upsertPlayer(snapshot('Player1'));
    store.upsertPlayer(snapshot('Player2'));

    store.removePlayer('Player1');

    expect(store.players().length).toBe(1);
    expect(store.players()[0].name).toBe('Player2');
  });

  it('should compute playerCount', () => {
    const store = setup();

    expect(store.playerCount()).toBe(0);

    store.upsertPlayer(snapshot('Player1'));
    expect(store.playerCount()).toBe(1);

    store.upsertPlayer(snapshot('Player2'));
    expect(store.playerCount()).toBe(2);
  });

  it('should compute gameStarted when 2+ players', () => {
    const store = setup();

    expect(store.gameStarted()).toBe(false);

    store.upsertPlayer(snapshot('Player1'));
    expect(store.gameStarted()).toBe(false);

    store.upsertPlayer(snapshot('Player2'));
    expect(store.gameStarted()).toBe(true);
  });

  it('should clear all players on reset', () => {
    const store = setup();
    store.upsertPlayer(snapshot('Player1'));
    store.upsertPlayer(snapshot('Player2'));

    store.reset();

    expect(store.players().length).toBe(0);
  });

  describe('addScore', () => {
    it('should set the score of the matching player', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));
      store.upsertPlayer(snapshot('Player2'));

      store.addScore('Player1', 10);

      expect(store.players()[0].score).toBe(10);
      expect(store.players()[1].score).toBe(0);
    });

    it('should overwrite the previous score', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));

      store.addScore('Player1', 10);
      store.addScore('Player1', 15);

      expect(store.players()[0].score).toBe(15);
    });
  });

  describe('damageTank', () => {
    it('should set the health to the given value', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));

      store.damageTank('Player1', 3);

      expect(store.players()[0].health).toBe(3);
    });

    it('should mark the tank as hurt when health drops but stays above zero', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));

      store.damageTank('Player1', 3);

      expect(store.players()[0].tankState).toBe('hurt');
    });

    it('should mark the tank as destroyed when health reaches zero', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));

      store.damageTank('Player1', 0);

      expect(store.players()[0].health).toBe(0);
      expect(store.players()[0].tankState).toBe('destroyed');
    });

    it('should mark the tank as alive when health is back at max', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));

      store.damageTank('Player1', 3);
      store.damageTank('Player1', 5);

      expect(store.players()[0].tankState).toBe('alive');
    });

    it('should not affect other players', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));
      store.upsertPlayer(snapshot('Player2'));

      store.damageTank('Player1', 3);

      expect(store.players()[1].health).toBe(5);
    });
  });

  describe('setAmmo', () => {
    it('should set the ammo of the matching player', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));

      store.setAmmo('Player1', 2);

      expect(store.players()[0].ammo).toBe(2);
    });

    it('should not affect other players', () => {
      const store = setup();
      store.upsertPlayer(snapshot('Player1'));
      store.upsertPlayer(snapshot('Player2'));

      store.setAmmo('Player1', 0);

      expect(store.players()[1].ammo).toBe(3);
    });
  });
});
