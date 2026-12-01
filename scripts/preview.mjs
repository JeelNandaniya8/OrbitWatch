import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const securityHeaders = {"X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"strict-origin-when-cross-origin","Permissions-Policy":"camera=(), microphone=(), geolocation=(), payment=()","Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://gibs.earthdata.nasa.gov; font-src 'self'; connect-src 'self' https://raw.githubusercontent.com https://po6bftxlcj.execute-api.ap-south-1.amazonaws.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"};
const offline = process.env.ORBITWATCH_OFFLINE === '1';
if (offline) securityHeaders['Content-Security-Policy'] = securityHeaders['Content-Security-Policy'].replace(' https://gibs.earthdata.nasa.gov','').replace(' https://raw.githubusercontent.com https://po6bftxlcj.execute-api.ap-south-1.amazonaws.com','');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
try { await stat(path.join(root, 'index.html')); }
catch { console.error('The ready build is missing. Run npm install and npm run build first.'); process.exit(1); }
const server = http.createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let target = path.resolve(root, '.' + pathname);
    if (target !== path.resolve(root) && !target.startsWith(path.resolve(root) + path.sep)) { res.writeHead(403); res.end(); return; }
    if ((await stat(target)).isDirectory()) target = path.join(target, 'index.html');
    if (path.basename(target) === '_headers') { res.writeHead(404); res.end(); return; }
    const info = await stat(target);
    res.writeHead(200, { ...securityHeaders, 'Content-Type': mime[path.extname(target)] || 'application/octet-stream', 'Content-Length': info.size, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') res.end();
    else createReadStream(target).on('error', () => res.destroy()).pipe(res);
  } catch { res.writeHead(404); res.end('File not found'); }
});
server.on('error', error => {
  if (error.code === 'EADDRINUSE') server.listen(0, '127.0.0.1');
  else { console.error(error.message); process.exit(1); }
});
server.on('listening', () => {
  const url = `http://127.0.0.1:${server.address().port}`;
  console.log(`\nOrbitWatch${offline?' (offline demonstration)':''} — Developed by Team OrbitOps\n\nOpen ${url}\nKeep this window open. Stop with Control-C.\n`);
  if (process.platform === 'darwin' && !process.env.ORBITWATCH_NO_OPEN) {
    const browser = spawn('open', [url], { stdio: 'ignore' });
    browser.on('error', () => console.log('Open the URL above in your browser.'));
  }
});
server.listen(Number(process.env.ORBITWATCH_PORT || 3000), '127.0.0.1');
