import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const target = process.env.DEVSIGNER_TARGET || 'http://127.0.0.1:4331/';
const origin = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const configuredHelper = process.env.DEVSIGNER_CHROMIUM_HELPER;
const helperPath = configuredHelper || join(homedir(), '.codex', 'skills', 'dev-chromium', 'scripts', 'chromium.cjs');

async function launchVerifierBrowser() {
  const executablePath = process.env.DEVSIGNER_BROWSER_EXECUTABLE;
  if (executablePath) return chromium.launch({ headless: true, executablePath });
  try {
    await access(helperPath);
  } catch (error) {
    if (configuredHelper || error.code !== 'ENOENT') throw error;
    return chromium.launch({ headless: true, channel: 'chrome' });
  }
  const helper = createRequire(helperPath)(helperPath);
  const chosen = helper.findChromium();
  const playwright = createRequire(`${helper.runtimeRoot}/package.json`)('playwright');
  return playwright.chromium.launch({ headless: true, executablePath: chosen.executablePath });
}

const browser = await launchVerifierBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
let page = await context.newPage();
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
  assert.deepEqual(frozenState.ui, { toolbarVisible: true, controlsVisible: true });
  assert.equal(await page.locator('#devsigner').evaluate((host) => Boolean(host.shadowRoot.querySelector('.frame').contentDocument.querySelector('#devsigner-cursor-policy'))), true);
  assert.deepEqual(await page.locator('#devsigner .topbar').getByRole('button').allTextContents(), [
    'Original', 'Experiment', 'Hide controls', 'Hide toolbar', 'Hide both', 'Reset', 'Exit',
  ]);
  assert.equal(await page.locator('#devsigner .layer-count').textContent(), `${frozenState.layers} layers`);
  const exportButton = () => page.locator('#devsigner .inspector .export-json');
  assert.ok(await exportButton().isVisible());
  assert.equal(await exportButton().isEnabled(), false);
  assert.equal(await page.locator('#devsigner .topbar .export-json').count(), 0);
  const saveStatus = () => page.locator('#devsigner .inspector .save-status');
  assert.equal(await saveStatus().isVisible(), false);
  async function assertSingleRightStroke() {
    const edges = await page.locator('#devsigner').evaluate((host) => {
      const root = host.shadowRoot;
      const rightBorder = (selector) => getComputedStyle(root.querySelector(selector)).borderRightWidth;
      const toolbar = getComputedStyle(root.querySelector('.topbar'));
      return { edges: ['.topbar', '.inspector', '.topbar-group--end', '.exit', '.reset'].map(rightBorder), padding: toolbar.paddingRight, stroke: toolbar.boxShadow };
    });
    assert.deepEqual(edges.edges, ['0px', '1px', '0px', '0px', '1px']);
    assert.equal(edges.padding, '1px');
    assert.match(edges.stroke, /rgb\(5, 5, 5\).*1px inset/);
  }
  await assertSingleRightStroke();
  const toolbarExit = () => page.locator('#devsigner .topbar .exit');
  const recoveryExit = () => page.locator('#devsigner .ui-exit');
  const recovery = () => page.locator('#devsigner .ui-recovery');
  const exitColor = (button) => button.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.color];
  });
  const outlinedExit = ['rgb(254, 254, 254)', 'rgb(5, 5, 5)'];
  const hoverExit = ['rgb(5, 5, 5)', 'rgb(254, 254, 254)'];
  const filledExit = ['rgb(180, 35, 24)', 'rgb(255, 255, 255)'];
  const assertExitStyle = async (button, adjacent) => {
    await page.mouse.move(1, 1);
    assert.deepEqual(await exitColor(button), outlinedExit);
    assert.deepEqual(await button.evaluate((el) => {
      const style = getComputedStyle(el, '::after');
      return [style.borderTopWidth, style.borderTopColor, style.top, style.right];
    }), ['1px', 'rgba(0, 0, 0, 0)', '-1px', '-1px']);
    const normal = await button.boundingBox();
    assert.equal(normal.height, (await adjacent.boundingBox()).height);
    await button.hover();
    assert.deepEqual(await exitColor(button), hoverExit);
    assert.deepEqual(await button.boundingBox(), normal);
    await page.mouse.move(1, 1);
    assert.deepEqual(await exitColor(button), outlinedExit);
  };
  await assertExitStyle(toolbarExit(), page.locator('#devsigner .reset'));
  await toolbarExit().click();
  assert.ok(await page.locator('#devsigner').isVisible());
  assert.match(await page.locator('#devsigner .exit-hint-text').textContent(), /Hold Exit for 2 seconds/);
  assert.equal(await page.locator('#devsigner .exit-hold-track').isVisible(), false);
  // The original shorter duration should no longer complete an exit.
  await toolbarExit().click({ delay: 1500 });
  assert.ok(await page.locator('#devsigner').isVisible());
  await toolbarExit().hover();
  await page.mouse.down();
  assert.equal(await page.locator('#devsigner .exit-hold-track').isVisible(), true);
  assert.deepEqual(await exitColor(toolbarExit()), filledExit);
  assert.equal(await toolbarExit().evaluate((el) => getComputedStyle(el, '::after').borderTopColor), 'rgb(180, 35, 24)');
  const progress = page.locator('#devsigner .exit-hold-progress');
  const hint = page.locator('#devsigner .exit-hint');
  const hintRect = await hint.boundingBox(), exitRect = await toolbarExit().boundingBox();
  assert.ok(Math.abs(hintRect.x + hintRect.width - exitRect.x - exitRect.width - 1) < 1);
  assert.ok(Math.abs(exitRect.y - (hintRect.y + hintRect.height) - 9) < 1);
  assert.deepEqual(await progress.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.animationDuration, style.animationTimingFunction];
  }), ['2s', 'steps(12)']);
  await page.waitForFunction(() => {
    const progress = document.querySelector('#devsigner').shadowRoot.querySelector('.exit-hold-progress');
    const remaining = Number(getComputedStyle(progress).clipPath.match(/([\d.]+)%/)?.[1]);
    return remaining > 0 && remaining < 100;
  }, null, { timeout: 1200 });
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.waitForTimeout(2100);
  assert.ok(await page.locator('#devsigner').isVisible());
  assert.equal(await page.locator('#devsigner .exit-hold-track').isVisible(), false);
  assert.equal(await recovery().isVisible(), false);
  async function assertRecoveryPair(text, inset) {
    assert.equal(await page.locator('#devsigner .ui-reveal').textContent(), text);
    assert.ok(await recoveryExit().isVisible());
    assert.equal(await toolbarExit().isVisible(), false);
    await assertExitStyle(recoveryExit(), page.locator('#devsigner .ui-reveal'));
    const box = await recovery().boundingBox();
    const viewport = page.viewportSize();
    assert.ok(box && Math.abs(viewport.width - box.x - box.width - inset) < 1);
    assert.ok(Math.abs(viewport.height - box.y - box.height - inset) < 1);
  }
  async function assertDefaultPositions(inset) {
    const toolbar = await page.locator('#devsigner .topbar').boundingBox();
    const inspector = await page.locator('#devsigner .inspector').boundingBox();
    const viewport = page.viewportSize();
    assert.ok(toolbar && inspector);
    assert.ok(Math.abs(viewport.width - toolbar.x - toolbar.width - inset) < 1);
    assert.ok(Math.abs(viewport.height - toolbar.y - toolbar.height - inset) < 1);
    assert.ok(Math.abs(inspector.x - inset) < 1);
    assert.ok(Math.abs(inspector.y - inset) < 1);
    assert.ok(inspector.y + inspector.height <= toolbar.y - 8);
  }
  await assertDefaultPositions(30);
  const startingViewport = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 800 });
  await assertDefaultPositions(30);
  await page.setViewportSize(startingViewport);
  await assertDefaultPositions(30);

  for (const [panel, handle] of [['.topbar', '.brand'], ['.inspector', '.inspector-header']]) {
    const panelLocator = page.locator(`#devsigner ${panel}`);
    const beforeDrag = await panelLocator.boundingBox();
    const grip = await page.locator(`#devsigner ${handle}`).boundingBox();
    assert.ok(beforeDrag && grip);
    const x = grip.x + 30;
    const y = grip.y + grip.height / 2;
    const dx = panel === '.topbar' ? -90 : 90;
    const dy = panel === '.topbar' ? -48 : 48;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
    const afterDrag = await panelLocator.boundingBox();
    assert.ok(afterDrag && Math.abs(beforeDrag.x - afterDrag.x) > 50, `${panel} did not move`);
    if (panel === '.topbar') {
      const desktop = page.viewportSize();
      const anchor = {
        x: (afterDrag.x - 8) / (desktop.width - afterDrag.width - 16),
        y: (afterDrag.y - 8) / (desktop.height - afterDrag.height - 16),
      };
      async function assertToolbarTracks(size) {
        await page.waitForFunction(({ anchor, size }) => {
          const rect = document.querySelector('#devsigner').shadowRoot.querySelector('.topbar').getBoundingClientRect();
          const x = 8 + anchor.x * Math.max(0, size.width - rect.width - 16);
          const y = 8 + anchor.y * Math.max(0, size.height - rect.height - 16);
          return innerWidth === size.width && innerHeight === size.height
            && Math.abs(rect.left - x) < 1 && Math.abs(rect.top - y) < 1;
        }, { anchor, size }, { timeout: 5000 });
      }
      for (const size of [{ width: 1340, height: 850 }, { width: 1190, height: 800 }]) {
        await page.setViewportSize(size);
        await assertToolbarTracks(size);
      }
      await page.locator('#devsigner .hide-toolbar').click();
      const hiddenResize = { width: 1110, height: 760 };
      await page.setViewportSize(hiddenResize);
      await page.locator('#devsigner .ui-reveal').click();
      await assertToolbarTracks(hiddenResize);
      await page.setViewportSize(desktop);
      await assertToolbarTracks(desktop);
    }
    // Start a new experiment after each drag to check the default placement
    // independently of the panel's last dragged position.
    await toolbarExit().click({ delay: 2100 });
    await page.waitForFunction(() => !window.__devsigner);
    await page.addScriptTag({ url: `${origin}/devsigner.js` });
    await page.waitForFunction(() => window.__devsigner?.state().layers > 0);
    await assertDefaultPositions(30);
  }

  // Move the default upper-left inspector out of the portfolio heading's
  // drag path before exercising the existing layer geometry operations.
  const inspectorGrip = await page.locator('#devsigner .inspector-header').boundingBox();
  const inspectorPanel = await page.locator('#devsigner .inspector').boundingBox();
  assert.ok(inspectorGrip && inspectorPanel);
  const inspectorTarget = page.viewportSize().width - inspectorPanel.width - 14;
  const gripX = inspectorGrip.x + 30;
  const gripY = inspectorGrip.y + inspectorGrip.height / 2;
  await page.mouse.move(gripX, gripY);
  await page.mouse.down();
  await page.mouse.move(gripX + inspectorTarget - inspectorPanel.x, gripY, { steps: 6 });
  await page.mouse.up();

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
    return { hidden: element.hidden, left: Number.parseFloat(element.style.left), color: getComputedStyle(element).backgroundColor };
  });
  assert.equal(guide.hidden, false);
  assert.equal(guide.color, 'rgb(229, 0, 138)');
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
  assert.match(inlineFormatting, /<span[^>]*style="[^"]*font-weight:\s*\d+[^\"]*"[^>]*>[^<]+<\/span>/i);
  assert.match(inlineFormatting, /<\/span>\s*\S/i);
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

  await page.locator('#devsigner .css-property').fill('color');
  await page.locator('#devsigner .css-value').fill('rgb(10, 20, 30)');
  await page.locator('#devsigner .apply-css').click();
  assert.match(await page.locator('#devsigner').evaluate((host) => host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1').getAttribute('style')), /color: rgb\(10, 20, 30\)/);
  assert.equal((await page.evaluate(() => window.__devsigner.state())).history.at(-1).type, 'set-css-property');
  await page.locator('#devsigner .css-declaration [data-css-remove="color"]').click();
  assert.equal((await page.evaluate(() => window.__devsigner.state())).history.at(-1).type, 'remove-css-property');
  const frozenColor = () => page.locator('#devsigner').evaluate((host) => host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1').style.color);
  assert.equal(await frozenColor(), '');
  await page.keyboard.press('Control+z');
  assert.equal(await frozenColor(), 'rgb(10, 20, 30)');
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await frozenColor(), '');
  assert.equal(await saveStatus().textContent(), 'Saved locally');
  assert.ok(await saveStatus().isVisible());

  const selection = page.locator('#devsigner .selection');
  const selectedLayer = async () => page.evaluate(() => window.__devsigner.state().selectedLayer);
  const originalSelection = await selectedLayer();
  const liveOutline = await page.locator('h1').evaluate((element) => getComputedStyle(element).outlineStyle);
  const frozenOutline = () => page.locator('#devsigner').evaluate((host) => {
    const frame = host.shadowRoot.querySelector('.frame');
    const style = frame.contentWindow.getComputedStyle(frame.contentDocument.querySelector('h1'));
    return { style: style.outlineStyle, color: style.outlineColor };
  });
  assert.ok(originalSelection);
  assert.ok(await selection.isVisible());
  const selectionColor = 'rgb(50, 100, 255)';
  assert.deepEqual(await frozenOutline(), { style: 'solid', color: selectionColor });
  assert.equal(await selection.evaluate((element) => getComputedStyle(element).borderTopColor), selectionColor);
  const toggleControls = page.locator('#devsigner .toggle-controls');
  const toggleFill = () => toggleControls.evaluate((button) => getComputedStyle(button).backgroundColor);
  await toggleControls.hover();
  assert.equal(await toggleFill(), 'rgba(0, 0, 0, 0)');
  assert.equal(await toggleControls.textContent(), 'Hide controls');
  assert.equal(await toggleControls.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#devsigner .view-experiment').evaluate((button) => getComputedStyle(button).backgroundColor), 'rgb(5, 5, 5)');
  await toggleControls.click();
  assert.equal(await toggleControls.textContent(), 'Show controls');
  assert.equal(await toggleControls.getAttribute('aria-expanded'), 'false');
  assert.equal(await toggleFill(), 'rgba(0, 0, 0, 0)');
  assert.equal((await page.evaluate(() => window.__devsigner.state())).ui.controlsVisible, false);
  assert.equal(await saveStatus().isVisible(), false);
  assert.equal(await selection.isVisible(), false);
  assert.equal((await frozenOutline()).style, liveOutline);
  assert.equal(await selectedLayer(), originalSelection);
  assert.ok(await toolbarExit().isVisible());
  assert.equal(await recoveryExit().isVisible(), false);
  await page.locator('#devsigner .ui-reveal').click();
  assert.ok(await selection.isVisible());
  assert.ok(await saveStatus().isVisible());
  assert.deepEqual(await frozenOutline(), { style: 'solid', color: selectionColor });
  assert.equal(await selectedLayer(), originalSelection);
  await page.locator('#devsigner .hide-toolbar').click();
  assert.equal((await page.evaluate(() => window.__devsigner.state())).ui.toolbarVisible, false);
  assert.ok(await selection.isVisible());
  assert.ok(await saveStatus().isVisible());
  await assertRecoveryPair('Show toolbar', 30);
  await page.locator('#devsigner .ui-reveal').click();
  await page.locator('#devsigner .hide-ui').click();
  assert.deepEqual((await page.evaluate(() => window.__devsigner.state())).ui, { toolbarVisible: false, controlsVisible: false });
  assert.equal(await selection.isVisible(), false);
  await assertRecoveryPair('Show UI', 30);
  await page.locator('#devsigner .ui-reveal').click();
  assert.deepEqual((await page.evaluate(() => window.__devsigner.state())).ui, { toolbarVisible: true, controlsVisible: true });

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
  await page.keyboard.press('Control+z');
  assert.equal(await frozenColor(), 'rgb(10, 20, 30)');
  assert.equal(await saveStatus().textContent(), 'Saved locally');

  const downloading = page.waitForEvent('download', { timeout: 10000 });
  assert.equal(await page.evaluate(() => typeof window.__devsigner.exportJSON), 'function');
  await exportButton().click();
  const download = await downloading;
  assert.match(download.suggestedFilename(), /^devsigner-.*\.json$/);
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.equal(exported.schema, 'devsigner.experiment');
  assert.equal(exported.sourceUrl, target);
  assert.equal(exported.layerCount, frozenState.layers);
  assert.ok(exported.layerCount > exported.layers.length);
  const savedLayerCount = await page.evaluate((sourceUrl) => {
    const key = Object.keys(localStorage).find((candidate) => candidate.startsWith('devsigner:experiment:v1:') && candidate.endsWith(sourceUrl));
    return JSON.parse(localStorage.getItem(key)).layerCount;
  }, target);
  assert.equal(savedLayerCount, exported.layerCount);
  assert.equal(exported.historyCursor, exported.operations.length - 1);
  assert.match(exported.operations[exported.historyCursor - 1].after.style, /color: rgb\(10, 20, 30\)/);
  assert.doesNotMatch(exported.operations[exported.historyCursor - 1].before.style, /color: rgb\(10, 20, 30\)/);
  assert.equal(exported.operations.at(-1).type, 'remove-css-property');

  // Full hidden-mode exit is the same non-destructive action as toolbar Exit.
  await page.locator('#devsigner .hide-ui').click();
  await assertRecoveryPair('Show UI', 30);
  // A quick click cannot close the overlay or lose its saved draft.
  await recoveryExit().click();
  assert.ok(await page.locator('#devsigner').isVisible());
  const recoveryHint = await hint.boundingBox(), recoveryButton = await recoveryExit().boundingBox();
  assert.ok(Math.abs(recoveryHint.x + recoveryHint.width - recoveryButton.x - recoveryButton.width - 1) < 1);
  assert.ok(Math.abs(recoveryButton.y - (recoveryHint.y + recoveryHint.height) - 9) < 1);
  // Keep the completed twelfth segment visible before removing the overlay.
  await recoveryExit().hover();
  await page.mouse.down();
  await page.waitForFunction(() => {
    const progress = document.querySelector('#devsigner')?.shadowRoot.querySelector('.exit-hold-progress');
    return progress && /^inset\(0(?:px|%)?(?: 0(?:px|%)?){0,3}\)$/.test(getComputedStyle(progress).clipPath);
  }, null, { timeout: 2200 });
  await page.waitForFunction(() => !window.__devsigner);
  await page.mouse.up();
  assert.equal(await page.locator('main').evaluate((element) => element.outerHTML), before);
  await page.close();
  page = await context.newPage();
  await page.goto(target, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('main').evaluate((element) => element.outerHTML), before);
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().historyCursor > 0);
  assert.equal(await saveStatus().textContent(), 'Saved locally');
  assert.ok(await saveStatus().isVisible());
  assert.equal((await page.evaluate(() => window.__devsigner.state())).selectedLayer, null);
  assert.ok(await exportButton().isEnabled());
  assert.equal(await page.locator('#devsigner .save-warning').isVisible(), false);
  assert.equal(await frozenColor(), 'rgb(10, 20, 30)');
  assert.equal((await page.evaluate(() => window.__devsigner.state())).historyCursor, exported.historyCursor);
  const restoredHeading = await page.locator('#devsigner').evaluate((host) => host.shadowRoot.querySelector('.frame').contentDocument.querySelector('h1').textContent);
  assert.equal(restoredHeading, 'Devsigner proof headline');
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await frozenColor(), '');

  await page.locator('#devsigner .reset').click();
  assert.equal((await page.evaluate(() => window.__devsigner.state())).history.length, 0);
  assert.equal(await saveStatus().isVisible(), false);
  assert.equal(await exportButton().isEnabled(), false);
  await toolbarExit().click({ delay: 2100 });
  await page.waitForFunction(() => !window.__devsigner);
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().layers > 0);
  assert.equal((await page.evaluate(() => window.__devsigner.state())).history.length, 0);
  // Holding the activated button from the keyboard also exits.
  await toolbarExit().focus();
  await page.keyboard.down('Space');
  await page.waitForFunction(() => !window.__devsigner);
  await page.keyboard.up('Space');
  const after = await page.locator('main').evaluate((element) => element.outerHTML);
  assert.equal(after, before);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addScriptTag({ url: `${origin}/devsigner.js` });
  await page.waitForFunction(() => window.__devsigner?.state().layers > 0);
  await assertSingleRightStroke();
  await assertDefaultPositions(12);
  await page.locator('#devsigner .hide-ui').click();
  await assertRecoveryPair('Show UI', 12);
  await recoveryExit().click({ delay: 2100 });
  await page.waitForFunction(() => !window.__devsigner);
  assert.deepEqual(errors, []);

  console.log(JSON.stringify({
    target,
    layers: frozenState.layers,
    operations: ['move-layer', 'resize-layer', 'format-text', 'format-inline-text', 'edit-copy', 'set-css-property', 'remove-css-property'],
    originalText,
    jsonExport: true,
    exportAvailableFromInspector: true,
    inspectorShowsSavedStatus: true,
    totalLayerCountInSavedAndExportedJson: true,
    controlsToggleChangesTextWithoutFill: true,
    toolbarAndInspectorUseSingleRightStroke: true,
    defaultPanelPositionsEquidistant: true,
    draggedToolbarTracksViewport: true,
    selectionChromeFollowsControls: true,
    exitRemainsAvailableWhenToolbarHidden: true,
    hiddenExitRetainsDraft: true,
    exitRequiresHoldAndCancelsOnPointerLeave: true,
    keyboardHoldToExit: true,
    exitProgressAnchoredAndSegmented: true,
    exitProgressCompletesBeforeClose: true,
    restoredAfterClosingTab: true,
    resetClearedSavedExperiment: true,
    sourceUnchanged: after === before,
    errors,
  }, null, 2));
} finally {
  await browser.close();
}
