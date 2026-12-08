import { readFile, realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const prefix = '/contract-ledger';
const output = fileURLToPath(new URL('../out', import.meta.url));
const assets = fileURLToPath(new URL('../site-assets', import.meta.url));
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.json', 'application/json'],
  ['.pdf', 'application/pdf'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.avif', 'image/avif'],
  ['.gif', 'image/gif'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
  ['.otf', 'font/otf'],
]);

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(request.url.split('?')[0]);
  } catch {
    response.writeHead(400).end();
    return;
  }
  // URL の正規化前に、親ディレクトリと Windows 固有の区切り・ドライブ指定を拒む。
  if (!pathname.startsWith('/') || /[\\:\x00-\x1f]/u.test(pathname) ||
      pathname.split('/').some(part => part === '..' || part === '.')) {
    response.writeHead(400).end();
    return;
  }
  if (pathname === '/' || pathname === prefix) {
    response.writeHead(302, { Location: prefix + '/' }).end();
    return;
  }

  const inDemo = pathname.startsWith(prefix + '/');
  const root = inDemo ? output : assets;
  let file = path.join(root, inDemo ? pathname.slice(prefix.length) : pathname);

  try {
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    const resolved = await realpath(file);
    const relative = path.relative(root, resolved);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
      response.writeHead(403).end();
      return;
    }
    if (!(await stat(resolved)).isFile()) {
      response.writeHead(404).end();
      return;
    }
    const body = await readFile(resolved);
    const contentType = contentTypes.get(path.extname(resolved).toLowerCase()) ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': contentType, 'Content-Length': body.length });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    const missing = error.code === 'ENOENT' || error.code === 'ENOTDIR';
    response.writeHead(missing ? 404 : 500).end();
  }
});

server.listen(3000, '127.0.0.1', () => {
  console.log('http://127.0.0.1:3000/contract-ledger/');
});
