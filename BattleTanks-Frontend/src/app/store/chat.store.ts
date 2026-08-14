import { signalStore, withState, withMethods, patchState } from '@ngrx/signals';

export interface ChatMessage {
  playerName: string;
  message: string;
}

export const ChatStore = signalStore(
  { providedIn: 'root' },
  withState<{ messages: ChatMessage[] }>({ messages: [] }),
  withMethods((store) => ({
    addMessage(playerName: string, message: string): void {
      patchState(store, { messages: [...store.messages(), { playerName, message }] });
    },
    reset(): void {
      patchState(store, { messages: [] });
    },
  })),
);
