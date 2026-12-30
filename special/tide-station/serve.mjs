// Local-only preview, no dependencies. Serve just the two workshop branches.
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('../../', import.meta.url))
const types = {
  html: 'text/html; charset=utf-8',
  md: 'text/plain; charset=utf-8',
  js: 'text/javascript',
  mjs: 'text/javascript',
  wasm: 'application/wasm',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  png: 'image/png',
  glb: 'model/gltf-binary',
  css: 'text/css',
  json: 'application/json',
}
const app = createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/') return res.writeHead(302, { Location: '/special/tide-station/' }).end()
    let file = path.resolve(root, '.' + decodeURIComponent(url.pathname))
    const rel = path.relative(root, file).split(path.sep).join('/')
    if (!/^(special\/tide-station|labs\/recoil-risk)(\/|$)/.test(rel)) return res.writeHead(404).end()
    if (statSync(file).isDirectory()) {
      if (!url.pathname.endsWith('/'))
        return res.writeHead(302, { Location: url.pathname + '/' + url.search }).end()
      file = path.join(file, 'index.html')
    }
    res.setHeader('Content-Type', types[path.extname(file).slice(1)] || 'application/octet-stream')
    if (req.method === 'HEAD') return res.end()
    createReadStream(file)
      .on('error', () => res.end())
      .pipe(res)
  } catch {
    res.writeHead(404).end()
  }
})
app.listen(Number(process.argv[2] || 8080), '127.0.0.1', () => {
  const here = 'http://127.0.0.1:' + app.address().port
  console.log('水闸　' + here + '/special/tide-station/\n微台　' + here + '/labs/recoil-risk/\n按 Ctrl+C 结束')
})
