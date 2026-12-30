import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const origin = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const fixture = createServer((request, response) => {
  if (request.url === '/art.svg') {
    response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240"><rect width="480" height="240" fill="#bcd"/><circle cx="170" cy="90" r="50" fill="#c65"/></svg>');
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><html><head><title>Experiment recovery proof</title><style>body{margin:90px 0 0 420px;font:16px system-ui}main{width:550px}img{display:block;width:480px;height:240px;object-fit:cover}.desktop{display:none}@media(min-width:1000px){.desktop{display:block}}</style></head><body><main><h1>Recovery proof</h1><p class="desktop">Original desktop-only layer</p><img id="hero" src="/art.svg" alt="Original art"></main></body></html>`);
});
await new Promise((resolve) => fixture.listen(0, '127.0.0.1', resolve));
const target = `http://127.0.0.1:${fixture.address().port}/`;
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE
  ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE }
  : { headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

const controls = (selector) => page.locator(`#devsigner ${selector}`);
const frame = () => page.frameLocator('#devsigner .frame');
const hero = () => frame().locator('#hero');
const state = () => page.evaluate(() => window.__devsigner.state());
const ready = () => page.waitForFunction(() => window.__devsigner?.state().layers > 0
  && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
const records = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage)
  .filter((key) => key.startsWith('devsigner:experiment:v1:')).map((key) => [key, JSON.parse(localStorage.getItem(key))])));
const assets = () => page.evaluate(() => new Promise((resolve, reject) => {
  const open = indexedDB.open('devsigner-assets', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const request = db.transaction('images').objectStore('images').getAllKeys();
    request.onsuccess = () => { db.close(); resolve(request.result); };
    request.onerror = () => { db.close(); reject(request.error); };
  };
}));
const capture = () => page.locator('#devsigner .frame').evaluate((el) => ({
  width: el.contentWindow.innerWidth, height: el.contentWindow.innerHeight,
  shownWidth: el.getBoundingClientRect().width, shownHeight: el.getBoundingClientRect().height,
}));
const image = () => hero().evaluate((el) => ({ width: el.getBoundingClientRect().width,
  height: el.getBoundingClientRect().height, naturalWidth: el.naturalWidth,
  naturalHeight: el.naturalHeight, filter: getComputedStyle(el).filter,
  assetId: el.dataset.devsignerImageAsset || null }));
const openJson = (record, name = 'my-experiment.json') => controls('.import-file').setInputFiles({
  name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(record)),
});
async function waitImage() {
  await page.waitForFunction(() => {
    const img = document.querySelector('#devsigner').shadowRoot.querySelector('iframe').contentDocument.querySelector('#hero');
    return img?.complete && img.naturalWidth === 100;
  });
}
async function downloadRecord() {
  const pending = page.waitForEvent('download');
  await controls('.export-json').click();
  return JSON.parse(await readFile(await (await pending).path(), 'utf8'));
}

try {
  await page.goto(target, { waitUntil: 'networkidle' });
  const live = await page.locator('main').evaluate((el) => el.outerHTML);
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await ready();
  await hero().click();
  const replacement = Buffer.from((await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 100; canvas.height = 200;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#d66'; ctx.fillRect(0, 0, 100, 200);
    return canvas.toDataURL('image/png');
  })).split(',')[1], 'base64');
  const chooserPromise = page.waitForEvent('filechooser');
  await controls('.replace-image').click();
  await (await chooserPromise).setFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: replacement });
  await waitImage();
  await controls('.image-grayscale').check();
  assert.equal((await image()).filter, 'grayscale(1)');
  const firstRecords = await records();
  const [originalKey] = Object.keys(firstRecords);
  assert.equal(Object.keys(firstRecords).length, 1);
  assert.equal(firstRecords[originalKey].operations.length, 2);
  const originalAsset = (await image()).assetId;
  const exported = await downloadRecord();
  assert.deepEqual(Buffer.from(exported.assets[0].dataUrl.split(',')[1], 'base64'), replacement);
  assert.equal(exported.assets[0].id, originalAsset);
  await controls('.exit').click({ delay: 2100 });
  await page.waitForFunction(() => !window.__devsigner);

  // A new browser viewport must discover, not silently replace, the older draft.
  await page.setViewportSize({ width: 900, height: 650 });
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await ready();
  assert.equal((await state()).history.length, 0);
  assert.match(await controls('.draft-summary').textContent(), /1 other saved experiment/);
  assert.ok(await controls('.draft-list').isVisible());
  assert.deepEqual(await records(), firstRecords);
  await controls('.resume-draft').click();
  await ready();
  await waitImage();
  assert.deepEqual(await capture(), { width: 1200, height: 800, shownWidth: 900, shownHeight: 600 });
  assert.deepEqual((await state()).capture, { width: 1200, height: 800, devicePixelRatio: 1, scale: 0.75 });
  assert.equal((await state()).history.length, 2);
  assert.equal((await image()).assetId, originalAsset);
  assert.equal((await image()).filter, 'grayscale(1)');
  assert.deepEqual(await records(), firstRecords);
  assert.ok(await frame().locator('.desktop').isVisible());

  // Scaled recovered captures remain editable in their original CSS pixels.
  await hero().click();
  const canvas = await hero().boundingBox();
  const selection = await controls('.selection').boundingBox();
  assert.ok(Math.abs(selection.x - canvas.x) < 1 && Math.abs(selection.y - canvas.y) < 1);
  assert.ok(Math.abs(selection.width - canvas.width) < 1);
  const handle = await controls('.handle-e').boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 30, handle.y + handle.height / 2, { steps: 5 });
  await page.mouse.up();
  assert.ok(Math.abs((await image()).width - 520) < 1);
  assert.equal((await state()).history.at(-1).type, 'resize-layer');
  const updatedOriginal = (await records())[originalKey];
  assert.equal(updatedOriginal.operations.length, 3);
  await controls('.draft-return').click();
  await ready();
  assert.equal((await state()).history.length, 0);
  assert.equal((await records())[originalKey].operations.length, 3);

  // The earlier exported JSON is opened at its old viewport with its own key
  // and asset identity. The later original draft is not overwritten.
  await openJson(exported);
  await ready();
  await page.waitForFunction(() => window.__devsigner?.state().draftLabel.startsWith('Imported'));
  await waitImage();
  assert.equal((await state()).history.length, 2);
  assert.equal((await image()).width, 480);
  assert.equal((await image()).filter, 'grayscale(1)');
  const importedAsset = (await image()).assetId;
  assert.notEqual(importedAsset, originalAsset);
  const afterImport = await records();
  assert.equal(Object.keys(afterImport).length, 2);
  assert.deepEqual(afterImport[originalKey], updatedOriginal);
  const importedKey = Object.keys(afterImport).find((key) => key !== originalKey);
  assert.ok(importedKey.includes(':imported:'));
  assert.equal(afterImport[importedKey].assets[0].id, importedAsset);
  assert.ok(!JSON.stringify(afterImport[importedKey]).includes('data:image'));
  assert.deepEqual(new Set(await assets()), new Set([originalAsset, importedAsset]));
  const exportedAgain = await downloadRecord();
  assert.deepEqual(Buffer.from(exportedAgain.assets[0].dataUrl.split(',')[1], 'base64'), replacement);

  // Resetting the imported copy affects only that copy and its own binary.
  await controls('.reset').click();
  assert.deepEqual(await records(), { [originalKey]: updatedOriginal });
  for (let i = 0; i < 30 && (await assets()).length !== 1; i++) await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(await assets(), [originalAsset]);
  await controls('.draft-return').click();
  await ready();

  // Rejected input is non-destructive, including a capture whose original
  // layer no longer matches the current source.
  await openJson({ ...exported, sourceUrl: `${target}wrong` });
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.draft-message').textContent.includes('Open the original page'));
  assert.deepEqual(await records(), { [originalKey]: updatedOriginal });
  const mismatch = structuredClone(exported);
  mismatch.layers[0].identity = 'not the original layer';
  await openJson(mismatch);
  await ready();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.save-warning').textContent.includes('Import not saved'));
  assert.deepEqual(await records(), { [originalKey]: updatedOriginal });
  assert.deepEqual(await assets(), [originalAsset]);
  await controls('.draft-return').click();
  await ready();
  await controls('.resume-draft').click();
  await ready();
  await waitImage();
  assert.equal((await image()).assetId, originalAsset);
  assert.ok(Math.abs((await image()).width - 520) < 1);
  assert.equal((await state()).history.length, 3);
  // Disclosure is an inspector preference, not an experiment operation.
  const toggle = (section) => controls(`.section-toggle[data-section="${section}"]`);
  await hero().click();
  const beforeDisclosure = await records();
  await toggle('image').click();
  assert.equal(await toggle('image').getAttribute('aria-expanded'), 'false');
  assert.equal(await controls('.image-zoom').isVisible(), false);
  await toggle('css').click();
  assert.equal(await controls('.css-property').isVisible(), false);
  await toggle('css').click();
  assert.ok(await controls('.css-property').isVisible());
  await toggle('declarations').click();
  assert.equal(await controls('.css-declarations').isVisible(), false);
  assert.ok(await controls('.css-property').isVisible());
  await frame().locator('h1').click();
  await toggle('text').click();
  assert.equal(await controls('.font-size').isVisible(), false);
  await hero().click();
  assert.equal(await controls('.image-zoom').isVisible(), false);
  assert.equal(await controls('.css-declarations').isVisible(), false);
  assert.deepEqual(await records(), beforeDisclosure);

  // Numerous captures remain inside a bounded, independently scrollable list.
  await controls('.drafts-open').click();
  await page.evaluate((record) => {
    for (let n = 0; n < 12; n++) localStorage.setItem(`devsigner:experiment:v1:imported:test-${n}:${record.sourceUrl}`,
      JSON.stringify({ ...record, draftLabel: `Test capture ${n + 1}` }));
  }, updatedOriginal);
  await controls('.drafts-open').click();
  assert.equal(await controls('.draft-row').count(), 13);
  const listBounds = await controls('.draft-rows').evaluate((el) => ({ height: el.clientHeight, scrollHeight: el.scrollHeight }));
  assert.ok(listBounds.height <= 180 && listBounds.scrollHeight > listBounds.height);
  const manyDrafts = await records();
  await controls('.drafts-open').click();
  assert.equal(await controls('.draft-list').isVisible(), false);
  assert.match(await controls('.drafts-open').textContent(), /13/);
  assert.deepEqual(await records(), manyDrafts);
  await controls('.drafts-open').click();
  assert.ok(await controls('.draft-list').isVisible());
  await toggle('session').click();
  assert.equal(await toggle('session').getAttribute('aria-expanded'), 'false');
  for (const selector of ['.export-json', '.project-export-settings', '.drafts-open', '.import-json', '.capture-summary', '.draft-list']) {
    assert.equal(await controls(selector).isVisible(), false);
  }
  assert.equal(await controls('.drafts-open').getAttribute('aria-expanded'), 'true');
  assert.equal(await controls('.session-count').textContent(), '13 saved');
  assert.ok(await controls('.session-count').isVisible());
  assert.deepEqual(await records(), manyDrafts);
  await toggle('session').click();
  assert.ok(await controls('.draft-list').isVisible());
  await controls('.drafts-open').click();
  await toggle('session').click();
  await controls('.exit').click({ delay: 2100 });
  await page.waitForFunction(() => !window.__devsigner);
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await ready();
  assert.equal(await toggle('session').getAttribute('aria-expanded'), 'false');
  assert.ok(await controls('.session-count').isVisible());
  assert.equal(await controls('.export-json').isVisible(), false);
  await toggle('session').click();
  assert.equal(await controls('.draft-list').isVisible(), false);
  assert.match(await controls('.draft-summary').textContent(), /13 other saved experiments/);
  await hero().click();
  assert.equal(await toggle('image').getAttribute('aria-expanded'), 'false');
  assert.equal(await controls('.image-zoom').isVisible(), false);
  assert.equal(await toggle('css').getAttribute('aria-expanded'), 'true');
  await frame().locator('h1').click();
  assert.equal(await toggle('text').getAttribute('aria-expanded'), 'false');
  assert.deepEqual(await records(), manyDrafts);
  await controls('.exit').click({ delay: 2100 });
  await page.waitForFunction(() => !window.__devsigner);
  assert.equal(await page.locator('main').evaluate((el) => el.outerHTML), live);
  assert.deepEqual(errors, []);
  console.log('PASS: other-viewport draft discovery, exact capture reopening at fitted scale, scaled selection and resize, separate JSON import with fresh image assets, re-export, isolated reset, wrong-URL and baseline mismatch recovery, collapsible inspector, experiment and export controls, bounded nested experiment list, persistent section preferences, original draft retained and live page unchanged.');
} finally {
  await browser.close();
  await new Promise((resolve) => fixture.close(resolve));
}
