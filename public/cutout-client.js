(() => {
  const params = new URLSearchParams(location.search);
  const requestId = params.get('request');
  let sourceOrigin;
  try {
    const parsed = new URL(params.get('origin'));
    if (['https:', 'http:'].includes(parsed.protocol) && parsed.origin === params.get('origin')
      && ['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)) sourceOrigin = parsed.origin;
  } catch {}
  const token = document.querySelector('meta[name="cutout-token"]').content;
  const status = document.querySelector('#status');
  const preview = document.querySelector('#source-preview');
  const waiting = document.querySelector('#waiting');
  const sourceFile = document.querySelector('#source-file');
  const fileRow = document.querySelector('#file-row');
  const processButton = document.querySelector('#process');
  const cancelButton = document.querySelector('#cancel');
  const accepted = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/bmp']);
  const maxBytes = 16 * 1024 * 1024;
  let blob = null, sourceName = '', previewUrl = null, pending = null, settled = false, received = false, revision = 0;
  let sourceSize = null;

  const message = (type, detail = {}) => {
    try { window.opener?.postMessage({ type: `devsigner:cutout:${type}`, requestId, ...detail }, sourceOrigin); }
    catch {}
  };
  const setStatus = (value, error = false) => { status.textContent = value; status.toggleAttribute('data-error', error); };
  const releasePreview = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); previewUrl = null; };
  async function loadSource(value, name) {
    const current = ++revision;
    blob = null; sourceSize = null; processButton.disabled = true;
    releasePreview(); preview.hidden = true; waiting.hidden = false;
    if (!(value instanceof Blob) || !accepted.has(value.type) || !value.size || value.size > maxBytes) {
      waiting.textContent = 'Choose a local raster copy (up to 16 MB).'; fileRow.hidden = false;
      return;
    }
    try {
      previewUrl = URL.createObjectURL(value); preview.src = previewUrl;
      await preview.decode();
      if (current !== revision || settled) return;
      if (!preview.naturalWidth || !preview.naturalHeight || preview.naturalWidth * preview.naturalHeight > 16_000_000
        || Math.max(preview.naturalWidth, preview.naturalHeight) > 8192) throw new Error('Image exceeds local processing dimensions.');
      blob = value; sourceName = name || 'Selected image';
      sourceSize = { width: preview.naturalWidth, height: preview.naturalHeight };
      preview.hidden = false; waiting.hidden = true; fileRow.hidden = true;
      setStatus(`${sourceSize.width} × ${sourceSize.height} · Ready to process locally.`);
      processButton.disabled = false;
    } catch (error) {
      if (current !== revision || settled) return;
      waiting.textContent = 'Could not read the image.'; fileRow.hidden = false;
      setStatus(error.message || 'Choose a readable raster image.', true);
    }
  }
  function finish(type, detail) {
    if (settled) return;
    settled = true;
    pending?.abort(); releasePreview();
    message(type, detail);
    window.close();
  }
  if (!sourceOrigin || !/^[a-f0-9]{32}$/.test(requestId || '') || !window.opener) {
    waiting.textContent = 'Open this processor from a selected image in Devsigner.';
    cancelButton.addEventListener('click', () => window.close());
    return;
  }
  document.querySelector('#source-origin').textContent = `Requested from ${sourceOrigin}`;
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== window.opener || event.origin !== sourceOrigin || data?.requestId !== requestId) return;
    if (data.type === 'devsigner:cutout:cancel') { finish('cancel'); return; }
    if (data.type !== 'devsigner:cutout:source' || received || settled) return;
    received = true;
    loadSource(data.blob, typeof data.name === 'string' ? data.name.slice(0, 160) : '');
  });
  sourceFile.addEventListener('change', () => { const file = sourceFile.files[0]; if (file) loadSource(file, file.name); });
  cancelButton.addEventListener('click', () => finish('cancel'));
  processButton.addEventListener('click', async () => {
    if (!blob || settled || pending) return;
    pending = new AbortController(); processButton.disabled = true; sourceFile.disabled = true;
    setStatus('Removing the background on this Mac…');
    try {
      const response = await fetch('/cutout/process', {
        method: 'POST', headers: { 'Content-Type': blob.type, 'X-Devsigner-Cutout-Token': token },
        body: blob, signal: pending.signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message || 'Local processing could not complete.');
      }
      const result = await response.blob();
      if (result.type !== 'image/png' || !result.size || result.size > 64 * 1024 * 1024) throw new Error('Invalid cutout result.');
      finish('result', { blob: result, sourceName, sourceSize });
    } catch (error) {
      if (settled) return;
      pending = null;
      setStatus(`${error.message || 'Local processing failed.'} Close and try again from Devsigner.`, true);
      message('error', { message: error.message || 'Local processing failed.' });
      settled = true; releasePreview(); cancelButton.textContent = 'Close'; cancelButton.onclick = () => window.close();
    }
  });
  window.addEventListener('pagehide', () => { if (!settled) { pending?.abort(); message('cancel'); } releasePreview(); });
  message('ready');
})();
