import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco } from '@gltf-transform/functions'
import codec from 'draco3d'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await codec.createEncoderModule(),
  'draco3d.decoder': await codec.createDecoderModule(),
})
const doc = await io.read('raw.glb')
await doc.transform(
  draco({
    method: 'edgebreaker',
    quantizePosition: 16,
    quantizeNormal: 11,
    quantizeTexcoord: 14,
    quantizeColor: 8,
  }),
)
await io.write('guanlan.glb', doc)
const raw = await io.read('guanlan.glb'),
  map = {},
  bytes = []
for (const n of raw.getRoot().listNodes()) {
  const m = n.getMesh()
  if (!m) continue
  const a = m.listPrimitives()[0].getAttribute('COLOR_0')
  map[n.getName()] = [bytes.length, a.getCount()]
  for (let i = 0; i < a.getCount(); i++) bytes.push(Math.round(a.getElement(i, [])[0] * 255))
}
writeFileSync('vertex-ao.bin', new Uint8Array(bytes))
writeFileSync('ao-index.json', JSON.stringify(map))
console.log(
  Object.keys(map).length,
  'parts',
  bytes.length,
  'vertices',
  Math.min(...bytes.slice(0, 10000)),
  Math.max(...bytes.slice(0, 10000)),
)
