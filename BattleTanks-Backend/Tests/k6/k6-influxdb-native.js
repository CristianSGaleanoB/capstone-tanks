import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 1,
  duration: '10s',
  tags: {
    name: 'activity1-test',
  },
};

// Custom InfluxDB writer
class InfluxDBWriter {
  constructor(addr, db, username, password) {
    this.addr = addr;
    this.db = db;
    this.username = username;
    this.password = password;
  }

  write(measurement, fields, tags = {}) {
    const timestamp = Date.now() * 1000000; // nanoseconds

    // Build InfluxDB line protocol
    let line = measurement;

    // Add tags
    if (Object.keys(tags).length > 0) {
      Object.entries(tags).forEach(([key, value]) => {
        line += `,${key}=${value}`;
      });
    }

    line += ' ';

    // Add fields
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
    const response = http.post(url, line, {
      headers: { 'Content-Type': 'application/octet-stream' },
    });

    return response.status === 204;
  }
}

// Initialize writer
const influx = new InfluxDBWriter(
  __ENV.K6_INFLUXDB_ADDR || 'http://localhost:8086',
  __ENV.K6_INFLUXDB_DB || 'k6',
  __ENV.K6_INFLUXDB_USERNAME || 'admin',
  __ENV.K6_INFLUXDB_PASSWORD || 'admin123456'
);

export default function () {
  const res = http.get('http://localhost:5157/api/health');

  const duration = res.timings.duration;
  const success = res.status === 200 ? 1 : 0;

  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 200ms': (r) => r.timings.duration < 200,
  });

  // Send metrics to InfluxDB
  influx.write(
    'k6_http_reqs',
    {
      value: 1,
      duration_ms: duration,
      status_code: res.status,
    },
    {
      scenario: 'default',
      test: 'activity1-test',
    }
  );

  sleep(1);
}
