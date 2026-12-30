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
await doc.transform(draco({quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 14}));
await io.write(path, doc);
const check = await io.read(path);
if (check.getRoot().listMeshes().length !== doc.getRoot().listMeshes().length) {
  throw Error('mesh count changed during round trip');
}
