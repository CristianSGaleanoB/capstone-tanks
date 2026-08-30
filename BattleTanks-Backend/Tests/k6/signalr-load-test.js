import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Trend, Counter } from 'k6/metrics';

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

export const signalrLatency = new Trend('signalr_message_latency');
export const signalrMessages = new Counter('signalr_messages_sent');

export const options = {
  stages: [
    { duration: '30s', target: 5 },
    { duration: '30s', target: 20 },
    { duration: '120s', target: 20 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    signalr_message_latency: ['p(95)<200'],
  },
};

export default function () {
  const playerId = __VU;

  group('SignalR Connection', () => {
    const timestamp = Date.now();

    const connectRes = http.post(
      `http://localhost:5157/api/signalr/connect`,
      JSON.stringify({
        playerId: playerId,
        username: `Player${playerId}`,
        x: Math.random() * 100,
        y: Math.random() * 100,
      }),
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    check(connectRes, {
      'connect status 200 or 201': (r) => r.status === 200 || r.status === 201,
    });

    signalrLatency.add(connectRes.timings.duration);
  });

  sleep(1);

  group('SignalR Position Updates', () => {
    for (let i = 0; i < 10; i++) {
      const updateRes = http.post(
        `http://localhost:5157/api/signalr/update-position`,
        JSON.stringify({
          playerId: __VU,
          x: Math.random() * 100,
          y: Math.random() * 100,
          angle: Math.random() * 360,
        }),
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      check(updateRes, {
        'update status 200': (r) => r.status === 200,
      });

      signalrLatency.add(updateRes.timings.duration);
      signalrMessages.add(1);

      sleep(2);
    }
  });
}
