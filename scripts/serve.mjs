import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export function staticServer(root = resolve('www')) {
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };
  return http.createServer(async (request, response) => {
    try {
      let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (path === '/') { response.writeHead(302, { Location: '/aura/index.html' }); response.end(); return; }
      // Mirror Home Assistant's /local/ mapping for deployment tests.
      path = path.replace(/^\/local\//, '/');
      if (path.endsWith('/')) path += 'index.html';
      const file = resolve(root, '.' + path);
      if (!file.startsWith(root + '/')) { response.writeHead(403); response.end(); return; }
      const content = await readFile(file);
      response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      response.end(content);
    } catch (_) { response.writeHead(404); response.end('Not found'); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = staticServer();
  server.listen(4173, '127.0.0.1', () => console.log('Aura: http://127.0.0.1:4173/aura/index.html?demo=1'));
}
