// B-01 · 手性晶格与宋瓷冰裂 — 工作台入口。
import {EngineShell} from '../../../shared/engine-shell.js';
import {BRAND_NAME} from '../../../portal/brand.js';
import {Timeline} from './timeline.js';
import {preset, validate} from './preset.js';
import {createB01Scene} from './scene-b01.js';
import {installB01Runtime} from './runtime.js';

const params = new URLSearchParams(location.search);
for (const el of document.querySelectorAll('[data-brand]')) el.textContent = BRAND_NAME;
document.title = `手性晶格与宋瓷冰裂 · B-01 · ${BRAND_NAME}`;

const program = {
  id: 'B-01', Timeline, preset, validate, resetKey: null,
  release: () => '从零显影 · τ = 2.40 s / 开片度 g = 1 − e^(−t/τ)',
  recipes: {
    baseline: {},
    quiet: {keyElevationDeg: 22, keyAzimuthDeg: 116, glazeRoughness: 0.10, ambientSuppress: 0.86, chiralityBias: 0.20, meanCollapse: 0},
    clean: {keyElevationDeg: 34, keyAzimuthDeg: 104, glazeRoughness: 0.08, ambientSuppress: 0.93, chiralityBias: 1.0, meanCollapse: 0},
    cut: {cx: -0.17, cy: 0.175, cz: -0.015, radius: 0.14, azimuth: 82, elevation: 8, noise: 1.0, burn: 0.6},
    collapse: {keyElevationDeg: 35, keyAzimuthDeg: 104, glazeRoughness: 0.46, ambientSuppress: 0.36, chiralityBias: 0.0, meanCollapse: 92},
  },
};

const response = await fetch('./KNOBS.json');
if (!response.ok) throw Error('未找到 B-01 的 KNOBS.json');
const defs = window.KNOBS = await response.json();

const config = {
  program, defs, kind: params.get('backend') || 'auto',
  build: () => createB01Scene({
    procedural: params.get('asset') === 'procedural',
    log: (level, text) => console[level === 'warn' ? 'warn' : 'info']('[B-01] ' + text),
  }),
};

const frame = document.body.cloneNode(true);

async function boot() {
  const shell = window.shell = new EngineShell();
  await shell.mount(config);
  shell.suspend(true);
  installB01Runtime(shell);
  window.shell.suspend(false);
}

window.remount = async () => {
  await window.shell?.dispose();
  document.body.replaceWith(frame.cloneNode(true));
  for (const el of document.querySelectorAll('[data-brand]')) el.textContent = BRAND_NAME;
  document.title = `手性晶格与宋瓷冰裂 · B-01 · ${BRAND_NAME}`;
  await boot();
};

window.addEventListener('pagehide', (e) => {
  if (!e.persisted) window.shell?.dispose();
}, {once: false});

await boot();
