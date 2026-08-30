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
export const mqttMessagesReceived = new Counter('mqtt_messages_received');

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
    brokers: ['mqtt://localhost:1883'],
    clientID: clientId,
  });

  let connectionSuccess = false;
  let connectLatency = 0;

  client.on('connect', () => {
    connectLatency = Date.now() - startTime;
    connectionSuccess = true;

    check(connectLatency < 1000, {
      'mqtt connect < 1000ms': true,
    });

    mqttLatency.add(connectLatency);

    influx.write(
      'mqtt_connect_latency',
      {
        duration_ms: connectLatency,
      },
      {
        client: clientId,
      }
    );

    client.subscribe(['battletanks/chat', 'battletanks/powerups']);
  });

  client.on('message', (topic, message) => {
    mqttMessagesReceived.add(1);
  });

  client.on('error', (error) => {
    check(false, {
      'mqtt connection established': false,
    });
  });

  // Wait for connection (up to 10 seconds)
  for (let i = 0; i < 100; i++) {
    if (connectionSuccess) break;
    sleep(0.1);
  }

  if (!connectionSuccess) {
    check(false, {
      'mqtt connection established': false,
    });
    return;
  }

  check(true, {
    'mqtt connection established': true,
  });

  // Publish chat messages
  for (let i = 0; i < 5; i++) {
    const pubTime = Date.now();
    const chatMessage = JSON.stringify({
      playerId: __VU,
      username: `Player${__VU}`,
      message: `Test message ${i}`,
      timestamp: pubTime,
    });

    client.publish('battletanks/chat', chatMessage, {
      qos: 1,
    });

    const latency = Date.now() - pubTime;
    mqttLatency.add(latency);
    mqttMessagesPublished.add(1);

    influx.write(
      'mqtt_chat_publish_latency',
      {
        duration_ms: latency,
        message_length: chatMessage.length,
      },
      {
        client: clientId,
        topic: 'battletanks/chat',
      }
    );

    sleep(0.5);
  }

  // Publish power-up events
  for (let i = 0; i < 5; i++) {
    const pubTime = Date.now();
    const powerUpEvent = JSON.stringify({
      powerUpId: `pu-${__VU}-${i}`,
      type: ['health', 'ammo', 'shield'][i % 3],
      x: Math.random() * 100,
      y: Math.random() * 100,
      timestamp: pubTime,
    });

    client.publish('battletanks/powerups', powerUpEvent, {
      qos: 1,
    });

    const latency = Date.now() - pubTime;
    mqttLatency.add(latency);
    mqttMessagesPublished.add(1);

    influx.write(
      'mqtt_powerup_publish_latency',
      {
        duration_ms: latency,
        message_length: powerUpEvent.length,
      },
      {
        client: clientId,
        topic: 'battletanks/powerups',
      }
    );

    sleep(0.5);
  }

  client.unsubscribe(['battletanks/chat', 'battletanks/powerups']);

  mqttLatency.add(Date.now() - startTime);
}
