import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '20s',
  tags: {
    name: 'lab9-activity3-redis-latency',
  },
};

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

    const fieldStr = Object.entries(fields)
      .map(([key, value]) => {
        if (typeof value === 'string') {
          return `${key}="${value}"`;
        }
        return `${key}=${value}`;
      })
      .join(',');

    line += fieldStr + ' ' + timestamp;

    const url = `${this.addr}/write?db=${this.db}&u=${this.username}&p=${this.password}`;
    const response = http.post(url, line, {
      headers: { 'Content-Type': 'application/octet-stream' },
    });

    return response.status === 204;
  }
}

const influx = new InfluxDBWriter(
  __ENV.K6_INFLUXDB_ADDR || 'http://localhost:8086',
  __ENV.K6_INFLUXDB_DB || 'k6',
  __ENV.K6_INFLUXDB_USERNAME || 'admin',
  __ENV.K6_INFLUXDB_PASSWORD || 'admin123456'
);

export default function () {
  const res = http.get('http://localhost:5157/api/ranking');
  const duration = res.timings.duration;

  check(res, {
    'status is 200': (r) => r.status === 200,
  });

  influx.write(
    'redis_ranking_latency',
    {
      value: 1,
      duration_ms: duration,
      status_code: res.status,
    },
    {
      scenario: 'lab9-activity3',
      endpoint: 'api_ranking',
    }
  );

  sleep(0.2);
}
