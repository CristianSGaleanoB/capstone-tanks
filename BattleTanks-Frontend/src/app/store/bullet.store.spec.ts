import { TestBed } from '@angular/core/testing';
import { BulletsStore } from './bullet.store';

describe('BulletsStore', () => {
  function setup() {
    return TestBed.inject(BulletsStore);
  }

  it('should start with no bullets', () => {
    const store = setup();

    expect(store.bullets().length).toBe(0);
  });

  it('should add a bullet', () => {
    const store = setup();

    store.addBullet({ id: '1', ownerPlayerName: 'Player1', x: 5, y: 5, direction: 'up' });

    expect(store.bullets().length).toBe(1);
    expect(store.bullets()[0]).toMatchObject({ id: '1', x: 5, y: 5, direction: 'up' });
  });

  it('should remove a bullet by id', () => {
    const store = setup();
    store.addBullet({ id: '1', ownerPlayerName: 'Player1', x: 5, y: 5, direction: 'up' });
    store.addBullet({ id: '2', ownerPlayerName: 'Player2', x: 3, y: 3, direction: 'down' });

    store.removeBullet('1');

    expect(store.bullets().length).toBe(1);
    expect(store.bullets()[0].id).toBe('2');
  });

  it('should update a bullet position without affecting others', () => {
    const store = setup();
    store.addBullet({ id: '1', ownerPlayerName: 'Player1', x: 5, y: 5, direction: 'up' });
    store.addBullet({ id: '2', ownerPlayerName: 'Player2', x: 3, y: 3, direction: 'down' });

    store.updateBullet('1', 5, 4);

    expect(store.bullets()[0]).toMatchObject({ x: 5, y: 4 });
    expect(store.bullets()[1]).toMatchObject({ x: 3, y: 3 });
  });
});
