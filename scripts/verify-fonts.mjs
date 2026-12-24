import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';

const devsigner = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const fontPath = process.env.DEVSIGNER_FONT_FIXTURE;
if (!fontPath) throw new Error('Set DEVSIGNER_FONT_FIXTURE to a local variable WOFF2 with a 100–900 weight axis.');
const font = await readFile(fontPath);
const fixture = createServer((request, response) => {
  if (request.url === '/variable.woff2') return response.writeHead(200, { 'Content-Type': 'font/woff2' }).end(font);
  if (request.url !== '/') return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><html><head><title>Font proof</title><style>
    @font-face{font-family:"Test Variable";font-weight:100 900;src:url('/variable.woff2') format('woff2')}
    @font-face{font-family:"Test Static";font-weight:400;src:local('Arial'),local('ArialMT')}
    @font-face{font-family:"Test Static";font-weight:700;src:local('Arial Bold'),local('Arial-BoldMT')}
    @font-face{font-family:"Test Static";font-style:italic;font-weight:400;src:local('Arial Italic'),local('Arial-ItalicMT')}
    body{margin:50px 40px 50px 430px;color:#222} main{max-width:680px} h1,p{font-size:35px;line-height:1.2;margin:0 0 40px} #variable,#axis{font-family:"Test Variable",sans-serif;font-weight:500} #axis{font-variation-settings:"wght" 540,"opsz" 20,"WGHT" 10} #static{font-family:"Test Static",sans-serif;font-weight:400} #unknown{font-family:system-ui;font-weight:500;font-variation-settings:"ital" 0,"opsz" 20,"x,yz" 20}
    </style></head><body><main><h1 id="variable">Variable <u>weight</u> study</h1><p id="axis">Explicit weight axis</p><p id="static">Static weight study</p><p id="unknown">Installed family</p></main></body></html>`);
});
await new Promise(resolve => fixture.listen(0, '127.0.0.1', resolve));
const target = `http://127.0.0.1:${fixture.address().port}/`;
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE } : { headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1200, height: 850 } });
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
const count = async () => (await state()).history.length;
const saved = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith('devsigner:experiment:v1:')).map(key => [key, localStorage.getItem(key)])));
const computed = selector => frame().locator(selector).evaluate(el => ({ weight: getComputedStyle(el).fontWeight, style: getComputedStyle(el).fontStyle, variation: getComputedStyle(el).fontVariationSettings, html: el.innerHTML }));
const select = selector => frame().locator(selector).click();
async function setWeight(value) { await ctl('.font-weight-input').fill(String(value)); await ctl('.font-weight-input').press('Tab'); }
async function preview(value) { await ctl('.font-weight-range').evaluate((el, value) => { el.value = String(value); el.dispatchEvent(new Event('input', { bubbles: true })); }, value); }
async function commitPreview() { await ctl('.font-weight-range').evaluate(el => el.dispatchEvent(new Event('change', { bubbles: true }))); }
async function selectText(selector, start, end) {
  await frame().locator(selector).evaluate((el, { start, end }) => {
    const doc = el.ownerDocument, walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = doc.createRange();
    let position = 0, started = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const next = position + node.length;
      if (!started && start < next) { range.setStart(node, start - position); started = true; }
      if (started && end <= next) { range.setEnd(node, end - position); break; }
      position = next;
    }
    const selection = doc.defaultView.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    doc.dispatchEvent(new Event('selectionchange'));
  }, { start, end });
}

try {
  await open();
  const live = await page.locator('main').evaluate(el => el.outerHTML);
  await frame().locator('#variable').evaluate(async el => {
    const faces = await el.ownerDocument.fonts.load('500 35px "Test Variable"');
    if (!faces.length || faces.some(face => face.status !== 'loaded')) throw new Error('Variable font fixture failed to load');
  });
  await select('#variable');
  assert.match(await ctl('.font-identity').textContent(), /Test Variable · 500 · Medium · Normal/);
  assert.match(await ctl('.font-status').textContent(), /Declared weights: 100–900/);
  assert.equal(await ctl('.font-weight-range').isVisible(), true);
  assert.equal(await ctl('.font-style-select').locator('option').allTextContents().then(v => v.join(',')), 'Normal');
  assert.equal(await ctl('.format-italic').isEnabled(), false);
  const before = await saved();
  await preview(630);
  assert.equal((await computed('#variable')).weight, '630');
  assert.equal(await count(), 0);
  assert.deepEqual(await saved(), before);
  await preview(650);
  await commitPreview();
  assert.equal(await count(), 1);
  assert.equal((await computed('#variable')).weight, '650');
  const kept = await saved();
  await preview(750);
  await ctl('.font-weight-range').evaluate(el => el.dispatchEvent(new Event('pointercancel', { bubbles: true })));
  assert.equal((await computed('#variable')).weight, '650');
  assert.equal(await count(), 1);
  assert.deepEqual(await saved(), kept);
  await ctl('.font-weight-range').scrollIntoViewIfNeeded();
  const slider = await ctl('.font-weight-range').boundingBox();
  await page.mouse.move(slider.x + slider.width * .68, slider.y + slider.height / 2);
  await page.mouse.down();
  await page.mouse.move(slider.x + slider.width * .86, slider.y + slider.height / 2, { steps: 6 });
  assert.notEqual((await computed('#variable')).weight, '650');
  assert.equal(await count(), 1);
  await page.mouse.up();
  assert.equal(await count(), 2);
  await setWeight(537.5);
  assert.equal((await computed('#variable')).weight, '537.5');
  assert.equal(await count(), 3);
  assert.equal(await ctl('.font-weight-range').inputValue(), '537.5');

  await select('#axis');
  assert.match(await ctl('.font-identity').textContent(), /540/);
  await setWeight(625);
  const axis = await computed('#axis');
  assert.equal(axis.weight, '625');
  assert.match(axis.variation, /"wght" 625/);
  assert.match(axis.variation, /"opsz" 20/);
  assert.match(axis.variation, /"WGHT" 10/);

  await select('#static');
  assert.equal(await ctl('.font-weight-range').isVisible(), false);
  assert.equal(await ctl('.font-weight-select').isVisible(), true);
  assert.deepEqual(await ctl('.font-weight-select option').allTextContents(), ['400 · Regular', '700 · Bold']);
  await ctl('.font-weight-select').selectOption('700');
  assert.equal((await computed('#static')).weight, '700');
  await ctl('.font-style-select').selectOption('italic');
  assert.deepEqual([(await computed('#static')).weight, (await computed('#static')).style], ['400', 'italic']);
  assert.deepEqual(await ctl('.font-weight-select option').allTextContents(), ['400 · Regular']);
  assert.match(await ctl('.font-identity').textContent(), /400 · Regular · Italic/);
  await frame().locator('#static').evaluate(async el => {
    for (const css of ['700 35px "Test Static"', 'italic 400 35px "Test Static"']) {
      const faces = await el.ownerDocument.fonts.load(css);
      if (!faces.length || faces.some(face => face.status !== 'loaded')) throw new Error(`Static fixture failed to load: ${css}`);
    }
  });
  await ctl('.format-italic').click();
  assert.equal((await computed('#static')).style, 'normal');
  assert.equal((await computed('#static')).weight, '400');
  await ctl('.edit-copy').click();
  await selectText('#static', 0, 6);
  await ctl('.font-weight-select').selectOption('700');
  await ctl('.font-style-select').selectOption('italic');
  assert.match((await computed('#static')).html, /^<span style="font-weight: 400; font-style: italic;">Static<\/span> weight study$/);
  await ctl('.edit-copy').click();

  await select('#unknown');
  assert.match(await ctl('.font-status').textContent(), /Face availability unverified/);
  assert.equal(await ctl('.font-weight-range').isVisible(), false);
  await setWeight(580);
  assert.equal((await computed('#unknown')).weight, '580');
  await ctl('.font-style-select').selectOption('italic');
  assert.equal((await computed('#unknown')).style, 'italic');
  assert.equal((await computed('#unknown')).variation, '"opsz" 20, "x,yz" 20');
  await ctl('.edit-copy').click();
  await page.keyboard.type('Edited family sample');
  await selectText('#unknown', 0, 6);
  await setWeight(610);
  assert.deepEqual((await state()).history.slice(-2).map(op => op.type), ['edit-copy', 'format-inline-text']);
  assert.match((await computed('#unknown')).html, /^<span style="font-weight: 610;">Edited<\/span> family sample$/);
  await ctl('.edit-copy').click();

  await select('#variable');
  await ctl('.edit-copy').click();
  await selectText('#variable', 2, 12); // spans plain text and the authored <u>
  assert.match(await ctl('.font-status').textContent(), /Selected text/);
  const beforeInline = await count();
  const beforeInlineState = await computed('#variable');
  const beforeInlineSaved = await saved();
  await preview(690);
  await ctl('.font-weight-range').evaluate(el => el.dispatchEvent(new Event('pointercancel', { bubbles: true })));
  assert.deepEqual(await computed('#variable'), beforeInlineState);
  assert.deepEqual(await saved(), beforeInlineSaved);
  await preview(720);
  assert.equal(await count(), beforeInline);
  await commitPreview();
  assert.equal(await count(), beforeInline + 1);
  const inline = await computed('#variable');
  assert.equal(inline.weight, '537.5');
  assert.match(inline.html, /^Va<span style="font-weight: 720;">riable <\/span><u><span style="font-weight: 720;">wei<\/span>ght<\/u> study$/);
  await setWeight(740);
  assert.match((await computed('#variable')).html, /<u><span style="font-weight: 740;">wei<\/span>ght<\/u>/);
  assert.equal(await count(), beforeInline + 2);
  await ctl('.edit-copy').click();
  const final = await computed('#variable');
  await ctl('.view-original').click();
  assert.equal((await computed('#variable')).html, 'Variable <u>weight</u> study');
  assert.equal((await computed('#variable')).weight, '500');
  await ctl('.view-experiment').click();
  assert.deepEqual(await computed('#variable'), final);
  await page.keyboard.press('Control+z');
  assert.equal((await computed('#variable')).html, inline.html);
  await page.keyboard.press('Control+Shift+z');
  assert.deepEqual(await computed('#variable'), final);
  const download = page.waitForEvent('download');
  await ctl('.export-json').click();
  const exported = await download;
  const path = await exported.path();
  const json = JSON.parse(await readFile(path, 'utf8'));
  assert.equal(json.operations.at(-1).after.html, final.html);
  assert.ok(json.operations.some(op => op.after.style?.includes('font-weight: 537.5')));
  assert.equal(await page.locator('main').evaluate(el => el.outerHTML), live);
  await page.close();
  await open();
  assert.deepEqual(await computed('#variable'), final);
  const existing = await saved();
  const chooser = page.waitForEvent('filechooser');
  await ctl('.import-json').click();
  await (await chooser).setFiles({ name: 'font-test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await page.waitForFunction(expected => window.__devsigner?.state().draftLabel === 'Imported · font-test' && window.__devsigner.state().history.length === expected, json.operations.length);
  assert.deepEqual(await computed('#variable'), final);
  const imported = await saved();
  assert.equal(Object.keys(imported).length, Object.keys(existing).length + 1);
  for (const [key, value] of Object.entries(existing)) assert.equal(imported[key], value);
  assert.equal(await page.locator('main').evaluate(el => el.outerHTML), live);
  assert.deepEqual(errors, []);
  console.log('PASS: declared weight ranges and static faces, CSS fallback, explicit axes, inline and block history, export, recovery, and unchanged source');
} finally {
  await browser.close();
  await new Promise(resolve => fixture.close(resolve));
}
