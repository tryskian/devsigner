import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';

const port = 4350;
const origin = `http://127.0.0.1:${port}`;

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(`${origin}/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('test server did not become ready');
}

test('serves the Devsigner dashboard, loader, health identity and CORS preflight', async (context) => {
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, DEVSIGNER_PORT: String(port) },
    stdio: 'ignore',
  });
  context.after(() => child.kill());
  await waitForServer();

  const health = await (await fetch(`${origin}/health`)).json();
  assert.deepEqual(health, { ok: true, service: 'devsigner', version: '0.0.0-beta.2' });

  const dashboard = await (await fetch(`${origin}/`)).text();
  assert.match(dashboard, /Devsigner Beta 2/);
  assert.match(dashboard, /Devsigner emerged from the DevNotes Beta 3/);
  assert.match(dashboard, /Load Devsigner/);

  const runtimeResponse = await fetch(`${origin}/devsigner.js`);
  assert.equal(runtimeResponse.status, 200);
  assert.match(runtimeResponse.headers.get('content-type') || '', /text\/javascript/);
  const runtime = await runtimeResponse.text();
  assert.match(runtime, /window\.__devsigner/);
  assert.match(runtime, /DEVSIGNER BETA 2/i);
  assert.match(runtime, /Hide controls/);
  assert.match(runtime, /Inline CSS/);
  assert.match(runtime, /Export JSON/);
  assert.match(runtime, /set-css-property/);
  assert.doesNotMatch(runtime, /window\.__devNotes/);

  const preflight = await fetch(`${origin}/devsigner.js`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://127.0.0.1:4331' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
});
