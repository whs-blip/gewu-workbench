import { createStudioScene } from './scene3d.js';
import { createSound } from './sound.js';
import {
  evaluateRevision,
  generateOneToOneSVG,
  generateKiCadSchematic,
  generateKiCadPCB,
  generateBomCSV
} from '../../../labs/wing-pcb-fit/pcb-kernel.mjs';

const canvas = document.getElementById('stage');
const captionPill = document.getElementById('captionPill');
const folioModal = document.getElementById('folioModal');

let captionTimer = 0;
let showCaptions = false;

function pushCaption(text) {
  if (!showCaptions && !text.startsWith('【')) return;
  captionPill.textContent = text;
  captionPill.hidden = false;
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => { captionPill.hidden = true; }, 3200);
}

const sound = createSound(pushCaption);
let studio = null;

function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateTelemetryUI() {
  if (!studio) return;
  const s = studio.getState();
  const revInfo = evaluateRevision(s.rev);
  const clearEl = document.getElementById('valClearance');
  clearEl.textContent = revInfo.minClearanceMm >= 0 ? `+${revInfo.minClearanceMm.toFixed(2)} mm` : `${revInfo.minClearanceMm.toFixed(2)} mm 干涉`;
  clearEl.className = revInfo.mechPass ? 'ok' : 'alarm';
  document.getElementById('valWing').textContent = `${s.wingOpenDeg.toFixed(1)}°`;
  document.getElementById('valLux').textContent = s.blinds > 0.65 ? '暗室验光' : s.blinds > 0.35 ? '半帘柔和' : '5200K 白昼';
  document.getElementById('outBlinds3D').textContent = `${Math.round(s.blinds * 100)}%`;
  document.getElementById('rngBlinds3D').value = s.blinds.toFixed(2);
  document.getElementById('btnBlinds').classList.toggle('is-active', s.blinds > 0.5);

  const revCard = document.getElementById('revCard');
  revCard.classList.toggle('alarm', !revInfo.mechPass);
  document.getElementById('revTitle').textContent = revInfo.mechPass
    ? 'Rev.B 改版 · 机械与光学双通过'
    : 'Rev.A 初版 · 排针撞杆 + 无挡檐漏光';
  document.getElementById('revDesc').textContent = revInfo.summary;

  const xrayClear = document.getElementById('xrayClearVal');
  xrayClear.textContent = revInfo.mechPass
    ? `+${revInfo.minClearanceMm.toFixed(2)} mm (≥ 3.60 mm)`
    : `${revInfo.minClearanceMm.toFixed(2)} mm (干涉！)`;
  xrayClear.className = revInfo.mechPass ? 'ok' : 'alarm';
}

function setModeUI(mode, { instant = false, silent = false } = {}) {
  const paneMode = mode === 'detail' ? 'open' : mode;
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('is-on', b.dataset.mode === paneMode));
  document.querySelectorAll('.pane').forEach(p => { p.hidden = p.dataset.pane !== paneMode; });
  studio?.setMode(mode, { instant });
  if (!silent) {
    if (mode === 'open') sound.playHinge(true);
    else if (mode === 'closed') sound.playHinge(false);
    else sound.playSwitch(`【切换视图】${mode}`);
  }
  updateTelemetryUI();
}

function setRevisionUI(rev, { silent = false } = {}) {
  const r = String(rev).toUpperCase() === 'A' ? 'A' : 'B';
  document.querySelectorAll('[data-rev]').forEach(b => b.classList.toggle('is-on', b.dataset.rev === r));
  studio?.setRevision(r);
  if (!silent) {
    if (r === 'A') sound.playAlert();
    else sound.playSwitch('【切换至 Rev.B】卧式侧插排针，净距 +4.12 mm 通过');
  }
  updateTelemetryUI();
}

function showInspector(item) {
  const box = document.getElementById('inspectBox');
  box.innerHTML = `<span class="inspect-id">${item.id} · ${item.net}</span><strong>${item.title}</strong><p>${item.desc}</p>`;
  sound.playSwitch(`【检视器件】${item.id} ${item.title}`);
}

async function mount() {
  studio = await createStudioScene(canvas, { onSelect: showInspector });
  const q = new URLSearchParams(location.search);
  if (q.get('clean') === '1') document.body.classList.add('is-pure');
  if (q.has('rev')) setRevisionUI(q.get('rev'), { silent: true });
  if (q.has('mask')) studio.setMask(q.get('mask'));
  if (q.has('blinds')) studio.setBlinds(Number(q.get('blinds')));
  if (q.has('mode')) setModeUI(q.get('mode'), { instant: true, silent: true });
  else setModeUI('closed', { instant: true, silent: true });
  if (q.has('nod')) studio.triggerNod(Number(q.get('nod')));
  if (q.has('wing')) studio.setWingOpen(Number(q.get('wing')));
  updateTelemetryUI();
}

// Wire controls
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => setModeUI(btn.dataset.mode));
});
document.getElementById('btnNod3D').addEventListener('click', () => {
  studio?.triggerNod();
  sound.playNod();
});
document.getElementById('rngBlinds3D').addEventListener('input', e => {
  studio?.setBlinds(Number(e.target.value));
  updateTelemetryUI();
});
document.getElementById('btnBlinds').addEventListener('click', () => {
  if (!studio) return;
  const next = studio.getState().blinds > 0.5 ? 0.12 : 0.90;
  studio.setBlinds(next);
  sound.playSwitch(next > 0.5 ? '【拉帘暗室】北窗照度压低，检视 2200 K 翼缝暖光' : '【拉开北窗】恢复 5200K 清亮白昼实验室');
  updateTelemetryUI();
});
document.querySelectorAll('[data-mask3d]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-mask3d]').forEach(b => b.classList.toggle('is-on', b === btn));
    studio?.setMask(btn.dataset.mask3d);
    sound.playSwitch(`【更换阻焊】${btn.textContent}`);
  });
});
document.getElementById('btnMacroView').addEventListener('click', () => {
  setModeUI('detail');
});
document.querySelectorAll('[data-rev]').forEach(btn => {
  btn.addEventListener('click', () => setRevisionUI(btn.dataset.rev));
});
document.querySelectorAll('[data-layer]').forEach(chk => {
  chk.addEventListener('change', () => {
    studio?.setLayer(chk.dataset.layer, chk.checked);
    updateTelemetryUI();
  });
});
document.querySelectorAll('[data-export]').forEach(btn => {
  btn.addEventListener('click', () => {
    const k = btn.dataset.export;
    if (k === 'svg') downloadText('lingfu_wing_pcb_1to1.svg', generateOneToOneSVG({ density: 0.58 }), 'image/svg+xml;charset=utf-8');
    else if (k === 'sch') downloadText('lingfu_wing_pcb.kicad_sch', generateKiCadSchematic());
    else if (k === 'pcb') downloadText('lingfu_wing_pcb.kicad_pcb', generateKiCadPCB());
    else if (k === 'bom') downloadText('lingfu_wing_bom.csv', generateBomCSV(), 'text/csv;charset=utf-8');
    sound.playSwitch(`【已导出】${btn.textContent.replace('↓ ', '')}`);
  });
});

document.getElementById('btnFolio').addEventListener('click', () => {
  folioModal.hidden = !folioModal.hidden;
});
document.getElementById('btnCloseFolio').addEventListener('click', () => {
  folioModal.hidden = true;
});
folioModal.addEventListener('click', e => { if (e.target === folioModal) folioModal.hidden = true; });

document.getElementById('btnSound').addEventListener('click', e => {
  const on = sound.toggle();
  showCaptions = on;
  e.target.textContent = on ? '开声 M' : '静音 M';
  e.target.classList.toggle('is-active', on);
});
document.getElementById('btnPure').addEventListener('click', () => {
  document.body.classList.toggle('is-pure');
});
document.getElementById('btnSnap').addEventListener('click', () => {
  if (!studio) return;
  const a = document.createElement('a');
  a.href = studio.snapshot4K();
  a.download = `lingfu-pcb_${studio.getState().mode}_4K.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
});

// Keyboard shortcuts
window.addEventListener('keydown', e => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === '1') setModeUI('closed');
  else if (e.key === '2') setModeUI('open');
  else if (e.key === '3') setModeUI('compare');
  else if (e.key === '4' || e.key.toLowerCase() === 'x') setModeUI(studio?.getState().mode === 'xray' ? 'closed' : 'xray');
  else if (e.key === '5') setModeUI('export');
  else if (e.key.toLowerCase() === 'b') document.getElementById('btnBlinds').click();
  else if (e.key.toLowerCase() === 'r') setRevisionUI(studio?.getState().rev === 'A' ? 'B' : 'A');
  else if (e.key.toLowerCase() === 'n') document.getElementById('btnNod3D').click();
  else if (e.key.toLowerCase() === 'h') document.body.classList.toggle('is-pure');
  else if (e.key.toLowerCase() === 'm') document.getElementById('btnSound').click();
  else if (e.key.toLowerCase() === 'c') { showCaptions = !showCaptions; pushCaption(showCaptions ? '【声音字幕已开】' : '【声音字幕已关】'); }
  else if (e.key === 'Tab') { e.preventDefault(); folioModal.hidden = !folioModal.hidden; }
  else if (e.key === 'Escape') folioModal.hidden = true;
  else if (e.shiftKey && e.key.toLowerCase() === 'p') document.getElementById('btnSnap').click();
});

// Expose deterministic automation & remount-leak verification API
window.__LINGFU_PCB__ = {
  ready: false,
  getState: () => studio?.getState() || null,
  setState: (opts = {}) => {
    if (!studio) return;
    if (typeof opts.pure === 'boolean') document.body.classList.toggle('is-pure', opts.pure);
    if (opts.rev) setRevisionUI(opts.rev, { silent: true });
    if (opts.mask) studio.setMask(opts.mask);
    if (typeof opts.blinds === 'number') studio.setBlinds(opts.blinds);
    if (opts.mode) setModeUI(opts.mode, { instant: true, silent: true });
    if (typeof opts.wing === 'number') studio.setWingOpen(opts.wing);
    if (typeof opts.nod === 'number') studio.triggerNod(opts.nod);
    if (typeof opts.folio === 'boolean') folioModal.hidden = !opts.folio;
    if (opts.layers) {
      for (const [k, v] of Object.entries(opts.layers)) studio.setLayer(k, v);
    }
    studio.step(0);
    updateTelemetryUI();
  },
  remount: async () => {
    studio?.dispose();
    studio = await createStudioScene(canvas, { onSelect: showInspector });
    studio.setMode('closed', { instant: true });
    updateTelemetryUI();
    return studio.getState().memory;
  },
  dispose: async () => {
    studio?.dispose();
    studio = null;
    await sound.dispose();
  }
};

await mount();
window.__LINGFU_PCB__.ready = true;
// Periodic UI telemetry sync during animated wing/nod moves
setInterval(() => { if (studio) updateTelemetryUI(); }, 180);
