import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const loader = process.env.DEVSIGNER_ORIGIN || 'http://127.0.0.1:4349';
const fixture = createServer((request, response) => {
  if (request.url === '/favicon.ico') { response.writeHead(204).end(); return; }
  if (request.url === '/art.svg') {
    response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="#aaa"/></svg>');
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><html><head><title>Export fixture ${request.url === '/other' ? 'other' : 'home'}</title><style>body{margin:90px 90px 90px 430px;font:16px system-ui}main{width:500px}img{width:240px;height:120px;object-fit:cover}</style></head><body><main><h1>Project export fixture</h1><img src="/art.svg" alt="Original image"></main></body></html>`);
});
await new Promise((resolve) => fixture.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${fixture.address().port}`;
const browser = await chromium.launch(process.env.DEVSIGNER_BROWSER_EXECUTABLE
  ? { headless: true, executablePath: process.env.DEVSIGNER_BROWSER_EXECUTABLE }
  : { headless: true, channel: 'chrome' });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  // The native macOS directory picker requires visible user interaction. For
  // this isolated automated check return a genuine browser directory handle
  // from OPFS, so IndexedDB handle persistence and actual file writes are tested.
  // No website project or user directory is touched by this test.
  await context.addInitScript(() => {
    window.__pickerCalls = 0;
    window.__cancelPicker = false;
    window.__denyFolder = false;
    window.__alternateFolder = false;
    const originalQuery = FileSystemHandle.prototype.queryPermission;
    const originalRequest = FileSystemHandle.prototype.requestPermission;
    FileSystemHandle.prototype.queryPermission = function (options) {
      if (window.__denyFolder) return Promise.resolve('denied');
      return originalQuery ? originalQuery.call(this, options) : Promise.resolve('granted');
    };
    FileSystemHandle.prototype.requestPermission = function (options) {
      if (window.__denyFolder) return Promise.resolve('denied');
      return originalRequest ? originalRequest.call(this, options) : Promise.resolve('granted');
    };
    window.showDirectoryPicker = async (options) => {
      window.__pickerCalls += 1;
      if (window.__cancelPicker) throw new DOMException('Cancelled', 'AbortError');
      if (options.mode !== 'readwrite') throw new Error('Wrong permission mode');
      const root = await navigator.storage.getDirectory();
      const parent = window.__alternateFolder ? await root.getDirectoryHandle('alternate', { create: true }) : root;
      return parent.getDirectoryHandle('project-fixture', { create: true });
    };
  });

  let page;
  const errors = [];
  async function open(route = '/') {
    page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin + route);
    await page.addScriptTag({ url: `${loader}/devsigner.js` });
    await page.waitForFunction(() => window.__devsigner?.state().layers > 0
      && !document.querySelector('#devsigner').shadowRoot.querySelector('.view-original').disabled);
  }
  const control = (selector) => page.locator(`#devsigner ${selector}`);
  const frame = () => page.frameLocator('#devsigner .frame');
  const state = () => page.evaluate(() => window.__devsigner.state());
  const files = () => page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const project = await root.getDirectoryHandle('project-fixture');
    const hidden = await project.getDirectoryHandle('.devsigner');
    const dir = await hidden.getDirectoryHandle('exports');
    const entries = [];
    for await (const [name, handle] of dir.entries()) if (handle.kind === 'file') entries.push({ name, text: await (await handle.getFile()).text() });
    return entries.sort((a, b) => a.name.localeCompare(b.name));
  });
  const listedExports = () => control('.export-file-row span').allTextContents();
  async function openFolderList(count) {
    await control('.project-export-path').click();
    await page.waitForFunction(expected => document.querySelector('#devsigner').shadowRoot.querySelector('.export-file-rows').children.length === expected
      && !document.querySelector('#devsigner').shadowRoot.querySelector('.export-drawer-status').textContent.includes('Reading'), count);
  }
  async function exportToProject() {
    await control('.export-json').click();
    await page.waitForFunction(() => {
      const ui = document.querySelector('#devsigner').shadowRoot;
      return !ui.querySelector('.export-json').disabled && ui.querySelector('.notice').textContent.startsWith('Saved JSON to');
    });
    assert.ok(await control('.export-json').isEnabled());
  }
  async function download(selector) {
    const pending = page.waitForEvent('download');
    await control(selector).click();
    const result = await pending;
    assert.match(result.suggestedFilename(), /^devsigner-\d{4}-\d{2}-\d{2}_\d{6}-\d{3}-.*\.json$/);
    return JSON.parse(await readFile(await result.path(), 'utf8'));
  }

  await open();
  const live = await page.locator('main').evaluate(el => el.outerHTML);
  await frame().locator('img').click();
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 100; canvas.height = 50;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#26485a'; ctx.fillRect(0, 0, 100, 50);
    return canvas.toDataURL('image/png');
  });
  const chooserPromise = page.waitForEvent('filechooser');
  await control('.replace-image').click();
  await (await chooserPromise).setFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: Buffer.from(png.split(',')[1], 'base64') });
  await page.waitForFunction(() => window.__devsigner.state().history.length === 1);
  const fallback = await download('.export-json');
  assert.equal(fallback.assets[0].dataUrl, png);
  assert.equal(await page.evaluate(() => window.__pickerCalls), 0);

  await control('.choose-project-folder').click();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.project-export-status').textContent.includes('project-fixture/.devsigner/exports'));
  assert.equal(await page.evaluate(() => window.__pickerCalls), 1);
  assert.ok(await control('.download-json').isVisible());
  assert.deepEqual(await files(), []);
  const stored = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('devsigner-project-export', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('settings', 'readonly');
      const get = tx.objectStore('settings').get('destination');
      tx.oncomplete = () => { db.close(); resolve({ projectName: get.result.projectName, directoryName: get.result.handle.name }); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  }));
  assert.deepEqual(stored, { projectName: 'project-fixture', directoryName: 'exports' });
  await openFolderList(0);
  assert.match(await control('.export-drawer-status').textContent(), /No saved exports/);
  assert.match(await control('.export-drawer-location').textContent(), /relative folder label/);
  await control('.export-drawer-close').click();
  await exportToProject();
  const first = await files();
  assert.equal(first.length, 1);
  assert.match(first[0].name, /^devsigner-\d{4}-\d{2}-\d{2}_\d{6}-\d{3}-.*\.json$/);
  assert.deepEqual(JSON.parse(first[0].text), fallback);
  await control('.notice-action').click();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.export-file-rows').children.length === 1);
  assert.deepEqual(await listedExports(), [first[0].name]);
  await exportToProject();
  const second = await files();
  assert.equal(second.length, 2);
  assert.ok(second.some(entry => entry.name === first[0].name && entry.text === first[0].text));
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.export-file-rows').children.length === 2);
  assert.deepEqual(await listedExports(), second.map(entry => entry.name).reverse());
  const savedDownload = page.waitForEvent('download');
  await control('.export-file-row').first().getByRole('button').click();
  const savedFile = await savedDownload;
  assert.equal(savedFile.suggestedFilename(), second[1].name);
  assert.equal(await readFile(await savedFile.path(), 'utf8'), second[1].text);
  assert.deepEqual(await files(), second);
  assert.equal(await page.locator('main').evaluate(el => el.outerHTML), live);
  assert.equal((await state()).history.length, 1);

  await page.close();
  await open('/other');
  assert.match(await control('.project-export-status').textContent(), /project-fixture\/\.devsigner\/exports/);
  assert.equal(await page.evaluate(() => window.__pickerCalls), 0);
  await frame().locator('h1').click();
  await control('.css-property').fill('color');
  await control('.css-value').fill('rgb(10, 20, 30)');
  await control('.apply-css').click();
  await exportToProject();
  const third = await files();
  assert.equal(third.length, 3);
  assert.ok(third.some(entry => JSON.parse(entry.text).sourceUrl === `${origin}/other`));
  assert.equal((await download('.download-json')).sourceUrl, `${origin}/other`);
  assert.equal((await files()).length, 3);

  // Changing to another directory with the same basename still changes the
  // actual linked destination; its live contents distinguish the two.
  await page.evaluate(() => { window.__alternateFolder = true; });
  await control('.choose-project-folder').click();
  await page.waitForFunction(() => !document.querySelector('#devsigner').shadowRoot.querySelector('.choose-project-folder').disabled);
  await openFolderList(0);
  assert.match(await control('.export-drawer-status').textContent(), /No saved exports/);
  await exportToProject();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.export-file-rows').children.length === 1);
  const otherFiles = await listedExports();
  assert.equal(otherFiles.length, 1);
  assert.ok(!third.some(entry => entry.name === otherFiles[0]));
  assert.deepEqual(await files(), third);
  await page.evaluate(() => { window.__alternateFolder = false; });
  await control('.choose-project-folder').click();
  await page.waitForFunction(() => !document.querySelector('#devsigner').shadowRoot.querySelector('.choose-project-folder').disabled);
  await openFolderList(3);
  assert.deepEqual(await listedExports(), third.map(entry => entry.name).reverse());
  await control('.export-drawer-close').click();

  // A cancelled picker and denied permission preserve the linked destination,
  // existing exports and local changes; the separate download remains usable.
  await page.evaluate(() => { window.__cancelPicker = true; });
  await control('.choose-project-folder').click();
  await page.waitForFunction(() => !document.querySelector('#devsigner').shadowRoot.querySelector('.choose-project-folder').disabled);
  assert.match(await control('.project-export-status').textContent(), /project-fixture\/\.devsigner\/exports/);
  await page.evaluate(() => { window.__denyFolder = true; });
  await control('.project-export-path').click();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.export-drawer-status').textContent.includes('access was not granted'));
  assert.deepEqual(await listedExports(), []);
  await control('.export-drawer-close').click();
  await control('.export-json').click();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.project-export-status').textContent.includes('permission was not granted'));
  assert.equal((await files()).length, 3);
  assert.equal((await state()).history.length, 1);
  await download('.download-json');
  await page.evaluate(() => { window.__denyFolder = false; });
  await openFolderList(3);
  await control('.forget-project-folder').click();
  await page.waitForFunction(() => document.querySelector('#devsigner').shadowRoot.querySelector('.download-json').hidden);
  assert.equal(await control('.project-export-drawer').isVisible(), false);
  assert.equal((await files()).length, 3);
  await page.close();
  await open('/other');
  assert.match(await control('.project-export-status').textContent(), /Downloads unless a project folder is linked/);
  assert.equal((await state()).history.length, 1);
  await download('.export-json');
  assert.equal((await files()).length, 3);
  assert.deepEqual(errors, []);
  console.log('PASS: dated downloads, project-folder creation, real browser directory-handle persistence, live export drawer and clickable save receipt, newest-first saved files, exact file downloads, same-name folder switching, image data, unique dated files, same-origin reuse across pages and reopened tabs, cancellation, denied permission, download fallback, unlink without deleting files, and unchanged live source.');
} finally {
  await browser.close();
  await new Promise(resolve => fixture.close(resolve));
}
