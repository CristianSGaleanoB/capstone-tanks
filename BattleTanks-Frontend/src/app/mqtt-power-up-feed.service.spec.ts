import { parseGameMqttEvent } from './mqtt-power-up-feed.service';

describe('parseGameMqttEvent', () => {
  it('accepts a valid power-up MQTT envelope without a broker', () => {
    const payload = new TextEncoder().encode(
      JSON.stringify({
        eventId: 'event-1',
        eventType: 'power-up.collected',
        roomId: 4,
        occurredAt: '2026-08-12T12:00:00.000Z',
        powerUpId: 'power-up-1',
        type: 'HealthRegen',
        playerName: 'Cristian',
        x: null,
        y: null,
      }),
    );

    expect(parseGameMqttEvent(payload)).toMatchObject({
      eventId: 'event-1',
      roomId: 4,
      eventType: 'power-up.collected',
    });
  });

  it('accepts a confirmed tank collision envelope without a broker', () => {
    const payload = new TextEncoder().encode(
      JSON.stringify({
        eventId: 'event-2',
        eventType: 'tank.destroyed',
        roomId: 4,
        occurredAt: '2026-08-12T12:00:00.000Z',
        ownerPlayerName: 'Cristian',
        hitPlayerName: 'Ana',
        x: 5,
        y: 6,
        remainingHealth: 0,
        targetDestroyed: true,
      }),
    );

    expect(parseGameMqttEvent(payload)).toMatchObject({
      eventId: 'event-2',
      eventType: 'tank.destroyed',
      ownerPlayerName: 'Cristian',
      hitPlayerName: 'Ana',
      targetDestroyed: true,
    });
  });

  it('rejects malformed MQTT payloads', () => {
    expect(parseGameMqttEvent(new TextEncoder().encode('not-json'))).toBeNull();
  });
});
