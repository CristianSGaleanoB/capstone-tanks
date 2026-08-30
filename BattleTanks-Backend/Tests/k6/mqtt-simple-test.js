import mqtt from 'k6/x/mqtt';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

export const options = {
  stages: [
    { duration: '10s', target: 5 },
    { duration: '20s', target: 5 },
    { duration: '10s', target: 0 },
  ],
};

export const messagesPublished = new Counter('mqtt_messages_published');

export default function () {
  const client = new mqtt.Client({
    brokers: ['mqtt://localhost:1883'],
    clientID: `k6-${__VU}-${Date.now()}`,
  });

  const msg = JSON.stringify({
    playerId: __VU,
    message: `Test from VU ${__VU}`,
    timestamp: Date.now(),
  });

  try {
    client.publish('battletanks/chat', msg, { qos: 1 });
    messagesPublished.add(1);
    check(true, { 'publish_success': true });
  } catch (e) {
    check(false, { 'publish_error': false });
  }
}
