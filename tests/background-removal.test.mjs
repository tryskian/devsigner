import assert from 'node:assert/strict';
import { createServer, request as httpRequest } from 'node:http';
import test from 'node:test';
import { createCutoutService, maxCutoutInput } from '../src/background-removal.mjs';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');

test('cutout permissions are local, explicit, bounded, and one-use', async t => {
  let handler, origin, calls = 0;
  const server = createServer((request, response) => handler(request, response, new URL(request.url, origin)));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
  handler = createCutoutService({ origin, available: async () => true, processImage: async bytes => {
    calls += 1;
    assert.deepEqual(bytes, png);
    return png;
  } });
  t.after(() => { server.closeAllConnections(); return new Promise(resolve => server.close(resolve)); });
  const capability = await fetch(`${origin}/cutout/capability`);
  assert.equal(capability.headers.get('access-control-allow-origin'), '*');
  assert.deepEqual(await capability.json(), { supported: true, maxInputBytes: maxCutoutInput });
  const grant = async () => {
    const page = await fetch(`${origin}/cutout`, { headers: { Origin: 'https://untrusted.example' } });
    assert.equal(page.headers.get('access-control-allow-origin'), null);
    assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    return (await page.text()).match(/name="cutout-token" content="([a-f0-9]+)"/)[1];
  };
  const post = (token, headers = {}, body = png) => fetch(`${origin}/cutout/process`, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'image/png', 'X-Devsigner-Cutout-Token': token, ...headers }, body,
  });
  const token = await grant();
  const preflight = await fetch(`${origin}/cutout/process`, { method: 'OPTIONS', headers: { Origin: 'https://untrusted.example', 'Access-Control-Request-Method': 'POST' } });
  assert.equal(preflight.status, 405);
  assert.equal(preflight.headers.get('access-control-allow-origin'), null);
  assert.equal((await post('')).status, 403);
  assert.equal((await post(token, { Origin: 'https://untrusted.example' })).status, 403);
  // fetch normalizes Host; exercise rebinding rejection with a raw HTTP request.
  const wrongHost = await new Promise((resolve, reject) => {
    const request = httpRequest(`${origin}/cutout/process`, { method: 'POST', headers: {
      Host: 'untrusted.example', Origin: origin, 'Content-Type': 'image/png', 'X-Devsigner-Cutout-Token': token,
    } }, response => { response.resume(); resolve(response.statusCode); });
    request.on('error', reject); request.end(png);
  });
  assert.equal(wrongHost, 403);
  assert.equal((await post(token, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await post(token, { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal(calls, 0);
  const result = await post(token);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('access-control-allow-origin'), null);
  assert.equal(result.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), png);
  assert.equal((await post(token)).status, 403);
  assert.equal(calls, 1);
  const oversized = await post(await grant(), {}, Buffer.alloc(maxCutoutInput + 1));
  assert.equal(oversized.status, 413);
  assert.equal(calls, 1);
});
