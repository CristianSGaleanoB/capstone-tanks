import mqtt from 'k6/x/mqtt';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

export const mqttPub = new Counter('mqtt_messages_published');

export const options = {
  stages: [
    { duration: '20s', target: 3 },
    { duration: '20s', target: 3 },
    { duration: '10s', target: 0 },
  ],
};

export default function () {
  try {
    const client = new mqtt.Client({
      brokers: ['mqtt://localhost:1883'],
      clientID: `minimal-${__VU}-${Date.now()}`,
    });

    const msgPayload = JSON.stringify({ vu: __VU, ts: Date.now() });
    client.publish('test/channel', msgPayload, 0);

    mqttPub.add(1);
    check(true, { 'publish': true });
  } catch (e) {
    check(false, { 'error': false, msg: e.toString() });
  }
}
