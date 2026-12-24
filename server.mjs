import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCutoutService } from './src/background-removal.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const runtimePath = join(root, 'public', 'devsigner.js');
const port = Number.parseInt(process.env.DEVSIGNER_PORT || '4349', 10);
const host = '127.0.0.1';
const cutoutService = createCutoutService({ origin: `http://${host}:${port}` });

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
};

const bookmarklet = "javascript:(()=>{const old=document.getElementById('devsigner-loader');if(old)old.remove();const s=document.createElement('script');s.id='devsigner-loader';s.src='http://127.0.0.1:4349/devsigner.js';document.documentElement.append(s)})()";

function json(response, status, value) {
  response.writeHead(status, { ...headers, 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function dashboard() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>DEVsigner · Beta 3: DevToolkit</title>
  <style>
    :root{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#050505;background:#fefefe}
    *{box-sizing:border-box}body{margin:0;min-height:100svh;padding:clamp(1.25rem,5vw,4rem);display:grid;align-content:space-between;gap:5rem}
    header,main,footer{width:min(72rem,100%)}header{display:flex;justify-content:space-between;gap:1rem;padding-bottom:1rem;border-bottom:1px solid;text-transform:uppercase;letter-spacing:.08em}
    h1{max-width:13ch;margin:0;font:500 clamp(3.5rem,9vw,8rem)/.9 Georgia,serif;letter-spacing:-.035em}.lede{max-width:58ch;margin:1.5rem 0 0;font-size:clamp(.9rem,1.5vw,1.1rem);line-height:1.65}
    .origin{display:grid;grid-template-columns:8rem minmax(0,1fr);gap:1rem;margin-top:clamp(3rem,8vw,7rem);padding:1rem 0;border-top:1px solid;border-bottom:1px solid}.origin strong{font-size:.75rem;text-transform:uppercase;letter-spacing:.08em}.origin p{max-width:64ch;margin:0;line-height:1.55}
    .actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:2rem}a,button{border:1px solid #050505;border-radius:0;padding:.85rem 1rem;background:#fefefe;color:#050505;font:600 .78rem/1 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-decoration:none;text-transform:uppercase;letter-spacing:.06em;cursor:pointer}a:hover,button:hover{background:#050505;color:#fefefe}button:focus-visible,a:focus-visible{outline:2px solid #3264ff;outline-offset:3px}.status{min-height:1.5rem;margin-top:1rem;color:#666;font-size:.75rem}footer{padding-top:1rem;border-top:1px solid;color:#666;font-size:.75rem}
    @media(max-width:620px){.origin{grid-template-columns:1fr;gap:.4rem}}
  </style>
</head>
<body>
  <header><span>DEVsigner Beta 3</span><span>DevToolkit</span></header>
  <main>
    <h1>Try it on the page.</h1>
    <p class="lede">Select a layer on a frozen copy of your page. Try another font weight, reframe an image or remove its background on a supported Mac. Compare with Original and leave a note about what you noticed. DEVsigner saves your experiment locally. Export a copy as JSON when you want to share it.</p>
    <section class="origin" aria-labelledby="origin-title"><strong id="origin-title">Origin</strong><p>Devsigner emerged from the DevNotes Beta 3 frozen-canvas experiment on 8 October 2026. DevNotes holds observations about the live page. DEVsigner keeps notes with the experiment.</p></section>
    <div class="actions"><a href="${bookmarklet}">Load Devsigner</a><button id="copy" type="button">Copy loader</button><a href="http://127.0.0.1:4331/">Open local portfolio</a></div>
    <p class="status" id="status" role="status"></p>
  </main>
  <footer>Private loopback service · 127.0.0.1:${port} · DevTools × designer</footer>
  <script>
    const status=document.querySelector('#status');
    document.querySelector('#copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(${JSON.stringify(bookmarklet)});status.textContent='Devsigner loader copied.';}catch(error){status.textContent='Could not copy loader: '+error.message;}});
  </script>
</body>
</html>`;
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', `http://${host}:${port}`);
    // Processing routes have their own permission policy; never inherit the
    // cross-origin read-only loader's general CORS headers.
    if (url.pathname === '/cutout' || url.pathname.startsWith('/cutout/')) {
      try { await cutoutService(request, response, url); }
      catch {
        if (!response.headersSent && !response.destroyed) {
          response.writeHead(500, { 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' });
          response.end(JSON.stringify({ error: 'processing_failed' }));
        }
      }
      return;
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, headers);
      response.end();
      return;
    }
    if (request.method === 'GET' && url.pathname === '/health') {
      json(response, 200, { ok: true, service: 'devsigner', version });
      return;
    }
    if (request.method === 'GET' && url.pathname === '/') {
      response.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' });
      response.end(dashboard());
      return;
    }
    if (request.method === 'GET' && url.pathname === '/devsigner.js') {
      response.writeHead(200, { ...headers, 'Content-Type': 'text/javascript; charset=utf-8' });
      response.end(await readFile(runtimePath, 'utf8'));
      return;
    }
    json(response, 404, { ok: false, error: 'not_found' });
  } catch (error) {
    json(response, 500, { ok: false, error: error?.message || 'unknown_error' });
  }
});

server.listen(port, host, () => {
  console.log(`Devsigner listening on http://${host}:${port}`);
});
