import { Injectable, inject } from '@angular/core';
import mqtt, { MqttClient } from 'mqtt';
import { MQTT_WS_URL } from './config';
import { MqttPowerUpEvent, MqttPowerUpEventsStore } from './store/mqtt-power-up-events.store';

const POWER_UP_EVENTS_TOPIC = (roomId: number) => `tanks/rooms/${roomId}/power-ups`;

export function parsePowerUpMqttEvent(payload: Uint8Array): MqttPowerUpEvent | null {
  try {
    const event = JSON.parse(new TextDecoder().decode(payload)) as MqttPowerUpEvent;
    return event.eventId && event.roomId && event.occurredAt && event.eventType && event.type ? event : null;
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
    const topic = POWER_UP_EVENTS_TOPIC(roomId);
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
      this.client.on('error', (error) => console.warn('MQTT power-up feed error', error));
      this.client.on('message', (messageTopic, payload) => {
        const event = parsePowerUpMqttEvent(payload);
        if (!event || messageTopic !== POWER_UP_EVENTS_TOPIC(event.roomId)) {
          console.warn('Ignored invalid MQTT power-up event');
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
