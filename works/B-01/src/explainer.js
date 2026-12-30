// B-01 原理实验页：旋光、热失配应力、WCAG 相对亮度 / CIELAB 与实时读数。
import {BRAND_NAME} from '../../../portal/brand.js';
import {
  TARTRATE_SPECIFIC_ROTATION, opticalRotation, thermalMismatchStress, wcagContrast,
  linearToSrgb, deltaLstar, clamp,
} from './science.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
for (const el of $$('[data-brand]')) el.textContent = BRAND_NAME;

const C = {
  bg: '#081413', panel: '#0c1a18', panel2: '#0f211e', grid: '#1b3632', axis: '#517069',
  text: '#e3ede8', muted: '#90a6a0', faint: '#243f3a', celadon: '#9bd7c8', celadonDim: '#3d7f73',
  brass: '#e0b97f', brassDim: '#7e643c', coral: '#e78d75', white: '#f4efe4',
};
const FS = '500 20px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';
const FM = '500 19px ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace';
const FMS = '400 16px ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace';
const FHEAD = '600 24px ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace';

const fmt = (v, n = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(n);
const roundRect = (g, x, y, w, h, r) => {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
};

function fit(canvas, aspect) {
  if (!canvas) return null;
  canvas.style.aspectRatio = String(aspect);
  const cssW = canvas.clientWidth;
  if (!cssW) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bw = Math.round(cssW * dpr), bh = Math.round(cssW / aspect * dpr);
  if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
  const g = canvas.getContext('2d');
  const scale = bw / 1000;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, 1000, 1000 / aspect);
  return {g, W: 1000, H: 1000 / aspect};
}

function panelBase(g, w, h, title, subtitle = '') {
  g.fillStyle = C.bg; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, 'rgba(60,120,108,.10)'); grd.addColorStop(.5, 'rgba(0,0,0,0)');
  grd.addColorStop(1, 'rgba(224,185,127,.055)'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.fillStyle = C.text; g.font = FHEAD; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillText(title, 34, 46);
  if (subtitle) { g.fillStyle = C.muted; g.font = FMS; g.fillText(subtitle, 34, 76); }
}

function niceStep(x) {
  if (!(x > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const n = x / p;
  return (n < 1.5 ? 1 : n < 3.2 ? 2 : n < 7 ? 5 : 10) * p;
}

// ──────────────────────────────────────────────────────────────
// 1　旋光：光路与检偏截面
// ──────────────────────────────────────────────────────────────
const pol = {ee: .35, path: 1.0, conc: .20, step: .25};

function drawPolarimeter() {
  const fitData = fit($('#pol-canvas'), 2.35); if (!fitData) return;
  const {g, W, H} = fitData;
  panelBase(g, W, H, '偏振光路 · 钠 D 线 589.3 nm', 'L-(+)-酒石酸 / 20% w/v / 侧视与检偏截面示意');
  const beamY = H * .56;
  // 光轴
  g.strokeStyle = 'rgba(224,185,127,.20)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(40, beamY); g.lineTo(620, beamY); g.stroke();
  // 光源
  let rg = g.createRadialGradient(88, beamY, 2, 88, beamY, 78);
  rg.addColorStop(0, 'rgba(255,224,173,.95)'); rg.addColorStop(.18, 'rgba(255,165,84,.42)');
  rg.addColorStop(.56, 'rgba(255,128,48,.10)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, beamY - 90, 200, 180);
  g.strokeStyle = C.brass; g.lineWidth = 2; g.beginPath(); g.arc(88, beamY, 28, 0, Math.PI * 2); g.stroke();
  g.fillStyle = C.brass; g.font = FM; g.textAlign = 'center'; g.fillText('光源', 88, beamY + 64);
  // 光束
  const beam = g.createLinearGradient(116, 0, 600, 0);
  beam.addColorStop(0, 'rgba(255,215,158,.85)'); beam.addColorStop(.4, 'rgba(255,232,197,.70)');
  beam.addColorStop(1, 'rgba(155,215,200,.66)');
  g.strokeStyle = beam; g.lineWidth = 2.2; g.beginPath(); g.moveTo(118, beamY); g.lineTo(612, beamY); g.stroke();
  // 起偏器
  g.fillStyle = 'rgba(155,215,200,.14)'; g.strokeStyle = C.celadon; g.lineWidth = 1.3;
  roundRect(g, 228, beamY - 92, 16, 184, 7); g.fill(); g.stroke();
  g.strokeStyle = C.celadon; g.lineWidth = 2.2; g.beginPath(); g.moveTo(236, beamY - 76); g.lineTo(236, beamY + 76); g.stroke();
  g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'center'; g.fillText('起偏 0°', 236, beamY - 108);
  // 样品池与晶体
  g.fillStyle = 'rgba(91,169,151,.10)'; g.strokeStyle = 'rgba(155,215,200,.5)'; g.lineWidth = 1.5;
  roundRect(g, 322, beamY - 106, 206, 212, 14); g.fill(); g.stroke();
  const shard = (pts, alpha = .22) => {
    g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath();
    g.fillStyle = `rgba(190,235,224,${alpha})`; g.fill(); g.strokeStyle = 'rgba(216,250,240,.75)'; g.lineWidth = 1.4; g.stroke();
  };
  shard([374, beamY + 12, 401, beamY - 54, 421, beamY - 12, 399, beamY + 44]);
  shard([425, beamY + 32, 451, beamY - 40, 476, beamY - 2, 447, beamY + 62], .18);
  shard([470, beamY + 16, 493, beamY - 50, 515, beamY - 6, 490, beamY + 42], .16);
  g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'center'; g.fillText('L-(+)-酒石酸', 425, beamY - 126);
  g.fillStyle = 'rgba(144,166,160,.72)'; g.fillText('20% w/v 水溶液', 425, beamY + 138);
  // 探测器
  g.strokeStyle = C.brass; g.lineWidth = 2; g.beginPath(); g.arc(590, beamY, 21, 0, Math.PI * 2); g.stroke();
  g.fillStyle = C.brass; g.beginPath(); g.arc(590, beamY, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'center'; g.fillText('探测器', 590, beamY + 60);

  // 检偏截面盘
  const cx = 812, cy = beamY, R = Math.min(125, H * .27);
  g.strokeStyle = 'rgba(224,185,127,.25)'; g.lineWidth = 1; g.setLineDash([4, 6]);
  g.beginPath(); g.moveTo(548, beamY); g.lineTo(cx - R - 14, beamY); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(8,22,20,.88)'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(224,185,127,.65)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = C.faint; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R * .74, 0, Math.PI * 2); g.stroke();
  for (let a = -15; a <= 15; a++) {
    const ang = a * Math.PI / 180, long = a % 5 === 0, r1 = R - (long ? 20 : 11), r2 = R - 2;
    g.strokeStyle = long ? 'rgba(224,185,127,.8)' : 'rgba(224,185,127,.36)'; g.lineWidth = long ? 1.8 : 1;
    g.beginPath(); g.moveTo(cx + Math.sin(ang) * r1, cy - Math.cos(ang) * r1);
    g.lineTo(cx + Math.sin(ang) * r2, cy - Math.cos(ang) * r2); g.stroke();
    if (a % 15 === 0) {
      g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'center';
      g.fillText((a > 0 ? '+' : '') + a + '°', cx + Math.sin(ang) * (R + 25), cy - Math.cos(ang) * (R + 25) + 6);
    }
  }
  const alpha = opticalRotation(TARTRATE_SPECIFIC_ROTATION, pol.path, pol.conc, pol.ee);
  const ang = alpha * Math.PI / 180;
  g.strokeStyle = alpha >= 0 ? C.celadon : C.brass; g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(ang) * (R - 22), cy - Math.cos(ang) * (R - 22)); g.stroke();
  g.fillStyle = C.white; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = alpha >= 0 ? C.celadon : C.brass; g.lineWidth = 2.2;
  g.beginPath(); g.arc(cx, cy, R * .52, -Math.PI / 2, -Math.PI / 2 + ang, alpha < 0); g.stroke();
  g.fillStyle = C.white; g.font = FM; g.textAlign = 'center'; g.fillText(fmt(alpha, 2) + '°', cx, cy + 54);
  g.fillStyle = C.muted; g.font = FMS; g.fillText('沿光束回看 · + 为右旋', cx, cy + R + 46);
}

// ──────────────────────────────────────────────────────────────
// 2　旋光：对照曲线与步进采样
// ──────────────────────────────────────────────────────────────
function drawPolCurve() {
  const fitData = fit($('#pol-curve'), 2.65); if (!fitData) return;
  const {g, W, H} = fitData;
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const padL = 88, padR = 34, padT = 48, padB = 64;
  const xMin = -1, xMax = 1;
  const yAbs = Math.max(0.5, TARTRATE_SPECIFIC_ROTATION * pol.path * pol.conc * 1.2);
  const x = (ee) => padL + (ee - xMin) / (xMax - xMin) * (W - padL - padR);
  const y = (a) => padT + (yAbs - a) / (2 * yAbs) * (H - padT - padB);
  // 坐标框、网格
  g.strokeStyle = C.faint; g.lineWidth = 1;
  for (const ee of [-1, -.5, 0, .5, 1]) { g.beginPath(); g.moveTo(x(ee), padT); g.lineTo(x(ee), H - padB); g.stroke(); }
  for (const a of [-yAbs, -yAbs / 2, 0, yAbs / 2, yAbs]) {
    g.strokeStyle = a === 0 ? 'rgba(144,166,160,.55)' : C.faint;
    g.beginPath(); g.moveTo(padL, y(a)); g.lineTo(W - padR, y(a)); g.stroke();
  }
  g.strokeStyle = 'rgba(144,166,160,.45)'; g.strokeRect(padL, padT, W - padL - padR, H - padT - padB);
  // 轴标
  g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'center'; g.textBaseline = 'top';
  for (const ee of [-1, -.5, 0, .5, 1]) g.fillText(ee === 0 ? '0' : (ee > 0 ? '+' : '') + ee, x(ee), H - padB + 14);
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const a of [-yAbs, -yAbs / 2, 0, yAbs / 2, yAbs]) g.fillText((a >= 0 ? '+' : '−') + Math.abs(a).toFixed(yAbs < 2 ? 2 : 1) + '°', padL - 12, y(a));
  g.textAlign = 'center'; g.fillStyle = C.muted; g.fillText('对映体过量 ee（L 为正，D 为负）', W / 2, H - 16);
  g.save(); g.translate(24, (padT + H - padB) / 2); g.rotate(-Math.PI / 2); g.fillText('旋光角 α / °', 0, 0); g.restore();
  // 曲线
  const line = (sign, color, dash) => {
    g.save(); g.strokeStyle = color; g.lineWidth = 2.6; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x(-1), y(sign * TARTRATE_SPECIFIC_ROTATION * pol.path * pol.conc * -1));
    g.lineTo(x(1), y(sign * TARTRATE_SPECIFIC_ROTATION * pol.path * pol.conc)); g.stroke(); g.restore();
  };
  line(1, C.celadon, []);
  line(-1, C.brass, [8, 7]);
  // 当前点
  const a = opticalRotation(TARTRATE_SPECIFIC_ROTATION, pol.path, pol.conc, pol.ee);
  g.strokeStyle = 'rgba(244,239,228,.22)'; g.lineWidth = 1.2; g.setLineDash([4, 5]);
  g.beginPath(); g.moveTo(x(pol.ee), padT); g.lineTo(x(pol.ee), H - padB); g.stroke(); g.setLineDash([]);
  g.fillStyle = C.white; g.strokeStyle = C.celadon; g.lineWidth = 2.4;
  g.beginPath(); g.arc(x(pol.ee), y(a), 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.arc(x(pol.ee), y(-a), 7, 0, Math.PI * 2); g.stroke();
  // 曲线图例
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = FMS;
  g.strokeStyle = C.celadon; g.lineWidth = 2.6; g.beginPath(); g.moveTo(padL, 28); g.lineTo(padL + 34, 28); g.stroke();
  g.fillStyle = C.text; g.fillText('样品 α = +[α]D·l·c·ee', padL + 44, 34);
  g.strokeStyle = C.brass; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(padL + 356, 28); g.lineTo(padL + 390, 28); g.stroke(); g.setLineDash([]);
  g.fillText('对映体 α* = −α', padL + 400, 34);
  g.fillStyle = C.muted; g.textAlign = 'right';
  g.fillText('同组 l、c 下的线性响应', W - padR, 34);
}

function fillSampleTable() {
  const body = $('#sample-body'); if (!body) return;
  body.replaceChildren();
  const steps = Math.round(2 / pol.step);
  for (let i = 0; i <= steps; i++) {
    const ee = -1 + i * pol.step;
    const a = opticalRotation(TARTRATE_SPECIFIC_ROTATION, pol.path, pol.conc, ee);
    const tr = document.createElement('tr');
    if (Math.abs(ee - pol.ee) <= pol.step / 2) tr.className = 'current';
    for (const text of [fmt(ee, 2), fmt(a, 3) + '°', fmt(-a, 3) + '°']) {
      const td = document.createElement('td'); td.textContent = text; tr.append(td);
    }
    body.append(tr);
  }
}

function updatePolarimeter() {
  const ee = +$('#ee').value, path = +$('#path').value, conc = +$('#conc').value;
  pol.ee = ee; pol.path = path; pol.conc = conc;
  const a = opticalRotation(TARTRATE_SPECIFIC_ROTATION, path, conc, ee);
  $('#ee-out').textContent = fmt(ee, 2);
  $('#path-out').textContent = path.toFixed(1) + ' dm';
  $('#conc-out').textContent = conc.toFixed(2) + ' g/mL';
  $('#alpha-out').textContent = fmt(a, 2) + '°';
  $('#sample-note').textContent = ee === 0
    ? '外消旋：L 与 D 等量，旋光互相抵消。'
    : (ee > 0 ? 'L-(+)-过量：右旋。' : 'D-(−)-过量：左旋。');
  drawPolarimeter(); drawPolCurve(); fillSampleTable();
}

// ──────────────────────────────────────────────────────────────
// 3　冰裂：热失配应力与阈值
// ──────────────────────────────────────────────────────────────
function drawStressChart(delAlpha, delT, strength) {
  const fitData = fit($('#stress-canvas'), 2.55); if (!fitData) return;
  const {g, W, H} = fitData;
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const padL = 90, padR = 34, padT = 46, padB = 62;
  const xMax = 900, yMax = 260;
  const x = (v) => padL + clamp(v, 0, xMax) / xMax * (W - padL - padR);
  const y = (v) => padT + (1 - clamp(v, 0, yMax) / yMax) * (H - padT - padB);
  const stress = (dt) => thermalMismatchStress({modulusGPa: 70, poisson: .22, deltaAlphaPerK: delAlpha, deltaTK: dt}) / 1e6;
  // 网格
  g.font = FMS; g.fillStyle = C.muted; g.textAlign = 'right'; g.textBaseline = 'middle';
  for (const v of [0, 50, 100, 150, 200, 250]) {
    g.strokeStyle = v === 0 ? 'rgba(144,166,160,.55)' : C.faint; g.lineWidth = 1;
    g.beginPath(); g.moveTo(padL, y(v)); g.lineTo(W - padR, y(v)); g.stroke();
    g.fillText(String(v), padL - 12, y(v));
  }
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const v of [0, 150, 300, 450, 600, 750, 900]) {
    g.beginPath(); g.moveTo(x(v), padT); g.lineTo(x(v), H - padB); g.strokeStyle = C.faint; g.stroke();
    g.fillText(String(v), x(v), H - padB + 14);
  }
  g.strokeStyle = 'rgba(144,166,160,.45)'; g.strokeRect(padL, padT, W - padL - padR, H - padT - padB);
  g.fillStyle = C.muted; g.fillText('冷却温差幅值 ΔT / K', W / 2, H - 16);
  g.save(); g.translate(24, (padT + H - padB) / 2); g.rotate(-Math.PI / 2); g.fillText('热失配应力幅值 σ / MPa', 0, 0); g.restore();
  // 阈值
  g.strokeStyle = C.brass; g.setLineDash([7, 6]); g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(padL, y(strength)); g.lineTo(W - padR, y(strength)); g.stroke(); g.setLineDash([]);
  g.fillStyle = C.brass; g.textAlign = 'left'; g.textBaseline = 'bottom';
  g.fillText('参考阈值 ' + strength.toFixed(0) + ' MPa', padL + 8, y(strength) - 8);
  // 曲线
  g.strokeStyle = C.celadon; g.lineWidth = 2.8; g.beginPath();
  for (let i = 0; i <= 180; i++) { const dt = xMax * i / 180, p = [x(dt), y(stress(dt))]; if (i) g.lineTo(...p); else g.moveTo(...p); }
  g.stroke();
  // 当前点
  const now = stress(delT);
  g.strokeStyle = 'rgba(244,239,228,.25)'; g.lineWidth = 1.2; g.setLineDash([4, 5]);
  g.beginPath(); g.moveTo(x(delT), y(now)); g.lineTo(x(delT), H - padB); g.stroke();
  g.beginPath(); g.moveTo(padL, y(now)); g.lineTo(x(delT), y(now)); g.stroke(); g.setLineDash([]);
  g.fillStyle = now > strength ? C.coral : C.celadon; g.strokeStyle = C.white; g.lineWidth = 2;
  g.beginPath(); g.arc(x(delT), y(now), 8, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = C.text; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.font = FM;
  g.fillText('σ = ' + now.toFixed(1) + ' MPa', W - padR - 10, padT + 34);
  g.fillStyle = C.muted; g.font = FMS; g.fillText('E = 70 GPa · ν = 0.22 · 教学量级模型', W - padR - 10, padT + 60);
}

function updateStress() {
  const da = +$('#delta-alpha').value, dt = +$('#delta-t').value, st = +$('#strength').value;
  const s = thermalMismatchStress({modulusGPa: 70, poisson: .22, deltaAlphaPerK: da, deltaTK: dt}) / 1e6;
  $('#da-out').textContent = da.toFixed(1) + ' ppm/K';
  $('#dt-out').textContent = dt.toFixed(0) + ' K';
  $('#strength-out').textContent = st.toFixed(0) + ' MPa';
  $('#stress-out').textContent = s.toFixed(1) + ' MPa';
  const ratio = s / st;
  $('#stress-state').textContent = ratio >= 1
    ? `超过参考阈值 ×${ratio.toFixed(2)}。示意：开片风险高。`
    : `低于参考阈值（×${ratio.toFixed(2)}）。示意：尚在安全区。`;
  $('#stress-state').dataset.over = ratio >= 1 ? '1' : '0';
  drawStressChart(da, dt, st);
}

// ──────────────────────────────────────────────────────────────
// 4　WCAG 相对亮度 vs CIELAB L*
// ──────────────────────────────────────────────────────────────
const KAPPA = 24389 / 27;
const LtoY = (L) => L > 8 ? Math.pow((L + 16) / 116, 3) : L / KAPPA;

function updateLuminance() {
  const L1 = +$('#lum-low').value, L2 = +$('#lum-high').value;
  const l1 = Math.min(L1, L2), l2 = Math.max(L1, L2);
  const Y1 = LtoY(l1), Y2 = LtoY(l2);
  const c = wcagContrast(Y2, Y1), d = deltaLstar(Y2, Y1);
  $('#lum-low-out').textContent = l1.toFixed(0);
  $('#lum-high-out').textContent = l2.toFixed(0);
  const sw1 = $('#lum-swatch-low'), sw2 = $('#lum-swatch-high');
  const s1 = Math.round(linearToSrgb(Y1) * 255), s2 = Math.round(linearToSrgb(Y2) * 255);
  sw1.style.background = `rgb(${s1},${s1},${s1})`;
  sw2.style.background = `rgb(${s2},${s2},${s2})`;
  sw1.style.color = l1 > 45 ? '#101917' : '#f4efe4';
  sw2.style.color = l2 > 45 ? '#101917' : '#f4efe4';
  sw1.querySelector('b').textContent = 'L* ' + l1.toFixed(0);
  sw2.querySelector('b').textContent = 'L* ' + l2.toFixed(0);
  sw1.querySelector('span').textContent = 'Y = ' + Y1.toFixed(4);
  sw2.querySelector('span').textContent = 'Y = ' + Y2.toFixed(4);
  $('#lum-values').textContent = `Y 对比 = (${Y2.toFixed(4)} + 0.05) / (${Y1.toFixed(4)} + 0.05) = ${c.toFixed(2)}　·　CIELAB ΔL* = ${d.toFixed(1)}`;
}

// ──────────────────────────────────────────────────────────────
// 5　真实画布读数与预测
// ──────────────────────────────────────────────────────────────
let measured = null;

function drawHist(canvas, data, title, color, maxCount) {
  const fitData = fit(canvas, 2.1); if (!fitData) return;
  const {g, W, H} = fitData;
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const padL = 64, padR = 22, padT = 58, padB = 48;
  g.fillStyle = C.text; g.font = FM; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText(title, 28, 34);
  if (!data) {
    g.fillStyle = C.muted; g.font = FMS; g.fillText('运行 verify.mjs 后生成真实 160×90 读出', 28, H * .56); return;
  }
  const max = Math.max(1, maxCount || Math.max(...data.hist));
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const gap = plotW / 32 * .18, bw = (plotW - gap * 31) / 32;
  for (let i = 0; i < 32; i++) {
    const h = data.hist[i] / max * plotH, x = padL + i * (bw + gap), y = H - padB - h;
    const gr = g.createLinearGradient(0, y, 0, H - padB);
    gr.addColorStop(0, color); gr.addColorStop(1, color + '26');
    g.fillStyle = gr; g.fillRect(x, y, bw, h);
  }
  const xL = (L) => padL + clamp(L, 0, 100) / 100 * plotW;
  g.setLineDash([4, 5]); g.strokeStyle = 'rgba(224,185,127,.7)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(xL(22), padT); g.lineTo(xL(22), H - padB); g.stroke(); g.setLineDash([]);
  for (const [L, lab] of [[data.p15L, 'p15'], [data.p98L, 'p98']]) {
    g.strokeStyle = 'rgba(244,239,228,.5)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(xL(L), padT); g.lineTo(xL(L), H - padB); g.stroke();
    g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'left'; g.fillText(lab, xL(L) + 4, padT + 14);
  }
  g.strokeStyle = 'rgba(144,166,160,.5)'; g.beginPath(); g.moveTo(padL, H - padB + .5); g.lineTo(W - padR, H - padB + .5); g.stroke();
  g.fillStyle = C.muted; g.font = FMS; g.textAlign = 'center'; g.textBaseline = 'top';
  for (const v of [0, 25, 50, 75, 100]) g.fillText(String(v), xL(v), H - padB + 12);
  g.textAlign = 'left'; g.fillStyle = color; g.font = FM;
  g.fillText(`留白 ${data.blankPct.toFixed(1)}%`, padL, padT - 8);
  g.fillStyle = C.muted; g.textAlign = 'right'; g.font = FMS;
  g.fillText(`重心 L* ${data.centroidL.toFixed(1)} · 对比 ${data.contrast.toFixed(2)} · ΔL* ${data.deltaL.toFixed(1)}`, W - padR, padT - 8);
}

function placeMetric(id, value, digits = 1, suffix = '') {
  const el = document.getElementById(id); if (!el) return;
  el.textContent = value == null ? '—' : Number(value).toFixed(digits) + suffix;
}

function renderMeasured() {
  if (!measured) return;
  const b = measured.baseline, c = measured.collapse;
  placeMetric('base-blank', b.blankPct, 1, '%'); placeMetric('base-contrast', b.contrast, 2);
  placeMetric('base-centroid', b.centroidL, 1); placeMetric('base-dl', b.deltaL, 1);
  placeMetric('col-blank', c.blankPct, 1, '%'); placeMetric('col-contrast', c.contrast, 2);
  placeMetric('col-centroid', c.centroidL, 1); placeMetric('col-dl', c.deltaL, 1);
  const meta = $('#metrics-meta');
  if (meta) {
    meta.textContent = `真实 160×90 下采样 · 32 阶 L* 直方图 · 低明度留白 L* < 22 · 对比 = (Yp98 + 0.05)/(Yp15 + 0.05)`;
  }
  const stamp = $('#metrics-stamp');
  if (stamp) {
    const dt = measured.capturedAt ? new Date(measured.capturedAt) : null;
    stamp.textContent = `数据：assets/optical-metrics.json${measured.renderer ? ' · ' + measured.renderer : ''}${dt && !isNaN(dt) ? ' · ' + dt.toLocaleString('zh-CN', {hour12: false}) : ''}`;
  }
  // 让色度计滑块默认值跟随实测 p15L / p98L。
  if (!window.__lumTouched) {
    const low = Math.round(clamp(b.p15L, 0, 40)), high = Math.round(clamp(b.p98L, 40, 100));
    $('#lum-low').value = low; $('#lum-high').value = high;
    updateLuminance();
  }
  drawHist($('#hist-base'), b, '暗房态 · 32 阶 L* 直方图', C.celadon, measured._maxCount);
  drawHist($('#hist-collapse'), c, `均值坍缩 ${c.meanCollapse}% · 32 阶 L* 直方图`, C.coral, measured._maxCount);
  fillPredictionData();
}

function fillPredictionData() {
  const box = $('#prediction-data'); if (!box || !measured) return;
  const b = measured.baseline, c = measured.collapse;
  box.innerHTML = '';
  const rows = [
    ['低明度留白 L* < 22', `${b.blankPct.toFixed(2)}%`, `${c.blankPct.toFixed(2)}%`, `${(c.blankPct - b.blankPct).toFixed(2)} 个百分点`],
    ['直方图重心 L*', b.centroidL.toFixed(2), c.centroidL.toFixed(2), `${(c.centroidL - b.centroidL).toFixed(2)}`],
    ['Y 分位对比', b.contrast.toFixed(3), c.contrast.toFixed(3), `${(c.contrast - b.contrast).toFixed(3)}`],
    ['CIELAB ΔL*', b.deltaL.toFixed(2), c.deltaL.toFixed(2), `${(c.deltaL - b.deltaL).toFixed(2)}`],
  ];
  const table = document.createElement('table');
  table.className = 'measure-table';
  table.innerHTML = '<thead><tr><th>同机位实测</th><th>0%</th><th>90%</th><th>变化</th></tr></thead>';
  const tbody = document.createElement('tbody');
  for (const row of rows) {
    const tr = document.createElement('tr');
    for (const cell of row) { const td = document.createElement('td'); td.textContent = cell; tr.append(td); }
    tbody.append(tr);
  }
  table.append(tbody); box.append(table);
}

function initPrediction() {
  const form = $('#prediction-form'); if (!form) return;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const chosen = form.querySelector('input[name="prediction"]:checked');
    const out = $('#prediction-result');
    if (!chosen) { out.textContent = '先选一个预测，再提交。'; out.dataset.state = 'hint'; return; }
    const correct = chosen.value === 'b';
    out.dataset.state = correct ? 'correct' : 'wrong';
    out.textContent = correct
      ? '与实测一致：均值坍缩把暗部留白压下去，直方图整体向右移动。'
      : '再对照一次定义：均值坍缩注入高饱和平光，暗部留白应减少，直方图重心应右移。实测如下。';
    const data = $('#prediction-data'); if (data) data.hidden = false;
    if (!measured) { out.textContent += '（尚未读取到 assets/optical-metrics.json）'; }
  });
}

async function loadMeasured() {
  try {
    const res = await fetch(new URL('../assets/optical-metrics.json', import.meta.url), {cache: 'no-store'});
    if (!res.ok) return;
    measured = await res.json();
    measured._maxCount = Math.max(1, ...measured.baseline.hist, ...measured.collapse.hist);
    renderMeasured();
  } catch { /* 离线/未运行验证时保留引导提示 */ }
}

// ──────────────────────────────────────────────────────────────
// 绑定与初始化
// ──────────────────────────────────────────────────────────────
function bind() {
  for (const id of ['ee', 'path', 'conc']) {
    const el = document.getElementById(id); if (el) el.addEventListener('input', updatePolarimeter);
  }
  const step = $('#step-size'); if (step) step.addEventListener('change', () => { pol.step = +step.value; fillSampleTable(); });
  for (const id of ['delta-alpha', 'delta-t', 'strength']) {
    const el = document.getElementById(id); if (el) el.addEventListener('input', updateStress);
  }
  for (const id of ['lum-low', 'lum-high']) {
    const el = document.getElementById(id); if (el) {
      el.addEventListener('input', () => { window.__lumTouched = true; updateLuminance(); });
    }
  }
  initPrediction();
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      updatePolarimeter(); updateStress(); updateLuminance();
      if (measured) {
        drawHist($('#hist-base'), measured.baseline, '暗房态 · 32 阶 L* 直方图', C.celadon, measured._maxCount);
        drawHist($('#hist-collapse'), measured.collapse, `均值坍缩 ${measured.collapse.meanCollapse}% · 32 阶 L* 直方图`, C.coral, measured._maxCount);
      }
    }, 160);
  });
  for (const img of $$('img[data-soft]')) {
    img.addEventListener('error', () => { img.closest('figure')?.classList.add('missing'); }, {once: true});
  }
}

bind();
updatePolarimeter();
updateStress();
updateLuminance();
await loadMeasured();
