import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Trend, Counter } from 'k6/metrics';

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
