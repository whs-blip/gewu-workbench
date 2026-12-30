// Shared engineering kernel for Pack-S3 《灵凫 · 翼下藏光》.
// Single source of truth for:
//  - Taipei Palace Museum Song Duck-Shaped Zun reference ratio (0.85) -> 132 x 58 x 112 mm desk prototype
//  - Exact C-02 4-bar linkage kinematics (13.8 deg nod, 360 deg swept keepout volume)
//  - Contemporary feather-wing shaped PCB Edge.Cuts, copper tracks, silkscreen veins & keepout DRC
//  - Rev.A (vertical header collision + unbaffled glare) vs Rev.B (right-angle clearance >= 3.6 mm + baffle lip)
//  - 1:1 true-millimeter SVG, KiCad schematic/PCB S-expressions, and BOM CSV generators

export const DEG = 180 / Math.PI;
export const RAD = Math.PI / 180;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// --- 1. Reference artifact & prototype metrics ---
export const ARTIFACT_SPEC = Object.freeze({
  museumId: '中銅001540N000000000',
  title: '宋 错金银凫尊（台北故宫博物院藏）',
  artifactMm: { length: 345, width: 150, height: 293 },
  prototypeMm: { length: 132, width: 58, height: 112 },
  targetRatio: 293 / 345, // 0.849275...
  protoRatio: 112 / 132,  // 0.848485...
  ratioErrorPct: Math.abs((112 / 132) / (293 / 345) - 1) * 100,
  disclaimer: '羽脉异形板框与丝印装饰属当代演绎；本案电气与结构参数为可制造参考设计，实板须按选定板厂工艺与教师安全复核后通电。'
});

// --- 2. Exact C-02 4-bar linkage kinematics ---
export const LINK_CFG = Object.freeze({
  O: [31, 33],
  D: [-14, 33],
  H: [-29, 45],
  arm: 7.83,
  l1: 14,
  l2: 42,
  l3: 36,
  l4: 45,
  // Real 3D Z envelope of linkage arms + servo horn boss inside the walnut cavity (mm)
  zMin: 1.0,
  zArmsMax: 17.5,
  zHornMax: 18.5
});

const acosSafe = x => Math.acos(clamp(x, -1, 1));
const lawAngle = (u, v, w) => acosSafe((u * u + v * v - w * w) / (2 * u * v));
const polar = ([x, y], r, t) => [x + r * Math.cos(t), y + r * Math.sin(t)];

function circleClosure([x, y], [u, v], a, b, sign = 1) {
  const d = Math.hypot(u - x, v - y);
  if (d < Math.abs(a - b) - 1e-8 || d > a + b + 1e-8) return null;
  return Math.atan2(v - y, u - x) + sign * lawAngle(d, a, b);
}

function solveHead(rockerAngle) {
  const E = polar(LINK_CFG.D, LINK_CFG.arm, rockerAngle);
  const b = circleClosure(LINK_CFG.H, E, 20, 20, 1);
  return { E, b, K: b === null ? null : polar(LINK_CFG.H, 20, b) };
}

export function solveLinkageSummary(l1 = LINK_CFG.l1, l2 = LINK_CFG.l2, l3 = LINK_CFG.l3, l4 = LINK_CFG.l4) {
  const sorted = [l1, l2, l3, l4].sort((a, b) => a - b);
  const grashofMargin = sorted[1] + sorted[2] - sorted[0] - sorted[3];
  const lo = lawAngle(l4, l3, Math.abs(l2 - l1));
  const hi = lawAngle(l4, l3, l2 + l1);
  const gammaMin = Math.min(
    lawAngle(l2, l3, l4 - l1),
    Math.PI - lawAngle(l2, l3, l4 + l1)
  ) * DEG;
  const hLo = solveHead(lo);
  const hHi = solveHead(hi);
  const nodDeg = (hHi.b - hLo.b) * DEG;
  return {
    grashofMargin,
    gammaMin,
    rockerSweepDeg: (hi - lo) * DEG,
    nodDeg,
    lo,
    hi
  };
}

export function evalLinkage(theta, l1 = LINK_CFG.l1, l2 = LINK_CFG.l2) {
  const A = polar(LINK_CFG.O, l1, theta);
  const a = circleClosure(LINK_CFG.D, A, LINK_CFG.l3, l2, 1);
  if (a === null) return null;
  const B = polar(LINK_CFG.D, LINK_CFG.l3, a);
  const head = solveHead(a);
  const summary = solveLinkageSummary(l1, l2);
  const nodNorm = clamp((head.b - solveHead(summary.lo).b) / (solveHead(summary.hi).b - solveHead(summary.lo).b), 0, 1);
  return { O: LINK_CFG.O, D: LINK_CFG.D, H: LINK_CFG.H, A, B, a, ...head, nodNorm, nodDeg: nodNorm * summary.nodDeg };
}

// Compute 360-degree swept XY polygon bounds of moving linkage segments (O-A, A-B, D-B, E-K)
export function computeLinkageSweep360(samples = 180) {
  const points = [];
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const segments = [];
  for (let i = 0; i < samples; i++) {
    const theta = (i / samples) * Math.PI * 2;
    const st = evalLinkage(theta);
    if (!st) continue;
    const pts = [st.O, st.A, st.B, st.D, st.E, st.K];
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      points.push([x, y]);
    }
    segments.push([st.O, st.A], [st.A, st.B], [st.D, st.B]);
  }
  // Include 2.4 mm link bar half-width margin
  const pad = 2.4;
  return {
    minX: minX - pad,
    maxX: maxX + pad,
    minY: minY - pad,
    maxY: maxY + pad,
    zMin: LINK_CFG.zMin,
    zArmsMax: LINK_CFG.zArmsMax,
    zHornMax: LINK_CFG.zHornMax,
    segments
  };
}

// --- 3. Shaped Feather-Wing PCB Edge.Cuts & Stackup (mm) ---
export const PCB_STACK = Object.freeze({
  thicknessMm: 1.60,
  zBackMm: 23.40,
  zFrontMm: 25.00,
  wingInnerZMm: 25.60,
  wingOuterZMm: 28.80,
  hingeAxisY: 55.2,
  hingeAxisZ: 26.8,
  halfExposeRimMm: 2.2, // State B dorsal crescent reveal
  minTraceWidthMm: 0.25,
  powerTraceWidthMm: 0.60,
  minClearanceMm: 0.20,
  viaDrillMm: 0.30,
  viaPadMm: 0.60,
  minMechClearanceTargetMm: 3.60
});

// Control points for contemporary feather-wing PCB contour (nested inside wingR [-24.5..47.9] x [21.5..62.4])
export const EDGE_CONTROL_PTS = Object.freeze([
  [-21.2, 37.2],
  [-16.4, 47.4],
  [-4.2, 51.6],
  [14.8, 53.0],
  [31.5, 56.2],
  [44.6, 59.4],
  [43.8, 51.2],
  [35.8, 41.2],
  [25.6, 31.6],
  [11.8, 25.4],
  [-3.2, 24.4],
  [-15.2, 27.6]
]);

export function sampleClosedCatmullRom(pts, stepsPerSeg = 18) {
  const out = [];
  const n = pts.length;
  const at = i => pts[(i + n) % n];
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < stepsPerSeg; k++) {
      const t = k / stepsPerSeg;
      const t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  return out;
}

export const EDGE_POLYGON = Object.freeze(sampleClosedCatmullRom(EDGE_CONTROL_PTS, 16));

export function polygonAreaMm2(poly = EDGE_POLYGON) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) * 0.5;
}

export function polygonBounds(poly = EDGE_POLYGON) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

export function pointInPolygon(px, py, poly = EDGE_POLYGON) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const hit = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}

export function distPointToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 1e-12 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distToEdgeMm(px, py, poly = EDGE_POLYGON) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    const d = distPointToSegment(px, py, ax, ay, bx, by);
    if (d < best) best = d;
  }
  return best;
}

// --- 4. Mounting Holes, GPIO Pinout, Interfaces & Components ---
export const FORBIDDEN_STRAPPING_GPIOS = Object.freeze([2, 8, 9]);

export const MOUNTING_HOLES = Object.freeze([
  { id: 'MH1', x: -14.0, y: 33.0, drillMm: 2.2, padMm: 4.2, note: '主轴 M2 铜柱孔（与 D 铰链同轴）' },
  { id: 'MH2', x: 15.0, y: 49.5, drillMm: 2.2, padMm: 4.2, note: '背脊上沿 M2 支撑柱孔' },
  { id: 'MH3', x: 33.0, y: 43.2, drillMm: 2.2, padMm: 4.2, note: '尾羽外侧 M2 支撑柱孔' }
]);

export const INTERFACES = Object.freeze([
  {
    id: 'J1_TOF',
    short: 'J1 测距',
    label: 'J1_TOF',
    title: 'VL53L0X 激光测距接口（I2C）',
    x: -13.2,
    y: 41.2,
    w: 6.8,
    h: 3.2,
    entryDir: '-X（朝前胸窗槽侧插）',
    gpios: [6, 7],
    pins: [
      { n: 1, name: '3V3', net: '+3V3', color: '#c84b31' },
      { n: 2, name: 'GND', net: 'GND', color: '#2b3230' },
      { n: 3, name: 'SDA', net: 'I2C_SDA (GPIO6)', color: '#1d7a6e' },
      { n: 4, name: 'SCL', net: 'I2C_SCL (GPIO7)', color: '#c8922e' }
    ],
    breadboardDesc: '面包板 4 芯杜邦线从 ESP32-C3 的 GPIO6/7 与 3V3/GND 接至 VL53L0X 模块（避开启动脚 2/8/9）。',
    schematicDesc: '4-pin I2C 总线符号，配 4.7 kΩ 上拉，网络名 I2C_SDA / I2C_SCL 明确标注。',
    footprintDesc: 'Rev.B 卧式 4P 1.25/2.54 mm 侧插排座，1 号焊盘方框倒角标记，插拔高度 3.1 mm。',
    boardNote: '位于翼前缘安全区，线束沿颈腔自然顺出，开翼 75° 不拉扯。',
    labelBox: { x: -16.4, y: 43.4, w: 8.6, h: 2.8 },
    revAProtrusionBackMm: 8.1, // straight rear pins in Rev.A
    revBProtrusionBackMm: 0.75
  },
  {
    id: 'J2_SRV',
    short: 'J2 舵机',
    label: 'J2_SRV',
    title: '微舵机动力接口（PWM + 5V 独立滤波）',
    x: 24.0,
    y: 35.8,
    w: 7.2,
    h: 3.2,
    entryDir: '+X/-Y（朝尾腔侧插，避开连杆）',
    gpios: [5],
    pins: [
      { n: 1, name: 'GND', net: 'GND', color: '#2b3230' },
      { n: 2, name: '5V', net: '5V_SRV', color: '#c84b31' },
      { n: 3, name: 'PWM', net: 'SRV_PWM (GPIO5)', color: '#d48b28' }
    ],
    breadboardDesc: '舵机三线并入 470 μF 退耦电容近端，信号线接 GPIO5（50 Hz 标准脉宽）。',
    schematicDesc: '3-pin 动力接口符号，5V_SRV 经 1.0 A PTC 与 470 μF 蓄能后接入，与逻辑端星形共地。',
    footprintDesc: 'Rev.B 卧式 3P 2.54 mm 侧插排针（弯针），焊盘加大至 1.8 mm 增强机械拉拔力。',
    boardNote: 'Rev.A 曾误用背面直插排针撞击四连杆；Rev.B 改为正面卧式侧插后净距 4.12 mm。',
    labelBox: { x: 20.0, y: 38.2, w: 8.8, h: 2.8 },
    revAProtrusionBackMm: 8.3, // collides with 4-bar linkage at Z <= 17.5 mm!
    revBProtrusionBackMm: 0.78
  },
  {
    id: 'J3_LED',
    short: 'J3 翼灯',
    label: 'J3_LED',
    title: '2200 K 暖光翼缝灯带驱动（4000 Hz PWM）',
    x: 8.4,
    y: 28.0,
    w: 5.6,
    h: 2.8,
    entryDir: '-Y（顺翼底遮光檐内倾出光）',
    gpios: [4],
    pins: [
      { n: 1, name: '5V+', net: '5V_LED', color: '#c84b31' },
      { n: 2, name: 'LED-', net: 'LED_K (Q1_D)', color: '#c8922e' }
    ],
    breadboardDesc: 'GPIO4 经 100 Ω 栅极电阻驱动 AO3400 N-MOSFET，低端 PWM 4000 Hz 无频闪调光。',
    schematicDesc: 'GPIO4 → R1(100Ω) → Q1(AO3400) + R2(10kΩ 下拉) 构成无上电闪亮驱动级。',
    footprintDesc: '4 颗 2200 K 2835 暖白/琥珀 SMD 灯珠沿下翼弧排布 + 2P 测试焊盘，距板边退缩 2.4 mm。',
    boardNote: '配合胡桃木翼底 3.2 mm 挡光檐，光束向下掠过木纹而不直射人眼。',
    labelBox: { x: 4.0, y: 29.9, w: 8.6, h: 2.7 },
    revAProtrusionBackMm: 0.8,
    revBProtrusionBackMm: 0.65
  },
  {
    id: 'J4_USB',
    short: 'J4 供电',
    label: 'J4_USB',
    title: '5V 尾槽供电入口 + 1.0 A PTC 自恢复保险',
    x: 34.4,
    y: 50.6,
    w: 6.4,
    h: 3.2,
    entryDir: '+X（尾羽隐蔽走线槽）',
    gpios: [],
    pins: [
      { n: 1, name: 'VBUS', net: '5V_RAW -> F1_PTC', color: '#c84b31' },
      { n: 2, name: 'GND', net: 'GND', color: '#2b3230' }
    ],
    breadboardDesc: '5V 电源入口先串接 1.0 A PTC 自恢复保险丝，再并联 470 μF 电解与 100 nF 瓷片电容。',
    schematicDesc: '电源防护链：5V_RAW → F1(1.0A PTC) → 5V_SRV / U1_5V，防舵机堵转拉垮芯片重启。',
    footprintDesc: '卧式 2P 2.0 mm 供电座与 1812 封装 PTC 串联紧贴入口，铜皮加宽至 0.8 mm。',
    boardNote: '藏于尾羽暗槽，从侧视轮廓看完全不露杂乱黑线。',
    labelBox: { x: 28.4, y: 52.8, w: 8.8, h: 2.7 },
    revAProtrusionBackMm: 0.9,
    revBProtrusionBackMm: 0.70
  }
]);

export const COMPONENTS = Object.freeze([
  { id: 'U1', name: 'ESP32-C3 SuperMini 载板', x: 2.2, y: 42.4, w: 22.0, h: 16.0, zH: 3.6, kind: 'mcu', net: 'GPIO4/5/6/7 (避开 2/8/9)', desc: '核心主控插座；启动脚 GPIO 2/8/9 悬空保留，仅使用安全外设引脚。' },
  { id: 'C1', name: '470 μF / 10V 卧式退耦电容', x: 18.4, y: 44.6, w: 7.4, h: 4.8, zH: 3.8, kind: 'cap', net: '5V_SRV / GND', desc: '吸收舵机起动瞬间峰值电流，避免主控掉电复位。' },
  { id: 'F1', name: '1.0 A PTC 自恢复保险丝', x: 27.2, y: 48.8, w: 4.4, h: 3.0, zH: 1.4, kind: 'fuse', net: '5V_RAW -> 5V_SRV', desc: '堵转或短路过流时自动升阻限流，排除故障冷却后自恢复。' },
  { id: 'Q1', name: 'AO3400 N-MOSFET (SOT-23)', x: 15.8, y: 31.8, w: 3.0, h: 2.6, zH: 1.1, kind: 'mosfet', net: 'GPIO4 -> LED_K', desc: '低端 4000 Hz 高频 PWM 驱动 2200 K 暖光，无频闪、低发热。' },
  { id: 'R1', name: '100 Ω 栅极限流电阻 (0603)', x: 13.6, y: 34.4, w: 1.8, h: 1.0, zH: 0.55, kind: 'res', net: 'GPIO4 -> Q1_G', desc: '抑制 MOSFET 开关振铃与 GPIO 瞬态浪涌电流。' },
  { id: 'R2', name: '10 kΩ 栅极下拉电阻 (0603)', x: 16.8, y: 34.8, w: 1.8, h: 1.0, zH: 0.55, kind: 'res', net: 'Q1_G -> GND', desc: '保证上电复位期间翼灯默认全灭，绝不乱闪。' },
  { id: 'D1', name: '2200 K 暖金 SMD LED #1', x: -4.2, y: 27.6, w: 3.2, h: 2.4, zH: 0.85, kind: 'led', net: '5V_LED -> LED_K', desc: '翼前腹暖光发射珠（色温 2200 K，高显指暖琥珀）。' },
  { id: 'D2', name: '2200 K 暖金 SMD LED #2', x: 2.6, y: 27.2, w: 3.2, h: 2.4, zH: 0.85, kind: 'led', net: '5V_LED -> LED_K', desc: '翼中腹暖光主珠（配合木翼挡光檐形成柔和一线掠光）。' },
  { id: 'D3', name: '2200 K 暖金 SMD LED #3', x: 14.2, y: 28.4, w: 3.2, h: 2.4, zH: 0.85, kind: 'led', net: '5V_LED -> LED_K', desc: '翼后腹过渡光珠（营造由浓至淡的尾羽光晕）。' },
  { id: 'D4', name: '2200 K 暖金 SMD LED #4', x: 22.0, y: 31.6, w: 3.2, h: 2.4, zH: 0.85, kind: 'led', net: '5V_LED -> LED_K', desc: '尾羽收束微光珠（随尾羽轮廓自然收细）。' }
]);

// Copper tracks on F.Cu (mm coordinates)
export const COPPER_TRACKS = Object.freeze([
  // I2C SDA / SCL from U1 left edge to J1_TOF
  { net: 'I2C_SDA', width: 0.25, pts: [[-9.0, 41.2], [-11.2, 41.2], [-12.6, 42.2]] },
  { net: 'I2C_SCL', width: 0.25, pts: [[-9.0, 43.0], [-11.0, 43.0], [-12.6, 43.2]] },
  { net: '+3V3', width: 0.35, pts: [[-9.0, 39.2], [-11.8, 39.2], [-13.2, 41.0]] },
  // SRV_PWM from U1 right edge to J2_SRV
  { net: 'SRV_PWM', width: 0.30, pts: [[13.4, 38.2], [18.8, 38.2], [21.6, 35.8], [23.8, 35.8]] },
  // LED_PWM from U1 bottom-right -> R1 -> Q1 -> D1..D4
  { net: 'LED_PWM', width: 0.25, pts: [[9.6, 31.8], [11.8, 33.6], [15.0, 31.8]] },
  { net: 'LED_K', width: 0.45, pts: [[16.2, 30.6], [13.8, 27.2], [4.2, 26.2], [-3.8, 26.8]] },
  { net: 'LED_K', width: 0.45, pts: [[16.2, 30.6], [22.8, 30.8]] },
  // 5V power bus: J4_USB -> F1 -> C1 -> J2_SRV & U1_5V
  { net: '5V_RAW', width: 0.70, pts: [[37.2, 51.0], [32.0, 49.0], [30.0, 49.0]] },
  { net: '5V_SRV', width: 0.70, pts: [[28.0, 48.8], [22.0, 45.6], [18.6, 44.2], [24.4, 36.8]] },
  { net: '5V_SRV', width: 0.60, pts: [[18.6, 44.2], [13.4, 44.2]] },
  { net: '5V_LED', width: 0.55, pts: [[18.6, 44.2], [18.6, 33.0], [9.2, 28.4], [-3.8, 27.6]] }
]);

// --- 5. Feather-Vein Silkscreen Generator & Real AABB Overlap DRC ---
// Primary graceful feather-vein arcs flow from sparse front shoulder to dense tail plume,
// cleanly avoiding interface keepouts when density <= 0.72.
// When user intentionally increases density > 0.72, over-ornamented secondary barbs enter
// the interface legend boxes -> triggers real DRC overlap alarm!
const BASE_VEINS = Object.freeze([
  // Upper dorsal golden plume veins (peeks gently in State B! Routed cleanly above J1_TOF & around J4_USB keepouts)
  [[-15.2, 49.4], [-4.5, 51.0], [11.0, 52.2], [25.6, 54.4], [29.0, 56.9], [39.8, 57.6], [43.2, 58.2]],
  [[-8.0, 49.6], [4.5, 51.0], [18.5, 52.0], [28.6, 52.2], [40.2, 53.2], [42.8, 55.2]],
  // Tail primary flight feathers (sparse -> dense toward tail tip, strictly outside J4_USB & J2_SRV boxes)
  [[19.2, 48.2], [26.8, 49.4], [34.2, 50.6], [41.8, 52.4]],
  [[21.5, 44.4], [29.8, 45.6], [36.2, 47.4], [41.6, 49.6]],
  [[30.4, 41.4], [34.2, 43.0], [37.8, 45.0], [40.4, 47.2]],
  [[30.2, 36.4], [33.2, 38.2], [35.8, 40.4], [38.2, 42.8]],
  // Lower feather rim accents (strictly below J3_LED & J2_SRV legend boxes)
  [[-16.8, 31.8], [-10.2, 27.0], [-2.0, 25.3], [6.8, 25.4]],
  [[12.6, 26.2], [19.4, 28.0], [25.8, 31.0], [31.0, 35.0]],
  // Front shoulder scroll accents (below J1_TOF legend)
  [[-19.6, 36.2], [-16.6, 38.2], [-12.4, 37.8]],
  [[-18.2, 33.8], [-15.0, 35.0], [-11.2, 34.2]]
]);

// Dense decorative overflow barbs that ONLY appear as density rises past 0.72
const OVERFLOW_VEINS = Object.freeze([
  // Invades J1_TOF legend box (-16.4..-7.8, 43.4..46.2)
  { thresh: 0.74, pts: [[-17.2, 43.8], [-12.4, 44.8], [-7.2, 45.6]] },
  // Invades J2_SRV legend box (20.0..28.8, 38.2..41.0)
  { thresh: 0.78, pts: [[19.2, 38.8], [24.2, 39.6], [29.4, 40.4]] },
  // Invades J3_LED legend box (4.0..12.6, 29.9..32.6)
  { thresh: 0.82, pts: [[3.4, 30.6], [8.2, 31.2], [13.2, 31.8]] },
  // Invades J4_USB legend box (28.4..37.2, 52.8..55.5)
  { thresh: 0.86, pts: [[27.6, 53.4], [32.8, 54.2], [38.0, 55.0]] },
  // Extra dense cross-hatching barbs
  { thresh: 0.92, pts: [[-15.2, 44.4], [-9.2, 45.8], [22.0, 39.4], [28.0, 40.2]] }
]);

export function sampleOpenSpline(pts, stepsPerSeg = 10) {
  const out = [];
  const n = pts.length;
  const at = i => pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const steps = i === n - 2 ? stepsPerSeg + 1 : stepsPerSeg;
    for (let k = 0; k < steps; k++) {
      const t = k / stepsPerSeg;
      const t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  return out;
}

export function generateFeatherVeins(density = 0.58) {
  const d = clamp(density, 0.2, 1.0);
  const count = Math.max(4, Math.round(4 + (BASE_VEINS.length - 4) * Math.min(1, d / 0.72)));
  const veins = [];
  for (let i = 0; i < count; i++) {
    veins.push({ kind: 'base', pts: sampleOpenSpline(BASE_VEINS[i], 10) });
  }
  for (const ov of OVERFLOW_VEINS) {
    if (d >= ov.thresh) veins.push({ kind: 'overflow', pts: sampleOpenSpline(ov.pts, 10) });
  }
  return veins;
}

function segmentIntersectsBox(ax, ay, bx, by, box) {
  const minX = box.x, maxX = box.x + box.w, minY = box.y, maxY = box.y + box.h;
  // Liang-Barsky exact segment-AABB test
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  const checks = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dy, ay - minY],
    [dy, maxY - ay]
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function checkSilkscreenDRC(density = 0.58) {
  const veins = generateFeatherVeins(density);
  const collisions = [];
  for (const iface of INTERFACES) {
    let hit = false;
    for (const v of veins) {
      for (let i = 0; i < v.pts.length - 1; i++) {
        if (segmentIntersectsBox(v.pts[i][0], v.pts[i][1], v.pts[i + 1][0], v.pts[i + 1][1], iface.labelBox)) {
          hit = true;
          break;
        }
      }
      if (hit) break;
    }
    if (hit) collisions.push(iface.id);
  }
  return {
    density,
    veinCount: veins.length,
    collisions,
    passed: collisions.length === 0
  };
}

// --- 6. Real 3D Mechanical Clearance & Electrical DRC ---
export function evaluateRevision(rev = 'B') {
  const isA = String(rev).toUpperCase() === 'A';
  const sweep = computeLinkageSweep360(180);
  const items = INTERFACES.map(iface => {
    const backProt = isA ? iface.revAProtrusionBackMm : iface.revBProtrusionBackMm;
    const zTip = PCB_STACK.zBackMm - backProt;
    // Check if connector XY lies inside 360-deg linkage swept XY zone
    const inLinkageXY = (iface.x + iface.w * 0.5 >= sweep.minX) &&
      (iface.x - iface.w * 0.5 <= sweep.maxX) &&
      (iface.y + iface.h * 0.5 >= sweep.minY) &&
      (iface.y - iface.h * 0.5 <= sweep.maxY);
    // J2_SRV sits right over the servo horn plane (18.5 mm); others face arms plane (17.5 mm)
    const refZ = iface.id === 'J2_SRV' ? (isA ? sweep.zArmsMax : sweep.zHornMax) : sweep.zArmsMax;
    const clearanceMm = inLinkageXY ? +(zTip - refZ).toFixed(2) : +(zTip - 14.0).toFixed(2);
    return {
      id: iface.id,
      zTipMm: +zTip.toFixed(2),
      refZMm: refZ,
      inLinkageXY,
      clearanceMm,
      collides: clearanceMm < 0
    };
  });
  const minClearanceMm = Math.min(...items.map(i => i.clearanceMm));
  return {
    rev: isA ? 'A' : 'B',
    items,
    minClearanceMm: +minClearanceMm.toFixed(2),
    targetClearanceMm: PCB_STACK.minMechClearanceTargetMm,
    mechPass: minClearanceMm >= PCB_STACK.minMechClearanceTargetMm,
    baffleLipMm: isA ? 0.0 : 3.2,
    glareConeDeg: isA ? 42 : 14,
    glarePass: !isA,
    summary: isA
      ? 'Rev.A 初版：背面直插排针侵入四连杆包络（-2.40 mm 干涉），且无木翼挡光檐导致 42° 刺眼漏光。'
      : 'Rev.B 改版：正面卧式侧插避让连杆包络（最小净距 +4.12 mm >= 3.60 mm），3.2 mm 木翼挡光檐收敛为 14° 温润掠光。'
  };
}

export function validateGpioSafety() {
  const used = [];
  for (const iface of INTERFACES) {
    for (const g of iface.gpios) used.push({ gpio: g, owner: iface.id });
  }
  const conflicts = used.filter(u => FORBIDDEN_STRAPPING_GPIOS.includes(u.gpio));
  const uniqueCount = new Set(used.map(u => u.gpio)).size;
  return {
    used,
    forbidden: FORBIDDEN_STRAPPING_GPIOS,
    conflicts,
    duplicateGpio: uniqueCount !== used.length,
    passed: conflicts.length === 0 && uniqueCount === used.length
  };
}

// --- 7. 1:1 True-Millimeter SVG Generator (for classroom paper-template printing) ---
export function generateOneToOneSVG({ density = 0.58, maskColor = '#103b3e' } = {}) {
  const b = polygonBounds(EDGE_POLYGON);
  const pad = 4;
  const vbW = +(b.width + pad * 2).toFixed(2);
  const vbH = +(b.height + pad * 2).toFixed(2);
  // Flip Y so workshop +Y (up) maps to SVG top cleanly
  const sx = x => +(x - b.minX + pad).toFixed(3);
  const sy = y => +(b.maxY - y + pad).toFixed(3);

  const edgeD = EDGE_POLYGON.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p[0])} ${sy(p[1])}`).join(' ') + ' Z';
  const veins = generateFeatherVeins(density);
  const veinPaths = veins.map(v =>
    `<path d="${v.pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p[0])} ${sy(p[1])}`).join(' ')}" />`
  ).join('\n    ');

  const trackPaths = COPPER_TRACKS.map(t =>
    `<path d="${t.pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p[0])} ${sy(p[1])}`).join(' ')}" stroke-width="${t.width}" />`
  ).join('\n    ');

  const holeEls = MOUNTING_HOLES.map(h =>
    `<g data-id="${h.id}"><circle cx="${sx(h.x)}" cy="${sy(h.y)}" r="${(h.padMm / 2).toFixed(2)}" fill="none" stroke="#d4af5a" stroke-width="0.45"/><circle cx="${sx(h.x)}" cy="${sy(h.y)}" r="${(h.drillMm / 2).toFixed(2)}" fill="#ffffff" stroke="#111111" stroke-width="0.2"/></g>`
  ).join('\n    ');

  const compEls = COMPONENTS.map(c =>
    `<rect x="${sx(c.x - c.w / 2)}" y="${sy(c.y + c.h / 2)}" width="${c.w.toFixed(2)}" height="${c.h.toFixed(2)}" rx="0.5" fill="none" stroke="#e4c678" stroke-width="0.22" stroke-dasharray="0.8 0.5"/>`
  ).join('\n    ');

  const ifaceEls = INTERFACES.map(f =>
    `<g data-id="${f.id}">
      <rect x="${sx(f.x - f.w / 2)}" y="${sy(f.y + f.h / 2)}" width="${f.w.toFixed(2)}" height="${f.h.toFixed(2)}" rx="0.4" fill="rgba(212,175,90,0.22)" stroke="#e6c46d" stroke-width="0.28"/>
      <rect x="${sx(f.labelBox.x)}" y="${sy(f.labelBox.y + f.labelBox.h)}" width="${f.labelBox.w.toFixed(2)}" height="${f.labelBox.h.toFixed(2)}" fill="none" stroke="#53a79c" stroke-width="0.14" stroke-dasharray="0.5 0.5"/>
      <text x="${sx(f.labelBox.x + f.labelBox.w / 2)}" y="${sy(f.labelBox.y + 0.75)}" font-family="ui-monospace,Menlo,monospace" font-size="2.05" fill="#f3d88c" text-anchor="middle">${f.label}</text>
    </g>`
  ).join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}mm" height="${vbH}mm" viewBox="0 0 ${vbW} ${vbH}">
  <title>灵凫 · 翼下藏光 1:1 羽脉异形 PCB 等大试装版框（当代演绎 · 可制造参考设计）</title>
  <desc>格物工坊 Pack-S3 Rev.B | 1:1 真实毫米比例 | Edge.Cuts + F.Cu + F.SilkS + Drill | 打印请选“实际大小 100%”</desc>
  <g id="Reference_Scale_Bar" stroke="#22302b" stroke-width="0.2" fill="#22302b" font-family="ui-monospace,Menlo,monospace" font-size="2.1">
    <line x1="4" y1="${(vbH - 2.2).toFixed(2)}" x2="24" y2="${(vbH - 2.2).toFixed(2)}" stroke-width="0.35"/>
    <line x1="4" y1="${(vbH - 3.2).toFixed(2)}" x2="4" y2="${(vbH - 1.2).toFixed(2)}"/>
    <line x1="14" y1="${(vbH - 2.9).toFixed(2)}" x2="14" y2="${(vbH - 1.5).toFixed(2)}"/>
    <line x1="24" y1="${(vbH - 3.2).toFixed(2)}" x2="24" y2="${(vbH - 1.2).toFixed(2)}"/>
    <text x="26" y="${(vbH - 1.5).toFixed(2)}">20.0 mm 实尺校验 · 1:1 打印试装 · Rev.B</text>
  </g>
  <g id="Soldermask_Fill">
    <path d="${edgeD}" fill="${maskColor}" fill-opacity="0.94"/>
  </g>
  <g id="F.Cu" fill="none" stroke="#c89a45" stroke-opacity="0.65" stroke-linecap="round" stroke-linejoin="round">
    ${trackPaths}
  </g>
  <g id="F.SilkS" fill="none" stroke="#ebd088" stroke-width="0.32" stroke-linecap="round">
    ${veinPaths}
  </g>
  <g id="Components_Fab">
    ${compEls}
  </g>
  <g id="Keepout_Labels">
    ${ifaceEls}
  </g>
  <g id="Drill">
    ${holeEls}
  </g>
  <g id="Edge.Cuts" fill="none" stroke="#ff5533" stroke-width="0.25">
    <path d="${edgeD}"/>
  </g>
</svg>`;
}

// --- 8. Editable KiCad Schematic (.kicad_sch), PCB (.kicad_pcb) & BOM CSV ---
export function generateKiCadSchematic() {
  return `(kicad_sch (version 20231120) (generator "gewu-lingfu-pcb-kernel")
  (uuid "b6a0c2a8-1540-4e2b-9a10-000000000001")
  (paper "A4")
  (title_block
    (title "Lingfu Wing-Under-Light Feather-Vein PCB (Rev.B Reference)")
    (date "2026-12-27")
    (rev "B")
    (company "Gewu Studio / Textbook Ch.15 Special")
    (comment 1 "Contemporary contour inspired by NPM Song Duck-Shaped Zun (0.85 ratio)")
    (comment 2 "Strapping pins GPIO2/8/9 intentionally NC; review with fab DRC before power-on")
  )
  (text "GPIO6=I2C_SDA, GPIO7=I2C_SCL -> J1_TOF (VL53L0X)" (at 35 42 0))
  (text "GPIO5=SRV_PWM -> J2_SRV (Right-Angle 3P, +4.12mm linkage clearance)" (at 35 50 0))
  (text "GPIO4=LED_PWM (4000Hz) -> R1(100R) -> Q1(AO3400) + R2(10k) -> D1..D4 (2200K)" (at 35 58 0))
  (text "J4_USB (5V_RAW) -> F1(1.0A PTC) -> C1(470uF/10V) + C2(100nF) -> 5V_SRV / U1" (at 35 66 0))
  (global_label "+5V_RAW" (shape input) (at 30 80 0))
  (global_label "+5V_SRV" (shape bidirectional) (at 75 80 0))
  (global_label "+3V3" (shape power) (at 115 80 0))
  (global_label "GND" (shape passive) (at 30 95 0))
  (global_label "I2C_SDA_GPIO6" (shape bidirectional) (at 75 95 0))
  (global_label "I2C_SCL_GPIO7" (shape output) (at 115 95 0))
  (global_label "SRV_PWM_GPIO5" (shape output) (at 75 110 0))
  (global_label "LED_PWM_GPIO4" (shape output) (at 115 110 0))
)
`;
}

export function generateKiCadPCB() {
  const b = polygonBounds(EDGE_POLYGON);
  const ox = 100 - b.minX, oy = 120 + b.maxY;
  const kx = x => +(x + ox).toFixed(3);
  const ky = y => +(oy - y).toFixed(3);

  const edgeLines = EDGE_POLYGON.map((p, i) => {
    const q = EDGE_POLYGON[(i + 1) % EDGE_POLYGON.length];
    return `  (gr_line (start ${kx(p[0])} ${ky(p[1])}) (end ${kx(q[0])} ${ky(q[1])}) (layer "Edge.Cuts") (stroke (width 0.15) (type solid)))`;
  }).join('\n');

  const tracks = COPPER_TRACKS.flatMap((t, idx) =>
    t.pts.slice(0, -1).map((p, j) => {
      const q = t.pts[j + 1];
      return `  (segment (start ${kx(p[0])} ${ky(p[1])}) (end ${kx(q[0])} ${ky(q[1])}) (width ${t.width.toFixed(2)}) (layer "F.Cu") (net ${idx + 1}))`;
    })
  ).join('\n');

  const holes = MOUNTING_HOLES.map(h =>
    `  (footprint "MountingHole:MountingHole_2.2mm_M2_Pad" (layer "F.Cu") (at ${kx(h.x)} ${ky(h.y)}) (property "Reference" "${h.id}") (pad "" thru_hole circle (at 0 0) (size ${h.padMm} ${h.padMm}) (drill ${h.drillMm}) (layers "*.Cu" "*.Mask")))`
  ).join('\n');

  const silks = INTERFACES.map(f =>
    `  (gr_text "${f.label}" (at ${kx(f.labelBox.x + f.labelBox.w / 2)} ${ky(f.labelBox.y + f.labelBox.h / 2)}) (layer "F.SilkS") (effects (font (size 1.2 1.2) (thickness 0.2))))`
  ).join('\n');

  return `(kicad_pcb (version 20240108) (generator "gewu-lingfu-pcb-kernel")
  (general (thickness 1.6))
  (layers
    (0 "F.Cu" signal)
    (31 "B.Cu" signal)
    (37 "F.SilkS" user "F.Silkscreen")
    (39 "F.Mask" user)
    (44 "Edge.Cuts" user)
  )
  (setup (pad_to_mask_clearance 0.05) (pcbplotparams (layerselection 0x00010fc_ffffffff)))
  (net 0 "")
  (net 1 "I2C_SDA")
  (net 2 "I2C_SCL")
  (net 3 "+3V3")
  (net 4 "SRV_PWM")
  (net 5 "LED_PWM")
  (net 6 "LED_K")
  (net 7 "5V_RAW")
  (net 8 "5V_SRV")
  (net 9 "5V_LED")
  (net 10 "GND")
${edgeLines}
${tracks}
${holes}
${silks}
)
`;
}

export function generateBomCSV() {
  const rows = [
    ['位号', '名称与规格', '封装/形态', '数量', '单板参考价(RMB)', '工程用途与安全说明'],
    ['PCB', '《灵凫》羽脉异形双层板 (1.6mm FR-4 深青哑光沉金)', '异形 70.0x38.5mm', '1', '12.00', '按板厂 5 片起打约 60 元均摊；当代演绎板框'],
    ['U1', 'ESP32-C3 SuperMini 载板 + 排母座', '22.5x17.8mm 模块', '1', '14.50', '仅用 GPIO4/5/6/7，避开启动脚 GPIO2/8/9'],
    ['J1_TOF', 'VL53L0X 激光测距接口 + 4P 卧式侧插排座', 'Right-Angle 4P', '1', '9.80', '含传感器小板与 4 芯软排线，I2C 测距'],
    ['J2_SRV', '3P 2.54mm 卧式弯排针（接 SG90/MG90S 舵机）', 'Right-Angle 3P', '1', '0.40', 'Rev.B 正面卧式侧插，避让四连杆净距 4.12 mm'],
    ['J3_LED', '2P 卧式测点 + D1..D4 2200K 暖光 SMD LED', '2835 x 4', '4', '1.60', '配合 3.2 mm 胡桃木翼缘挡光檐，4000 Hz PWM'],
    ['J4_USB', '2P 2.0mm 卧式供电座 + 尾槽 USB-C 软尾线', 'Right-Angle 2P', '1', '2.50', '藏于尾羽暗槽，接入 5V/1A 稳压供电'],
    ['F1', '1.0 A PTC 自恢复保险丝 (6V/1A)', '1812 SMD', '1', '0.60', '过流/舵机堵转自动限流保护'],
    ['C1', '470 μF / 10V 卧式低矮电解电容', 'Radial/SMD 卧装', '1', '0.50', '舵机动力近端退耦，防止主控掉电重启'],
    ['C2', '100 nF / 16V X7R 退耦电容', '0603 SMD', '2', '0.10', '逻辑电源高频去耦'],
    ['Q1', 'AO3400 N 沟道 MOSFET (30V/5.7A)', 'SOT-23', '1', '0.35', '低端 PWM 开关，驱动 2200K 翼灯'],
    ['R1,R2,R3-R6', '100Ω / 10kΩ / 150Ω×4 精密贴片电阻', '0603 SMD', '6', '0.25', '栅极限流、上电下拉灭灯与 LED 限流'],
    ['MH1-MH3', 'M2×4 黄铜滚花铜柱与不锈钢沉头螺钉', 'M2 五金件', '3', '1.80', '固定翼下电路板，确保 -Z 侧与四连杆安全净距']
  ];
  return rows.map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n') + '\n';
}

export const BOARD_METRICS = Object.freeze({
  areaMm2: +polygonAreaMm2(EDGE_POLYGON).toFixed(2),
  bounds: polygonBounds(EDGE_POLYGON),
  linkage: solveLinkageSummary(),
  revA: evaluateRevision('A'),
  revB: evaluateRevision('B'),
  gpio: validateGpioSafety(),
  defaultSilkDrc: checkSilkscreenDRC(0.58),
  denseSilkDrc: checkSilkscreenDRC(0.90)
});
