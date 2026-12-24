import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const sourcePath = process.env.DEVSIGNER_CUTOUT_FIXTURE;
if (!sourcePath) throw new Error('Set DEVSIGNER_CUTOUT_FIXTURE to a local, opaque PNG with an identifiable foreground subject.');
const original = await readFile(sourcePath);
const loader = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const capability = await (await fetch(`${loader}/cutout/capability`)).json();
assert.equal(capability.supported, true, 'Requires a Vision-capable local Devsigner service.');
const remote = createServer((request, response) => response.writeHead(200, { 'Content-Type': 'image/png' }).end(original));
await new Promise(resolve => remote.listen(0, '127.0.0.1', resolve));
const remoteUrl = `http://127.0.0.1:${remote.address().port}/image.png`;
const fixture = createServer((request, response) => {
  if (request.url === '/original.png') return response.writeHead(200, { 'Content-Type': 'image/png' }).end(original);
  if (request.url === '/favicon.ico') return response.writeHead(204).end();
  response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><html><head><title>Cutout fixture</title><style>body{margin:60px 40px 40px 430px}img{display:block;width:420px;height:280px;object-fit:contain;object-position:35% 40%;filter:brightness(110%);background:#91a3cc;margin-bottom:24px}</style></head><body><main><img id="hero" src="/original.png" alt="Local subject"><img id="remote" src="${remoteUrl}" alt="Unreadable cross-origin source"></main></body></html>`);
});
await new Promise(resolve => fixture.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${fixture.address().port}/`;
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE
  ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE }
  : { headless: true, channel: 'chrome' });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 850 } });
  let page;
  const pageErrors = [];
  const control = selector => page.locator(`#devsigner ${selector}`);
  const image = (id = 'hero') => page.frameLocator('#devsigner .frame').locator(`#${id}`);
  const state = () => page.evaluate(() => window.__devsigner.state());
  async function open() {
    page = await context.newPage();
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.goto(origin);
    await page.addScriptTag({ url: `${loader}/devsigner.js` });
    await page.waitForFunction(() => window.__devsigner?.state().layers > 0 && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
  }
  async function select(id = 'hero') {
    await image(id).click();
    await control('.remove-background').waitFor({ state: 'visible' });
  }
  async function pixels(id = 'hero') {
    return image(id).evaluate(async element => {
      await element.decode();
      const canvas = element.ownerDocument.createElement('canvas');
      canvas.width = element.naturalWidth; canvas.height = element.naturalHeight;
      const ctx = canvas.getContext('2d'); ctx.drawImage(element, 0, 0);
      const { width, height } = element.getBoundingClientRect();
      const style = element.ownerDocument.defaultView.getComputedStyle(element);
      return { box: [width, height], dimensions: [canvas.width, canvas.height], corner: ctx.getImageData(0, 0, 1, 1).data[3], center: ctx.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3], fit: style.objectFit, position: style.objectPosition, filter: style.filter };
    });
  }
  async function popup() {
    const opened = page.waitForEvent('popup');
    await control('.remove-background').click();
    const window = await opened;
    window.on('pageerror', error => pageErrors.push(error.message));
    await window.locator('#process').waitFor({ state: 'visible' });
    return window;
  }
  async function authorize(window) {
    await window.waitForFunction(() => !document.querySelector('#process').disabled);
    await window.locator('#process').click();
    await control('.keep-cutout').waitFor({ state: 'visible', timeout: 60_000 });
  }
  async function cancelPreview() {
    await control('.cancel-cutout').click();
    await control('.remove-background').waitFor({ state: 'visible' });
  }
  await open();
  const live = await page.locator('main').evaluate(element => element.outerHTML);
  const initialStorage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key]) => key.startsWith('devsigner:experiment:'))));
  const baseline = await pixels();
  assert.equal(baseline.corner, 255);
  await select();

  // No authorization, no material change.
  let window = await popup();
  await window.waitForFunction(() => !document.querySelector('#process').disabled);
  assert.deepEqual(await pixels(), baseline);
  assert.equal((await state()).history.length, 0);
  await window.locator('#cancel').click();
  await control('.remove-background').waitFor({ state: 'visible' });
  assert.deepEqual(await pixels(), baseline);

  // Switching views while a request is pending cancels it rather than applying
  // a stale result, even if the same layer is selected again later.
  window = await popup();
  await control('.view-original').click();
  await control('.view-experiment').click();
  assert.deepEqual(await pixels(), baseline);
  assert.equal((await state()).history.length, 0);

  window = await popup();
  await authorize(window);
  const proposed = await pixels();
  assert.deepEqual(proposed.box, baseline.box);
  assert.deepEqual(proposed.dimensions, baseline.dimensions);
  assert.deepEqual([proposed.fit, proposed.position, proposed.filter], [baseline.fit, baseline.position, baseline.filter]);
  assert.equal(proposed.corner, 0);
  assert.ok(proposed.center > 0);
  assert.equal((await state()).history.length, 0);
  assert.equal(await control('.export-json').isEnabled(), false);
  await cancelPreview();
  assert.deepEqual(await pixels(), baseline);
  assert.equal((await state()).history.length, 0);
  assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([key]) => key.startsWith('devsigner:experiment:')))), initialStorage);

  window = await popup();
  await authorize(window);
  await control('.view-original').click();
  assert.deepEqual(await pixels(), baseline);
  await control('.view-experiment').click();
  assert.deepEqual(await pixels(), baseline);
  assert.equal((await state()).history.length, 0);

  window = await popup();
  await authorize(window);
  const acceptedBytes = await image().evaluate(async element => Array.from(new Uint8Array(await (await fetch(element.src)).arrayBuffer())));
  await control('.keep-cutout').click();
  await page.waitForFunction(() => window.__devsigner.state().history.length === 1);
  assert.equal((await state()).history[0].type, 'remove-background');
  assert.deepEqual(await pixels(), proposed);
  await control('.view-original').click(); assert.deepEqual(await pixels(), baseline);
  await control('.view-experiment').click(); assert.deepEqual(await pixels(), proposed);
  await page.keyboard.press('Control+z'); assert.deepEqual(await pixels(), baseline);
  await page.keyboard.press('Control+Shift+z'); assert.deepEqual(await pixels(), proposed);
  const download = page.waitForEvent('download');
  await control('.export-json').click();
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  assert.equal(exported.operations[0].type, 'remove-background');
  assert.deepEqual(Buffer.from(exported.assets[0].dataUrl.split(',')[1], 'base64'), Buffer.from(acceptedBytes));
  assert.equal(await page.locator('main').evaluate(element => element.outerHTML), live);

  await page.close(); await open();
  assert.deepEqual(await pixels(), proposed);
  // A source without CORS must ask for a local copy rather than have the service
  // fetch its URL. The local file path still produces a provisional cutout.
  await select('remote');
  window = await popup();
  await window.locator('#source-file').waitFor({ state: 'visible' });
  await window.locator('#source-file').setInputFiles({ name: 'source.png', mimeType: 'image/png', buffer: original });
  await authorize(window);
  assert.equal((await pixels('remote')).corner, 0);
  assert.equal((await state()).history.length, 1);
  await cancelPreview();
  assert.equal(await image('remote').getAttribute('src'), remoteUrl);
  assert.equal(await page.locator('main').evaluate(element => element.outerHTML), live);

  const originalRecords = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('devsigner:experiment:'))));
  const chooser = page.waitForEvent('filechooser');
  await control('.import-json').click();
  await (await chooser).setFiles({ name: 'cutout-draft.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) });
  await page.waitForFunction(() => window.__devsigner?.state().draftLabel.startsWith('Imported') && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
  assert.deepEqual(await pixels(), proposed);
  assert.equal((await state()).history[0].type, 'remove-background');
  const afterImport = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.startsWith('devsigner:experiment:'))));
  assert.equal(Object.keys(afterImport).length, Object.keys(originalRecords).length + 1);
  for (const [key, value] of Object.entries(originalRecords)) assert.equal(afterImport[key], value);
  const importedRecord = JSON.parse(Object.entries(afterImport).find(([key]) => !Object.hasOwn(originalRecords, key))[1]);
  assert.notEqual(importedRecord.assets[0].id, exported.assets[0].id);
  const importedBytes = await image().evaluate(async element => Array.from(new Uint8Array(await (await fetch(element.src)).arrayBuffer())));
  assert.deepEqual(Buffer.from(importedBytes), Buffer.from(acceptedBytes));
  assert.equal(await page.locator('main').evaluate(element => element.outerHTML), live);
  assert.deepEqual(pageErrors, []);
  console.log('PASS: explicit local permission, source acquisition and local-file fallback, stale request cancellation, actual transparent Vision preview with preserved frame and presentation, cancel, single accepted operation, Original/Experiment, Undo/Redo, exact PNG export, persisted draft and independent JSON import; live source unchanged.');
} finally {
  await browser.close();
  await Promise.all([fixture, remote].map(server => new Promise(resolve => server.close(resolve))));
}
