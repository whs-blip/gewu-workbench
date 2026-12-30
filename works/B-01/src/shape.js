// B-01 的共享尺寸、剖面与开口。单位米，右手坐标，Y 向上。
// 这些数值同时被程序化替代网格、溶解态叠加层，以及解释页的几何示意读取。

export const VASE_CENTER = Object.freeze([-0.170, -0.015]);
export const VASE_RIDGES = Object.freeze([
  [0.2285, 0.0012], [0.2792, 0.0014], [0.2912, 0.0015], [0.3032, 0.0015], [0.3152, 0.0014],
]);
export const VASE_OUTER_CTRL = Object.freeze([
  [0.0500, 0.0100], [0.0515, 0.0125], [0.0505, 0.0205], [0.0493, 0.0300], [0.0502, 0.0410],
  [0.0540, 0.0550], [0.0610, 0.0710], [0.0700, 0.0900], [0.0780, 0.1120], [0.0835, 0.1340],
  [0.0865, 0.1560], [0.0870, 0.1720], [0.0850, 0.1900], [0.0800, 0.2070], [0.0720, 0.2220],
  [0.0620, 0.2350], [0.0520, 0.2460], [0.0430, 0.2560], [0.0350, 0.2670], [0.0290, 0.2790],
  [0.0248, 0.2910], [0.0228, 0.3040], [0.0226, 0.3160], [0.0248, 0.3260], [0.0292, 0.3350],
  [0.0345, 0.3420], [0.0388, 0.3470], [0.0398, 0.3482],
]);
export const VASE_INNER_CTRL = Object.freeze([
  [0.0380, 0.3487], [0.0364, 0.3480], [0.0332, 0.3450], [0.0285, 0.3370], [0.0250, 0.3230],
  [0.0218, 0.3070], [0.0224, 0.2940], [0.0255, 0.2810], [0.0320, 0.2680], [0.0410, 0.2570],
  [0.0520, 0.2470], [0.0610, 0.2370], [0.0300, 0.2260], [0.0008, 0.2220],
]);
export const VASE_FOOT_CTRL = Object.freeze([
  [0.0398, 0.0000], [0.0550, 0.0000], [0.0566, 0.0012], [0.0570, 0.0056], [0.0558, 0.0104],
  [0.0540, 0.0118], [0.0470, 0.0120], [0.0420, 0.0116], [0.0402, 0.0082], [0.0398, 0.0032],
]);
export const TABLE_CTRL = Object.freeze([
  [0.535, -0.090], [0.548, -0.088], [0.557, -0.074], [0.560, -0.052], [0.560, -0.018],
  [0.558, -0.006], [0.551, 0.000], [0.540, 0.000],
]);
export const WATCH_CTRL = Object.freeze([
  [0.072, 0.0000], [0.075, 0.0028], [0.071, 0.0052], [0.060, 0.0057], [0.0008, 0.0050],
]);

// 光具座：Blender 的 Y 深度在 glTF 中变成 -Z，所以“台后”为 z=-0.04。
export const BENCH = Object.freeze({
  z: -0.040, deckTop: 0.062, beamY: 0.115,
  xMin: -0.057, xMax: 0.357, deckWidth: 0.112,
  lampX: -0.020, polarizerX: 0.035, analyzerX: 0.280, detectorX: 0.325,
});
export const STAGE_X = Object.freeze([0.105, 0.205]);
export const STAGE_TOP = 0.074;
export const SOURCE_POS = Object.freeze([0.010, 0.115, -0.040]);
export const TARTRATE_CENTER = Object.freeze([0.155, 0.155]);
export const TARTRATE_BASE = 0.0088;

// 与 build_assets.py 相同的晶簇排列（局部坐标，Y 向上）。负号用于镜像对映体。
export const QUARTZ_SEEDS = Object.freeze([
  [0.000, 0.000, 3, 0, 0.128, 0.0150, 8],
  [0.018, 0.006, 17, 18, 0.094, 0.0120, 31],
  [-0.019, 0.010, 15, 112, 0.086, 0.0112, 57],
  [-0.007, -0.018, 22, 248, 0.076, 0.0100, 12],
  [0.021, -0.015, 25, 308, 0.066, 0.0096, 75],
  [-0.027, -0.007, 28, 192, 0.055, 0.0085, 44],
  [0.004, 0.022, 30, 72, 0.058, 0.0088, 23],
  [0.031, 0.008, 34, 352, 0.047, 0.0078, 61],
  [-0.012, 0.027, 18, 132, 0.070, 0.0090, 37],
  [0.009, -0.030, 36, 285, 0.039, 0.0070, 16],
  [-0.033, 0.019, 34, 160, 0.045, 0.0072, 68],
]);
export const TARTRATE_SEEDS = Object.freeze([
  [0.000, 0.000, 38, 24, 0.046, 0.011, 18],
  [0.022, -0.008, 62, 132, 0.035, 0.009, 52],
  [-0.018, 0.014, 55, 256, 0.039, 0.010, 77],
  [0.005, 0.026, 70, 310, 0.030, 0.008, 31],
  [-0.026, -0.016, 72, 198, 0.028, 0.0075, 64],
  [0.030, 0.020, 48, 64, 0.032, 0.008, 9],
  [-0.004, -0.028, 76, 278, 0.025, 0.007, 43],
]);

export function catmullProfile(points, steps = 4) {
  const pts = points.map((p) => [p[0], p[1]]);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let j = 0; j < steps; j++) {
      const t = j / steps, t2 = t * t, t3 = t2 * t;
      const r = 0.5 * (2 * p1[0] + (p2[0] - p0[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
        + (3 * p1[0] - p0[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * (2 * p1[1] + (p2[1] - p0[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
        + (3 * p1[1] - p0[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([Math.max(0, r), y]);
    }
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

function withRidges(outer) {
  return outer.map(([r0, y]) => {
    let r = r0;
    for (const [yc, amp] of VASE_RIDGES) r += amp * Math.exp(-(((y - yc) / 0.00125) ** 2));
    return [r, y];
  });
}

const outerRidged = withRidges(catmullProfile(VASE_OUTER_CTRL, 4));
const innerSmooth = catmullProfile(VASE_INNER_CTRL, 4);
export const VASE_OUTER = Object.freeze(outerRidged.map((p) => Object.freeze(p)));
export const VASE_PROFILE = Object.freeze([...outerRidged, ...innerSmooth.slice(1)].map((p) => Object.freeze(p)));
export const VASE_FOOT_PROFILE = Object.freeze(catmullProfile(VASE_FOOT_CTRL, 3).map((p) => Object.freeze(p)));
export const TABLE_PROFILE = Object.freeze(catmullProfile(TABLE_CTRL, 4).map((p) => Object.freeze(p)));
export const WATCH_PROFILE = Object.freeze(catmullProfile(WATCH_CTRL, 3).map((p) => Object.freeze(p)));

/** 外壁剖面按弧长参数化：u 是方位，v 从圈足到口沿 0..1。 */
const outerArc = (() => {
  const cumulative = [0];
  for (let i = 1; i < VASE_OUTER.length; i++) {
    const a = VASE_OUTER[i - 1], b = VASE_OUTER[i];
    cumulative.push(cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  return cumulative;
})();

export function vaseOuterAt(v) {
  const target = Math.max(0, Math.min(1, v)) * outerArc[outerArc.length - 1];
  let lo = 0, hi = outerArc.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (outerArc[mid] <= target) lo = mid; else hi = mid;
  }
  const span = outerArc[hi] - outerArc[lo] || 1;
  const f = (target - outerArc[lo]) / span;
  return [VASE_OUTER[lo][0] + (VASE_OUTER[hi][0] - VASE_OUTER[lo][0]) * f,
    VASE_OUTER[lo][1] + (VASE_OUTER[hi][1] - VASE_OUTER[lo][1]) * f];
}

export function vaseSurfacePoint(u, v, offset = 0.0018) {
  const [r0, y] = vaseOuterAt(v);
  const a = 2 * Math.PI * u;
  const r = r0 + offset;
  return [VASE_CENTER[0] + Math.cos(a) * r, y, VASE_CENTER[1] + Math.sin(a) * r];
}

export function vaseNormalAt(u, v) {
  const du = 0.0015;
  const [rA, yA] = vaseOuterAt(v - du), [rB, yB] = vaseOuterAt(v + du);
  const drdy = (rB - rA) / Math.max(1e-9, yB - yA);
  const a = 2 * Math.PI * u;
  const len = Math.hypot(1, drdy);
  return [Math.cos(a) / len, -drdy / len, Math.sin(a) / len];
}

/** 确定性伪随机数，用于 JS 程序化替代几何与声景的固定种子。 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
