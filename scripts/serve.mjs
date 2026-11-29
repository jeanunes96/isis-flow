import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.argv[2] || 'src/IsisFlow.Web/bin/Release/net10.0/publish/wwwroot');
const port = Number(process.env.PORT || 5180);
// Mirror the deployed security policy during local browser regression.
const headerFile = await readFile(path.join(root, '_headers'), 'utf8');
const commonHeaders = Object.fromEntries(headerFile.split(/\r?\n/).slice(1).filter(line => line.startsWith('  ') && !line.trim().startsWith('Cache-Control:')).map(line => {
  const separator = line.indexOf(':');
  return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
}));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname === '/index.html') { response.writeHead(308, { Location: '/' }).end(); return; }
    if (pathname === '/_headers' || pathname === '/_redirects') { response.writeHead(404).end(); return; }
    let target = path.resolve(root, `.${pathname}`);
    if (target !== root && !target.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    if ((await stat(target).catch(() => null))?.isDirectory()) target = path.join(target, 'index.html');
    let content;
    try { content = await readFile(target); }
    catch {
      if (path.extname(target)) { response.writeHead(404).end(); return; }
      target = path.join(root, 'index.html'); content = await readFile(target);
    }
    response.writeHead(200, {
      ...commonHeaders,
      'Content-Type': types[path.extname(target)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    response.end(content);
  } catch { response.writeHead(500).end('Não foi possível carregar este recurso.'); }
}).listen(port, '127.0.0.1', () => console.log(`ISIS Flow em http://127.0.0.1:${port}`));

