// B-01 的同源 PBR 材质与程序化影棚环境。所有贴图来自 assets/textures.py。
import * as THREE from 'three';
import {planckianRGB} from './science.js';

const ASSET_BASE = new URL('../assets/', import.meta.url).href;
const TEXTURE_FILES = [
  'celadon-color', 'celadon-normal', 'celadon-surface', 'celadon-coat-normal',
  'basalt-color', 'basalt-normal', 'basalt-surface',
  'brass-color', 'brass-normal', 'brass-surface',
  'quartz-color', 'quartz-normal', 'quartz-surface',
  'stoneware-color', 'stoneware-normal', 'stoneware-surface',
];

export const WARM_2400 = planckianRGB(2400);
export const WARM_KEY = planckianRGB(3400);

export async function loadTextureSet() {
  const loader = new THREE.TextureLoader();
  const tex = {};
  await Promise.all(TEXTURE_FILES.map(async (name) => {
    const t = await loader.loadAsync(ASSET_BASE + 'textures/' + name + '.webp');
    t.name = name;
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (name.endsWith('-color')) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    tex[name] = t;
  }));
  return tex;
}

function c3([r, g, b]) {
  return new THREE.Color().setRGB(r, g, b);
}

function remember(mat, design) {
  mat.userData.design = design;
  return mat;
}

/** 建立一份可被外部材质替换逻辑与渲染后端共用的 PBR 材质库。 */
export function makeMaterialLibrary(tex) {
  const m = {};
  m.Celadon = remember(new THREE.MeshPhysicalMaterial({
    name: 'Celadon', color: 0xd2e2da, map: tex['celadon-color'],
    normalMap: tex['celadon-normal'], normalScale: new THREE.Vector2(1.85, 1.85),
    roughnessMap: tex['celadon-surface'], roughness: 0.14, metalness: 0,
    clearcoat: 0.94, clearcoatRoughness: 0.036,
    clearcoatNormalMap: tex['celadon-coat-normal'], clearcoatNormalScale: new THREE.Vector2(0.82, 0.82),
    sheen: 0.18, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xbfe8dc),
    ior: 1.52, specularIntensity: 1.0, envMapIntensity: 0.65, vertexColors: true,
  }), {roughness: 0.14, normal: 1.85, coatNormal: 0.82, clearcoat: 0.94, env: 0.65});

  m.Basalt = remember(new THREE.MeshStandardMaterial({
    name: 'Basalt', color: 0xc2c7ca, map: tex['basalt-color'],
    normalMap: tex['basalt-normal'], normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: tex['basalt-surface'], roughness: 0.85, metalness: 0.02,
    envMapIntensity: 0.36, vertexColors: true,
  }), {roughness: 0.85, normal: 1.15, env: 0.36});

  m.Brass = remember(new THREE.MeshStandardMaterial({
    name: 'Brass', color: 0xead9c0, map: tex['brass-color'],
    normalMap: tex['brass-normal'], normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: tex['brass-surface'], metalnessMap: tex['brass-surface'],
    roughness: 0.26, metalness: 0.88, envMapIntensity: 0.95, vertexColors: true,
  }), {roughness: 0.26, normal: 1.0, env: 0.95});

  m.DarkMetal = remember(new THREE.MeshStandardMaterial({
    name: 'DarkMetal', color: 0x625140, map: tex['brass-color'],
    normalMap: tex['brass-normal'], normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: tex['brass-surface'], metalnessMap: tex['brass-surface'],
    roughness: 0.42, metalness: 0.72, envMapIntensity: 0.7, vertexColors: true,
  }), {roughness: 0.42, normal: 0.8, env: 0.7});

  m.Quartz = remember(new THREE.MeshPhysicalMaterial({
    name: 'Quartz', color: 0xffffff, map: tex['quartz-color'],
    normalMap: tex['quartz-normal'], normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: tex['quartz-surface'], roughness: 0.040, metalness: 0.0,
    transmission: 0.82, thickness: 0.020, ior: 1.544,
    attenuationColor: new THREE.Color(0x9ccfc7), attenuationDistance: 0.11,
    clearcoat: 0.55, clearcoatRoughness: 0.025, envMapIntensity: 1.02,
    dispersion: 0.28, specularIntensity: 1.0, vertexColors: true,
  }), {roughness: 0.040, normal: 0.55, env: 1.02, clearcoat: 0.55, transmission: 0.82});

  m.Tartrate = remember(new THREE.MeshPhysicalMaterial({
    name: 'Tartrate', color: 0xf0e8db, map: tex['quartz-color'],
    normalMap: tex['quartz-normal'], normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: tex['quartz-surface'], roughness: 0.10, metalness: 0.0,
    transmission: 0.55, thickness: 0.014, ior: 1.495,
    attenuationColor: new THREE.Color(0xe7ddc8), attenuationDistance: 0.09,
    clearcoat: 0.9, clearcoatRoughness: 0.04, envMapIntensity: 1.2, dispersion: 0.18, vertexColors: true,
  }), {roughness: 0.10, normal: 0.5, env: 1.2, clearcoat: 0.9, transmission: 0.55});

  m.Glass = remember(new THREE.MeshPhysicalMaterial({
    name: 'Glass', color: 0xd7ece8, roughness: 0.045, metalness: 0.0,
    transmission: 0.86, thickness: 0.005, ior: 1.47, envMapIntensity: 1.0,
    clearcoat: 0.65, clearcoatRoughness: 0.04, dispersion: 0.1, vertexColors: true,
  }), {roughness: 0.045, env: 1.0, clearcoat: 0.65, transmission: 0.86});

  m.Polaroid = remember(new THREE.MeshPhysicalMaterial({
    name: 'Polaroid', color: 0x0d1a1c, roughness: 0.10, metalness: 0.18,
    clearcoat: 1.0, clearcoatRoughness: 0.035, ior: 1.50, envMapIntensity: 0.72,
    vertexColors: true,
  }), {roughness: 0.10, env: 0.72, clearcoat: 1.0});

  m.Stoneware = remember(new THREE.MeshStandardMaterial({
    name: 'Stoneware', color: 0xffffff, map: tex['stoneware-color'],
    normalMap: tex['stoneware-normal'], normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex['stoneware-surface'], roughness: 0.68, metalness: 0.0,
    envMapIntensity: 0.24, vertexColors: true,
  }), {roughness: 0.68, normal: 0.85, env: 0.24});

  m.Source2400K = new THREE.MeshStandardMaterial({
    name: 'Source2400K', color: 0x000000, roughness: 0.3, metalness: 0,
    emissive: c3(WARM_2400.linear), emissiveIntensity: 8.5, toneMapped: true,
  });

  return {materials: m, warm2400: WARM_2400, warmKey: WARM_KEY, textures: tex};
}

/** 材质库的所有材质集合，供 EngineShell 的通道复制使用。 */
export function materialList(lib) {
  return Object.values(lib.materials);
}

// ──────────────────────────────────────────────────────────────
// 程序化背景贴图（无外链，CanvasTexture 在 WebGPU/WebGL 两后端通用）
// ──────────────────────────────────────────────────────────────
function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return {c, g: c.getContext('2d')};
}

function canvasTexture(canvas, {equirect = false, repeat = false} = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = repeat || equirect ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  if (equirect) t.mapping = THREE.EquirectangularReflectionMapping;
  t.anisotropy = 4;
  return t;
}

export function makeDarkroomBackdrop() {
  const w = 1024, h = 512, {c, g} = canvas2d(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0d1417'); sky.addColorStop(.38, '#0c1519'); sky.addColorStop(.58, '#080d10');
  sky.addColorStop(.72, '#05080a'); sky.addColorStop(1, '#030506');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  // 暗房中两团被压到极低照度的余晖：暖侧上、冷侧后。
  let r = g.createRadialGradient(w * .64, h * .34, 0, w * .64, h * .34, w * .28);
  r.addColorStop(0, 'rgba(255,205,154,.085)'); r.addColorStop(.45, 'rgba(210,150,100,.035)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  r = g.createRadialGradient(w * .28, h * .30, 0, w * .28, h * .30, w * .30);
  r.addColorStop(0, 'rgba(95,160,175,.06)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  // 轻微抖动，避免深色渐变在 8 bit 屏上出现条带。
  const img = g.getImageData(0, 0, w, h), d = img.data;
  let s = 0x9e3779b9;
  for (let i = 0; i < d.length; i += 4) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    const n = ((s >>> 24) - 128) / 128 * 1.1;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  g.putImageData(img, 0, 0);
  return canvasTexture(c, {repeat: true});
}

export function makeNeonBackdrop() {
  const w = 1024, h = 512, {c, g} = canvas2d(w, h);
  const base = g.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, '#4d0d68'); base.addColorStop(.30, '#3b168f'); base.addColorStop(.52, '#14256e');
  base.addColorStop(.75, '#0a5579'); base.addColorStop(1, '#0a2e40');
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  // 两盏不加约束的紫/青泛光，右侧一盏刻意冲淡暗部。
  let r = g.createRadialGradient(w * .20, h * .46, 0, w * .20, h * .46, w * .45);
  r.addColorStop(0, 'rgba(255,42,218,.98)'); r.addColorStop(.30, 'rgba(216,44,255,.68)');
  r.addColorStop(.62, 'rgba(90,30,200,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  r = g.createRadialGradient(w * .80, h * .42, 0, w * .80, h * .42, w * .45);
  r.addColorStop(0, 'rgba(38,240,255,.96)'); r.addColorStop(.31, 'rgba(26,188,255,.67)');
  r.addColorStop(.62, 'rgba(12,85,185,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
  const veil = g.createLinearGradient(0, 0, 0, h);
  veil.addColorStop(0, 'rgba(255,210,255,.24)'); veil.addColorStop(.42, 'rgba(255,255,255,0)');
  veil.addColorStop(.76, 'rgba(12,0,30,.14)'); veil.addColorStop(1, 'rgba(2,0,10,.62)');
  g.fillStyle = veil; g.fillRect(0, 0, w, h);
  return canvasTexture(c, {repeat: true});
}

export function makeNeonEnvironment() {
  const w = 512, h = 256, {c, g} = canvas2d(w, h);
  g.fillStyle = '#11121c'; g.fillRect(0, 0, w, h);
  const panels = [
    [w * .18, h * .48, 80, 62, 'rgba(255,38,205,.98)', 'rgba(255,38,205,0)'],
    [w * .80, h * .48, 90, 66, 'rgba(30,228,255,.98)', 'rgba(30,228,255,0)'],
    [w * .50, h * .22, 130, 30, 'rgba(185,95,255,.85)', 'rgba(185,95,255,0)'],
    [w * .50, h * .78, 160, 28, 'rgba(55,120,255,.58)', 'rgba(55,120,255,0)'],
  ];
  for (const [x, y, rx, ry, inner, outer] of panels) {
    const grad = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    grad.addColorStop(0, inner); grad.addColorStop(1, outer);
    g.save(); g.translate(x, y); g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); g.translate(-x, -y);
    g.fillStyle = grad; g.fillRect(x - rx * 2, y - ry * 2, rx * 4, ry * 4); g.restore();
  }
  return canvasTexture(c, {equirect: true});
}

export function makeGlowTexture() {
  const s = 256, {c, g} = canvas2d(s, s);
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,236,202,1)'); grad.addColorStop(.09, 'rgba(255,185,110,.95)');
  grad.addColorStop(.28, 'rgba(255,135,62,.34)'); grad.addColorStop(.62, 'rgba(255,100,35,.07)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
