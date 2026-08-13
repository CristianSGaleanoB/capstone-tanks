import { parsePowerUpMqttEvent } from './mqtt-power-up-feed.service';

describe('parsePowerUpMqttEvent', () => {
  it('accepts a valid power-up MQTT envelope without a broker', () => {
    const payload = new TextEncoder().encode(JSON.stringify({
      eventId: 'event-1', eventType: 'power-up.collected', roomId: 4,
      occurredAt: '2026-08-12T12:00:00.000Z', powerUpId: 'power-up-1',
      type: 'HealthRegen', playerName: 'Cristian', x: null, y: null,
    }));

    expect(parsePowerUpMqttEvent(payload)).toMatchObject({
      eventId: 'event-1', roomId: 4, eventType: 'power-up.collected',
    });
  });

  it('rejects malformed MQTT payloads', () => {
    expect(parsePowerUpMqttEvent(new TextEncoder().encode('not-json'))).toBeNull();
  });
});
