import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { once } from 'node:events';

process.env.SUPABASE_URL = 'https://auth.invalid';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
const { app } = await import('../server.js');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('health endpoint returns an OK status', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('analysis endpoint requires authentication', async () => {
  const response = await fetch(`${baseUrl}/api/analyze-transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transactions: [] })
  });

  assert.equal(response.status, 401);
});

test('malformed JSON receives a client error', async () => {
  const response = await fetch(`${baseUrl}/api/analyze-transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid'
  });

  assert.equal(response.status, 400);
});
