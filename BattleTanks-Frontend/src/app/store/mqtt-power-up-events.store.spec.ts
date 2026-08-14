import { TestBed } from '@angular/core/testing';
import { MqttPowerUpEventsStore } from './mqtt-power-up-events.store';

describe('MqttPowerUpEventsStore', () => {
  it('keeps MQTT events separate from game state and records delivery latency', () => {
    const store = TestBed.inject(MqttPowerUpEventsStore);
    const occurredAt = new Date(1_000).toISOString();

    store.record(
      {
        eventId: 'event-1',
        eventType: 'power-up.spawned',
        roomId: 7,
        occurredAt,
        powerUpId: 'power-up-1',
        type: 'AmmoBoost',
        playerName: null,
        x: 2,
        y: 3,
      },
      1_125,
    );

    expect(store.events()).toHaveLength(1);
    expect(store.events()[0].deliveryLatencyMs).toBe(125);
    expect(store.averageDeliveryLatencyMs()).toBe(125);
  });

  it('hydrates room history once and ignores QoS redeliveries without changing latency metrics', () => {
    const store = TestBed.inject(MqttPowerUpEventsStore);
    const historicalEvent = {
      eventId: 'event-history-1',
      eventType: 'tank.hit' as const,
      roomId: 7,
      occurredAt: new Date(1_000).toISOString(),
      ownerPlayerName: 'player-1',
      hitPlayerName: 'player-2',
      x: 4,
      y: 5,
      remainingHealth: 2,
      targetDestroyed: false,
    };

    store.hydrate([historicalEvent]);
    store.record(historicalEvent, 2_000);
    store.hydrate([historicalEvent]);

    expect(store.events()).toHaveLength(1);
    expect(store.events()[0]).toMatchObject({ eventId: 'event-history-1', deliveryLatencyMs: 0 });
    expect(store.averageDeliveryLatencyMs()).toBe(0);
  });
});
