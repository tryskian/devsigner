import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const devsigner = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const fixture = createServer((request, response) => {
  if (request.url === '/art.svg') return response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#def1a5"/><circle cx="170" cy="90" r="60" fill="#334b55"/></svg>');
  if (request.url !== '/') return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><html><head><title>Layer note proof</title><style>body{margin:84px 40px 40px 440px;font:16px system-ui}main{width:620px}h1{font-size:48px;margin:0 0 32px;width:440px}p{font-size:23px;margin:0 0 32px}img{display:block;width:320px;height:180px;object-fit:cover}</style></head><body><main><h1 id="title">A little observation.</h1><p id="copy">A second place to leave a thought.</p><img id="art" src="/art.svg" alt="Original artwork"></main></body></html>');
});
await new Promise(resolve => fixture.listen(0, '127.0.0.1', resolve));
const target = `http://127.0.0.1:${fixture.address().port}/`;
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE } : { headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1200, height: 820 } });
let page;
const errors = [];

async function open() {
  page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(target, { waitUntil: 'networkidle' });
  await page.addScriptTag({ url: `${devsigner}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().layers > 0 && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
}
const frame = () => page.frameLocator('#devsigner .frame');
const ctl = selector => page.locator(`#devsigner ${selector}`);
const state = () => page.evaluate(() => window.__devsigner.state());
const saved = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith('devsigner:experiment:v1:')).map(key => [key, JSON.parse(localStorage.getItem(key))])));
const activeRecord = async () => Object.values(await saved())[0];
const select = selector => frame().locator(selector).click();
const pin = number => ctl('.note-pin').filter({ hasText: new RegExp(`^${String(number).padStart(2, '0')}$`) });
async function addNote(selector, text) {
  await select(selector); await ctl('.add-note').click();
  assert.match(await ctl('.note-card-title').textContent(), /A little note/);
  await ctl('.note-text').fill(text); await ctl('.note-keep').click();
  assert.equal(await ctl('.note-card').isVisible(), false);
}
async function exportDraft() {
  const download = page.waitForEvent('download'); await ctl('.export-json').click();
  return JSON.parse(await readFile(await (await download).path(), 'utf8'));
}
async function importDraft(record, name = 'noties.json') {
  const chooser = page.waitForEvent('filechooser'); await ctl('.import-json').click();
  await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(record)) });
}
async function replaceImage() {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 112; canvas.height = 78;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#be4255'; ctx.fillRect(0, 0, 112, 78);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const chooser = page.waitForEvent('filechooser'); await ctl('.replace-image').click();
  await (await chooser).setFiles({ name: 'trial.png', mimeType: 'image/png', buffer: Buffer.from(encoded, 'base64') });
  await page.waitForFunction(() => window.__devsigner.state().history.at(-1)?.type === 'replace-image');
}

try {
  await open();
  const originalLive = await page.locator('main').evaluate(el => el.outerHTML);
  await select('#title');
  await ctl('.add-note').click(); await ctl('.note-text').fill('Not ready to keep this');
  const cardBounds = await ctl('.note-card').boundingBox();
  const layerBounds = await frame().locator('#title').boundingBox();
  const inspectorBounds = await ctl('.inspector').boundingBox();
  const overlaps = (a, b) => Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x)
    && Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y);
  assert.equal(overlaps(cardBounds, layerBounds), false);
  assert.equal(overlaps(cardBounds, inspectorBounds), false);
  await page.evaluate(() => window.__devsigner.remove());
  assert.equal(await ctl('.note-card').isVisible(), true);
  assert.match(await ctl('.note-card-status').textContent(), /Keep or cancel/);
  await ctl('.note-cancel').click();
  assert.equal((await state()).notes.length, 0);
  assert.deepEqual(await saved(), {});

  await addNote('#title', 'Keep the name quiet. <b>Placement thought</b>');
  let record = await activeRecord();
  assert.equal(record.version, 3);
  assert.equal(record.operations.length, 0);
  assert.equal(record.notes.length, 1);
  assert.equal(record.notes[0].number, 1);
  assert.equal(record.notes[0].text, 'Keep the name quiet. <b>Placement thought</b>');
  assert.equal(record.notes[0].context.view, 'experiment');
  assert.equal(record.notes[0].context.historyCursor, 0);
  assert.equal(record.notes[0].context.state.html, 'A little observation.');
  assert.equal(record.layers[0].identity, '#title');
  assert.equal(await pin(1).isVisible(), true);
  assert.equal(await ctl('.export-json').isEnabled(), true);
  assert.equal(await ctl('.reset').isEnabled(), true);
  const noteOnlyExport = await exportDraft();
  assert.equal(noteOnlyExport.notes.length, 1);
  assert.equal(noteOnlyExport.operations.length, 0);
  const initialContext = structuredClone(record.notes[0].context);

  await pin(1).click();
  assert.equal(await ctl('.note-text').inputValue(), record.notes[0].text);
  await ctl('.note-text').fill('Keep the name quiet.');
  await ctl('.note-keep').click();
  assert.deepEqual((await activeRecord()).notes[0].context, initialContext);
  assert.equal((await state()).history.length, 0);

  const beforePin = await pin(1).boundingBox();
  const selection = await frame().locator('#title').boundingBox();
  await page.mouse.move(selection.x + 100, selection.y + 25);
  await page.mouse.down(); await page.mouse.move(selection.x + 155, selection.y + 65, { steps: 8 }); await page.mouse.up();
  const afterPin = await pin(1).boundingBox();
  assert.ok(Math.abs(afterPin.x - beforePin.x) > 20 || Math.abs(afterPin.y - beforePin.y) > 20);
  assert.equal(await pin(1).evaluate(el => el.hasAttribute('data-earlier')), true);
  await pin(1).click(); assert.match(await ctl('.note-context').textContent(), /Earlier state/);
  await ctl('.note-cancel').click();
  await page.keyboard.press('Control+z');
  assert.equal(await pin(1).evaluate(el => el.hasAttribute('data-earlier')), false);
  assert.equal((await state()).notes.length, 1);
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await pin(1).evaluate(el => el.hasAttribute('data-earlier')), true);

  await ctl('.view-original').click();
  await addNote('#copy', 'An observation about the starting state.');
  assert.equal((await activeRecord()).notes[1].context.view, 'original');
  assert.equal((await activeRecord()).notes[1].context.historyCursor, 0);
  await ctl('.view-experiment').click();
  assert.equal((await state()).notes.length, 2);
  await ctl('.note-index-toggle').click();
  await ctl('.note-markers-toggle').click(); assert.equal(await pin(1).isVisible(), false);
  await ctl('.note-row').filter({ hasText: 'starting state' }).click();
  assert.match(await ctl('.note-context').textContent(), /#copy · Original · Earlier state/);
  await ctl('.note-cancel').click();
  await ctl('.note-markers-toggle').click(); assert.equal(await pin(1).isVisible(), true);
  await ctl('.note-index-toggle').click();

  await select('#art'); await replaceImage();
  await ctl('.add-note').click(); await ctl('.note-text').fill('The replacement is a useful trial.'); await ctl('.note-keep').click();
  record = await activeRecord();
  const notedAsset = record.notes[2].context.state.image.assetId;
  assert.ok(notedAsset);
  await ctl('.revert-layer').click();
  record = await activeRecord();
  assert.ok(record.operations.every(op => op.before?.image?.assetId !== notedAsset && op.after?.image?.assetId !== notedAsset));
  assert.equal(record.notes[2].context.state.image.assetId, notedAsset);
  assert.ok(record.assets.some(asset => asset.id === notedAsset));
  const exportRecord = await exportDraft();
  assert.match(exportRecord.assets.find(asset => asset.id === notedAsset).dataUrl, /^data:image\/png;base64,/);
  assert.equal(await page.locator('main').evaluate(el => el.outerHTML), originalLive);
  const originals = await saved();
  await page.close(); await open();
  assert.equal((await state()).notes.length, 3);
  assert.equal(await pin(3).isVisible(), true);
  await pin(3).click(); assert.match(await ctl('.note-context').textContent(), /Earlier state/); await ctl('.note-cancel').click();

  await importDraft(exportRecord);
  await page.waitForFunction(() => window.__devsigner?.state().draftLabel === 'Imported · noties' && window.__devsigner.state().notes.length === 3);
  const imported = await saved();
  const importedRecord = Object.values(imported).find(record => record.draftLabel === 'Imported · noties');
  assert.ok(importedRecord);
  assert.notEqual(importedRecord.notes[2].context.state.image.assetId, notedAsset);
  assert.equal(importedRecord.notes[2].context.state.image.assetId, importedRecord.assets[0].id);
  for (const [key, value] of Object.entries(originals)) assert.deepEqual(imported[key], value);

  await pin(3).click(); await ctl('.note-delete').click(); assert.equal((await state()).notes.length, 3);
  await ctl('.note-delete').click(); assert.equal((await state()).notes.length, 2);
  await addNote('#art', 'A new numbered note.'); assert.equal((await state()).notes.at(-1).number, 4);
  page.once('dialog', dialog => dialog.dismiss()); await ctl('.reset').click(); assert.equal((await state()).notes.length, 3);
  page.once('dialog', dialog => dialog.accept()); await ctl('.reset').click(); assert.equal((await state()).notes.length, 0);
  for (const [key, value] of Object.entries(originals)) assert.deepEqual((await saved())[key], value);
  await importDraft(noteOnlyExport, 'note-only.json');
  await page.waitForFunction(() => window.__devsigner?.state().draftLabel === 'Imported · note-only' && window.__devsigner.state().notes.length === 1);
  assert.equal((await state()).history.length, 0);
  assert.equal(await pin(1).isVisible(), true);
  assert.equal(await page.locator('main').evaluate(el => el.outerHTML), originalLive);
  const beforeRejected = await saved();
  const invalidVersion = { ...noteOnlyExport, version: 2 };
  await importDraft(invalidVersion, 'invalid-version.json');
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.draft-message').textContent.includes('not a supported'));
  assert.equal((await state()).notes.length, 1);
  assert.deepEqual(await saved(), beforeRejected);
  const badAnchor = structuredClone(noteOnlyExport); badAnchor.notes[0].layerId = 'layer-missing';
  await importDraft(badAnchor, 'invalid-anchor.json');
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.draft-message').textContent.includes('Could not open this capture safely'));
  assert.equal((await state()).notes.length, 0);
  assert.deepEqual(await saved(), beforeRejected);
  assert.deepEqual(errors, []);
  console.log('PASS: local numbered notes, Keep/Cancel, note-only drafts, earlier-state context, moving markers, independent design history, asset evidence, recovery, independent import, explicit reset and unchanged live source');
} finally {
  await browser.close();
  await new Promise(resolve => fixture.close(resolve));
}
