import { Client } from 'k6/x/mqtt';
import { check } from 'k6';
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

  const client = new Client();

  client.on('connect', () => {
    const connectLatency = Date.now() - startTime;

    check(connectLatency < 1000, {
      'mqtt connect < 1000ms': true,
    });

    mqttLatency.add(connectLatency);

    influx.write(
      'mqtt_connect_latency',
      { duration_ms: connectLatency, client: clientId },
      { vu: __VU.toString() }
    );

    client.subscribe('battletanks/chat');
    client.subscribe('battletanks/powerups');

    // Publish chat messages
    for (let i = 0; i < 5; i++) {
      const pubTime = Date.now();
      const chatMessage = JSON.stringify({
        playerId: __VU,
        username: `Player${__VU}`,
        message: `Test message ${i}`,
        timestamp: pubTime,
      });

      client.publish('battletanks/chat', chatMessage);

      const latency = Date.now() - pubTime;
      mqttLatency.add(latency);
      mqttMessagesPublished.add(1);

      influx.write(
        'mqtt_chat_publish_latency',
        { duration_ms: latency, message_length: chatMessage.length, client: clientId },
        { vu: __VU.toString(), topic: 'battletanks/chat' }
      );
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

      client.publish('battletanks/powerups', powerUpEvent);

      const latency = Date.now() - pubTime;
      mqttLatency.add(latency);
      mqttMessagesPublished.add(1);

      influx.write(
        'mqtt_powerup_publish_latency',
        { duration_ms: latency, message_length: powerUpEvent.length, client: clientId },
        { vu: __VU.toString(), topic: 'battletanks/powerups' }
      );
    }

    mqttLatency.add(Date.now() - startTime);
    client.end();
  });

  client.on('message', (topic, message) => {
    mqttMessagesReceived.add(1);
  });

  client.on('error', (error) => {
    check(false, { 'mqtt_connection_established': false });
  });

  client.connect('mqtt://localhost:1883');
}

export function handleSummary(data) {
  return { 'summary.html': buildHtmlReport(data, 'MQTT Load Test - Battle Tanks (LAB-9 Activity 3)') };
}

function metricRow(name, m) {
  const v = m.values || {};
  const fmt = (x) => (x === undefined ? '-' : typeof x === 'number' ? x.toFixed(2) : x);
  return `<tr><td>${name}</td><td>${fmt(v.avg)}</td><td>${fmt(v.min)}</td><td>${fmt(v.med)}</td><td>${fmt(v['p(90)'])}</td><td>${fmt(v['p(95)'])}</td><td>${fmt(v.max)}</td></tr>`;
}

function buildHtmlReport(data, title) {
  const m = data.metrics;
  const checksRate = m.checks ? (m.checks.values.rate * 100).toFixed(2) : '-';
  const thresholdRows = Object.entries(m)
    .filter(([, v]) => v.thresholds)
    .map(([name, v]) =>
      Object.entries(v.thresholds)
        .map(
          ([expr, t]) =>
            `<tr><td>${name}</td><td>${expr}</td><td class="${t.ok ? 'pass' : 'fail'}">${t.ok ? 'PASS' : 'FAIL'}</td></tr>`
        )
        .join('')
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
body{font-family:sans-serif;padding:24px;background:#111;color:#eee}
h1{color:#7dd3fc}h2{color:#fbbf24;margin-top:32px}
table{border-collapse:collapse;width:100%;margin-top:8px}
th,td{border:1px solid #333;padding:8px 12px;text-align:left}
th{background:#1e293b}
tr:nth-child(even){background:#1a1a1a}
.pass{color:#4ade80;font-weight:bold}
.fail{color:#f87171;font-weight:bold}
</style></head><body>
<h1>${title}</h1>
<p>Checks passed: <b>${checksRate}%</b> (${m.checks ? m.checks.values.passes : '-'} / ${
    m.checks ? m.checks.values.passes + m.checks.values.fails : '-'
  })</p>
<h2>Thresholds</h2>
<table><tr><th>Metric</th><th>Expression</th><th>Result</th></tr>${thresholdRows}</table>
<h2>Trend metrics (ms)</h2>
<table><tr><th>Metric</th><th>avg</th><th>min</th><th>med</th><th>p90</th><th>p95</th><th>max</th></tr>
${Object.entries(m)
  .filter(([, v]) => v.type === 'trend')
  .map(([name, v]) => metricRow(name, v))
  .join('')}
</table>
<h2>Counters</h2>
<table><tr><th>Metric</th><th>count</th><th>rate/s</th></tr>
${Object.entries(m)
  .filter(([, v]) => v.type === 'counter')
  .map(
    ([name, v]) =>
      `<tr><td>${name}</td><td>${v.values.count}</td><td>${
        v.values.rate !== undefined ? v.values.rate.toFixed(2) : '-'
      }</td></tr>`
  )
  .join('')}
</table>
</body></html>`;
}
