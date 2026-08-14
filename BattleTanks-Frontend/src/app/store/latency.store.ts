import { computed } from '@angular/core';
import { signalStore, withState, withComputed, withMethods, patchState } from '@ngrx/signals';

export interface LatencySample {
  kind: 'move' | 'shoot';
  ms: number;
}

interface LatencyState {
  samples: LatencySample[];
  pendingMoveSentAt: number | null;
  pendingShootSentAt: number | null;
}

const MAX_SAMPLES = 20;

const initialState: LatencyState = {
  samples: [],
  pendingMoveSentAt: null,
  pendingShootSentAt: null,
};

export const LatencyStore = signalStore(
  { providedIn: 'root' },

  withState(initialState),

  withComputed(({ samples }) => ({
    averageMs: computed(() => {
      const list = samples();
      if (!list.length) return 0;
      return Math.round(list.reduce((sum, s) => sum + s.ms, 0) / list.length);
    }),
  })),

  withMethods((store) => ({
    markMoveSent(): void {
      patchState(store, { pendingMoveSentAt: performance.now() });
    },

    markShootSent(): void {
      patchState(store, { pendingShootSentAt: performance.now() });
    },

    recordMoveEcho(): void {
      const sentAt = store.pendingMoveSentAt();
      if (sentAt === null) return;
      const ms = Math.round(performance.now() - sentAt);
      const sample: LatencySample = { kind: 'move', ms };
      patchState(store, {
        samples: [sample, ...store.samples()].slice(0, MAX_SAMPLES),
        pendingMoveSentAt: null,
      });
    },

    recordShootEcho(): void {
      const sentAt = store.pendingShootSentAt();
      if (sentAt === null) return;
      const ms = Math.round(performance.now() - sentAt);
      const sample: LatencySample = { kind: 'shoot', ms };
      patchState(store, {
        samples: [sample, ...store.samples()].slice(0, MAX_SAMPLES),
        pendingShootSentAt: null,
      });
    },

    reset(): void {
      patchState(store, initialState);
    },
  })),
);
