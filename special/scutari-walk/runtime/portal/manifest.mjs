import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
const root = fileURLToPath(new URL('../../', import.meta.url))
const dir = path.join(root, 'assets'),
  manifest = path.join(dir, 'asset-manifest.json')
const read = (f) => fs.readFileSync(path.join(dir, f))
function list(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((e) => {
    const abs = path.join(folder, e.name)
    if (e.isDirectory()) return list(abs)
    if (abs === manifest || e.name.endsWith('blend1') || e.name === 'raw.glb') return []
    const file = path.relative(dir, abs).replaceAll('\\', '/'),
      buf = read(file)
    return [{ file, bytes: buf.length, sha256: createHash('sha256').update(buf).digest('hex') }]
  })
}
const files = list(dir).sort((a, b) => (a.file > b.file ? 1 : -1))
const data = read('vault.glb')
assert.equal(data.toString('ascii', 0, 4), 'glTF')
let gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
const primitives = gltf.meshes.flatMap((m) => m.primitives)
assert(primitives.every((p) => p.extensions.KHR_draco_mesh_compression))
const index = JSON.parse(read('ao-index.json'))
let count = 0
for (const n of gltf.nodes) {
  const p = gltf.meshes[n.mesh].primitives[0]
  assert.equal(gltf.accessors[p.attributes.POSITION].count, index[n.name][1])
  count += index[n.name][1]
}
assert.equal(count, read('vertex-ao.bin').length)
assert.equal(files.filter((f) => f.file.startsWith('pbr/')).length, 25)
const spec = {
  schema: 1,
  units: 'm',
  three: '0.187.0',
  glb: 'vault.glb',
  codec: 'KHR_draco_mesh_compression',
  parts: primitives.length,
  vertices: count,
  ao: { file: 'vertex-ao.bin', encoding: 'UNORM8', samples: 8, index: 'ao-index.json' },
  fallback: 'patterns.json',
  files,
}
if (process.argv.includes('--write')) fs.writeFileSync(manifest, JSON.stringify(spec, null, 2))
assert.deepEqual(JSON.parse(fs.readFileSync(manifest)), spec)
for (const r of [
  'index.html',
  'live.html',
  'explainer.html',
  'src/main.js',
  'SKILL.md',
  'CREDITS.md',
  '../../labs/lie-factor/index.html',
  '../../labs/lie-factor/preview.webp',
])
  assert.ok(fs.statSync(path.join(root, r)).size)
for (const row of JSON.parse(fs.readFileSync(path.join(root, 'KNOBS.json')))) {
  const [name, min, max, d, step] = row
  assert(row.length === 5 && /[\u4e00-\u9fff]/.test(name) && min <= d && max >= d && step > 0)
}
console.log(
  'M-III local asset check',
  files.length,
  'files,',
  count,
  'vertices,',
  primitives.length,
  'Draco groups',
)
const hash = (buf) => createHash('sha256').update(buf).digest('hex')
const ledger = fs.readFileSync(path.join(root, '../../labs/lie-factor/nightingale-1858.json'))
const target = '2fc4f58252175d97cf3f4d6018e3fdbcccaebd8481b1615d77ac3bd63d24d14f'
assert.equal(hash(ledger), target)
assert.equal(hash(JSON.stringify(JSON.parse(ledger))), target)
assert.equal(hash(fs.readFileSync(path.join(root, '../../labs/lie-factor/recovery.dat'))), target)
for (const mat of ['brass', 'brick', 'iron', 'stone', 'glass'])
  for (const kind of ['albedo', 'normal', 'roughness', 'metallic', 'patina-weather']) {
    const dat = read('pbr/' + mat + '-' + kind + '.webp')
    assert.equal(dat.toString('ascii', 8, 12), 'WEBP')
  }
for (const stage of ['game', 'dissolve', 'xray']) {
  assert(read('previews/' + stage + '.webp').length > 1000)
  const png = fs.readFileSync(path.join(root, 'evidence', stage + '.png'))
  assert.equal(png.readUInt32BE(16), 3840)
  assert.equal(png.readUInt32BE(20), 2160)
}
for (const [file, n] of [
  ['SKILL.md', 5],
  ['CREDITS.md', 3],
]) {
  const text = fs.readFileSync(path.join(root, file), 'utf8')
  const sections = text.split(/^## .+$/m)
  assert.equal(sections.length, n + 1)
  assert(sections.slice(1).every((v) => v.trim().length > 0))
  if (n === 5) assert(text.startsWith('---\n') && text.includes('\n---\n'))
}
console.log('24 个月、两个数据副本、五组材质与三张原生 4K 试片已核对。')
