import { TestBed } from '@angular/core/testing';
import { MapStore } from './map.store';

describe('MapStore', () => {
  function setup() {
    return TestBed.inject(MapStore);
  }

  it('should build a 20x15 map', () => {
    const store = setup();

    expect(store.cols()).toBe(20);
    expect(store.rows()).toBe(15);
    expect(store.cells().length).toBe(15);
    expect(store.cells()[0].length).toBe(20);
  });

  it('should surround the map with indestructible border walls', () => {
    const store = setup();
    const cells = store.cells();

    expect(cells[0][0]).toBe(1);
    expect(cells[0][19]).toBe(1);
    expect(cells[14][0]).toBe(1);
    expect(cells[14][19]).toBe(1);
  });

  it('should leave the spawn corners empty', () => {
    const store = setup();
    const cells = store.cells();

    expect(cells[1][1]).toBe(0);
    expect(cells[1][18]).toBe(0);
    expect(cells[13][1]).toBe(0);
    expect(cells[13][18]).toBe(0);
  });

  describe('destroyBlock', () => {
    it('should turn a destructible block into an empty cell', () => {
      const store = setup();

      store.destroyBlock(3, 3);

      expect(store.cells()[3][3]).toBe(0);
    });

    it('should not affect an indestructible wall', () => {
      const store = setup();

      store.destroyBlock(0, 0);

      expect(store.cells()[0][0]).toBe(1);
    });

    it('should not affect an already empty cell', () => {
      const store = setup();

      store.destroyBlock(5, 5);

      expect(store.cells()[5][5]).toBe(0);
    });

    it('should not affect other blocks', () => {
      const store = setup();

      store.destroyBlock(3, 3);

      expect(store.cells()[3][16]).toBe(2);
    });
  });
});
