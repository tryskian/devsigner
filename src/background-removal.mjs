import { randomBytes } from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { release } from 'node:os';

const exec = promisify(execFile);
export const maxCutoutInput = 16 * 1024 * 1024;
const maxCutoutOutput = 64 * 1024 * 1024;
const maxPixels = 16_000_000;
const mimeTypes = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/bmp']);
const worker = fileURLToPath(new URL('../scripts/cutout-vision.swift', import.meta.url));
const publicFiles = new Map([
  ['/cutout/client.js', ['cutout-client.js', 'text/javascript; charset=utf-8']],
  ['/cutout/client.css', ['cutout-client.css', 'text/css; charset=utf-8']],
]);
const safeMessages = {
  input_limit: 'The image exceeds the 16 MB input limit.',
  pixel_limit: 'The image exceeds the 16 megapixel or 8192px dimension limit.',
  invalid_image: 'Choose a readable, single-frame raster image.',
  no_foreground: 'The local processor could not find a foreground subject.',
  no_cutout: 'The local processor did not isolate a transparent background.',
  invalid_result: 'The processor did not return a valid transparent PNG.',
  unsupported: 'Local background removal is unavailable on this Mac.',
  processing_failed: 'Local processing failed. The original is unchanged.',
  timeout: 'Local processing timed out. The original is unchanged.',
  cancelled: 'Background removal cancelled.',
};

function errorCode(code) { return Object.assign(new Error(safeMessages[code] || safeMessages.processing_failed), { code }); }

let capability;
export function supportsLocalCutout() {
  return capability ??= (async () => {
    if (process.platform !== 'darwin' || Number.parseInt(release(), 10) < 23) return false;
    try { await exec('/usr/bin/xcrun', ['--find', 'swift'], { timeout: 3000 }); return true; }
    catch { return false; }
  })();
}

export function runVisionCutout(bytes, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(errorCode('cancelled')); return; }
    const child = spawn('/usr/bin/swift', [worker], { stdio: ['pipe', 'pipe', 'pipe'] });
    const chunks = [];
    let size = 0;
    let stderr = '';
    let failure = null;
    const stop = code => { failure ||= errorCode(code); child.kill('SIGKILL'); };
    const abort = () => stop('cancelled');
    const timer = setTimeout(() => stop('timeout'), 45_000);
    signal?.addEventListener('abort', abort, { once: true });
    child.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > maxCutoutOutput) stop('invalid_result');
      else chunks.push(chunk);
    });
    child.stderr.on('data', chunk => { if (stderr.length < 4096) stderr += chunk.toString().slice(0, 4096 - stderr.length); });
    child.stdin.on('error', () => {}); // A rejected decode may close the pipe early.
    child.on('error', () => { failure ||= errorCode('processing_failed'); });
    child.on('close', code => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (failure) { reject(failure); return; }
      if (code !== 0) {
        const reported = stderr.trim().split('\n').at(-1);
        reject(errorCode(Object.hasOwn(safeMessages, reported) ? reported : 'processing_failed'));
        return;
      }
      resolve(Buffer.concat(chunks, size));
    });
    child.stdin.end(bytes);
  });
}

function validatePng(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 33 || bytes.length > maxCutoutOutput
    || !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    || bytes.toString('ascii', 12, 16) !== 'IHDR' || ![4, 6].includes(bytes[25])) throw errorCode('invalid_result');
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height || width > 8192 || height > 8192 || width * height > maxPixels) throw errorCode('invalid_result');
}

async function readInput(request) {
  const length = Number(request.headers['content-length']);
  if (Number.isFinite(length) && length > maxCutoutInput) throw errorCode('input_limit');
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxCutoutInput) throw errorCode('input_limit');
    chunks.push(chunk);
  }
  if (!size) throw errorCode('invalid_image');
  return Buffer.concat(chunks, size);
}

function page(token) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="cutout-token" content="${token}"><title>Devsigner · Remove background</title><link rel="stylesheet" href="/cutout/client.css"><script src="/cutout/client.js" defer></script></head><body><header>Devsigner <small>Local image processor</small></header><main><h1>Remove background</h1><p id="source-origin"></p><div class="image-preview"><img id="source-preview" alt="Image selected for local processing" hidden><p id="waiting">Waiting for the selected image…</p></div><label id="file-row" hidden>Choose a local copy of the selected image<input id="source-file" type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp"></label><p class="explanation">The image is processed on this Mac. No image is uploaded to a cloud service. Review the proposed cutout in Devsigner before keeping it.</p><p id="status" role="status" aria-live="polite"></p><div class="actions"><button id="cancel" type="button">Cancel</button><button id="process" type="button" disabled>Remove background locally</button></div></main></body></html>`;
}

const protectedHeaders = {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

// Only the capability GET is cross-origin readable. The processing page and
// one-use token are protected by the same-origin policy and a user confirmation.
export function createCutoutService({ origin, available = supportsLocalCutout, processImage = runVisionCutout }) {
  const expectedHost = new URL(origin).host;
  const grants = new Map();
  let active = false;
  const json = (response, status, value, headers = {}) => {
    response.writeHead(status, { ...protectedHeaders, ...headers, 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(value));
  };
  function prune() {
    for (const [token, expiry] of grants) if (expiry <= Date.now()) grants.delete(token);
  }
  return async (request, response, url) => {
    if (url.pathname !== '/cutout' && !url.pathname.startsWith('/cutout/')) return false;
    if (request.headers.host !== expectedHost) { json(response, 403, { error: 'invalid_host' }); return true; }
    if (request.method === 'GET' && url.pathname === '/cutout/capability') {
      json(response, 200, { supported: await available(), maxInputBytes: maxCutoutInput }, { 'Access-Control-Allow-Origin': '*' });
      return true;
    }
    if (request.method === 'GET' && url.pathname === '/cutout') {
      if (!await available()) { json(response, 503, { error: 'unsupported' }); return true; }
      prune();
      while (grants.size >= 64) grants.delete(grants.keys().next().value);
      const token = randomBytes(32).toString('hex');
      grants.set(token, Date.now() + 10 * 60_000);
      response.writeHead(200, { ...protectedHeaders, 'Content-Type': 'text/html; charset=utf-8' });
      response.end(page(token));
      return true;
    }
    if (request.method === 'GET' && publicFiles.has(url.pathname)) {
      const [file, type] = publicFiles.get(url.pathname);
      const content = await readFile(new URL(`../public/${file}`, import.meta.url));
      response.writeHead(200, { ...protectedHeaders, 'Content-Type': type });
      response.end(content);
      return true;
    }
    if (request.method !== 'POST' || url.pathname !== '/cutout/process') {
      json(response, 405, { error: 'method_not_allowed' }); return true;
    }
    prune();
    const token = request.headers['x-devsigner-cutout-token'];
    if (request.headers.origin !== origin || (request.headers['sec-fetch-site'] && request.headers['sec-fetch-site'] !== 'same-origin')
      || typeof token !== 'string' || !grants.has(token)) {
      json(response, 403, { error: 'authorization_required' }); return true;
    }
    if (!mimeTypes.has(request.headers['content-type'])) { json(response, 415, { error: 'invalid_image' }); return true; }
    if (active) { json(response, 429, { error: 'processor_busy' }); return true; }
    if (!await available()) { json(response, 503, { error: 'unsupported' }); return true; }
    // Recheck after awaiting the capability: only one request can consume a grant.
    if (active || !grants.delete(token)) { json(response, 409, { error: 'authorization_expired' }); return true; }
    active = true;
    const controller = new AbortController();
    const abort = () => controller.abort();
    response.on('close', () => { if (!response.writableEnded) abort(); });
    request.on('aborted', abort);
    request.setTimeout(12_000, () => { abort(); request.destroy(); });
    try {
      const bytes = await readInput(request);
      request.setTimeout(0);
      if (controller.signal.aborted) return true;
      const png = await processImage(bytes, controller.signal);
      validatePng(png);
      if (!controller.signal.aborted && !response.destroyed) {
        response.writeHead(200, { ...protectedHeaders, 'Content-Type': 'image/png', 'Content-Length': png.length });
        response.end(png);
      }
    } catch (error) {
      if (!controller.signal.aborted && !response.destroyed) {
        const code = Object.hasOwn(safeMessages, error.code) ? error.code : 'processing_failed';
        json(response, code === 'input_limit' ? 413 : 422, { error: code, message: safeMessages[code] });
      }
    } finally {
      active = false;
      request.removeListener('aborted', abort);
    }
    return true;
  };
}
