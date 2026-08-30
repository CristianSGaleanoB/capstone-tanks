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
  const playerName = `Player${playerId}`;
  const roomId = 1;

  group('SignalR Game Join', () => {
    const joinRes = http.post(
      `http://localhost:5157/gamehub`,
      JSON.stringify({
        method: 'JoinGame',
        arguments: [playerName, roomId],
      }),
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    check(joinRes, {
      'join status 200': (r) => r.status === 200,
      'join response time < 500ms': (r) => r.timings.duration < 500,
    });

    signalrLatency.add(joinRes.timings.duration);

    influx.write(
      'signalr_join_latency',
      {
        duration_ms: joinRes.timings.duration,
        status_code: joinRes.status,
      },
      {
        player: playerName,
        room: roomId.toString(),
      }
    );
  });

  sleep(1);

  group('SignalR Player Moves', () => {
    const directions = ['up', 'down', 'left', 'right'];

    for (let i = 0; i < 10; i++) {
      const direction = directions[i % directions.length];

      const moveRes = http.post(
        `http://localhost:5157/gamehub`,
        JSON.stringify({
          method: 'Move',
          arguments: [playerName, direction],
        }),
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      check(moveRes, {
        'move status 200': (r) => r.status === 200,
        'move response time < 100ms': (r) => r.timings.duration < 100,
      });

      signalrLatency.add(moveRes.timings.duration);
      signalrMessages.add(1);

      influx.write(
        'signalr_move_latency',
        {
          duration_ms: moveRes.timings.duration,
          direction: direction,
        },
        {
          player: playerName,
          room: roomId.toString(),
        }
      );

      sleep(2);
    }
  });

  group('SignalR Disconnect', () => {
    const leaveRes = http.post(
      `http://localhost:5157/gamehub`,
      JSON.stringify({
        method: 'LeaveGame',
        arguments: [],
      }),
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    check(leaveRes, {
      'leave status 200': (r) => r.status === 200,
    });

    signalrLatency.add(leaveRes.timings.duration);
  });
}
