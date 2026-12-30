import http from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Standalone loopback-only offline HTTP server for Pack-S3 (serves unpacked root containing labs/ & special/).
const selfDir = await realpath(fileURLToPath(new URL('.', import.meta.url)));
const base = await realpath(path.resolve(selfDir, '../..'));
const mime = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', md: 'text/plain', txt: 'text/plain', csv: 'text/csv',
  kicad_sch: 'text/plain', kicad_pcb: 'text/plain', svg: 'image/svg+xml',
  wasm: 'application/wasm', glb: 'model/gltf-binary', bin: 'application/octet-stream',
  webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg',
  mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', ico: 'image/x-icon'
};

function inside(p) {
  const r = path.relative(base, p);
  return !path.isAbsolute(r) && !r.split(path.sep).some(n => n.startsWith('.') || n === 'node_modules' || n.includes(':'));
}

export async function start(port = 0) {
  const server = http.createServer(async (req, res) => {
    const abort = code => { res.writeHead(code); res.end(); };
    if (!['GET', 'HEAD'].includes(req.method)) return abort(405);
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(req.headers.host ?? '')) return abort(403);
    try {
      const raw = decodeURIComponent(req.url.split('?')[0]);
      if (!raw.startsWith('/') || raw.includes('\\') || raw.split('/').includes('..')) return abort(403);
      const target = raw === '/' ? '/special/lingfu-pcb/index.html' : raw.endsWith('/') ? raw + 'index.html' : raw;
      const p = path.resolve(base, '.' + target);
      if (!inside(p)) return abort(403);
      const f = await realpath(p);
      if (!inside(f)) return abort(403);
      const st = await stat(f);
      if (!st.isFile()) return abort(404);
      const ext = path.extname(f).slice(1).toLowerCase();
      const ct = (mime[ext] || 'application/octet-stream') + (['html', 'css', 'js', 'mjs', 'json', 'md', 'txt', 'csv', 'kicad_sch', 'kicad_pcb'].includes(ext) ? '; charset=utf-8' : '');
      res.writeHead(200, {
        'Content-Type': ct,
        'Content-Length': st.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"
      });
      if (req.method === 'HEAD') res.end();
      else createReadStream(f).on('error', () => res.destroy()).pipe(res);
    } catch {
      abort(404);
    }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
  return { server, url: 'http://127.0.0.1:' + server.address().port };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4183);
  const { url } = await start(port).catch(e => { if (e.code === 'EADDRINUSE') return start(0); throw e; });
  console.log(`灵凫·翼下藏光工坊  ${url}/special/lingfu-pcb/\n翼下显隐与接口微台  ${url}/labs/wing-pcb-fit/\n按 Ctrl+C 停止服务。`);
}
