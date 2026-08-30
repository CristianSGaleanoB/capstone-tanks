import mqtt from 'k6/x/mqtt';
import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';
import http from 'k6/http';

class InfluxDBWriter {
  constructor(addr, db, username, password) {
    this.addr = addr;
    this.db = db;
    this.username = username;
    this.password = password;
  }

  write(measurement, fields, tags = {}) {
    const timestamp = Date.now() * 1000000;
    let line = measurement;

    if (Object.keys(tags).length > 0) {
      Object.entries(tags).forEach(([key, value]) => {
        line += `,${key}=${value}`;
      });
    }

    line += ' ';

    let fieldStr = Object.entries(fields)
      .map(([key, value]) => {
        if (typeof value === 'string') {
          return `${key}="${value}"`;
        }
        return `${key}=${value}`;
      })
      .join(',');

    line += fieldStr + ' ' + timestamp;

    const url = `${this.addr}/write?db=${this.db}&u=${this.username}&p=${this.password}`;
    http.post(url, line, {
      headers: { 'Content-Type': 'application/octet-stream' },
    });
  }
}

const influx = new InfluxDBWriter(
  __ENV.K6_INFLUXDB_ADDR || 'http://localhost:8086',
  __ENV.K6_INFLUXDB_DB || 'k6',
  __ENV.K6_INFLUXDB_USERNAME || 'admin',
  __ENV.K6_INFLUXDB_PASSWORD || 'admin123456'
);

export const mqttLatency = new Trend('mqtt_message_latency');
export const mqttMessagesPublished = new Counter('mqtt_messages_published');

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '30s', target: 50 },
    { duration: '120s', target: 50 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    mqtt_message_latency: ['p(95)<150'],
  },
};

export default function () {
  const clientId = `k6-client-${__VU}-${Date.now()}`;
  const startTime = Date.now();

  const client = new mqtt.Client({
    brokers: ['tcp://localhost:1883'],
    clientID: clientId,
  });

  let connected = false;
  let connectLatency = 0;
  let connectError = null;

  client.on('connect', () => {
    connectLatency = Date.now() - startTime;
    connected = true;
    console.log(`VU${__VU} connected in ${connectLatency}ms`);

    mqttLatency.add(connectLatency);
    influx.write('mqtt_connect_latency', { duration_ms: connectLatency }, { client: clientId });

    client.subscribe(['battletanks/chat', 'battletanks/powerups']);
  });

  client.on('error', (error) => {
    connectError = error;
    console.log(`VU${__VU} error: ${error}`);
  });

  // Wait for connection up to 15 seconds
  const waitStart = Date.now();
  while (!connected && !connectError && Date.now() - waitStart < 15000) {
    sleep(0.2);
  }

  if (!connected) {
    check(false, { 'mqtt_connection_established': false });
    return;
  }

  check(true, { 'mqtt_connection_established': true });
  sleep(0.5);

  // Publish 5 chat messages
  for (let i = 0; i < 5; i++) {
    const pubStart = Date.now();
    const chatMsg = JSON.stringify({
      playerId: __VU,
      username: `Player${__VU}`,
      message: `Chat message ${i}`,
      timestamp: pubStart,
    });

    client.publish('battletanks/chat', chatMsg);

    const pubLatency = Date.now() - pubStart;
    mqttLatency.add(pubLatency);
    mqttMessagesPublished.add(1);

    influx.write(
      'mqtt_chat_publish_latency',
      { duration_ms: pubLatency, message_length: chatMsg.length },
      { client: clientId, topic: 'battletanks/chat' }
    );

    sleep(0.3);
  }

  // Publish 5 power-up messages
  for (let i = 0; i < 5; i++) {
    const pubStart = Date.now();
    const powerMsg = JSON.stringify({
      powerUpId: `pu-${__VU}-${i}`,
      type: ['health', 'ammo', 'shield'][i % 3],
      x: Math.random() * 100,
      y: Math.random() * 100,
      timestamp: pubStart,
    });

    client.publish('battletanks/powerups', powerMsg);

    const pubLatency = Date.now() - pubStart;
    mqttLatency.add(pubLatency);
    mqttMessagesPublished.add(1);

    influx.write(
      'mqtt_powerup_publish_latency',
      { duration_ms: pubLatency, message_length: powerMsg.length },
      { client: clientId, topic: 'battletanks/powerups' }
    );

    sleep(0.3);
  }

  client.unsubscribe(['battletanks/chat', 'battletanks/powerups']);
  mqttLatency.add(Date.now() - startTime);
}
