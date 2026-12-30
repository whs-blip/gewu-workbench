// B-01 的真实画布读出：每 4 帧（或 capture 时逐帧）将 GPU 画布下采样为 160×90。
// 不用任何固定字符串；所有留白率、直方图、分位对比与 ΔL* 都来自实际像素。
import {srgbToLinear, labLstar, wcagContrast, deltaLstar, clamp} from './science.js';

export const PROBE_W = 160, PROBE_H = 90, BINS = 32, BLANK_L = 22;

const linearLUT = new Float32Array(256);
for (let i = 0; i < 256; i++) linearLUT[i] = srgbToLinear(i / 255);

export function analyzeRgba(data, width = PROBE_W, height = PROBE_H) {
  const n = width * height;
  const lum = new Float32Array(n);
  const Ls = new Float32Array(n);
  const hist = new Uint32Array(BINS);
  let sumY = 0, sumL = 0, blank = 0;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    // 透明画布像素按暗房底色合成；本场景有完整背景，但保留该处理以便任意后端/裁剪。
    const a = data[p + 3] / 255;
    const r = data[p] * a + 4 * (1 - a);
    const g = data[p + 1] * a + 7 * (1 - a);
    const b = data[p + 2] * a + 10 * (1 - a);
    const Y = 0.2126 * linearLUT[Math.min(255, Math.max(0, Math.round(r)))]
      + 0.7152 * linearLUT[Math.min(255, Math.max(0, Math.round(g)))]
      + 0.0722 * linearLUT[Math.min(255, Math.max(0, Math.round(b)))];
    const L = labLstar(Y);
    lum[i] = Y; Ls[i] = L;
    hist[Math.min(BINS - 1, Math.floor(L / 100 * BINS))]++;
    sumY += Y; sumL += L;
    if (L < BLANK_L) blank++;
  }
  const ySorted = Float32Array.from(lum).sort();
  const lSorted = Float32Array.from(Ls).sort();
  const q = (arr, p) => arr[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))];
  const p15Y = q(ySorted, .15), p98Y = q(ySorted, .98);
  const p15L = q(lSorted, .15), p98L = q(lSorted, .98);
  const centroid = (() => {
    let s = 0, c = 0;
    for (let i = 0; i < BINS; i++) { s += (i + .5) / BINS * 100 * hist[i]; c += hist[i]; }
    return c ? s / c : 0;
  })();
  return {
    width, height, samples: n, hist: Array.from(hist),
    blankPct: blank / n * 100, blankThresholdL: BLANK_L,
    p15Y, p98Y, p15L, p98L,
    contrast: wcagContrast(p98Y, p15Y),
    deltaL: deltaLstar(p98Y, p15Y),
    centroidL: centroid, meanL: sumL / n, meanY: sumY / n,
    measuredAt: Date.now(),
  };
}

export function createFrameProbe() {
  const off = document.createElement('canvas');
  off.width = PROBE_W; off.height = PROBE_H;
  const ctx = off.getContext('2d', {willReadFrequently: true});
  let lastError = null, frames = 0;
  return {
    get frames() { return frames; },
    get lastError() { return lastError; },
    sample(sourceCanvas) {
      try {
        ctx.globalCompositeOperation = 'copy';
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sourceCanvas, 0, 0, PROBE_W, PROBE_H);
        ctx.globalCompositeOperation = 'source-over';
        const pixels = ctx.getImageData(0, 0, PROBE_W, PROBE_H).data;
        frames++;
        const m = analyzeRgba(pixels);
        m.frame = frames;
        return m;
      } catch (err) {
        lastError = err.message;
        return null;
      }
    },
  };
}

/** 输出给 #wave 的 32 阶 L* 直方图。图与字均来自当前真实读数。 */
export function drawOpticalHistogram(canvas, m) {
  if (!canvas) return;
  const cssW = Math.max(160, canvas.clientWidth), cssH = Math.max(70, canvas.clientHeight);
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const cw = Math.round(cssW * dpr), ch = Math.round(cssH * dpr);
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cssW, cssH);
  g.fillStyle = '#1a1e22'; g.fillRect(0, 0, cssW, cssH);
  const padL = 30, padR = 14, padT = 27, padB = 18;
  if (!m) {
    g.fillStyle = '#8d99a3'; g.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.fillText('等待 GPU 帧读出 · 160×90', padL, cssH * .56);
    return;
  }
  const max = Math.max(1, ...m.hist);
  const plotW = cssW - padL - padR, plotH = cssH - padT - padB;
  const gap = Math.max(.5, plotW / BINS * .16);
  const bw = (plotW - gap * (BINS - 1)) / BINS;
  for (let i = 0; i < 32; i++) {
    const v = m.hist[i] / max;
    const x = padL + i * (bw + gap);
    const h = Math.max(0, v * plotH);
    const grad = g.createLinearGradient(0, cssH - padB - h, 0, cssH - padB);
    grad.addColorStop(0, i < 7 ? '#71cfd0' : i > 24 ? '#f1c48d' : '#9fb9bd');
    grad.addColorStop(1, i < 7 ? '#2e5d64' : i > 24 ? '#805a38' : '#3e565d');
    g.fillStyle = grad; g.fillRect(x, cssH - padB - h, bw, h);
  }
  const xL = (L) => padL + clamp(L, 0, 100) / 100 * plotW;
  g.strokeStyle = 'rgba(232,196,145,.65)'; g.setLineDash([3, 4]); g.beginPath();
  g.moveTo(xL(BLANK_L), padT * .55); g.lineTo(xL(BLANK_L), cssH - padB); g.stroke(); g.setLineDash([]);
  for (const [L, col, txt] of [[m.p15L, '#8fd5df', 'p15'], [m.p98L, '#f0c592', 'p98']]) {
    g.strokeStyle = col; g.beginPath(); g.moveTo(xL(L), padT * .35); g.lineTo(xL(L), cssH - padB); g.stroke();
    g.fillStyle = col; g.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.fillText(txt, xL(L) + 3, padT * .80);
  }
  g.strokeStyle = 'rgba(170,183,187,.35)'; g.beginPath();
  g.moveTo(padL, cssH - padB + .5); g.lineTo(cssW - padR, cssH - padB + .5); g.stroke();
  g.fillStyle = '#89959e'; g.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  g.fillText('L* 0', padL, cssH - 4);
  g.textAlign = 'right'; g.fillText('100', cssW - padR, cssH - 4); g.textAlign = 'left';
  g.fillStyle = '#b8c5c8'; g.font = '10.5px ui-monospace, SFMono-Regular, Menlo, "PingFang SC", monospace';
  g.fillText('32 阶 L* 直方图 · 真实 160×90 读出', padL, 14);
  g.fillStyle = '#e5bd89'; g.textAlign = 'right';
  g.fillText(`留白 ${m.blankPct.toFixed(1)}% · Y 分位对比 ${m.contrast.toFixed(2)} · ΔL* ${m.deltaL.toFixed(1)} · 重心 ${m.centroidL.toFixed(1)}`, cssW - padR, 14);
  g.textAlign = 'left';
}

export function formatOptical(m) {
  if (!m) return '光学分析器：等待首个 160×90 真实读出…';
  return `留白 L*<${m.blankThresholdL}: ${m.blankPct.toFixed(2)}%　Y_p98/Y_p15 对比: ${m.contrast.toFixed(3)}　ΔL*: ${m.deltaL.toFixed(2)}　直方图重心 L*: ${m.centroidL.toFixed(2)}　平均 L*: ${m.meanL.toFixed(2)}　采样 ${m.width}×${m.height}`;
}

/** 给 main 的初始 DOM 提供的便捷更新。 */
export function paintMeter(m) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('meter-blank', m ? `${m.blankPct.toFixed(1)}%` : '—');
  set('meter-contrast', m ? `${m.contrast.toFixed(2)}` : '—');
  set('meter-dl', m ? `${m.deltaL.toFixed(1)}` : '—');
  set('meter-centroid', m ? `${m.centroidL.toFixed(1)}` : '—');
}
