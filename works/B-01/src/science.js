// B-01 · 可独立在 Node 中复算的现代科学方程。
// 所有光度、比色与旋光公式都按现行标准实现；古典哲学只在文本层作观照。

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** sRGB 电光转移的逆函数（IEC 61966-2-1）。 */
export function srgbToLinear(v) {
  const x = clamp(v, 0, 1);
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}

export function linearToSrgb(x) {
  const v = clamp(x, 0, 1);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

/** WCAG 2.2 相对亮度 Y，输入为 0..255 的 sRGB 字节或 0..1 sRGB。 */
export function relativeLuminance(r, g, b, unit = 255) {
  const k = unit === 255 ? 1 / 255 : 1;
  return 0.2126 * srgbToLinear(r * k) + 0.7152 * srgbToLinear(g * k) + 0.0722 * srgbToLinear(b * k);
}

/** WCAG 2.2 对比度 (L1+0.05)/(L2+0.05)，L 为相对亮度 Y。 */
export function wcagContrast(yA, yB) {
  const hi = Math.max(yA, yB), lo = Math.min(yA, yB);
  return (hi + 0.05) / (lo + 0.05);
}

/** CIELAB L*，使用 CIE 1976 的标准分段式；Y 为相对亮度（D65 白点归一为 1）。 */
export function labLstar(Y) {
  const y = clamp(Y, 0, 1);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
}

/** 知觉明度差 ΔL*（与 WCAG 的相对亮度对比度不是同一个量）。 */
export function deltaLstar(Yhi, Ylo) {
  return Math.abs(labLstar(Yhi) - labLstar(Ylo));
}

/**
 * CIE 1931 2° 比色函数的解析近似（Wyman, Sloan & Shirley 2013），
 * 对普朗克黑体谱积分后转线性 sRGB，归一化峰值。用于 2400 K 光源。
 * 说明：这是解析近似下的黑体“色度”，不是仪器分光实测。
 */
export function planckianRGB(kelvin) {
  const T = clamp(kelvin, 800, 20000);
  const h = 6.62607015e-34, c = 2.99792458e8, kB = 1.380649e-23;
  const lobe = (l, mu, s1, s2) => {
    const t = (l - mu) / (l < mu ? s1 : s2);
    return Math.exp(-0.5 * t * t);
  };
  let X = 0, Y = 0, Z = 0;
  for (let l = 380; l <= 780; l += 1) {
    const lm = l * 1e-9;
    const B = (2 * h * c * c) / lm ** 5 / (Math.exp((h * c) / (lm * kB * T)) - 1);
    const xbar = 1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2);
    const ybar = 0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1);
    const zbar = 1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8);
    X += B * xbar; Y += B * ybar; Z += B * zbar;
  }
  // CIE XYZ（D65 白点）→ 线性 sRGB（IEC 61966-2-1 矩阵）。
  let r = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  let g = -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z;
  let b = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  r = Math.max(0, r); g = Math.max(0, g); b = Math.max(0, b);
  const peak = Math.max(r, g, b) || 1;
  r /= peak; g /= peak; b /= peak;
  return {
    kelvin: T, linear: [r, g, b],
    srgb: [linearToSrgb(r), linearToSrgb(g), linearToSrgb(b)],
    hex: '#' + [r, g, b].map((v) => Math.round(linearToSrgb(v) * 255).toString(16).padStart(2, '0')).join(''),
  };
}

/**
 * L-(+)-酒石酸比旋度：EU 食品添加剂规格（20% w/v 水溶液）为 [α]_D^20 = +11.5°～+13.5°，
 * 本课取 +12.0° 作代表值。比旋度的单位为 deg·mL·dm⁻¹·g⁻¹；
 * 它描述的是单位路径长度与单位浓度下的旋光能力，不是任意样品的直接读数。
 */
export const TARTRATE_SPECIFIC_ROTATION = 12.0;
export const TARTRATE_ASSAY = Object.freeze({pathDm: 1.0, concentrationGPerMl: 0.20});

export function tartrateRotation(ee, pathDm = TARTRATE_ASSAY.pathDm, concentration = TARTRATE_ASSAY.concentrationGPerMl) {
  return opticalRotation(TARTRATE_SPECIFIC_ROTATION, pathDm, concentration, ee);
}

/**
 * 平面偏振光的旋光角 α = [α]_D · l · c · ee。
 * 对色氨酸等纯液体/晶体，具体数值应由样品路径与浓度决定；本页面
 * 用 l=1 dm、c=1 g/mL 的归一化条件展示对映体过量 ee 的线性关系。
 */
export function opticalRotation(specific, pathDm, concentrationGPerMl, ee = 1) {
  return specific * pathDm * concentrationGPerMl * clamp(ee, -1, 1);
}

/** 对映体过量 ee = (n_+ - n_-)/(n_+ + n_-)。 */
export function enantiomericExcess(plus, minus) {
  const total = plus + minus;
  if (total <= 0) return 0;
  return clamp((plus - minus) / total, -1, 1);
}

/**
 * 薄膜/釉层的双轴热失配应力近似（冷却时取 ΔT>0 表示温差幅值）：
 * σ = E · Δα · ΔT / (1 - ν)。它是量级模型，不是汝窑具体釉料的实测。
 */
export function thermalMismatchStress({ modulusGPa, poisson, deltaAlphaPerK, deltaTK }) {
  const E = modulusGPa * 1e9, da = deltaAlphaPerK * 1e-6, dT = Math.abs(deltaTK);
  return E * da * dT / (1 - poisson);
}

/** 折射：返回折射角、非偏振 Fresnel 反射率和反射/折射方向（单位向量）。 */
export function fresnelAndRefraction(n1, n2, incident, normal) {
  const len = (v) => Math.hypot(v[0], v[1], v[2]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const I = norm(incident), N = norm(normal);
  let cosI = -dot(I, N);
  let Nn = N;
  if (cosI < 0) { cosI = -cosI; Nn = [-N[0], -N[1], -N[2]]; }
  cosI = clamp(cosI, -1, 1);
  const sinI = Math.sqrt(Math.max(0, 1 - cosI * cosI));
  const eta = n1 / n2;
  const sinT = eta * sinI;
  if (sinT > 1) {
    const R = 1;
    return { thetaI: Math.acos(cosI), thetaT: NaN, R, TIR: true, reflected: null, refracted: null };
  }
  const cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));
  const thetaI = Math.acos(cosI), thetaT = Math.acos(cosT);
  const rs = ((n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT)) ** 2;
  const rp = ((n2 * cosI - n1 * cosT) / (n2 * cosI + n1 * cosT)) ** 2;
  const R = (rs + rp) / 2;
  const reflected = norm([I[0] - 2 * dot(I, Nn) * Nn[0], I[1] - 2 * dot(I, Nn) * Nn[1], I[2] - 2 * dot(I, Nn) * Nn[2]]);
  const refracted = norm([n1 * I[0] / n2 + (n1 / n2 * cosI - cosT) * Nn[0],
    n1 * I[1] / n2 + (n1 / n2 * cosI - cosT) * Nn[1],
    n1 * I[2] / n2 + (n1 / n2 * cosI - cosT) * Nn[2]]);
  return { thetaI, thetaT, R, TIR: false, reflected, refracted };
}

/** 单位换算。 */
export const DEG = Math.PI / 180;
export const MPA = 1e-6;
