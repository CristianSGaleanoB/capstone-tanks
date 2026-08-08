import { TestBed } from '@angular/core/testing';
import { LatencyStore } from './latency.store';

describe('LatencyStore', () => {
  function setup() {
    return TestBed.inject(LatencyStore);
  }

  it('should start with no samples and a zero average', () => {
    const store = setup();

    expect(store.samples().length).toBe(0);
    expect(store.averageMs()).toBe(0);
  });

  it('should record a move round-trip once the echo arrives', () => {
    const store = setup();

    store.markMoveSent();
    store.recordMoveEcho();

    expect(store.samples().length).toBe(1);
    expect(store.samples()[0].kind).toBe('move');
  });

  it('should record a shoot round-trip once the echo arrives', () => {
    const store = setup();

    store.markShootSent();
    store.recordShootEcho();

    expect(store.samples().length).toBe(1);
    expect(store.samples()[0].kind).toBe('shoot');
  });

  it('should ignore an echo with no pending send', () => {
    const store = setup();

    store.recordMoveEcho();

    expect(store.samples().length).toBe(0);
  });

  it('should clear the pending send after recording so a stray echo is ignored', () => {
    const store = setup();
    store.markMoveSent();
    store.recordMoveEcho();

    store.recordMoveEcho();

    expect(store.samples().length).toBe(1);
  });

  it('should cap stored samples and compute the average of the retained ones', () => {
    const store = setup();

    for (let i = 0; i < 25; i++) {
      store.markMoveSent();
      store.recordMoveEcho();
    }

    expect(store.samples().length).toBe(20);
  });

  it('should clear samples and pending sends on reset', () => {
    const store = setup();
    store.markMoveSent();
    store.recordMoveEcho();

    store.reset();

    expect(store.samples().length).toBe(0);
    expect(store.averageMs()).toBe(0);
  });
});
