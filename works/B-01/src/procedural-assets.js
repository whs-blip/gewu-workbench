// B-01 模型装载器：默认读取 Blender Draco GLB；?asset=procedural 时由同源参数重建。
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as S from './shape.js';
import {mulberry32} from './shape.js';

const ASSET_BASE = new URL('../assets/', import.meta.url).href;
const Y = new THREE.Vector3(0, 1, 0);

// ──────────────────────────────────────────────────────────────
// GLB 路径
// ──────────────────────────────────────────────────────────────
export async function loadChiralCeladon({procedural = false, lib, log = () => {}} = {}) {
  if (!procedural) {
    const draco = new DRACOLoader().setDecoderPath(new URL('../../../vendor/draco/', import.meta.url).href);
    const loader = new GLTFLoader().setDRACOLoader(draco);
    try {
      const gltf = await loader.loadAsync(ASSET_BASE + 'chiral_celadon.glb');
      const root = gltf.scene.getObjectByName('B01');
      if (!root) throw Error('GLB 缺少 B01 根节点');
      root.removeFromParent();
      const source = gltf.parser.json.extensionsUsed?.includes('KHR_draco_mesh_compression')
        ? 'Blender GLB · Draco' : 'Blender GLB';
      prepareRoot(root, lib);
      return {root, source};
    } catch (err) {
      log('warn', 'GLB 读取失败，切换同源参数化：' + err.message);
    } finally {
      draco.dispose();
    }
  }
  const root = buildProcedural(lib);
  prepareRoot(root, lib);
  return {root, source: '同源参数化'};
}

function ensureColorAttribute(geometry) {
  if (!geometry.getAttribute('color')) {
    const n = geometry.getAttribute('position').count;
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  }
  if (!geometry.getAttribute('uv')) {
    const n = geometry.getAttribute('position').count;
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
}

function replaceMaterials(obj, lib) {
  const src = obj.material;
  if (!src) return;
  const replace = (m) => {
    const next = lib.materials[m.name];
    if (next) return next;
    return m;
  };
  obj.material = Array.isArray(src) ? src.map(replace) : replace(src);
}

function prepareRoot(root, lib) {
  root.traverse((o) => {
    if (!o.userData.label) o.userData.label = o.name;
    if (!o.isMesh) return;
    replaceMaterials(o, lib);
    ensureColorAttribute(o.geometry);
    const names = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => m?.name || '');
    const glow = names.includes('Source2400K');
    const soft = names.includes('Glass') || names.includes('Polaroid');
    o.castShadow = !glow && !soft;
    o.receiveShadow = !glow;
    o.frustumCulled = true;
  });
  if (!root.userData.label) root.userData.label = '手性晶格与宋瓷冰裂 · B-01';
}

// ──────────────────────────────────────────────────────────────
// 同源参数化替代
// ──────────────────────────────────────────────────────────────

/**
 * 绕 Y 轴旋成。接缝重复一列顶点以保持连续 UV。
 * profile 为 [r, y]；面绕序沿剖面行进方向，因此外壁与内膛分别得到正确的外法线。
 */
function latheGeometry(profile, sides, {closed = false, capStart = false, capEnd = false, capScale = 1} = {}) {
  const rows = profile.length;
  const arc = [0];
  for (let i = 1; i < rows; i++) {
    const a = profile[i - 1], b = profile[i];
    arc.push(arc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  if (closed) {
    const a = profile[rows - 1], b = profile[0];
    arc.push(arc[rows - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = arc[arc.length - 1] || 1;
  const pos = [], uv = [], ind = [];
  for (let j = 0; j < rows; j++) {
    const [r, y] = profile[j];
    const v = 1 - arc[j] / total;
    for (let i = 0; i <= sides; i++) {
      const t = 2 * Math.PI * i / sides;
      pos.push(r * Math.cos(t), y, r * Math.sin(t));
      uv.push(i / sides, v);
    }
  }
  const at = (j, i) => j * (sides + 1) + i;
  const strips = closed ? rows : rows - 1;
  for (let j = 0; j < strips; j++) {
    const j2 = (j + 1) % rows;
    for (let i = 0; i < sides; i++) {
      const a = at(j, i), b = at(j, i + 1), c = at(j2, i + 1), d = at(j2, i);
      ind.push(a, d, c, a, c, b);
    }
  }
  const addCap = (start) => {
    const [r, y] = start ? profile[0] : profile[rows - 1];
    if (r <= 1e-7) return;
    const base = pos.length / 3;
    const ringStart = base + 1;
    pos.push(0, y, 0); uv.push(0.5, 0.5);
    for (let i = 0; i < sides; i++) {
      const t = 2 * Math.PI * i / sides, x = r * Math.cos(t), z = r * Math.sin(t);
      pos.push(x, y, z); uv.push(x / (2 * capScale) + 0.5, z / (2 * capScale) + 0.5);
    }
    for (let i = 0; i < sides; i++) {
      const a = ringStart + i, b = ringStart + (i + 1) % sides;
      if (start) ind.push(base, a, b);
      else ind.push(base, b, a);
    }
  };
  if (!closed && capStart) addCap(true);
  if (!closed && capEnd) addCap(false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  ensureColorAttribute(g);
  return g;
}

function colored(geometry, fn) {
  const p = geometry.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = fn ? fn(p.getX(i), p.getY(i), p.getZ(i)) : 1;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = v;
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function mesh(name, geometry, material, parent, label, location) {
  const o = new THREE.Mesh(geometry, material);
  o.name = name; o.userData.label = label || name;
  if (location) o.position.set(...location);
  if (parent) parent.add(o);
  return o;
}

function group(name, label, parent) {
  const g = new THREE.Group();
  g.name = name; g.userData.label = label || name;
  if (parent) parent.add(g);
  return g;
}

function boxGeo(sx, sy, sz) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  ensureColorAttribute(g);
  return g;
}

function cylinderGeo(r, depth, seg = 48, r2 = r) {
  const g = new THREE.CylinderGeometry(r, r2, depth, seg, 1, false);
  ensureColorAttribute(g);
  return g;
}

function torusGeo(R, r, tubeSeg = 64, radialSeg = 12) {
  const g = new THREE.TorusGeometry(R, r, radialSeg, tubeSeg);
  ensureColorAttribute(g);
  return g;
}

/** 单晶：底面在 y=0，局部沿 +Y 生长。输出非索引几何，端面与柱面都保持硬边。 */
function crystalGeometry(length, radius, sides = 6, taper = .94, apexOffset = .12, skew = 0) {
  const bodyH = length * .70;
  const pos = [], uv = [];
  const apX = apexOffset * radius * .9, apZ = -apexOffset * radius * .35;
  const ring = (y, rr) => Array.from({length: sides}, (_, i) => {
    const a = 2 * Math.PI * i / sides;
    return new THREE.Vector3(rr * Math.cos(a), y, rr * Math.sin(a) * (1 + skew));
  });
  const bot = ring(0, radius), top = ring(bodyH, radius * taper), apex = new THREE.Vector3(apX, length, apZ);
  const tri = (a, b, c) => {
    for (const q of [a, b, c]) {
      pos.push(q.x, q.y, q.z);
      uv.push(Math.atan2(q.z, q.x) / (2 * Math.PI) + .5, q.y / Math.max(1e-5, length));
    }
  };
  const centerB = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    // 柱面：两个三角形。绕序与旋成体一致，沿局部 +Y 的边朝外。
    tri(bot[i], top[i], top[n]);
    tri(bot[i], top[n], bot[n]);
    // 上端菱面锥与底面。
    tri(top[i], apex, top[n]);
    tri(bot[i], bot[n], centerB);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  ensureColorAttribute(g);
  return g;
}

function crystalCluster(seeds, {mirror = false, sides = 6, taper = .93, apex = .17, skew = .03} = {}) {
  const geos = [];
  seeds.forEach(([dx0, dy0, tilt, az0, L, rad, tw], i) => {
    let dx = dx0, az = az0, twist = tw;
    if (mirror) { dx = -dx; az = 180 - az; twist = -twist; }
    const tiltR = tilt * Math.PI / 180, azR = az * Math.PI / 180;
    // Blender 的 Z-up 方向转到网页 Y-up：(x, z, -y)。
    const dir = new THREE.Vector3(Math.sin(tiltR) * Math.cos(azR), Math.cos(tiltR), -Math.sin(tiltR) * Math.sin(azR)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(Y, dir)
      .multiply(new THREE.Quaternion().setFromAxisAngle(Y, twist * Math.PI / 180));
    const g = crystalGeometry(L, rad, sides, taper, mirror ? -apex : apex, skew);
    const mat = new THREE.Matrix4().compose(new THREE.Vector3(dx, 0, -dy0), q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(mat);
    geos.push(g);
  });
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) throw Error('晶簇几何合并失败');
  merged.computeVertexNormals();
  ensureColorAttribute(merged);
  return merged;
}

function benchScene(lib, root) {
  const pol = group('Polarimeter', '旧黄铜偏振分光镜架 · 2400 K 准直光路', root);
  const add = (name, geo, mat, loc, label, rot) => {
    const o = mesh(name, geo, lib.materials[mat], pol, label, loc);
    if (rot) o.rotation.set(...rot);
    return o;
  };
  const z = S.BENCH.z, deckTop = S.BENCH.deckTop, beamY = S.BENCH.beamY;
  // 四足、脚垫、台面与导轨。
  for (const [fx, fy] of [[-0.035, z - 0.040], [-0.035, z + 0.040], [0.305, z - 0.040], [0.305, z + 0.040]]) {
    add('BenchFoot', cylinderGeo(.016, .050, 32), 'DarkMetal', [fx, .025, fy], '四足 · 深色金属支座');
    add('BenchPad', cylinderGeo(.021, .004, 32), 'Brass', [fx, .002, fy], '四足 · 黄铜脚垫');
  }
  add('PolarimeterDeck', boxGeo(.414, .012, .112), 'Brass', [.150, deckTop - .006, z], '锤纹黄铜光具座');
  add('Rail1', boxGeo(.360, .0042, .0048), 'Brass', [.154, deckTop + .0021, z - .036], '光具座导轨');
  add('Rail2', boxGeo(.360, .0042, .0048), 'Brass', [.154, deckTop + .0021, z + .036], '光具座导轨');
  // 样品台。
  for (let i = 0; i < 2; i++) {
    add(`SampleStage${i + 1}`, cylinderGeo(.040, .012, 48), 'Brass', [S.STAGE_X[i], deckTop + .006, z], '样品台 · 对映晶体');
  }
  // 准直筒与 2400 K 发光面。
  add('Collimator', cylinderGeo(.0245, .058, 56), 'Brass', [S.BENCH.lampX, beamY, z], '2400 K 准直筒', [0, 0, Math.PI / 2]);
  add('CollimatorRear', cylinderGeo(.019, .010, 40), 'DarkMetal', [S.BENCH.lampX - .034, beamY, z], '准直筒尾盖', [0, 0, Math.PI / 2]);
  add('LampEmitter', cylinderGeo(.0186, .0035, 56), 'Source2400K', [S.SOURCE_POS[0], beamY, z], '2400 K 暖光发射面', [0, 0, Math.PI / 2]);
  add('CollimatorSaddle', boxGeo(.046, .026, .050), 'Brass', [S.BENCH.lampX, deckTop + .013, z], '准直筒托座');
  // 起偏、检偏与探测器。
  add('PolarizerRing', torusGeo(.041, .0056, 72, 10), 'Brass', [S.BENCH.polarizerX, beamY, z], '固定起偏镜框', [0, Math.PI / 2, 0]);
  add('PolarizerLens', cylinderGeo(.034, .0022, 56), 'Polaroid', [S.BENCH.polarizerX, beamY, z], '起偏镜片', [0, 0, Math.PI / 2]);
  add('PolarizerStem', boxGeo(.010, .018, .014), 'Brass', [S.BENCH.polarizerX, deckTop + .009, z], '起偏镜立座');
  add('AnalyzerRing', torusGeo(.046, .0062, 76, 10), 'Brass', [S.BENCH.analyzerX, beamY, z], '旋转检偏镜框', [0, Math.PI / 2, 0]);
  add('AnalyzerBezel', torusGeo(.0535, .0020, 76, 8), 'DarkMetal', [S.BENCH.analyzerX, beamY, z], '检偏刻度盘外圈', [0, Math.PI / 2, 0]);
  add('AnalyzerLens', cylinderGeo(.037, .0022, 56), 'Polaroid', [S.BENCH.analyzerX, beamY, z], '检偏镜片', [0, 0, Math.PI / 2]);
  add('AnalyzerSaddle', boxGeo(.036, .024, .030), 'Brass', [S.BENCH.analyzerX, deckTop + .012, z], '检偏镜托座');
  add('AnalyzerKnob', cylinderGeo(.0085, .022, 24), 'Brass', [S.BENCH.analyzerX, beamY + .037, z], '检偏镜转钮');
  // 指针：几何沿局部 +Y，原点在检偏环中心，供旋转。
  const needleGeo = new THREE.BoxGeometry(.0014, .040, .0026);
  needleGeo.translate(0, .020, 0);
  ensureColorAttribute(needleGeo);
  add('AnalyzerNeedle', needleGeo, 'DarkMetal', [S.BENCH.analyzerX + .004, beamY, z], '检偏指针 · 光学旋转');
  add('DetectorBody', cylinderGeo(.018, .026, 40), 'Brass', [S.BENCH.detectorX, beamY, z], '光电探测器', [0, 0, Math.PI / 2]);
  add('DetectorLens', cylinderGeo(.011, .002, 36), 'Polaroid', [S.BENCH.detectorX - .014, beamY, z], '探测器入光窗', [0, 0, Math.PI / 2]);
  add('DetectorPost', boxGeo(.012, .020, .012), 'Brass', [S.BENCH.detectorX, deckTop + .010, z], '探测器支座');
  return pol;
}

function buildProcedural(lib) {
  const root = new THREE.Group();
  root.name = 'B01'; root.userData.label = '手性晶格与宋瓷冰裂 · B-01';
  const altar = group('Altar', '玄武岩台 · 低明度留白', root);
  const tableGeo = latheGeometry(S.TABLE_PROFILE, 128, {capStart: true, capEnd: true, capScale: .55});
  colored(tableGeo, (x, y, z) => 1);
  const table = mesh('BasaltAltar', tableGeo, lib.materials.Basalt, altar, '多孔玄武岩暗台');
  table.castShadow = true; table.receiveShadow = true;
  const trim = mesh('AltarTrim', torusGeo(.532, .0008, 120, 8), lib.materials.Brass, altar, '台面黄铜嵌线', [0, .001, 0]);
  trim.rotation.x = Math.PI / 2; trim.castShadow = false; trim.receiveShadow = true;

  const vase = group('CeladonVase', '天青釉弦纹长颈瓶 · 程序化再设计', root);
  vase.position.set(S.VASE_CENTER[0], 0, S.VASE_CENTER[1]);
  const vaseGeo = latheGeometry(S.VASE_PROFILE, 128, {capStart: true, capEnd: true, capScale: .25});
  colored(vaseGeo, (x, y, z) => {
    const r = Math.hypot(x, z);
    // 近足与内膛的解析环境遮蔽：只作视觉近似，不替代 GLB 烘焙 AO。
    const foot = y < .035 ? .80 + .20 * Math.min(1, y / .035) : 1;
    const inside = y > .23 && r < .06 ? .82 : 1;
    return Math.min(foot, inside);
  });
  const bodyMesh = mesh('VaseBody', vaseGeo, lib.materials.Celadon, vase, '天青厚釉 · 蝉翼冰裂');
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = true;
  const footGeo = latheGeometry(S.VASE_FOOT_PROFILE, 96, {closed: true});
  colored(footGeo, () => .86);
  const foot = mesh('VaseFoot', footGeo, lib.materials.Stoneware, vase, '灰胎露足 · 无釉垫圈');
  foot.castShadow = true; foot.receiveShadow = true;

  // 左右对映石英簇；Apex 偏斜与镜像布局一起编码手性。
  for (const [name, label, idx, mirror] of [
    ['QuartzL', '左旋 α-石英 · 对映晶簇', 0, false],
    ['QuartzR', '右旋 α-石英 · 对映晶簇', 1, true],
  ]) {
    const g = group(name, label, root);
    g.position.set(S.STAGE_X[idx], S.STAGE_TOP, S.BENCH.z);
    const geo = crystalCluster(S.QUARTZ_SEEDS, {mirror, sides: 6, taper: .93, apex: .17, skew: .03});
    const m = mesh(`${name}_Crystals`, geo, lib.materials.Quartz, g,
      mirror ? '右旋 α-石英晶簇' : '左旋 α-石英晶簇');
    m.castShadow = false; m.receiveShadow = false;
  }

  const tar = group('TartrateSpecimen', 'L-(+)-酒石酸晶簇 · 旋光样品', root);
  tar.position.set(S.TARTRATE_CENTER[0], 0, S.TARTRATE_CENTER[1]);
  const glassGeo = latheGeometry(S.WATCH_PROFILE, 64, {capStart: true, capEnd: true, capScale: .12});
  colored(glassGeo, (x, y, z) => .92);
  const glass = mesh('WatchGlass', glassGeo, lib.materials.Glass, tar, '硼硅玻璃表面皿');
  glass.castShadow = false; glass.receiveShadow = true;
  const tgeo = crystalCluster(S.TARTRATE_SEEDS, {mirror: false, sides: 5, taper: .86, apex: .22, skew: .14});
  // 让晶簇落在表面皿内。
  tgeo.translate(0, S.TARTRATE_BASE, 0);
  const tm = mesh('TartrateCrystals', tgeo, lib.materials.Tartrate, tar, 'L-(+)-酒石酸晶簇');
  tm.castShadow = false; tm.receiveShadow = true;

  benchScene(lib, root);
  return root;
}
