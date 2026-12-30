import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const devsigner = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
let changedFixture = false;
const fixture = createServer((request, response) => {
  if (request.url === '/favicon.ico') { response.writeHead(204).end(); return; }
  if (request.url.endsWith('.svg')) {
    response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240"><rect width="480" height="240" fill="#baa88a"/><circle cx="85" cy="72" r="55" fill="#259e9e"/><rect x="270" y="90" width="150" height="110" fill="#bc3c73"/><circle cx="216" cy="108" r="6" fill="#f43212"/></svg>');
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><html><head><title>Image proof</title><style>body{margin:80px 80px 80px 430px;font:16px system-ui}main{width:680px}img{display:block;width:480px;height:240px;object-fit:cover}#plain{width:160px;height:80px}</style></head><body><main><h1>Image proof</h1><a href="/original"><picture><source media="(min-width: 600px)" srcset="/${changedFixture ? 'changed' : 'wide'}.svg"><img id="hero" src="/fallback.svg" srcset="/fallback.svg 1x" alt="Original artwork"></picture><span>Linked artwork</span></a><img id="plain" src="/plain.svg" alt="Plain image"></main></body></html>`);
});
await new Promise((resolve) => fixture.listen(0, '127.0.0.1', resolve));
const target = `http://127.0.0.1:${fixture.address().port}/`;
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE
  ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE }
  : { headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
let page;
let failures = [];

async function open() {
  page = await context.newPage();
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto(target, { waitUntil: 'networkidle' });
  await page.addScriptTag({ url: `${devsigner}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().layers > 0
    && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
}

const controls = (selector) => page.locator(`#devsigner ${selector}`);
const frame = () => page.frameLocator('#devsigner .frame');
const state = () => page.evaluate(() => window.__devsigner.state());
const saved = () => page.evaluate(() => {
  const key = Object.keys(localStorage).find((key) => key.startsWith('devsigner:experiment:v1:'));
  return key ? JSON.parse(localStorage.getItem(key)) : null;
});
const image = (selector = '#hero') => frame().locator(selector).evaluate((el) => ({
  src: el.getAttribute('src'), srcset: el.getAttribute('srcset'), currentSrc: el.currentSrc,
  pictureSource: el.parentElement.querySelector('source')?.getAttribute('srcset') ?? null,
  width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height,
  naturalWidth: el.naturalWidth, naturalHeight: el.naturalHeight,
  fit: getComputedStyle(el).objectFit, position: getComputedStyle(el).objectPosition,
  zoom: getComputedStyle(el).getPropertyValue('object-view-box'),
}));

async function waitImage(width, height) {
  await page.waitForFunction(({ width, height }) => {
    const el = document.querySelector('#devsigner').shadowRoot.querySelector('.frame').contentDocument.querySelector('#hero');
    return el.complete && el.naturalWidth === width && el.naturalHeight === height;
  }, { width, height });
}

async function png(width, height, color) {
  const data = await page.evaluate(({ width, height, color }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#1b2632'; ctx.fillRect(0, 0, width, height / 4);
    return canvas.toDataURL('image/png').split(',')[1];
  }, { width, height, color });
  return Buffer.from(data, 'base64');
}

async function replace(name, buffer) {
  const choosing = page.waitForEvent('filechooser');
  await controls('.replace-image').click();
  const chooser = await choosing;
  await chooser.setFiles({ name, mimeType: 'image/png', buffer });
  await controls('.replace-image').waitFor();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.replace-image').textContent === 'Replace image');
}

async function assetCount() {
  return await page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('devsigner-assets', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('images', 'readonly');
      const count = tx.objectStore('images').count();
      tx.oncomplete = () => { db.close(); resolve(count.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
}

try {
  await open();
  const live = await page.locator('main').evaluate((el) => el.outerHTML);
  const original = await image();
  assert.match(original.currentSrc, /wide\.svg$/);
  await frame().locator('#hero').click();
  assert.ok(await controls('.image-controls').isVisible());
  assert.equal(await controls('.text-controls').isVisible(), false);
  assert.match(await controls('.image-source').textContent(), /Original artwork/);
  const first = await png(100, 200, '#a83423');
  const second = await png(300, 100, '#357852');
  await replace('portrait.png', first);
  await waitImage(100, 200);
  assert.equal((await state()).history.at(-1).type, 'replace-image');
  assert.equal(await controls('.save-status').textContent(), 'Saved locally');
  let current = await image();
  assert.deepEqual([current.width, current.height], [original.width, original.height]);
  assert.equal(current.srcset, null);
  assert.equal(current.pictureSource, null);
  assert.match(current.currentSrc, /^blob:/);
  assert.match(await controls('.image-source').textContent(), /portrait\.png · 100 × 200/);
  await controls('.image-fit').selectOption('contain');
  await controls('.image-position').fill('12 -5');
  await controls('.image-position').press('Tab');
  assert.equal((await image()).position, '12px -5px');
  await page.keyboard.press('Control+z');
  await controls('.image-position').fill('25% 75%');
  await controls('.image-position').press('Tab');
  current = await image();
  assert.equal(current.fit, 'contain');
  assert.equal(current.position, '25% 75%');
  await controls('.image-position').fill('bad-position');
  await controls('.image-position').press('Tab');
  assert.match(await controls('.image-error').textContent(), /Invalid object-position/);
  assert.equal((await image()).position, '25% 75%');
  await replace('broken.png', Buffer.from('Not an image'));
  assert.match(await controls('.image-error').textContent(), /Could not read/);
  assert.equal((await state()).history.length, 3);

  const beforeZoom = await frame().locator('#hero').screenshot();
  assert.ok(await controls('.image-zoom').isVisible());
  await controls('.image-zoom').fill('200');
  await controls('.image-zoom').press('Tab');
  assert.equal((await image()).zoom, 'inset(25%)');
  assert.deepEqual([(await image()).width, (await image()).height], [original.width, original.height]);
  assert.notDeepEqual(await frame().locator('#hero').screenshot(), beforeZoom);
  await controls('.image-lock').check();
  const handle = await controls('.handle-e').boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 60, handle.y + handle.height / 2, { steps: 5 });
  await page.mouse.up();
  const scaled = await image();
  assert.ok(scaled.width > original.width + 30);
  assert.ok(Math.abs(scaled.width / scaled.height - original.width / original.height) < 0.01);
  await page.keyboard.press('Control+z');
  assert.deepEqual([(await image()).width, (await image()).height], [original.width, original.height]);

  await replace('landscape.png', second);
  await waitImage(300, 100);
  await controls('.view-original').click();
  await waitImage(480, 240);
  assert.deepEqual(await image(), original);
  assert.equal(await controls('.replace-image').isEnabled(), false);
  await controls('.view-experiment').click();
  await waitImage(300, 100);
  await page.keyboard.press('Control+z');
  await waitImage(100, 200);
  // A pending text change temporarily omits the image redo tail from its save.
  // Cancelling that text change must not lose the redo image or its blob.
  await frame().locator('h1').click();
  await controls('.edit-copy').click();
  await page.keyboard.type('Temporary text');
  assert.equal(await assetCount(), 2);
  await frame().locator('h1').evaluate((el) => {
    el.innerHTML = 'Image proof';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.keyboard.press('Escape');
  const record = await saved();
  assert.equal(record.version, 2);
  assert.equal(record.historyCursor, 4);
  assert.equal(record.operations.length, 5);
  assert.equal(record.assets.length, 2);
  assert.ok(record.assets.every((asset) => !('dataUrl' in asset)));
  assert.doesNotMatch(JSON.stringify(record), /blob:/);
  assert.equal(await assetCount(), 2);
  const downloading = page.waitForEvent('download');
  await controls('.export-json').click();
  const download = await downloading;
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(exported.historyCursor, 4);
  assert.deepEqual(exported.assets.map(({ dataUrl }) => Buffer.from(dataUrl.split(',')[1], 'base64')), [first, second]);
  assert.equal(await page.locator('main').evaluate((el) => el.outerHTML), live);

  await page.close();
  changedFixture = true;
  await open();
  assert.match(await controls('.save-warning').textContent(), /doesn’t match/);
  assert.equal((await state()).history.length, 0);
  const recoverDownload = page.waitForEvent('download');
  await controls('.export-json').click();
  const recovered = JSON.parse(await readFile(await (await recoverDownload).path(), 'utf8'));
  assert.deepEqual(recovered.assets.map(({ dataUrl }) => Buffer.from(dataUrl.split(',')[1], 'base64')), [first, second]);
  assert.deepEqual(await saved(), record);
  await page.close();
  changedFixture = false;
  await open();
  await waitImage(100, 200);
  assert.equal((await state()).historyCursor, 4);
  assert.equal(await controls('.save-status').textContent(), 'Saved locally');
  assert.equal((await image()).position, '25% 75%');
  assert.equal((await image()).zoom, 'inset(25%)');
  await page.keyboard.press('Control+Shift+z');
  await waitImage(300, 100);
  await frame().locator('#hero').click();
  await controls('.revert-layer').click();
  await waitImage(480, 240);
  assert.deepEqual(await image(), original);
  assert.equal((await state()).history.length, 0);
  assert.equal(await saved(), null);
  for (let i = 0; i < 30 && await assetCount(); i++) await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(await assetCount(), 0);

  // A legacy style-only image operation has no recorded source attributes.
  await frame().locator('#plain').click();
  await controls('.image-fit').selectOption('contain');
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) => key.startsWith('devsigner:experiment:v1:'));
    const record = JSON.parse(localStorage.getItem(key));
    record.version = 1; delete record.assets;
    for (const layer of record.layers) delete layer.original.image;
    for (const op of record.operations) { delete op.before.image; delete op.after.image; }
    localStorage.setItem(key, JSON.stringify(record));
  });
  await page.close();
  await open();
  assert.equal((await image('#plain')).fit, 'contain');
  assert.equal((await state()).historyCursor, 1);
  await controls('.reset').click();
  assert.equal(await saved(), null);
  assert.equal((await image('#plain')).fit, 'cover');
  // Filters already work through the shared reversible inline CSS inspector.
  await frame().locator('#hero').click();
  await controls('.css-property').fill('filter');
  await controls('.css-value').fill('grayscale(1) brightness(1.15) contrast(0.9)');
  await controls('.apply-css').click();
  const filter = () => frame().locator('#hero').evaluate((element) => getComputedStyle(element).filter);
  assert.equal(await filter(), 'grayscale(1) brightness(1.15) contrast(0.9)');
  assert.equal((await state()).history.at(-1).type, 'set-css-property');
  await controls('.view-original').click();
  assert.equal(await filter(), 'none');
  await controls('.view-experiment').click();
  assert.equal(await filter(), 'grayscale(1) brightness(1.15) contrast(0.9)');
  await page.keyboard.press('Control+z');
  assert.equal(await filter(), 'none');
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await filter(), 'grayscale(1) brightness(1.15) contrast(0.9)');
  await controls('.reset').click();
  assert.equal(await filter(), 'none');
  // The image itself is draggable in explicit crop mode, without translation
  // or frame resizing. Cover exposes one overflow axis on a portrait image.
  const hero = () => frame().locator('#hero');
  const frameRect = () => hero().evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
  const pan = async (dx, dy) => {
    const box = await hero().boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 6 });
    await page.mouse.up();
  };
  await hero().click();
  await replace('portrait.png', first);
  await waitImage(100, 200);
  const beforePan = await frameRect();
  await hero().dblclick();
  assert.equal(await controls('.image-crop-mode').getAttribute('aria-pressed'), 'true');
  assert.equal(await hero().evaluate((el) => getComputedStyle(el).cursor), 'grab');
  const beforePanHistory = (await state()).history.length;
  await pan(0, 60);
  assert.deepEqual(await frameRect(), beforePan);
  assert.ok(Math.abs(parseFloat((await image()).position.split(' ')[1]) - (50 - 60 / 720 * 100)) < 0.01);
  assert.equal(await controls('.image-position').inputValue(), (await image()).position);
  assert.equal((await state()).history.length, beforePanHistory + 1);
  assert.equal((await state()).history.at(-1).type, 'image-pan');
  await page.keyboard.press('Escape');
  assert.equal(await controls('.image-crop-mode').getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('Control+z');
  assert.equal((await image()).position, '50% 50%');
  await page.keyboard.press('Control+Shift+z');
  const panned = (await image()).position;
  assert.notEqual(panned, '50% 50%');
  const cropInsets = (value) => {
    const parts = [...value.matchAll(/([\d.]+)(?:%|px)/g)].map((match) => Number(match[1]) / 100);
    assert.ok(parts.length >= 1 && parts.length <= 4);
    const [t, r = t, b = t, l = r] = parts;
    return [t, r, b, l];
  };
  // A pan at 100% can be expressed by object-position alone. Zoom preserves
  // the source point currently at the centre of the visible cover crop.
  await controls('.image-zoom').fill('200');
  await controls('.image-zoom').press('Tab');
  const coverZoom = (await image()).zoom;
  const coverInsets = cropInsets(coverZoom);
  const focusY = (120 + 720 * parseFloat(panned.split(' ')[1]) / 100) / 960;
  assert.ok(Math.abs(coverInsets[0] + focusY * 0.5 - focusY) < 0.00001);
  assert.equal((await image()).position, panned);
  assert.deepEqual(await frameRect(), beforePan);
  assert.equal((await state()).history.at(-1).type, 'image-zoom');
  await page.keyboard.press('Control+z');
  assert.equal((await image()).zoom, 'none');
  await page.keyboard.press('Control+Shift+z');
  assert.equal((await image()).zoom, coverZoom);
  await page.keyboard.press('Control+z');
  await controls('.view-original').click();
  await waitImage(480, 240);
  assert.equal(await controls('.image-crop-mode').isEnabled(), false);
  await controls('.view-experiment').click();
  await waitImage(100, 200);
  assert.equal((await image()).position, panned);
  await controls('.reset').click();
  await waitImage(480, 240);

  // Zoomed crops can pan even when source and frame share the same aspect ratio.
  await hero().click();
  await controls('.image-zoom').fill('200');
  await controls('.image-zoom').press('Tab');
  const beforeZoomPan = await hero().screenshot();
  const zoomRect = await frameRect();
  await controls('.image-crop-mode').click();
  await pan(48, 24);
  assert.deepEqual(await frameRect(), zoomRect);
  assert.equal((await image()).zoom, 'inset(20% 30% 30% 20%)');
  assert.equal(await controls('.image-zoom').inputValue(), '200');
  assert.notDeepEqual(await hero().screenshot(), beforeZoomPan);
  await frame().locator('h1').click();
  assert.equal(await hero().getAttribute('data-devsigner-crop'), null);
  await hero().click();
  await page.keyboard.press('Control+z');
  assert.equal((await image()).zoom, 'inset(25%)');
  await page.keyboard.press('Control+Shift+z');
  assert.equal((await image()).zoom, 'inset(20% 30% 30% 20%)');

  // Changing the zoom after an off-centre source crop keeps its focal point
  // rather than returning to the middle of the original. Each adjustment is
  // one history operation and never moves the image frame.
  const zoomAtFocus = async (zoom) => {
    await controls('.image-zoom').fill(String(zoom));
    await controls('.image-zoom').press('Tab');
    assert.equal(await controls('.image-zoom').inputValue(), String(zoom));
    assert.deepEqual(await frameRect(), zoomRect);
    assert.equal((await state()).history.at(-1).type, 'image-zoom');
    const value = (await image()).zoom;
    return cropInsets(value);
  };
  const afterPanHistory = (await state()).history.length;
  const focalPixels = async () => {
    const box = await hero().boundingBox();
    return page.screenshot({ clip: { x: Math.floor(box.x + box.width / 2) - 1,
      y: Math.floor(box.y + box.height / 2) - 1, width: 3, height: 3 } });
  };
  const beforeFocusPixels = await focalPixels();
  for (const zoom of [250, 150]) {
    const [t, r, b, l] = await zoomAtFocus(zoom);
    assert.ok(Math.abs(l + (1 - l - r) / 2 - 0.45) < 0.00001);
    assert.ok(Math.abs(t + (1 - t - b) / 2 - 0.45) < 0.00001);
    // The red marker at the panned source focal point remains in the same
    // rendered pixels as magnification changes.
    assert.deepEqual(await focalPixels(), beforeFocusPixels);
  }
  assert.equal((await state()).history.length, afterPanHistory + 2);
  const bounded = await zoomAtFocus(110);
  assert.equal(bounded[0], 0);
  assert.equal(bounded[3], 0);
  assert.ok(bounded.every((value) => value >= 0));
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  assert.equal((await image()).zoom, 'inset(20% 30% 30% 20%)');
  // Exports and restore should retain the newly focused crop, not merely a
  // successful visual adjustment in the current session.
  const [savedTop, savedRight, savedBottom, savedLeft] = await zoomAtFocus(250);
  assert.ok(Math.abs(savedLeft + (1 - savedLeft - savedRight) / 2 - 0.45) < 0.00001);
  assert.ok(Math.abs(savedTop + (1 - savedTop - savedBottom) / 2 - 0.45) < 0.00001);
  const focusedZoom = (await image()).zoom;

  // The filter UI reads existing CSS and preserves unrelated filters and order.
  await controls('.css-property').fill('filter');
  await controls('.css-value').fill('blur(2px) contrast(0.9) grayscale(0.5)');
  await controls('.apply-css').click();
  assert.equal(await controls('.image-contrast').inputValue(), '90');
  assert.equal(await controls('.image-grayscale').evaluate((el) => el.indeterminate), true);
  await controls('.image-grayscale').click();
  assert.equal(await filter(), 'blur(2px) contrast(0.9) grayscale(1)');
  await controls('.image-grayscale').click();
  assert.equal(await filter(), 'blur(2px) contrast(0.9)');
  const beforeFilterHistory = (await state()).history.length;
  const brightness = controls('.image-brightness');
  await brightness.scrollIntoViewIfNeeded();
  const slider = await brightness.boundingBox();
  await page.mouse.move(slider.x + slider.width / 2, slider.y + slider.height / 2);
  await page.mouse.down();
  await page.mouse.move(slider.x + slider.width * 0.8, slider.y + slider.height / 2, { steps: 8 });
  assert.match(await filter(), /^blur\(2px\) contrast\(0.9\) brightness\(1\.[0-9]+\)$/);
  assert.equal((await state()).history.length, beforeFilterHistory);
  await page.mouse.up();
  assert.equal((await state()).history.length, beforeFilterHistory + 1);
  assert.equal((await state()).history.at(-1).type, 'image-filter');
  const contrast = controls('.image-contrast');
  await contrast.focus();
  await contrast.press('End');
  assert.match(await filter(), /^blur\(2px\) contrast\(2\) brightness\(1\.[0-9]+\)$/);
  const adjusted = await filter();
  await page.keyboard.press('Control+z');
  assert.match(await filter(), /contrast\(0.9\)/);
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await filter(), adjusted);
  await controls('.view-original').click();
  assert.equal(await filter(), 'none');
  assert.equal(await controls('.image-brightness').isEnabled(), false);
  await controls('.view-experiment').click();
  assert.equal(await filter(), adjusted);
  const newExport = page.waitForEvent('download');
  await controls('.export-json').click();
  const newRecord = JSON.parse(await readFile(await (await newExport).path(), 'utf8'));
  assert.ok(newRecord.operations.some((op) => op.type === 'image-pan' && op.after.style.includes('object-view-box')));
  assert.ok(newRecord.operations.some((op) => op.type === 'image-zoom' && op.after.style.includes(focusedZoom)));
  assert.ok(newRecord.operations.some((op) => op.type === 'image-filter' && op.after.style.includes('brightness')));
  await page.close();
  await open();
  await hero().click();
  assert.equal((await image()).zoom, focusedZoom);
  assert.equal(await filter(), adjusted);
  assert.equal(await controls('.image-contrast').inputValue(), '200');
  await controls('.reset').click();
  assert.equal(await filter(), 'none');
  assert.deepEqual(await image(), original);
  assert.equal(await page.locator('main').evaluate((el) => el.outerHTML), live);
  // Missing binary files are detected before history is replayed, without
  // overwriting the only saved copy of the operation record.
  await frame().locator('#hero').click();
  await replace('portrait.png', first);
  await waitImage(100, 200);
  const missingRecord = await saved();
  await page.evaluate((id) => new Promise((resolve, reject) => {
    const open = indexedDB.open('devsigner-assets', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').delete(id);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }), missingRecord.assets[0].id);
  await page.close();
  await open();
  assert.match(await controls('.save-warning').textContent(), /replacement image is missing/);
  assert.deepEqual(await saved(), missingRecord);
  await waitImage(480, 240);
  page.once('dialog', (dialog) => dialog.accept());
  await controls('.reset').click();
  assert.equal(await saved(), null);
  await controls('.exit').click({ delay: 2100 });
  assert.equal(await page.locator('main').evaluate((el) => el.outerHTML), live);
  assert.deepEqual(failures, []);
  console.log('PASS: linked responsive image replacement, exact crop geometry, fit/position/zoom, direct crop panning, focal-point-preserving zoom and edge clamping, proportion lock, invalid image, live grayscale/brightness/contrast controls and CSS filter composition, Original, undo/redo, local restoration, portable/mismatched export, per-layer revert, asset cleanup, legacy draft migration, missing asset protection, Reset and untouched live source.');
} finally {
  await browser.close();
  await new Promise((resolve) => fixture.close(resolve));
}
