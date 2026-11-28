import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { createRequire } from 'node:module';

const target = process.env.DEVSIGNER_TARGET || 'http://127.0.0.1:4331/';
const origin = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const helperPath = process.env.DEVSIGNER_CHROMIUM_HELPER
  || '/Users/tryskian/.codex/skills/dev-chromium/scripts/chromium.cjs';

await access(helperPath);
const require = createRequire(helperPath);
const helper = require(helperPath);
const chosen = helper.findChromium();
const playwright = createRequire(`${helper.runtimeRoot}/package.json`)('playwright');
const browser = await playwright.chromium.launch({ headless: true, executablePath: chosen.executablePath });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

try {
  await page.goto(target, { waitUntil: 'networkidle' });
  const before = await page.locator('main').evaluate((element) => element.outerHTML);
  const originalText = await page.locator('h1').innerText();
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().layers > 0);
  const frozenState = await page.evaluate(() => window.__devsigner.state());

  const textRect = await page.locator('#devsigner').evaluate((host) => {
    const doc = host.shadowRoot.querySelector('.frame').contentDocument;
    const rect = doc.querySelector('h1').getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  await page.mouse.click(textRect.x + textRect.width / 2, textRect.y + textRect.height / 2);

  const headingBefore = await page.locator('#devsigner').evaluate((host) => {
    const element = host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1');
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  const labelBox = await page.locator('#devsigner .selection-label').boundingBox();
  assert.ok(labelBox);
  await page.mouse.move(labelBox.x + labelBox.width / 2, labelBox.y + labelBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(labelBox.x + labelBox.width / 2 - headingBefore.x + 3, labelBox.y + labelBox.height / 2, { steps: 8 });
  const guide = await page.locator('#devsigner').evaluate((host) => {
    const element = host.shadowRoot.querySelector('.guide-v');
    return { hidden: element.hidden, left: Number.parseFloat(element.style.left) };
  });
  assert.equal(guide.hidden, false);
  assert.ok(Number.isFinite(guide.left));
  await page.mouse.up();
  assert.equal(await page.locator('#devsigner').evaluate((host) => host.shadowRoot.querySelector('.guide-v').hidden), true);
  const movedHeading = await page.locator('#devsigner').evaluate((host) => {
    const heading = host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1');
    const rect = heading.getBoundingClientRect();
    return { x: rect.x, width: rect.width };
  });
  assert.ok(Math.min(
    Math.abs(movedHeading.x - guide.left),
    Math.abs(movedHeading.x + movedHeading.width / 2 - guide.left),
    Math.abs(movedHeading.x + movedHeading.width - guide.left),
  ) < 1);

  const eastBox = await page.locator('#devsigner .handle-e').boundingBox();
  assert.ok(eastBox);
  await page.mouse.move(eastBox.x + eastBox.width / 2, eastBox.y + eastBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(eastBox.x + eastBox.width / 2 + 90, eastBox.y + eastBox.height / 2, { steps: 8 });
  await page.mouse.up();

  const sizeInput = page.locator('#devsigner .font-size');
  const startingSize = Number.parseFloat(await sizeInput.inputValue());
  await sizeInput.fill(String(startingSize + 8));
  await page.locator('#devsigner .text-transform').selectOption('uppercase');
  await page.locator('#devsigner .edit-copy').click();
  await page.locator('#devsigner').evaluate((host) => {
    const frame = host.shadowRoot.querySelector('.frame');
    const doc = frame.contentDocument;
    const walker = doc.createTreeWalker(doc.querySelector('h1'), 4);
    let textNode = walker.nextNode();
    while (textNode && textNode.textContent.trim().length < 3) textNode = walker.nextNode();
    if (!textNode) throw new Error('No selectable heading text was captured.');
    const range = doc.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, Math.min(8, textNode.textContent.length));
    const selection = frame.contentWindow.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    doc.dispatchEvent(new Event('selectionchange'));
  });
  await page.locator('#devsigner .format-bold').click();
  const inlineFormatting = await page.locator('#devsigner').evaluate((host) => host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1').innerHTML);
  assert.match(inlineFormatting, /<(b|strong)[^>]*>[^<]+<\/(b|strong)>/i);
  assert.match(inlineFormatting, /<\/(b|strong)>\s+\S/i);
  await page.locator('#devsigner .edit-copy').click();
  await page.locator('#devsigner .edit-copy').click();
  await page.keyboard.type('Devsigner proof headline');
  await page.keyboard.press('Escape');

  const experiment = await page.locator('#devsigner').evaluate((host) => {
    const heading = host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1');
    const rect = heading.getBoundingClientRect();
    return { x: rect.x, width: rect.width, text: heading.textContent, state: window.__devsigner.state() };
  });
  assert.equal(experiment.text, 'Devsigner proof headline');
  assert.ok(Math.abs(experiment.x - movedHeading.x) < 1);
  assert.ok(experiment.width > headingBefore.width + 70);
  assert.deepEqual(experiment.state.history.map((operation) => operation.type), [
    'move-layer',
    'resize-layer',
    'format-text',
    'format-text',
    'format-inline-text',
    'edit-copy',
  ]);

  await page.locator('#devsigner .view-original').click();
  const original = await page.locator('#devsigner').evaluate((host) => {
    const heading = host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1');
    const rect = heading.getBoundingClientRect();
    return { x: rect.x, width: rect.width, text: heading.textContent };
  });
  assert.equal(original.text.trim(), originalText.trim());
  assert.ok(Math.abs(original.x - headingBefore.x) < 1);
  assert.ok(Math.abs(original.width - headingBefore.width) < 1);

  await page.locator('#devsigner .view-experiment').click();
  await page.locator('#devsigner .reset').click();
  assert.equal((await page.evaluate(() => window.__devsigner.state())).history.length, 0);
  await page.locator('#devsigner .exit').click();
  await page.waitForFunction(() => !window.__devsigner);
  const after = await page.locator('main').evaluate((element) => element.outerHTML);
  assert.equal(after, before);
  assert.deepEqual(errors, []);

  console.log(JSON.stringify({
    target,
    layers: frozenState.layers,
    operations: ['move-layer', 'resize-layer', 'format-text', 'format-inline-text', 'edit-copy'],
    originalText,
    sourceUnchanged: after === before,
    errors,
  }, null, 2));
} finally {
  await browser.close();
}
