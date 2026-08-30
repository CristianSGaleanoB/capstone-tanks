import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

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

export const errorRate = new Rate('errors');
export const authLatency = new Trend('auth_latency');

export const options = {
  stages: [
    { duration: '30s', target: 10 },
    { duration: '60s', target: 100 },
    { duration: '120s', target: 100 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.05'],
    errors: ['rate<0.05'],
  },
};

const users = [];
for (let i = 1; i <= 100; i++) {
  users.push({
    username: `testuser${i}`,
    email: `testuser${i}@battletanks.local`,
    password: 'TestPassword123!',
  });
}

export default function () {
  const user = users[__VU % users.length];

  group('Keycloak Authentication Flow', () => {
    const loginRes = http.post(
      'http://localhost:8080/realms/battle-tanks/protocol/openid-connect/token',
      {
        client_id: 'battletanks-client',
        client_secret: 'your-client-secret',
        username: user.username,
        password: user.password,
        grant_type: 'password',
        scope: 'openid',
      },
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const loginSuccess = check(loginRes, {
      'keycloak login status 200': (r) => r.status === 200,
      'login response time < 500ms': (r) => r.timings.duration < 500,
      'token in response': (r) => r.body.includes('access_token'),
    });

    if (!loginSuccess) {
      errorRate.add(1);
    }
    authLatency.add(loginRes.timings.duration);

    influx.write(
      'auth_latency',
      { duration_ms: loginRes.timings.duration, status_code: loginRes.status },
      { scenario: 'login', test: 'auth-load-test' }
    );

    sleep(1);

    if (loginRes.status === 200) {
      const tokenBody = JSON.parse(loginRes.body);
      const accessToken = tokenBody.access_token;

      const userInfoRes = http.get(
        'http://localhost:8080/realms/battle-tanks/protocol/openid-connect/userinfo',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      check(userInfoRes, {
        'userinfo status 200': (r) => r.status === 200,
        'userinfo response time < 300ms': (r) => r.timings.duration < 300,
      });

      authLatency.add(userInfoRes.timings.duration);

      influx.write(
        'auth_latency',
        { duration_ms: userInfoRes.timings.duration, status_code: userInfoRes.status },
        { scenario: 'userinfo', test: 'auth-load-test' }
      );
    }

    sleep(1);
  });
}
