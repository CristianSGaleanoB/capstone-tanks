import { TestBed } from '@angular/core/testing';
import { ChatStore } from './chat.store';

describe('ChatStore', () => {
  function setup() {
    return TestBed.inject(ChatStore);
  }

  it('should start with no messages', () => {
    const store = setup();

    expect(store.messages().length).toBe(0);
  });

  it('should add a message', () => {
    const store = setup();

    store.addMessage('Player1', 'hello');

    expect(store.messages().length).toBe(1);
    expect(store.messages()[0]).toMatchObject({ playerName: 'Player1', message: 'hello' });
  });

  it('should append messages in order', () => {
    const store = setup();
    store.addMessage('Player1', 'hi');

    store.addMessage('Player2', 'hey');

    expect(store.messages().map((m) => m.playerName)).toEqual(['Player1', 'Player2']);
  });

  it('should clear all messages on reset', () => {
    const store = setup();
    store.addMessage('Player1', 'hi');

    store.reset();

    expect(store.messages().length).toBe(0);
  });
});
