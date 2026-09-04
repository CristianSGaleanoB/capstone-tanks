import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';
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

const RECORD_SEPARATOR = String.fromCharCode(0x1e);

function frame(obj) {
  return JSON.stringify(obj) + RECORD_SEPARATOR;
}

export default function () {
  const playerId = __VU;
  const playerName = `Player${playerId}`;
  const roomId = 1;

  const negotiateRes = http.post(`http://localhost:5157/gamehub/negotiate?negotiateVersion=1`);

  const negotiateOk = check(negotiateRes, {
    'negotiate status 200': (r) => r.status === 200,
  });

  if (!negotiateOk) {
    return;
  }

  const negotiateBody = JSON.parse(negotiateRes.body);
  const connectionToken = negotiateBody.connectionToken || negotiateBody.connectionId;

  const wsUrl = `ws://localhost:5157/gamehub?id=${connectionToken}`;

  const res = ws.connect(wsUrl, {}, function (socket) {
    let handshakeDone = false;
    let joinLatencyStart = 0;

    socket.on('open', () => {
      socket.send(frame({ protocol: 'json', version: 1 }));
    });

    socket.on('message', (data) => {
      const messages = data.split(RECORD_SEPARATOR).filter((m) => m.length > 0);

      messages.forEach((raw) => {
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch (e) {
          return;
        }

        if (!handshakeDone) {
          handshakeDone = true;

          joinLatencyStart = Date.now();
          socket.send(
            frame({
              type: 1,
              target: 'JoinGame',
              arguments: [playerName, roomId],
              invocationId: '1',
            })
          );
          return;
        }

        if (msg.type === 3 && msg.invocationId === '1') {
          const joinLatency = Date.now() - joinLatencyStart;
          signalrLatency.add(joinLatency);

          influx.write(
            'signalr_join_latency',
            { duration_ms: joinLatency, status_code: 200 },
            { player: playerName, room: roomId.toString() }
          );

          const directions = ['up', 'down', 'left', 'right'];
          let moveIndex = 0;

          const moveInterval = () => {
            if (moveIndex >= 10) {
              socket.send(
                frame({ type: 1, target: 'LeaveGame', arguments: [], invocationId: `leave` })
              );
              sleep(0.2);
              socket.close();
              return;
            }

            const direction = directions[moveIndex % directions.length];
            const moveStart = Date.now();

            socket.send(
              frame({
                type: 1,
                target: 'Move',
                arguments: [playerName, direction],
                invocationId: `move-${moveIndex}`,
              })
            );

            const moveLatency = Date.now() - moveStart;
            signalrLatency.add(moveLatency);
            signalrMessages.add(1);

            influx.write(
              'signalr_move_latency',
              { duration_ms: moveLatency, direction: direction },
              { player: playerName, room: roomId.toString() }
            );

            moveIndex++;
            socket.setTimeout(moveInterval, 200);
          };

          socket.setTimeout(moveInterval, 200);
        }
      });
    });

    socket.on('error', () => {
      check(false, { 'signalr_ws_connected': false });
    });

    socket.setTimeout(() => {
      socket.close();
    }, 15000);
  });

  check(res, { 'signalr ws status 101': (r) => r && r.status === 101 });
}

export function handleSummary(data) {
  return { 'summary.html': buildHtmlReport(data, 'SignalR Load Test - Battle Tanks (LAB-9 Activity 3)') };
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
