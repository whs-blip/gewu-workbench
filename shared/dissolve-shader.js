// Both renderers and the CPU probe sample one deterministic 3D Simplex volume.
import { DataTexture, RedFormat, LinearFilter, Vector3 } from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import {
  Fn, uniform, vec2, vec3, vec4, mat3, mix, smoothstep, select, fwidth, texture, vertexColor,
  modelWorldMatrix, modelWorldMatrixInverse, modelNormalMatrix, cameraPosition,
  positionLocal, normalLocal, normalWorld, positionWorld, materialColor,
  materialRoughness, materialAO, output
} from 'three/tsl';

const N = 64;
function simplexVolume() {
  let seed = 17017;
  const simplex = new SimplexNoise({ random: () => (seed = seed * 16807 % 2147483647) / 2147483647 });
  const data = new Uint8Array(N ** 3);
  for (let i = 0; i < data.length; ++i) {
    const x = i % N, y = Math.floor(i / N) % N, z = Math.floor(i / (N * N));
    const n = simplex.noise3d(x / 6, y / 6, z / 6);
    data[i] = Math.round(127.5 * (1 + Math.max(-1, Math.min(n, 1))));
  }
  // An 8×8 slice atlas avoids 3D texture upload differences across browser backends.
  // Each slice has a one-texel wrap gutter, so bilinear taps never cross a slice.
  const pitch = N + 2, width = 8 * pitch;
  const atlas = new Uint8Array(width * width);
  for (let z = 0; z < N; z++) {
    const start = (z % 8 + Math.floor(z / 8) * width) * pitch;
    for (let y = 0; y < pitch; y++) {
      for (let x = 0; x < pitch; x++) {
        const i = (x - 1 + N) % N, j = (y - 1 + N) % N;
        atlas[start + x + width * y] = data[i + N * (j + N * z)];
      }
    }
  }
  const volume = new DataTexture(atlas, width, width, RedFormat);
  volume.magFilter = volume.minFilter = LinearFilter;
  volume.needsUpdate = true;
  return { volume, data };
}

// Linear filtering uses voxel centres at (i + 0.5) / N, with repeat addressing.
function sampleNoise(data, p, offset) {
  const q = p.map((v, i) => (2 * v + offset.getComponent(i)) * N - 0.5);
  const cell = q.map(Math.floor);
  let value = 0;
  for (let corner = 0; corner < 8; corner++) {
    let index = 0, weight = 1;
    for (let i = 0; i < 3; i++) {
      const high = (corner >> i) & 1, f = q[i] - cell[i];
      index += ((cell[i] + high) & (N - 1)) * N ** i;
      weight *= high ? f : 1 - f;
    }
    value += data[index] * weight;
  }
  return 2 * value / 255 - 1;
}

export function createField() {
  const u = {
    uCenter: uniform(new Vector3(0, 0.24, 0)), uRadius: uniform(0.18),
    uPlane: uniform(0), uAxis: uniform(new Vector3(1, 0, 0)),
    uNoise: uniform(0.006), uBurn: uniform(0.0015),
    uOffset: uniform(new Vector3()), uScan: uniform(0), uChannel: uniform(0)
  };
  const { volume, data } = simplexVolume();
  return {
    uniforms: u, volume,
    set({ center, radius, plane, normal, noise, burn, time, dissolve }, channel) {
      u.uCenter.value.fromArray(center);
      u.uRadius.value = radius;
      u.uPlane.value = Number(plane);
      const axis = u.uAxis.value.fromArray(normal);
      if (axis.lengthSq() < 1e-12) axis.set(1, 0, 0);
      axis.normalize();
      u.uNoise.value = noise;
      u.uBurn.value = burn;
      u.uOffset.value.set(0.371, 0.513, 0.681).addScaledVector(drift, time);
      u.uScan.value = Number(dissolve);
      u.uChannel.value = channel;
    },
    distance(p) {
      const d = new Vector3().fromArray(p).sub(u.uCenter.value);
      const sphere = u.uRadius.value <= 0 ? 1 : d.length() - u.uRadius.value;
      return (u.uPlane.value ? d.dot(u.uAxis.value) : sphere)
        + u.uNoise.value * sampleNoise(data, p, u.uOffset.value);
    }
  };
}
const drift = new Vector3(0.014, 0.032, 0.019);

// All distances are metres. The physics mesh and collision proxy are never displaced.
export function nodeSurface({ uniforms: u, volume }) {
  const field = p => {
    const rel = p.sub(u.uCenter);
    const q = p.mul(2).add(u.uOffset).fract().mul(N);
    const z = q.z.add(N).sub(0.5);
    const slice = k => {
      const tile = vec2(k.mod(8), k.div(8).floor().mod(8));
      const uv = tile.mul(N + 2).add(q.xy).add(1).div(8 * (N + 2));
      return texture(volume, uv).level(0).r;
    };
    const noise = mix(slice(z.floor()), slice(z.floor().add(1)), z.fract()).mul(2).sub(1);
    const sphere = select(u.uRadius.lessThanEqual(0), 1, rel.length().sub(u.uRadius));
    const d = mix(sphere, rel.dot(u.uAxis), u.uPlane).add(noise.mul(u.uNoise));
    return mix(-1, d, u.uScan);
  };

  const positionNode = Fn(() => {
    const p = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
    const n = modelNormalMatrix.mul(normalLocal).normalize();
    const h = smoothstep(0, 0.008, field(p).abs()).oneMinus().mul(u.uBurn);
    return positionLocal.add(mat3(modelWorldMatrixInverse).mul(n.mul(h)));
  })();

  const outputNode = Fn(() => {
    const p = positionWorld;
    const n = normalWorld;
    const d = field(p);
    const mode = u.uChannel;
    const base = select(mode.equal(1), materialColor.rgb,
      select(mode.equal(2), n.mul(0.5).add(0.5),
        select(mode.equal(3), vec3(materialRoughness),
          select(mode.equal(4), vertexColor().rgb.mul(materialAO),
            select(mode.equal(5), vec3(0.27, 0.74, 0.79), output.rgb)))));

    // Anti-aliased 20 mm drafting grid, faded over glancing planes and subpixel cells.
    const q = p.mul(50);
    const w = fwidth(q).max(0.0001);
    const grid = smoothstep(vec3(0), w.mul(1.15), q.add(0.5).fract().sub(0.5).abs())
      .oneMinus().mul(n.abs().oneMinus()).mul(smoothstep(vec3(0.22), vec3(0.65), w).oneMinus());
    const line = grid.x.max(grid.y).max(grid.z);
    const rim = n.dot(cameraPosition.sub(p).normalize()).abs().saturate().oneMinus().pow(3);
    const shade = n.dot(vec3(-0.45, 0.8, 0.4)).mul(0.5).add(0.5);
    const structure = mix(vec3(0.008, 0.018, 0.027), vec3(0.071, 0.145, 0.174), shade)
      .add(vec3(0.102, 0.23, 0.25).mul(line.add(rim.mul(1.4))));
    const body = mix(base, structure, smoothstep(-0.0006, 0.0006, d));
    const halo = smoothstep(0, 0.008, d.abs()).oneMinus();
    const edge = mix(vec3(0.07, 0.87, 0.95), vec3(1.0, 0.34, 0.043), smoothstep(-0.001, 0.001, d));
    const spectral = vec3(d.sub(0.00065), d, d.add(0.00065)).abs();
    const filament = smoothstep(vec3(0.00012), vec3(0.0019), spectral).oneMinus();
    return vec4(body.add(edge.mul(halo.mul(0.84))).add(filament.mul(2.25)), output.a);
  })();
  return { positionNode, outputNode };
}
