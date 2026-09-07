import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { PowerUpType } from './power-up.store';

export interface MqttGameEvent {
  eventId: string;
  eventType:
    | 'power-up.spawned'
    | 'power-up.collected'
    | 'power-up.effect-ended'
    | 'tank.hit'
    | 'tank.destroyed'
    | 'chat.message';
  roomId: number;
  occurredAt: string;
  powerUpId?: string | null;
  type?: PowerUpType | null;
  playerName?: string | null;
  ownerPlayerName?: string | null;
  hitPlayerName?: string | null;
  x: number | null;
  y: number | null;
  remainingHealth?: number | null;
  targetDestroyed?: boolean | null;
  message?: string | null;
}

interface MqttPowerUpEventsState {
  events: Array<MqttGameEvent & { deliveryLatencyMs: number }>;
  connectionState: 'disconnected' | 'connecting' | 'connected';
}

const MAX_EVENTS = 50;

export const MqttPowerUpEventsStore = signalStore(
  { providedIn: 'root' },
  withState<MqttPowerUpEventsState>({ events: [], connectionState: 'disconnected' }),
  withComputed(({ events }) => ({
    averageDeliveryLatencyMs: computed(() => {
      const samples = events();
      return samples.length
        ? Math.round(
            samples.reduce((sum, event) => sum + event.deliveryLatencyMs, 0) / samples.length,
          )
        : 0;
    }),
  })),
  withMethods((store) => ({
    record(event: MqttGameEvent, receivedAt = Date.now()): void {
      if (store.events().some((existingEvent) => existingEvent.eventId === event.eventId)) return;
      const deliveryLatencyMs = Math.max(0, receivedAt - new Date(event.occurredAt).getTime());
      patchState(store, {
        events: [{ ...event, deliveryLatencyMs }, ...store.events()].slice(0, MAX_EVENTS),
      });
    },
    hydrate(events: MqttGameEvent[]): void {
      const seenEventIds = new Set(store.events().map((event) => event.eventId));
      const hydratedEvents = events
        .filter((event) => !seenEventIds.has(event.eventId))
        .map((event) => {
          seenEventIds.add(event.eventId);
          return { ...event, deliveryLatencyMs: 0 };
        });
      if (hydratedEvents.length) {
        patchState(store, { events: [...hydratedEvents, ...store.events()].slice(0, MAX_EVENTS) });
      }
    },
    setConnectionState(connectionState: MqttPowerUpEventsState['connectionState']): void {
      patchState(store, { connectionState });
    },
    reset(): void {
      patchState(store, { events: [], connectionState: 'disconnected' });
    },
  })),
);
