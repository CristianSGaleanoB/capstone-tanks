import mqtt from 'k6/x/mqtt';

export const options = {
  vus: 1,
  duration: '10s',
};

export default function () {
  try {
    console.log('Creating MQTT client...');
    const client = new mqtt.Client({
      brokers: ['mqtt://localhost:1883'],
      clientID: `debug-${Date.now()}`,
    });
    console.log('Client created successfully');

    console.log('Publishing message...');
    client.publish('test/topic', JSON.stringify({ test: true }), 0);
    console.log('Published successfully');
  } catch (e) {
    console.log(`ERROR CAUGHT: ${e.message}`);
    console.log(`ERROR TYPE: ${e.name}`);
    console.log(`ERROR STACK: ${e.stack}`);
  }
}
