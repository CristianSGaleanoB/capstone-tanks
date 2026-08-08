import { TestBed } from '@angular/core/testing';
import { PowerUpsStore } from './power-up.store';

describe('PowerUpsStore', () => {
  function setup() {
    return TestBed.inject(PowerUpsStore);
  }

  it('should start with no power-ups', () => {
    const store = setup();

    expect(store.powerUps().length).toBe(0);
  });

  it('should hydrate power-ups from a snapshot', () => {
    const store = setup();

    store.hydratePowerUps([
      { id: '1', type: 'AmmoBoost', x: 2, y: 2 },
      { id: '2', type: 'HealthRegen', x: 4, y: 4 },
    ]);

    expect(store.powerUps().length).toBe(2);
  });

  it('should replace any previous power-ups on hydrate', () => {
    const store = setup();
    store.hydratePowerUps([{ id: '1', type: 'AmmoBoost', x: 2, y: 2 }]);

    store.hydratePowerUps([{ id: '2', type: 'Invulnerability', x: 5, y: 5 }]);

    expect(store.powerUps().length).toBe(1);
    expect(store.powerUps()[0].id).toBe('2');
  });

  it('should add a power-up', () => {
    const store = setup();

    store.addPowerUp({ id: '1', type: 'AmmoBoost', x: 2, y: 2 });

    expect(store.powerUps().length).toBe(1);
    expect(store.powerUps()[0]).toMatchObject({ id: '1', type: 'AmmoBoost', x: 2, y: 2 });
  });

  it('should remove a power-up by id', () => {
    const store = setup();
    store.addPowerUp({ id: '1', type: 'AmmoBoost', x: 2, y: 2 });
    store.addPowerUp({ id: '2', type: 'HealthRegen', x: 4, y: 4 });

    store.removePowerUp('1');

    expect(store.powerUps().length).toBe(1);
    expect(store.powerUps()[0].id).toBe('2');
  });

  it('should clear all power-ups on reset', () => {
    const store = setup();
    store.addPowerUp({ id: '1', type: 'AmmoBoost', x: 2, y: 2 });

    store.reset();

    expect(store.powerUps().length).toBe(0);
  });
});
