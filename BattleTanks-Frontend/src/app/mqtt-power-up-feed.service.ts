import { Injectable, inject } from '@angular/core';
import mqtt, { MqttClient } from 'mqtt';
import { MQTT_WS_URL } from './config';
import { MqttGameEvent, MqttPowerUpEventsStore } from './store/mqtt-power-up-events.store';

const ROOM_EVENTS_TOPIC = (roomId: number) => `tanks/rooms/${roomId}/+`;
const isRoomEventTopic = (topic: string, roomId: number) =>
  topic === `tanks/rooms/${roomId}/power-ups` || topic === `tanks/rooms/${roomId}/collisions`;

export function parseGameMqttEvent(payload: Uint8Array): MqttGameEvent | null {
  try {
    const event = JSON.parse(new TextDecoder().decode(payload)) as MqttGameEvent;
    const validPowerUp = event.eventType.startsWith('power-up.') && !!event.type;
    const validCollision =
      (event.eventType === 'tank.hit' || event.eventType === 'tank.destroyed') &&
      !!event.ownerPlayerName &&
      !!event.hitPlayerName &&
      event.remainingHealth !== undefined &&
      event.targetDestroyed !== undefined;
    return event.eventId && event.roomId && event.occurredAt && (validPowerUp || validCollision)
      ? event
      : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class MqttPowerUpFeedService {
  private readonly store = inject(MqttPowerUpEventsStore);
  private client?: MqttClient;
  private subscribedTopic?: string;

  startRoom(roomId: number): void {
    const topic = ROOM_EVENTS_TOPIC(roomId);
    this.store.setConnectionState('connecting');

    if (!this.client) {
      this.client = mqtt.connect(MQTT_WS_URL, {
        clientId: `battle-tanks-${crypto.randomUUID()}`,
        clean: true,
        reconnectPeriod: 3_000,
      });
      this.client.on('connect', () => {
        this.store.setConnectionState('connected');
        this.subscribe(topic);
      });
      this.client.on('reconnect', () => this.store.setConnectionState('connecting'));
      this.client.on('close', () => this.store.setConnectionState('disconnected'));
      this.client.on('error', (error) => console.warn('MQTT game-event feed error', error));
      this.client.on('message', (messageTopic, payload) => {
        const event = parseGameMqttEvent(payload);
        if (!event || !isRoomEventTopic(messageTopic, event.roomId)) {
          console.warn('Ignored invalid MQTT game event');
          return;
        }
        this.store.record(event);
      });
    } else if (this.client.connected) {
      this.subscribe(topic);
    }
  }

  stop(): void {
    this.subscribedTopic = undefined;
    this.client?.end(true);
    this.client = undefined;
    this.store.reset();
  }

  hydrateHistory(events: MqttGameEvent[]): void {
    this.store.hydrate(events);
  }

  private subscribe(topic: string): void {
    if (!this.client || this.subscribedTopic === topic) return;
    if (this.subscribedTopic) this.client.unsubscribe(this.subscribedTopic);
    this.client.subscribe(topic, { qos: 1 }, (error) => {
      if (error) {
        console.warn(`Unable to subscribe to MQTT topic ${topic}`, error);
        return;
      }
      this.subscribedTopic = topic;
    });
  }
}
