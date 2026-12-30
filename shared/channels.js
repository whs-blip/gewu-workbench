import { MeshMatcapMaterial } from 'three';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import { createField, nodeSurface } from './dissolve-shader.js';
import { glslSurface } from './dissolve-glsl.js';

const modes = { pbr: 0, albedo: 1, normal: 2, roughness: 3, ao: 4, wire: 5 };
const controls = ['roughness', 'metalness', 'opacity', 'emissiveIntensity', 'envMapIntensity',
  'clearcoat', 'clearcoatRoughness', 'ior', 'aoMapIntensity', 'color', 'emissive', 'normalScale'];

function nodeCopy(source) {
  const clone = source.isMeshPhysicalMaterial ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial();
  for (const key of Object.keys(source)) {
    if (key in clone && !key.startsWith('_') && !['uuid', 'version', 'type'].includes(key)) {
      clone[key] = source[key];
    }
  }
  return clone;
}

// One scan material per original, even when a material is shared by multiple parts.
// Ordinary PBR mode retains the original shader and incurs no scan texture reads.
export function createChannels(root, useNodes) {
  const field = createField();
  const surface = useNodes ? nodeSurface(field) : glslSurface(field);
  const sourceByMesh = new Map(), scans = new Map();
  root.traverse(mesh => {
    if (mesh.isMesh) sourceByMesh.set(mesh, mesh.material);
  });

  function scan(source) {
    if (!source.isMeshStandardMaterial) return source;
    if (!scans.has(source)) {
      const m = useNodes ? nodeCopy(source) : source.clone();
      Object.assign(m, surface);
      scans.set(source, m);
    }
    return scans.get(source);
  }

  // Use the built-in normal gradient on dense lines. No PBR, map or shadow lookups.
  const lines = new MeshMatcapMaterial({ color: 0x9af0ed, wireframe: true });
  let active = 'original', wire = false;
  return {
    original: mesh => sourceByMesh.get(mesh) ?? mesh.material,
    distance: field.distance,
    update(opts) {
      field.set(opts, modes[opts.channel]);
      const pass = opts.dissolve ? 'scan' : opts.channel === 'wire' ? 'lines'
        : opts.channel === 'pbr' ? 'original' : 'scan';
      if (active !== pass) {
        active = pass;
        for (const [mesh, src] of sourceByMesh) {
          mesh.material = pass === 'original' ? src : pass === 'lines' ? lines
            : Array.isArray(src) ? src.map(scan) : scan(src);
        }
      }
      if (active !== 'scan') return;
      const useWire = opts.channel === 'wire';
      for (const [src, mat] of scans) {
        for (const key of controls) {
          if (key in src) mat[key] = src[key];
        }
        if (wire !== useWire) {
          mat.wireframe = useWire;
          mat.needsUpdate = true;
        }
      }
      wire = useWire;
    },
    dispose() {
      for (const [mesh, src] of sourceByMesh) mesh.material = src;
      for (const material of scans.values()) material.dispose();
      lines.dispose();
      field.volume.dispose();
      scans.clear();
      sourceByMesh.clear();
    }
  };
}
