import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';

const devsigner = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const fixture = createServer((request, response) => {
  if (request.url === '/favicon.ico') { response.writeHead(204).end(); return; }
  response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><html><head><title>CSS suggestion proof</title><style>body{margin:80px 80px 80px 430px;font:16px system-ui}main{width:620px}#one{box-sizing:content-box;width:240px;padding:10px;color:rgb(10,20,30);--Accent:teal}#two{box-sizing:border-box;width:280px;padding:10px;color:rgb(30,40,50)}.test-layer{background:#ececec;margin-bottom:30px}</style></head><body><main><div id="one" class="test-layer">First layer</div><div id="two" class="test-layer">Second layer</div><a href="/research"><span id="research">Research</span></a></main></body></html>`);
});
await new Promise((resolve) => fixture.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE
  ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE }
  : { headless: true, channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${fixture.address().port}/`);
  const live = await page.locator('main').evaluate((el) => el.outerHTML);
  await page.addScriptTag({ url: `${devsigner}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().layers > 0
    && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
  const control = (selector) => page.locator(`#devsigner ${selector}`);
  const frame = page.frameLocator('#devsigner .frame');
  const property = control('.css-property');
  const value = control('.css-value');
  const menu = control('.css-suggestions');
  const state = () => page.evaluate(() => window.__devsigner.state());
  const optionNames = () => control('.css-suggestion-name').allTextContents();
  const computed = (selector, name) => frame.locator(selector).evaluate((el, name) => getComputedStyle(el).getPropertyValue(name).trim(), name);

  await frame.locator('#one').click();
  const panel = control('.inspector');
  const grip = control('.inspector-resize');
  const initial = await panel.boundingBox();
  const corner = await grip.boundingBox();
  await page.mouse.move(corner.x + 10, corner.y + 10);
  await page.mouse.down();
  await page.mouse.move(corner.x + 40, corner.y - 20, { steps: 4 });
  await page.mouse.up();
  assert.equal((await panel.boundingBox()).width, initial.width + 30);
  assert.equal((await panel.boundingBox()).height, initial.height - 30);
  await grip.press('Enter');
  assert.deepEqual(await panel.boundingBox(), initial);
  assert.equal((await state()).history.length, 0);
  const size = control('.font-size');
  await size.press('ArrowUp');
  await size.press('ArrowUp');
  await size.press('Shift+ArrowDown');
  assert.equal(await computed('#one', 'font-size'), '8px');
  await control('.reset').click();
  await frame.locator('#one').click();
  await property.fill('width');
  await value.fill('200');
  await control('.apply-css').click();
  assert.equal(await computed('#one', 'width'), '200px');
  await value.press('ArrowUp');
  assert.equal(await value.inputValue(), '201px');
  assert.equal(await computed('#one', 'width'), '200px');
  await property.fill('line-height');
  await value.fill('1.5');
  await control('.apply-css').click();
  assert.equal(await computed('#one', 'line-height'), '24px');
  await control('.reset').click();
  await frame.locator('#one').click();
  await property.fill('box-siz');
  assert.ok(await menu.isVisible());
  assert.deepEqual(await optionNames(), ['box-sizing']);
  assert.equal(await control('.css-suggestion-computed').textContent(), 'content-box');
  await property.press('ArrowDown');
  assert.ok(await property.getAttribute('aria-activedescendant'));
  await property.press('Enter');
  assert.equal(await property.inputValue(), 'box-sizing');
  assert.equal(await value.inputValue(), 'content-box');
  assert.equal((await state()).history.length, 0);

  await value.fill('');
  assert.ok(await menu.isVisible());
  const choices = await optionNames();
  assert.deepEqual(choices.slice(0, 2), ['border-box', 'content-box']);
  for (const keyword of ['inherit', 'initial', 'revert', 'revert-layer', 'unset']) assert.ok(choices.includes(keyword));
  assert.equal(choices.includes('revert-rule'), await page.evaluate(() => CSS.supports('box-sizing', 'revert-rule')));
  assert.ok(await page.evaluate((choices) => choices.every((v) => CSS.supports('box-sizing', v)), choices));
  await value.press('ArrowDown');
  await value.press('Enter');
  assert.equal(await value.inputValue(), 'border-box');
  assert.equal(await computed('#one', 'box-sizing'), 'content-box');
  assert.equal((await state()).history.length, 0);
  await control('.apply-css').click();
  assert.equal(await computed('#one', 'box-sizing'), 'border-box');
  assert.equal((await state()).history.at(-1).type, 'set-css-property');
  await page.keyboard.press('Control+z');
  assert.equal(await value.inputValue(), 'content-box');
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await value.inputValue(), 'border-box');
  await control('.view-original').click();
  assert.equal(await value.inputValue(), 'content-box');
  assert.equal(await value.isEnabled(), false);
  assert.equal(await property.isEnabled(), true);
  await control('.view-experiment').click();
  assert.equal(await value.inputValue(), 'border-box');

  await property.fill('color');
  assert.equal(await value.inputValue(), 'rgb(10, 20, 30)');
  await value.fill('');
  assert.ok(await menu.isVisible());
  await value.press('Escape');
  assert.equal(await menu.isVisible(), false);
  await frame.locator('#two').click();
  assert.equal(await value.inputValue(), 'rgb(30, 40, 50)');
  await property.fill('fil');
  await control('.css-suggestion-name').filter({ hasText: /^filter$/ }).click();
  assert.equal(await property.inputValue(), 'filter');
  assert.equal(await value.inputValue(), 'none');
  await value.fill('');
  assert.ok((await optionNames()).includes('grayscale(100%)'));
  await value.fill('gray');
  assert.deepEqual(await optionNames(), ['grayscale(100%)']);
  await control('.css-suggestion').click();
  assert.equal(await value.inputValue(), 'grayscale(100%)');
  assert.equal(await computed('#two', 'filter'), 'none');
  await control('.apply-css').click();
  assert.equal(await computed('#two', 'filter'), 'grayscale(1)');

  // Arbitrary valid syntax remains available, not just the menu's examples.
  await frame.locator('#one').click();
  await property.fill('--Accent');
  assert.equal(await value.inputValue(), 'teal');
  await value.fill('tomato');
  await control('.apply-css').click();
  assert.equal(await computed('#one', '--Accent'), 'tomato');
  await property.fill('width');
  await value.fill('calc(100px + 23px)');
  await control('.apply-css').click();
  assert.equal(await computed('#one', 'width'), '123px');
  assert.equal(await value.inputValue(), '123px');
  await value.fill('invalid');
  const priorLength = (await state()).history.length;
  await control('.apply-css').click();
  assert.match(await control('.css-error').textContent(), /Invalid declaration/);
  assert.equal((await state()).history.length, priorLength);
  await control('.css-read').click();
  assert.equal(await value.inputValue(), '123px');
  const declarationOrder = () => control('.css-declaration [data-css-remove]').evaluateAll((buttons) => buttons.map((button) => button.dataset.cssRemove));
  assert.deepEqual(await declarationOrder(), ['width', '--Accent', 'box-sizing']);
  // Editing an existing declaration moves it to the top of the list, but
  // must not reorder the actual inline CSS or its chronological history.
  await property.fill('box-sizing');
  await value.fill('content-box');
  await control('.apply-css').click();
  assert.deepEqual(await declarationOrder(), ['box-sizing', 'width', '--Accent']);
  assert.deepEqual(await frame.locator('#one').evaluate((el) => Array.from({ length: el.style.length }, (_, index) => el.style.item(index))), ['box-sizing', '--Accent', 'width']);
  await page.keyboard.press('Control+z');
  assert.deepEqual(await declarationOrder(), ['width', '--Accent', 'box-sizing']);
  await page.keyboard.press('Control+Shift+z');
  assert.deepEqual(await declarationOrder(), ['box-sizing', 'width', '--Accent']);
  await property.fill('width');
  await control('.reset').click();
  assert.equal(await value.inputValue(), '240px');
  // Clicking an editable label inside a link must place the caret, not navigate.
  const research = frame.locator('#research');
  const frozenUrl = await research.evaluate(el => el.ownerDocument.URL);
  await research.click();
  await research.dblclick();
  const editable = frame.locator('[contenteditable="true"]');
  await editable.click();
  await page.keyboard.type('!');
  assert.match(await editable.innerText(), /!/);
  assert.equal(await research.evaluate(el => el.ownerDocument.URL), frozenUrl);
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(await page.locator('main').evaluate((el) => el.outerHTML), live);
  assert.deepEqual(errors, []);
  console.log('PASS: computed property suggestions, validated clear-to-select values, keyboard and pointer selection, explicit Apply, newest-first declaration display, layer changes, Original/Experiment, undo/redo, CSS filters, custom properties, free-form values, reset, and untouched live source.');
} finally {
  await browser.close();
  await new Promise((resolve) => fixture.close(resolve));
}
