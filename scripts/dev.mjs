/**
 * Development server: `pnpm dev`
 *
 * - Rebuilds the browser loader (dist/browser/) whenever a file under
 *   packages/{core,model,formula,csv}/src changes.
 * - Serves the repository on http://localhost:5173 (override with PORT),
 *   opening on the examples folder.
 * - Live-reloads open pages after each successful rebuild.
 *
 * Dev builds skip type declarations and the ESM/CJS/UMD bundles; run
 * `pnpm build` for the full distribution.
 */
import { spawn } from 'node:child_process';
import { createReadStream, cpSync, existsSync, readdirSync, statSync, watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.PORT) || 5173;
const host = process.env.HOST || '127.0.0.1';
const watched = ['core', 'model', 'formula', 'csv'].map((pkg) => path.join(root, 'packages', pkg, 'src'));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv; charset=utf-8',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.md': 'text/plain; charset=utf-8',
};

const reloadClient = `<script>
(() => {
  const source = new EventSource('/__dev/events');
  source.addEventListener('reload', () => location.reload());
  source.addEventListener('error-build', (event) => console.error('[ezygrid dev] build failed:\\n' + event.data));
})();
</script>`;

// ---- Live reload ---------------------------------------------------------

const clients = new Set();
function broadcast(event, data = '') {
  const payload = `event: ${event}\ndata: ${String(data).split('\n').join('\ndata: ')}\n\n`;
  for (const response of clients) response.write(payload);
}

// ---- Rebuild -------------------------------------------------------------

let building = false;
let queued = false;

function runBrowserBuild() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(root, 'scripts/build-browser.mjs')], { cwd: root });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('close', (code) => resolve({ ok: code === 0, output: output.trim() }));
  });
}

async function rebuild(reason) {
  if (building) {
    queued = true;
    return;
  }
  building = true;
  const started = Date.now();
  const result = await runBrowserBuild();
  if (result.ok) {
    cpSync(path.join(root, 'packages/core/dist/browser'), path.join(root, 'dist/browser'), { recursive: true });
    console.log(`[dev] rebuilt dist/browser in ${Date.now() - started}ms${reason ? ` (${reason})` : ''}`);
    broadcast('reload');
  } else {
    console.error(`[dev] build failed${reason ? ` (${reason})` : ''}:\n${result.output}`);
    broadcast('error-build', result.output);
  }
  building = false;
  if (queued) {
    queued = false;
    await rebuild('queued changes');
  }
}

let timer;
function scheduleRebuild(file) {
  clearTimeout(timer);
  timer = setTimeout(() => rebuild(file), 80);
}

for (const dir of watched) {
  watch(dir, { recursive: true }, (_event, file) => {
    if (file && /\.ts$/.test(file)) scheduleRebuild(path.relative(root, path.join(dir, file)).replace(/\\/g, '/'));
  });
}

// Reload pages when examples themselves change.
watch(path.join(root, 'examples'), { recursive: true }, (_event, file) => {
  if (file && /\.(html|css|js)$/.test(file)) broadcast('reload');
});

// ---- Static server -------------------------------------------------------

function directoryListing(urlPath, dir) {
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules')
    .sort((a, b) => Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name));
  const base = urlPath.endsWith('/') ? urlPath : `${urlPath}/`;
  const items = entries
    .map((entry) => {
      const name = entry.isDirectory() ? `${entry.name}/` : entry.name;
      return `<li><a href="${base}${encodeURIComponent(entry.name)}${entry.isDirectory() ? '/' : ''}">${name}</a></li>`;
    })
    .join('\n');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ezygrid dev - ${base}</title>
<style>body{font:15px/1.6 system-ui,sans-serif;margin:32px;color:#1e2130}a{color:#2563eb}</style></head>
<body><h1>${base}</h1><ul>${base !== '/' ? '<li><a href="../">../</a></li>' : ''}${items}</ul>${reloadClient}</body></html>`;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host}`);

  if (url.pathname === '/__dev/events') {
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    response.write('retry: 1000\n\n');
    clients.add(response);
    request.on('close', () => clients.delete(response));
    return;
  }

  if (url.pathname === '/') {
    response.writeHead(302, { Location: '/examples/' });
    response.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }
  const file = path.join(root, pathname);
  if (!file.startsWith(root) || pathname.split('/').some((part) => part === 'node_modules' || part.startsWith('.'))) {
    response.writeHead(403).end('Forbidden');
    return;
  }
  if (!existsSync(file)) {
    response.writeHead(404, { 'Content-Type': 'text/plain' }).end(`Not found: ${pathname}`);
    return;
  }

  const stats = statSync(file);
  if (stats.isDirectory()) {
    if (!pathname.endsWith('/')) {
      response.writeHead(301, { Location: `${pathname}/` });
      response.end();
      return;
    }
    const index = path.join(file, 'index.html');
    if (!existsSync(index)) {
      response.writeHead(200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' });
      response.end(directoryListing(pathname, file));
      return;
    }
    return sendFile(index, response);
  }
  return sendFile(file, response);
});

async function sendFile(file, response) {
  const type = types[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' };
  if (type.startsWith('text/html')) {
    const html = await readFile(file, 'utf8');
    const injected = html.includes('</body>') ? html.replace('</body>', `${reloadClient}\n</body>`) : html + reloadClient;
    response.writeHead(200, headers);
    response.end(injected);
    return;
  }
  response.writeHead(200, headers);
  createReadStream(file).pipe(response);
}

// ---- Start ---------------------------------------------------------------

await rebuild('initial build');
server.listen(port, host, () => {
  console.log(`[dev] serving http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/examples/`);
  console.log('[dev] watching packages/{core,model,formula,csv}/src and examples/ — Ctrl+C to stop');
});
server.on('error', (error) => {
  console.error(`[dev] ${error.code === 'EADDRINUSE' ? `port ${port} is in use; set PORT to another port` : error.message}`);
  process.exit(1);
});
