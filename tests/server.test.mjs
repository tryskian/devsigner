import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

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

  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  assert.equal(manifest.version, '0.0.0-beta.3');
  assert.equal(lock.version, manifest.version);
  assert.equal(lock.packages[''].version, manifest.version);
  const health = await (await fetch(`${origin}/health`)).json();
  assert.deepEqual(health, { ok: true, service: 'devsigner', version: manifest.version });

  const dashboard = await (await fetch(`${origin}/`)).text();
  assert.match(dashboard, /Devsigner · Beta 3/);
  assert.doesNotMatch(dashboard, /DevToolkit/);
  assert.match(dashboard, /Devsigner emerged from the DevNotes Beta 3/);
  assert.match(dashboard, /Load Devsigner/);
  assert.match(dashboard, /<a href="http:\/\/127\.0\.0\.1:4342\/">Open local portfolio<\/a>/);

  const runtimeResponse = await fetch(`${origin}/devsigner.js`);
  assert.equal(runtimeResponse.status, 200);
  assert.match(runtimeResponse.headers.get('content-type') || '', /text\/javascript/);
  const runtime = await runtimeResponse.text();
  assert.match(runtime, /window\.__devsigner/);
  assert.match(runtime, /Devsigner Beta 3/);
  assert.doesNotMatch(runtime, /DevToolkit/);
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
