// Optional build step for Linux Blender binaries lacking libextern_draco.
// See REBUILD.md. This tool uses no network and never runs from the live page.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { draco } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'draco3d.decoder': await draco3d.createDecoderModule(),
});
const path = process.argv[2];
const doc = await io.read(path);
const expected = new Map(doc.getRoot().listMeshes().map(mesh =>
  [mesh.getName(), mesh.listPrimitives()[0].getIndices().getCount()]));
// Re-quantizing an existing stream would collapse sub-millimetre root details.
if (!doc.getRoot().listExtensionsUsed().some(ext => ext.extensionName === 'KHR_draco_mesh_compression')) {
  await doc.transform(draco({quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 14}));
  await io.write(path, doc);
}
const check = await io.read(path);
// Read the compressed stream back. A glTF metadata check cannot validate Draco payloads.
for (const mesh of check.getRoot().listMeshes()) {
  const [part] = mesh.listPrimitives(), name = mesh.getName();
  const n = part.getAttribute('POSITION').getCount(), indices = part.getIndices().getArray();
  if (expected.get(name) !== indices.length || indices.some(i => i >= n)) {
    throw Error(name + ' · Draco index mismatch');
  }
  for (const key of ['POSITION', 'COLOR_0', 'NORMAL', 'TEXCOORD_0']) {
    const attr = part.getAttribute(key);
    if (attr.getCount() !== n || !attr.getArray().every(Number.isFinite)) {
      throw Error(name + ' · invalid Draco channel ' + key);
    }
  }
  expected.delete(name);
}
if (expected.size) throw Error('missing Draco meshes: ' + [...expected.keys()].join(', '));
