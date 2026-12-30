// B-01 · 场景装配、暗房灯光、X-Ray 光学向量、溶解态晶格/冰裂叠加层。
import * as THREE from 'three';
import * as S from './shape.js';
import {
  DEG, clamp, fresnelAndRefraction, tartrateRotation,
} from './science.js';
import {
  loadTextureSet, makeMaterialLibrary, makeDarkroomBackdrop,
  makeNeonEnvironment, makeGlowTexture, WARM_2400, WARM_KEY,
} from './materials.js';
import {loadChiralCeladon} from './procedural-assets.js';

const X_AXIS = new THREE.Vector3(1, 0, 0);
const ZERO = new THREE.Vector3();
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ──────────────────────────────────────────────────────────────
// DOM 题签 / 引导画布上的 X-Ray 构图线
// ──────────────────────────────────────────────────────────────
const guideCache = {key: '', canvas: null};

function drawCompositionGuides(canvas, xray, mode) {
  if (!canvas) return;
  if (!xray) {
    canvas.style.display = 'none';
    guideCache.key = '';
    return;
  }
  canvas.style.display = 'block';
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (w < 40 || h < 40) return;
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const key = `${w}x${h}@${dpr}|${mode}`;
  if (guideCache.key === key && guideCache.canvas === canvas) return;
  guideCache.key = key; guideCache.canvas = canvas;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const lw = Math.max(1, Math.min(w, h) / 1500);
  const warm = 'rgba(238,204,154,';
  const cool = 'rgba(145,221,228,';

  // 三分线
  g.save();
  g.lineWidth = lw;
  g.strokeStyle = warm + '0.34)';
  g.setLineDash([Math.max(4, lw * 4), Math.max(5, lw * 5)]);
  for (const t of [1 / 3, 2 / 3]) {
    g.beginPath(); g.moveTo(w * t, 0); g.lineTo(w * t, h); g.stroke();
    g.beginPath(); g.moveTo(0, h * t); g.lineTo(w, h * t); g.stroke();
  }
  g.setLineDash([]);
  g.strokeStyle = cool + '0.72)';
  g.lineWidth = lw * 1.25;
  for (const tx of [1 / 3, 2 / 3]) for (const ty of [1 / 3, 2 / 3]) {
    const x = w * tx, y = h * ty, r = Math.max(5, Math.min(w, h) * 0.006);
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
  }
  g.restore();

  // 黄金矩形与对数黄金螺旋：r(θ) = a·φ^(2θ/π)
  const phi = (1 + Math.sqrt(5)) / 2;
  const frameH = Math.min(h * 0.63, (w * 0.50) / phi);
  const frameW = frameH * phi;
  const fx = (w - frameW) / 2, fy = (h - frameH) / 2;
  g.save();
  g.lineWidth = lw;
  g.strokeStyle = warm + '0.28)';
  g.strokeRect(fx, fy, frameW, frameH);
  const b = Math.log(phi) / (Math.PI / 2);
  const pts = [];
  for (let t = 0; t <= Math.PI * 4.25; t += 0.025) {
    const r = Math.exp(b * t);
    pts.push([r * Math.cos(t), r * Math.sin(t)]);
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const scale = Math.min((frameW * .92) / (maxX - minX), (frameH * .92) / (maxY - minY));
  const ox = fx + frameW / 2 - (minX + maxX) / 2 * scale;
  const oy = fy + frameH / 2 + (minY + maxY) / 2 * scale;
  g.strokeStyle = cool + '0.56)';
  g.lineWidth = lw * 1.45;
  g.beginPath();
  pts.forEach(([x, y], i) => {
    const px = ox + x * scale, py = oy - y * scale;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  });
  g.stroke();
  g.fillStyle = warm + '0.64)';
  g.font = `500 ${Math.max(10, Math.min(w, h) * 0.011)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText('φ = 1.6180339887', fx + 10, fy + 9);
  g.fillText('1 / 3', w / 3 + 7, 8 + lw);
  g.fillText('2 / 3', w * 2 / 3 + 7, 8 + lw);
  g.restore();

  // 图例（右下角），在纯净态也保留。
  const fs = Math.max(10, Math.min(w, h) * 0.0125);
  const lineH = fs * 1.52;
  const lines = [
    'X-RAY  /  B-01 手性晶格与宋瓷冰裂',
    '三分构图 · 黄金螺旋 φ = 1.618',
    '左/右对映 α-石英 · 镜面对映面',
    '釉面反射 θi → 内部折射 θt  (n = 1.52)',
  ];
  g.save();
  g.font = `500 ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  g.textAlign = 'right'; g.textBaseline = 'top';
  const boxW = Math.max(...lines.map((t) => g.measureText(t).width)) + fs * 2.2;
  const boxH = lineH * lines.length + fs * 1.6;
  const bx = w - fs * 2.2 - boxW, by = h - fs * 2.2 - boxH;
  g.fillStyle = 'rgba(5,10,12,.42)';
  g.strokeStyle = cool + '0.22)'; g.lineWidth = lw;
  if (g.roundRect) { g.beginPath(); g.roundRect(bx, by, boxW, boxH, fs * 0.65); g.fill(); g.stroke(); }
  else { g.fillRect(bx, by, boxW, boxH); g.strokeRect(bx, by, boxW, boxH); }
  lines.forEach((t, i) => {
    g.fillStyle = i === 0 ? cool + '0.86)' : warm + '0.78)';
    g.fillText(t, w - fs * 2.2 - fs * .9, by + fs * .85 + i * lineH);
  });
  g.restore();
}

// ──────────────────────────────────────────────────────────────
// 可复用的 Canvas 标签（3D Sprite）
// ──────────────────────────────────────────────────────────────
function makeLabel({width = 0.19, w = 640, h = 148, main = 40, sub = 27, accent = '#e8c391'} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const material = new THREE.SpriteMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  });
  const sprite = new THREE.Sprite(material);
  const baseHeight = width * h / w;
  sprite.scale.set(width, baseHeight, 1);
  sprite.userData.baseScale = [width, baseHeight];
  sprite.center.set(0.5, 0.5);
  sprite.renderOrder = 30;
  let last = '';
  function set(line1, line2 = '') {
    const k = line1 + '\u0000' + line2;
    if (k === last) return;
    last = k;
    g.clearRect(0, 0, w, h);
    const r = 20;
    g.fillStyle = 'rgba(4,10,12,.68)';
    g.strokeStyle = 'rgba(159,213,203,.32)'; g.lineWidth = 2;
    g.beginPath(); g.roundRect ? g.roundRect(2, 2, w - 4, h - 4, r) : g.rect(2, 2, w - 4, h - 4);
    g.fill(); g.stroke();
    g.fillStyle = accent; g.fillRect(22, 26, 5, h - 52);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    const cjk = '"Songti SC","STSong","Noto Serif CJK SC","PingFang SC",serif';
    g.fillStyle = '#f0f6f3';
    let size = main;
    g.font = `600 ${size}px ${cjk}`;
    while (g.measureText(line1).width > w - 70 && size > 18) { size -= 2; g.font = `600 ${size}px ${cjk}`; }
    g.fillText(line1, 46, line2 ? h * .34 : h * .5);
    if (line2) {
      g.fillStyle = 'rgba(218,231,226,.78)';
      let ss = sub;
      g.font = `400 ${ss}px ui-monospace, SFMono-Regular, Menlo, "PingFang SC", monospace`;
      while (g.measureText(line2).width > w - 70 && ss > 14) { ss -= 1; g.font = `400 ${ss}px ui-monospace, SFMono-Regular, Menlo, "PingFang SC", monospace`; }
      g.fillText(line2, 46, h * .70);
    }
    texture.needsUpdate = true;
  }
  return {sprite, set, texture};
}

// ──────────────────────────────────────────────────────────────
// 手性螺旋晶格（InstancedMesh + LineSegments；仅在溶解态球外出现）
// ──────────────────────────────────────────────────────────────
function buildLattice(sign, colorHex, label) {
  const arms = 3, n = 24;
  const positions = [], index = [];
  for (let arm = 0; arm < arms; arm++) {
    for (let i = 0; i < n; i++) {
      const y = 0.038 + i * 0.0125;
      const r = 0.188 + 0.023 * Math.sin(i * 0.42 + arm * 1.15);
      const t = arm * 2 * Math.PI / 3 + sign * (i * 0.66 + 0.15 * Math.sin(i * 0.33));
      positions.push([S.VASE_CENTER[0] + r * Math.cos(t), y, S.VASE_CENTER[1] + r * Math.sin(t)]);
    }
  }
  const id = (arm, i) => arm * n + i;
  const bonds = [];
  for (let arm = 0; arm < arms; arm++) {
    for (let i = 0; i < n - 1; i++) bonds.push([id(arm, i), id(arm, i + 1)]);
    for (let i = 0; i < n - 1; i += 4) bonds.push([id(arm, i), id((arm + 1) % arms, i + 1)]);
  }
  const group = new THREE.Group();
  group.name = sign > 0 ? 'LatticeL' : 'LatticeR';
  group.userData.label = label;
  const nodeMat = new THREE.MeshBasicMaterial({
    color: colorHex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: true, toneMapped: false, fog: false,
  });
  const nodes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.0027, 0), nodeMat, positions.length);
  nodes.frustumCulled = false; nodes.renderOrder = 8; nodes.name = group.name + '_nodes';
  nodes.userData.label = '手性晶格节点';
  const m4 = new THREE.Matrix4();
  positions.forEach((p, i) => { m4.makeTranslation(p[0], p[1], p[2]); nodes.setMatrixAt(i, m4); });
  nodes.instanceMatrix.needsUpdate = true;
  nodes.raycast = () => {};
  const bondPositions = new Float32Array(bonds.length * 6);
  const bondColors = new Float32Array(bonds.length * 6);
  bonds.forEach(([a, b], i) => {
    bondPositions.set(positions[a], i * 6); bondPositions.set(positions[b], i * 6 + 3);
  });
  const bondGeo = new THREE.BufferGeometry();
  bondGeo.setAttribute('position', new THREE.BufferAttribute(bondPositions, 3));
  bondGeo.setAttribute('color', new THREE.BufferAttribute(bondColors, 3).setUsage(THREE.DynamicDrawUsage));
  const bondMat = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: true, toneMapped: false, fog: false,
  });
  const lines = new THREE.LineSegments(bondGeo, bondMat);
  lines.frustumCulled = false; lines.renderOrder = 8; lines.name = group.name + '_bonds';
  lines.userData.label = '手性晶格键';
  lines.raycast = () => {};
  group.add(nodes, lines);
  const c = new THREE.Color(colorHex);
  return {group, nodes, lines, positions, bonds, nodeMat, bondMat, color: c, name: group.name, label};
}

function updateLattice(L, field, weight) {
  const visible = weight > 0.025;
  L.group.visible = visible;
  if (!visible) { L.nodes.count = 0; return; }
  const w = Math.pow(weight, 1.7);
  L.nodeMat.opacity = 0.05 + 0.88 * w;
  L.bondMat.opacity = 0.03 + 0.56 * w;
  let count = 0;
  const m4 = new THREE.Matrix4();
  for (const p of L.positions) {
    if (field.outside(p, 0.020)) {
      m4.makeTranslation(p[0], p[1], p[2]);
      L.nodes.setMatrixAt(count++, m4);
    }
  }
  L.nodes.count = count;
  L.nodes.instanceMatrix.needsUpdate = true;
  const colors = L.lines.geometry.getAttribute('color');
  const arr = colors.array;
  arr.fill(0);
  const r = L.color.r, g = L.color.g, b = L.color.b;
  L.bonds.forEach(([ia, ib], i) => {
    const a = L.positions[ia], bpos = L.positions[ib];
    if (field.outside(a, 0.020) && field.outside(bpos, 0.020)) {
      arr[i * 6] = r; arr[i * 6 + 1] = g; arr[i * 6 + 2] = b;
      arr[i * 6 + 3] = r * .62; arr[i * 6 + 4] = g * .62; arr[i * 6 + 5] = b * .62;
    }
  });
  colors.needsUpdate = true;
}

// ──────────────────────────────────────────────────────────────
// 冰裂应力拓扑：把同源 Voronoi 棱线投到瓶外壁，再按溶解场裁切
// ──────────────────────────────────────────────────────────────
async function buildCrackleTopology(url, log) {
  let data;
  try {
    const response = await fetch(url, {cache: 'no-store'});
    if (!response.ok) throw Error(response.status + ' ' + url);
    data = await response.json();
  } catch (err) {
    log('warn', '冰裂拓扑未读到：' + err.message);
    return null;
  }
  const group = new THREE.Group();
  group.name = 'CrackleTopology'; group.userData.label = 'Voronoi 应力开裂骨架';
  const positions = [], segs = [];
  for (const [u1, v1, u2, v2] of data.segments) {
    const a = S.vaseSurfacePoint(u1, v1, 0.0016);
    const b = S.vaseSurfacePoint(u2, v2, 0.0016);
    positions.push(...a, ...b);
    segs.push([a, b]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(positions.length), 3).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: true, toneMapped: false, fog: false,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'CrackleTopologyLines'; lines.userData.label = '釉面应力骨架';
  lines.frustumCulled = false; lines.renderOrder = 9;
  lines.raycast = () => {};
  group.add(lines);
  const color = new THREE.Color(0xffd2a0);
  return {group, lines, segs, color, count: segs.length};
}

function updateCrackle(c, field) {
  const attr = c.lines.geometry.getAttribute('color');
  const arr = attr.array; arr.fill(0);
  const {r, g, b} = c.color;
  c.segs.forEach(([a, b], i) => {
    if (field.outside(a, 0.004) && field.outside(b, 0.004)) {
      arr[i * 6] = r; arr[i * 6 + 1] = g; arr[i * 6 + 2] = b;
      arr[i * 6 + 3] = r; arr[i * 6 + 4] = g; arr[i * 6 + 5] = b;
    }
  });
  attr.needsUpdate = true;
}

// ──────────────────────────────────────────────────────────────
// X-Ray 3D 层：镜面、箭头、光束与标签
// ──────────────────────────────────────────────────────────────
function overlayMaterial(color, opacity = 0.8) {
  return new THREE.LineBasicMaterial({
    color, transparent: true, opacity, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
}

function buildXrayLayer() {
  const group = new THREE.Group();
  group.name = 'B01_XRay3D'; group.userData.label = 'X-Ray 光学向量与镜面对映';

  // 镜面对映面：位于左右石英簇的中垂面，YZ 平面。
  const midX = (S.STAGE_X[0] + S.STAGE_X[1]) / 2;
  const planeGeo = new THREE.PlaneGeometry(0.16, 0.27);
  const planeMat = new THREE.MeshBasicMaterial({
    color: 0x7ad9e0, transparent: true, opacity: 0.035, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  });
  const plane = new THREE.Mesh(planeGeo, planeMat);
  plane.position.set(midX, 0.155, S.BENCH.z);
  plane.rotation.y = Math.PI / 2; plane.renderOrder = 12; plane.raycast = () => {};
  plane.name = 'MirrorPlane'; plane.userData.label = '对映镜面';
  group.add(plane);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(planeGeo),
    overlayMaterial(0x8ee3e8, 0.55));
  edges.position.copy(plane.position); edges.rotation.copy(plane.rotation); edges.renderOrder = 13;
  group.add(edges);
  const axisGeo = new THREE.BufferGeometry().setFromPoints([V3(midX, .02, S.BENCH.z), V3(midX, .31, S.BENCH.z)]);
  const axis = new THREE.Line(axisGeo, overlayMaterial(0x79cdd3, 0.32)); axis.renderOrder = 13;
  group.add(axis);

  // 2400 K 线偏振光束：沿光具座光轴穿过两枚晶体。
  const beamGeo = new THREE.BufferGeometry().setFromPoints([
    V3(S.SOURCE_POS[0] + .014, S.BENCH.beamY, S.BENCH.z),
    V3(S.BENCH.detectorX, S.BENCH.beamY, S.BENCH.z),
  ]);
  const beam = new THREE.Line(beamGeo, new THREE.LineBasicMaterial({
    color: 0xffc17a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
    depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  }));
  beam.name = 'PolarizedBeam'; beam.userData.label = '2400 K 准直线偏振光束'; beam.renderOrder = 14;
  group.add(beam);
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xffc17a, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending,
    depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  });
  for (const x of [-0.004, .065, .165, .255]) {
    const a = new THREE.Mesh(new THREE.ConeGeometry(.0042, .013, 12, 1, false), arrowMat);
    a.position.set(x, S.BENCH.beamY, S.BENCH.z); a.rotation.z = -Math.PI / 2;
    a.renderOrder = 15; group.add(a);
  }

  // 釉面采样点上的入射、镜面反射、Snell 内折射。
  const U0 = 0.13, V0 = 0.54;
  const P = V3(...S.vaseSurfacePoint(U0, V0, 0.002));
  const N = V3(...S.vaseNormalAt(U0, V0)).normalize();
  const keyDir = V3(Math.sin(0), Math.sin(0), Math.cos(0));
  const arrows = {
    incident: new THREE.ArrowHelper(keyDir, P, .09, 0xffc28a, .017, .009),
    reflected: new THREE.ArrowHelper(keyDir, P, .075, 0x8be6f1, .014, .0075),
    refracted: new THREE.ArrowHelper(keyDir, P, .06, 0x6bcfb6, .012, .007),
  };
  for (const a of Object.values(arrows)) {
    a.name = 'RayArrow';
    a.traverse((o) => {
      o.renderOrder = 16;
      if (o.material) {
        o.material.depthTest = false; o.material.depthWrite = false; o.material.transparent = true;
        o.material.toneMapped = false; o.material.fog = false;
      }
      if (o.isLine) o.material.linewidth = 2;
    });
    a.raycast = () => {};
    group.add(a);
  }
  const pointGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.2, 'rgba(255,228,190,.5)');
      gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })(),
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }));
  pointGlow.scale.set(.02, .02, 1); pointGlow.position.copy(P); pointGlow.renderOrder = 17; group.add(pointGlow);

  // 文案
  const labelQuartz = makeLabel({width: .175});
  labelQuartz.set('对映 α-石英', 'L (left) ↔ R (right) · mirror plane');
  labelQuartz.sprite.position.set(midX, .262, S.BENCH.z + .020);
  const labelBeam = makeLabel({width: .155});
  labelBeam.set('2400 K 准直光', 'unpolarized → linear polarization');
  labelBeam.sprite.position.set(S.BENCH.lampX - .010, .196, S.BENCH.z + .030);
  const labelStats = makeLabel({width: .255, w: 1024, h: 152, main: 37, sub: 26, accent: '#8fe3e6'});
  labelStats.set('釉面反射 · 内部折射', 'initializing Fresnel query');
  labelStats.sprite.position.set(-.335, .285, .015);
  const labelSpin = makeLabel({width: .235, w: 1024, h: 152, main: 36, sub: 26, accent: '#e8c391'});
  labelSpin.set('检偏 · 旋光角', 'α = ee × [α]D');
  labelSpin.sprite.position.set(.405, .176, S.BENCH.z + .03);
  for (const l of [labelQuartz, labelBeam, labelStats, labelSpin]) {
    l.sprite.userData.label = 'X-Ray 标签'; group.add(l.sprite);
  }
  return {group, arrows, P, N, labels: {labelStats, labelSpin}, allLabels: [labelQuartz, labelBeam, labelStats, labelSpin], pointGlow};
}

function updateXrayLayer(x, k, s) {
  const az = k.keyAzimuthDeg * DEG, el = k.keyElevationDeg * DEG;
  const Ldir = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const keyPos = Ldir.clone().multiplyScalar(2.2);
  const I = x.P.clone().sub(keyPos).normalize();
  const f = fresnelAndRefraction(1.0, 1.52, [I.x, I.y, I.z], [x.N.x, x.N.y, x.N.z]);
  const R = f.reflected, T = f.refracted;
  x.arrows.incident.position.copy(x.P).addScaledVector(I, -0.092);
  x.arrows.incident.setDirection(I); x.arrows.incident.setLength(0.092, .018, .0095);
  x.arrows.reflected.position.copy(x.P);
  x.arrows.reflected.setDirection(V3(...R)); x.arrows.reflected.setLength(0.074, .015, .008);
  x.arrows.refracted.position.copy(x.P);
  if (T) {
    x.arrows.refracted.visible = true;
    x.arrows.refracted.setDirection(V3(...T)); x.arrows.refracted.setLength(0.055, .012, .007);
  } else x.arrows.refracted.visible = false;
  const ti = f.thetaI / DEG, tt = Number.isFinite(f.thetaT) ? f.thetaT / DEG : NaN;
  x.labels.labelStats.set('釉面反射 · 内部折射',
    `θi ${ti.toFixed(1)}° → θt ${Number.isFinite(tt) ? tt.toFixed(1) + '°' : 'TIR'}  ·  R ${(f.R * 100).toFixed(1)}% · 非偏振`);
  const alpha = tartrateRotation(k.chiralityBias);
  x.labels.labelSpin.set('检偏 · 旋光角（钠 D 计算）',
    `ee ${k.chiralityBias >= 0 ? '+' : ''}${k.chiralityBias.toFixed(2)}  ·  α ${alpha >= 0 ? '+' : ''}${alpha.toFixed(2)}°  ·  c 0.20 g/mL · l 1 dm`);
}

const labelPos = new THREE.Vector3();
function scaleXrayLabels(x, camera) {
  if (!camera) return;
  for (const l of x.allLabels) {
    l.sprite.getWorldPosition(labelPos);
    const f = clamp(camera.position.distanceTo(labelPos) / 1.32, .24, 2.4);
    const [w, h] = l.sprite.userData.baseScale;
    l.sprite.scale.set(w * f, h * f, 1);
  }
}

// ──────────────────────────────────────────────────────────────
// 暗房环境与媒体
// ──────────────────────────────────────────────────────────────
function makeDustTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,.92)'); gr.addColorStop(.25, 'rgba(255,244,222,.45)');
  gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeDust() {
  const count = 380, rng = S.mulberry32(11011);
  const pos = new Float32Array(count * 3), sizes = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const nearLamp = rng() < .36;
    const x = nearLamp ? -0.1 + rng() * .35 : -0.38 + rng() * .82;
    const y = .015 + rng() * (nearLamp ? .25 : .44);
    const z = nearLamp ? -.12 + rng() * .26 : -.22 + rng() * .42;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    sizes[i] = .0010 + rng() * .0014;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe4c0, size: .0013, sizeAttenuation: true, transparent: true,
    opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'DustMotes'; pts.userData.label = '暗房微尘'; pts.renderOrder = 4; pts.frustumCulled = false;
  pts.raycast = () => {};
  return pts;
}

/** 顶点着色的“失控”霓虹天幕：紫（世界 −X）到青（世界 +X）的渐变，避免依赖等距柱状贴图朝向。 */
function makeNeonShell() {
  const geo = new THREE.SphereGeometry(5.9, 64, 32);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const deep = new THREE.Color('#45149c').convertSRGBToLinear();
  const purple = new THREE.Color('#ff45da').convertSRGBToLinear();
  const cyan = new THREE.Color('#34e6ff').convertSRGBToLinear();
  const tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 5.9, y = p.getY(i) / 5.9;
    const smoothe = (v) => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
    const tL = smoothe((-x - .035) / .34);
    const tR = smoothe((x - .035) / .34);
    tmp.copy(deep);
    if (tL > 0) tmp.lerp(purple, tL * .92);
    if (tR > 0) tmp.lerp(cyan, tR * .88);
    const vertical = .46 + .72 * Math.min(1, Math.max(0, (y + .55) / 1.15));
    const topGlow = .25 * Math.pow(Math.min(1, Math.max(0, y)), 2);
    colors[i * 3] = tmp.r * vertical + topGlow * .45;
    colors[i * 3 + 1] = tmp.g * vertical + topGlow * .35;
    colors[i * 3 + 2] = tmp.b * vertical + topGlow * .75;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, depthWrite: false, depthTest: true, transparent: true,
    opacity: 0, fog: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'MeanCollapseBackdrop'; mesh.userData.label = '均值坍缩 · 失控霓虹背景';
  mesh.renderOrder = -19; mesh.frustumCulled = false; mesh.visible = false; mesh.raycast = () => {};
  return mesh;
}

function fieldFromKnobs(k, plane) {
  const c = [k.cx, k.cy, k.cz], r = k.radius;
  if (!plane) {
    return {outside: (p, margin = 0) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r - margin > 0};
  }
  const a = k.azimuth * DEG, e = k.elevation * DEG;
  const n = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
  return {outside: (p, margin = 0) => (p[0] - c[0]) * n[0] + (p[1] - c[1]) * n[1] + (p[2] - c[2]) * n[2] > margin};
}

// ──────────────────────────────────────────────────────────────
// 主入口
// ──────────────────────────────────────────────────────────────
export async function createB01Scene({procedural = false, log = () => {}} = {}) {
  const textures = await loadTextureSet();
  const lib = makeMaterialLibrary(textures);
  const {root, source} = await loadChiralCeladon({procedural, lib, log});
  if (!root.getObjectByName('VaseBody')) throw Error('B01 模型缺少 VaseBody');
  const needle = root.getObjectByName('AnalyzerNeedle');

  // ── 环境：暗房与均值坍缩的两套背景/环境贴图
  const darkTex = makeDarkroomBackdrop(), neonEnv = makeNeonEnvironment();
  const stage = new THREE.Group(); stage.name = 'RuntimeStage'; stage.userData.label = '暗房 · 环境与光'; root.add(stage);
  const darkBackdrop = new THREE.Mesh(new THREE.SphereGeometry(6, 48, 24),
    new THREE.MeshBasicMaterial({map: darkTex, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false}));
  darkBackdrop.name = 'DarkroomBackdrop'; darkBackdrop.userData.label = '暗房 · 低明度背景';
  darkBackdrop.renderOrder = -20; darkBackdrop.frustumCulled = false; darkBackdrop.raycast = () => {};
  const neonBackdrop = makeNeonShell();
  stage.add(darkBackdrop, neonBackdrop);

  // ── 灯与发光面
  const sourcePos = V3(...S.SOURCE_POS);
  const lampLight = new THREE.PointLight(new THREE.Color().setRGB(...WARM_2400.linear), .12, 1.4, 2);
  lampLight.position.copy(sourcePos).add(V3(.018, 0, 0));
  lampLight.name = 'LampLight_2400K'; lampLight.userData.label = '2400 K 准直灯光源';
  const frontFill = new THREE.DirectionalLight(0xb9d7df, .4);
  frontFill.position.set(.5, .85, 1.3); frontFill.name = 'FrontFill'; frontFill.userData.label = '冷调前向柔光';
  const neonMagenta = new THREE.PointLight(0xff2bd4, 0, 3.2, 2);
  neonMagenta.position.set(-.38, .42, .28); neonMagenta.name = 'NeonMagenta'; neonMagenta.userData.label = '失控紫光';
  const neonCyan = new THREE.PointLight(0x29e1ff, 0, 3.2, 2);
  neonCyan.position.set(.48, .40, .18); neonCyan.name = 'NeonCyan'; neonCyan.userData.label = '失控青光';
  sceneLights: {
    stage.add(lampLight, frontFill, neonMagenta, neonCyan);
  }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), color: 0xffffff, transparent: true, opacity: .55, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }));
  glow.scale.set(.095, .095, 1); glow.position.copy(sourcePos).add(V3(.022, 0, 0));
  glow.name = 'CollimatorGlow'; glow.userData.label = '2400 K 镜头光晕'; glow.renderOrder = 5; glow.raycast = () => {};
  stage.add(glow);

  // ── 叠层与拓扑
  const overlay = new THREE.Group(); overlay.name = 'B01Overlay'; overlay.userData.label = 'B-01 · 观察叠层';
  const xray = buildXrayLayer(); overlay.add(xray.group);
  const latticeL = buildLattice(+1, 0xb9f2ff, '左旋手性晶格 · L');
  const latticeR = buildLattice(-1, 0xffdcb0, '右旋手性晶格 · D');
  const latticeRoot = new THREE.Group(); latticeRoot.name = 'EnantiomorphicLattice';
  latticeRoot.userData.label = '三维螺旋手性点阵'; latticeRoot.visible = false;
  latticeRoot.add(latticeL.group, latticeR.group);
  overlay.add(latticeRoot);
  const crackle = await buildCrackleTopology(new URL('../assets/textures/crackle-topology.json', import.meta.url).href, log);
  let crackleRoot = null;
  if (crackle) { crackleRoot = crackle.group; crackleRoot.visible = false; overlay.add(crackleRoot); }

  // ── 状态缓存与一次性灯设置
  const cache = {studio: null, key: null, rim: null, fill: null, tuned: false, darkEnv: null, lastAlpha: null, lastFresnel: ''};
  const X = {needle: needle || null, overlay, xray, latticeL, latticeR, latticeRoot, crackle, crackleRoot};
  const mats = Object.values(lib.materials);
  const celadon = lib.materials.Celadon;
  const emitter = lib.materials.Source2400K;

  function setupStudio(scene) {
    if (!scene || cache.studio) return;
    const studio = scene.scene.getObjectByName('Studio') || scene.roots[1];
    if (!studio) return;
    cache.studio = studio;
    cache.key = studio.getObjectByName('Key');
    cache.rim = studio.getObjectByName('Rim');
    cache.fill = studio.getObjectByName('Fill');
    if (cache.key) {
      cache.key.castShadow = true;
      if (!cache.tuned) {
        cache.tuned = true;
        try {
          cache.key.shadow.mapSize.set(2048, 2048);
          if (cache.key.shadow.map) { cache.key.shadow.map.dispose(); cache.key.shadow.map = null; }
          cache.key.shadow.radius = 3.0;
          cache.key.shadow.bias = -.00018;
          cache.key.shadow.normalBias = .0007;
        } catch { /* 后端不支持时由渲染器默认值接管 */ }
      }
    }
  }

  function applyMaterials(k, s, m, a, stateLight) {
    const growth = clamp(s.growth ?? 0, 0, 1);
    const crackFactor = .55 + .45 * growth;
    const envAmbient = .26 + .74 * (1 - .85 * a);
    const envGain = stateLight ? envAmbient * (1 + .9 * m) : .08;
    for (const mat of mats) {
      const D = mat.userData.design;
      if (!D) continue;
      const baseR = mat === celadon ? k.glazeRoughness : D.roughness;
      mat.roughness = baseR + (.46 - baseR) * m * .9;
      if (D.normal != null && mat.normalMap) {
        const nf = (mat === celadon ? crackFactor : 1) * (1 - .86 * m);
        mat.normalScale.set(D.normal * nf, D.normal * nf);
      }
      if (mat === celadon && mat.clearcoatNormalScale) {
        const c = D.coatNormal * (1 - .88 * m);
        mat.clearcoatNormalScale.set(c, c);
      }
      if (D.clearcoat != null) mat.clearcoat = D.clearcoat * (1 - .82 * m);
      if (mat === celadon) {
        mat.sheen = .24 * (1 - m);
        mat.sheenRoughness = .42;
      }
      mat.envMapIntensity = D.env * envGain;
    }
    if (emitter) emitter.emissiveIntensity = stateLight ? 8.4 + .4 * Math.sin((s.time ?? 0) * 2.1) : 1.5;
  }

  function pose(s, xrayOn, k) {
    const sh = window.shell;
    const st = sh?.state;
    const scene = sh?.scene;
    const mode = st?.mode ?? 'game';
    const channel = st?.channel ?? 'pbr';
    const stateLight = st ? st.light !== false : true;
    const m = clamp((k.meanCollapse ?? 0) / 100, 0, 1);
    const a = clamp(k.ambientSuppress ?? .72, 0, 1);
    const growth = clamp(s.growth ?? 0, 0, 1);

    if (scene) {
      setupStudio(scene);
      if (cache.key) {
        const az = k.keyAzimuthDeg * DEG, el = k.keyElevationDeg * DEG;
        cache.key.position.set(Math.sin(az) * Math.cos(el) * 2.2, Math.sin(el) * 2.2, Math.cos(az) * Math.cos(el) * 2.2);
        cache.key.color.setRGB(...WARM_KEY.linear);
        cache.key.intensity = stateLight ? 2.75 * (1 - .18 * a) * (1 - .28 * m) : 0;
      }
      if (cache.rim) {
        cache.rim.position.set(-1.15, .88, -.88);
        cache.rim.color.set(0x9dd4e6);
        cache.rim.intensity = stateLight ? 1.72 * (1 - .12 * a) : 0;
      }
      if (cache.fill) {
        cache.fill.color.set(0xd0e6ed); cache.fill.groundColor.set(0x2a2118);
        cache.fill.intensity = stateLight ? .48 * (1 - .88 * a) + .035 : 0;
      }
      // 世界环境只在暗房与失控霓虹之间切换；材质上的 envMapIntensity 负责连续过渡。
      const sc = scene.scene;
      if (!cache.darkEnv) cache.darkEnv = sc.environment;
      sc.environment = m > .12 ? neonEnv : cache.darkEnv;
      // 失控霓虹天幕随相机偏航对齐：左紫右青，只存在于 meanCollapse 的注入态。
      const cam = scene.view?.camera;
      if (cam) {
        const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
        neonBackdrop.rotation.y = Math.atan2(-dir.x, -dir.z);
      }
      try { scene.device.renderer.toneMappingExposure = 0.98 + .08 * m; } catch { /* noop */ }
      if (sc.fog) {
        sc.fog.density = .032 + .02 * (1 - a);
        sc.fog.color.setRGB(.025 + .045 * m, .034 + .006 * m, .04 + .075 * m);
      }
    }
    frontFill.intensity = stateLight ? .32 * (1 - .78 * a) * (1 + .45 * m) : 0;
    lampLight.intensity = stateLight ? .13 + .006 * Math.sin((s.time ?? 0) * 2.1) : 0;
    neonMagenta.intensity = stateLight ? Math.pow(m, 1.3) * 2.6 : 0;
    neonCyan.intensity = stateLight ? Math.pow(m, 1.3) * 2.3 : 0;
    neonMagenta.visible = m > .004; neonCyan.visible = m > .004;
    glow.material.opacity = stateLight ? .52 + .06 * Math.sin((s.time ?? 0) * 2.1) : 0;
    glow.visible = stateLight && channel === 'pbr' && m < .8;
    neonBackdrop.material.opacity = clamp(m, 0, 1);
    neonBackdrop.visible = m > .004;
    const technical = channel !== 'pbr' && mode !== 'dissolve';
    darkBackdrop.visible = !technical;
    neonBackdrop.visible = neonBackdrop.visible && !technical;
    applyMaterials(k, s, m, a, stateLight);

    // 旋光检偏指针：α = ee × 12.0°，指针绕光轴 X 旋转；负角表示左旋（从观察者朝光源看）。
    if (needle) {
      const alpha = tartrateRotation(k.chiralityBias);
      needle.quaternion.setFromAxisAngle(X_AXIS, -alpha * DEG);
    }

    // ── 溶解态叠加层：三维螺旋手性晶格 + Voronoi 应力骨架
    const stPlane = !!st?.plane;
    const dissolve = mode === 'dissolve';
    const field = fieldFromKnobs(k, stPlane);
    if (dissolve) {
      const bias = clamp(k.chiralityBias ?? 0, -1, 1);
      const wL = (1 + bias) / 2, wR = (1 - bias) / 2;
      latticeRoot.visible = true;
      updateLattice(latticeL, field, wL);
      updateLattice(latticeR, field, wR);
      if (!latticeL.group.visible && !latticeR.group.visible) latticeRoot.visible = false;
      if (crackleRoot) {
        crackleRoot.visible = true;
        updateCrackle(crackle, field);
      }
    } else {
      latticeRoot.visible = false;
      if (crackleRoot) crackleRoot.visible = false;
    }

    // ── X-Ray 3D 向量与 2D 构图线
    xray.group.visible = !!xrayOn;
    if (xrayOn) {
      updateXrayLayer(xray, k, s);
      scaleXrayLabels(xray, scene?.view?.camera);
    }
    overlay.visible = !!xrayOn || dissolve;

    const guides = document.getElementById('b01-guides');
    if (guides) drawCompositionGuides(guides, !!xrayOn, mode);

    return {growth, field};
  }

  function dispose() {
    try { neonEnv.dispose(); } catch { /* noop */ }
    try { glow.material.map?.dispose(); } catch { /* noop */ }
  }

  return {
    root, source, overlay, pose, dispose,
    snapshot: () => ({}), restore: () => {},
    meta: {lib, textures, needle, xray, latticeRoot, fieldFromKnobs, stage},
  };
}
