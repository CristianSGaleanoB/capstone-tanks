import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { PowerUpType } from './power-up.store';

export interface MqttPowerUpEvent {
  eventId: string;
  eventType: 'power-up.spawned' | 'power-up.collected' | 'power-up.effect-ended';
  roomId: number;
  occurredAt: string;
  powerUpId: string | null;
  type: PowerUpType;
  playerName: string | null;
  x: number | null;
  y: number | null;
}

interface MqttPowerUpEventsState {
  events: Array<MqttPowerUpEvent & { deliveryLatencyMs: number }>;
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
        ? Math.round(samples.reduce((sum, event) => sum + event.deliveryLatencyMs, 0) / samples.length)
        : 0;
    }),
  })),
  withMethods((store) => ({
    record(event: MqttPowerUpEvent, receivedAt = Date.now()): void {
      const deliveryLatencyMs = Math.max(0, receivedAt - new Date(event.occurredAt).getTime());
      patchState(store, {
        events: [{ ...event, deliveryLatencyMs }, ...store.events()].slice(0, MAX_EVENTS),
      });
    },
    setConnectionState(connectionState: MqttPowerUpEventsState['connectionState']): void {
      patchState(store, { connectionState });
    },
    reset(): void {
      patchState(store, { events: [], connectionState: 'disconnected' });
    },
  }))
);
