import {
  EDGE_POLYGON,
  BOARD_METRICS,
  MOUNTING_HOLES,
  INTERFACES,
  COMPONENTS,
  COPPER_TRACKS,
  FORBIDDEN_STRAPPING_GPIOS,
  generateFeatherVeins,
  checkSilkscreenDRC,
  evalLinkage,
  clamp
} from './pcb-kernel.mjs';

const state = {
  reveal: 'B',          // 'A' | 'B' | 'C'
  loupe: true,
  nodPhase: 0,
  nodPlaying: false,
  mask: 'teal',         // 'teal' | 'ivory' | 'black'
  density: 0.58,        // 0.25 .. 1.00
  ifaceId: 'J1_TOF',    // 'J1_TOF' | 'J2_SRV' | 'J3_LED' | 'J4_USB'
  lightMode: 'glint',   // 'off' | 'glint' | 'always'
  blinds: 0.15,         // 0 = bright 5200K day, 1 = dark night study
  done: { reveal: false, silk: false, trace: false, light: false },
  elapsed: 0
};

const MASK_PALETTES = {
  teal:  { fill: '#114043', copper: '#1e5f63', gold: '#e5be64', silk: '#f0d998', edge: '#0b2a2c', label: '深青哑光沉金' },
  ivory: { fill: '#ece8dc', copper: '#dcd6c5', gold: '#cfa142', silk: '#223632', edge: '#9a9382', label: '象牙白阻焊' },
  black: { fill: '#1f2326', copper: '#32393e', gold: '#e7c16a', silk: '#e7d9b0', edge: '#111416', label: '哑黑沉金' }
};

const cvReveal = document.getElementById('cvReveal');
const cvSilk = document.getElementById('cvSilk');
const cvTrace = document.getElementById('cvTrace');
const cvLight = document.getElementById('cvLight');

const ac = new AbortController();
const { signal } = ac;
let rafId = 0;
let lastTs = performance.now();

function updateDots() {
  document.getElementById('dotReveal').classList.toggle('done', state.done.reveal);
  document.getElementById('dotSilk').classList.toggle('done', state.done.silk);
  document.getElementById('dotTrace').classList.toggle('done', state.done.trace);
  document.getElementById('dotLight').classList.toggle('done', state.done.light);
}

// --- Shared Song Duck-Shaped Zun Profile Drawer (0.85 ratio: 132 x 112 mm) ---
function drawLingfuSilhouette(ctx, cx, baseY, scale, { nodRad = 0, wingOpen = 0, reveal = 'B', glow = 0, darkFactor = 0, showBaffle = true }) {
  ctx.save();
  ctx.translate(cx, baseY);

  // Contact shadow on desk
  ctx.fillStyle = darkFactor > 0.5 ? 'rgba(0,0,0,0.48)' : 'rgba(26,38,32,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 46 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm spilled light wash onto desk & flank (2200 K amber)
  if (glow > 0.01) {
    const gDesk = ctx.createRadialGradient(8 * scale, -4 * scale, 2, 8 * scale, -4 * scale, (showBaffle ? 42 : 76) * scale);
    gDesk.addColorStop(0, `rgba(255, 178, 72, ${0.42 * glow * (0.45 + 0.55 * darkFactor)})`);
    gDesk.addColorStop(1, 'rgba(255, 165, 55, 0)');
    ctx.fillStyle = gDesk;
    ctx.beginPath();
    ctx.ellipse(8 * scale, -2 * scale, (showBaffle ? 44 : 78) * scale, 16 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Feet & bronze plinth ring
  ctx.fillStyle = '#6c4932';
  ctx.strokeStyle = '#2d1c12';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-24 * scale, -9 * scale, 48 * scale, 9 * scale, 3);
  ctx.fill(); ctx.stroke();

  // Top bail handle (Song bronze arch up to Y=112 mm)
  ctx.strokeStyle = '#9c7843';
  ctx.lineWidth = 3.2 * scale;
  ctx.beginPath();
  ctx.moveTo(-10 * scale, -84 * scale);
  ctx.bezierCurveTo(-11 * scale, -108 * scale, 26 * scale, -108 * scale, 26 * scale, -84 * scale);
  ctx.stroke();

  // Neck & Head (rotates around H = [-29, 45] by nodRad!)
  ctx.save();
  ctx.translate(-29 * scale, -45 * scale);
  ctx.rotate(-nodRad);
  const headGrad = ctx.createLinearGradient(-34 * scale, -46 * scale, 16 * scale, 8 * scale);
  headGrad.addColorStop(0, darkFactor > 0.5 ? '#5d3b26' : '#85583a');
  headGrad.addColorStop(1, darkFactor > 0.5 ? '#3d2416' : '#5e3c26');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#2a190f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 6 * scale);
  ctx.bezierCurveTo(-8 * scale, -16 * scale, -10 * scale, -44 * scale, -26 * scale, -46 * scale);
  ctx.lineTo(-37 * scale, -41 * scale); // bronze beak spout
  ctx.lineTo(-33 * scale, -33 * scale);
  ctx.bezierCurveTo(-20 * scale, -30 * scale, -18 * scale, -12 * scale, -14 * scale, 10 * scale);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Inlaid onyx/gold eye
  ctx.fillStyle = '#e8c474';
  ctx.beginPath(); ctx.arc(-20 * scale, -39 * scale, 2.3 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#140f0c';
  ctx.beginPath(); ctx.arc(-20 * scale, -39 * scale, 1.2 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Main walnut vessel body (length 132 mm, elliptical belly + upswept tail)
  const bodyGrad = ctx.createLinearGradient(0, -86 * scale, 0, -10 * scale);
  bodyGrad.addColorStop(0, darkFactor > 0.5 ? '#66432b' : '#966544');
  bodyGrad.addColorStop(0.55, darkFactor > 0.5 ? '#482d1c' : '#6f482e');
  bodyGrad.addColorStop(1, darkFactor > 0.5 ? '#2c1a10' : '#4a2e1d');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#28170d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-34 * scale, -44 * scale);
  ctx.bezierCurveTo(-36 * scale, -72 * scale, -12 * scale, -84 * scale, 10 * scale, -82 * scale);
  ctx.bezierCurveTo(32 * scale, -80 * scale, 52 * scale, -64 * scale, 64 * scale, -54 * scale);
  ctx.bezierCurveTo(56 * scale, -30 * scale, 34 * scale, -13 * scale, 4 * scale, -11 * scale);
  ctx.bezierCurveTo(-22 * scale, -10 * scale, -33 * scale, -22 * scale, -34 * scale, -44 * scale);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Subtle gold wire band along belly
  ctx.strokeStyle = 'rgba(226, 188, 104, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-29 * scale, -66 * scale);
  ctx.quadraticCurveTo(8 * scale, -70 * scale, 40 * scale, -60 * scale);
  ctx.stroke();

  // Under-wing PCB Layer (exact EDGE_POLYGON in workshop mm!)
  const pcbScale = reveal === 'A' ? 0.92 : 1.0;
  ctx.save();
  if (reveal === 'A') {
    ctx.translate(2 * scale, -2 * scale);
  }
  ctx.beginPath();
  EDGE_POLYGON.forEach(([x, y], i) => {
    const px = x * scale * pcbScale;
    const py = -y * scale * pcbScale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = '#103e41';
  ctx.fill();
  ctx.strokeStyle = '#e5be64';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Golden feather veins on PCB
  const veins = generateFeatherVeins(0.58);
  ctx.strokeStyle = '#e6c36d';
  ctx.lineWidth = 0.9;
  for (const v of veins) {
    ctx.beginPath();
    v.pts.forEach(([x, y], i) => {
      const px = x * scale * pcbScale, py = -y * scale * pcbScale;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  // Tiny SMD ESP32 & gold pads when open
  if (wingOpen > 0.15) {
    ctx.fillStyle = '#1d2226';
    ctx.fillRect(-9 * scale, -50 * scale, 22 * scale, 16 * scale);
    ctx.strokeStyle = '#e5be64';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(-9 * scale, -50 * scale, 22 * scale, 16 * scale);
    ctx.fillStyle = '#e5be64';
    ctx.font = `600 ${Math.max(8, Math.round(5.6 * scale))}px ui-monospace, Menlo, monospace`;
    ctx.fillText('ESP32-C3', -6.5 * scale, -40.5 * scale);
  }
  ctx.restore();

  // Warm 2200K under-wing light slit along lower wing seam!
  if (glow > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 196, 98, ${0.95 * glow})`;
    ctx.lineWidth = (showBaffle ? 2.6 : 4.8) * scale;
    ctx.shadowColor = 'rgba(255, 168, 52, 0.95)';
    ctx.shadowBlur = (showBaffle ? 12 : 24) * glow;
    ctx.beginPath();
    ctx.moveTo(-12 * scale, -26 * scale);
    ctx.quadraticCurveTo(8 * scale, -22 * scale, 28 * scale, -32 * scale);
    ctx.stroke();
    ctx.restore();
  }

  // Outer Hinged Walnut Wing (lifts upward around dorsal hinge y = -55 mm when open!)
  ctx.save();
  const hingeX = 8 * scale, hingeY = -55 * scale;
  ctx.translate(hingeX, hingeY);
  // Foreshorten Y to simulate 3D 75 deg upward flip around horizontal X hinge!
  const openCos = Math.cos(wingOpen * (75 * Math.PI / 180));
  const openLift = Math.sin(wingOpen * (75 * Math.PI / 180)) * 22 * scale;
  ctx.translate(0, -openLift);
  ctx.scale(1, Math.max(0.24, openCos));
  ctx.translate(-hingeX, -hingeY);

  // In State B (half-expose), walnut wing upper-rear rim sits 2.2 mm below PCB dorsal curve
  const dorsalTrim = reveal === 'B' ? 2.6 : reveal === 'A' ? -1.4 : 2.2;
  const wingGrad = ctx.createLinearGradient(-22 * scale, -58 * scale, 44 * scale, -24 * scale);
  wingGrad.addColorStop(0, darkFactor > 0.5 ? '#754e34' : '#a8744e');
  wingGrad.addColorStop(1, darkFactor > 0.5 ? '#462c1c' : '#6c452c');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = '#2a180d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-22 * scale, -37 * scale);
  ctx.bezierCurveTo(-18 * scale, -(48 - dorsalTrim * 0.4) * scale, -4 * scale, -(51 - dorsalTrim * 0.6) * scale, 16 * scale, -(52 - dorsalTrim) * scale);
  ctx.bezierCurveTo(31 * scale, -(54 - dorsalTrim) * scale, 41 * scale, -(57 - dorsalTrim * 1.1) * scale, 45 * scale, -(57 - dorsalTrim) * scale);
  ctx.bezierCurveTo(42 * scale, -46 * scale, 31 * scale, -34 * scale, 15 * scale, -26 * scale);
  ctx.bezierCurveTo(-2 * scale, -21 * scale, -18 * scale, -25 * scale, -22 * scale, -37 * scale);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Carved scroll relief & brass wing pivot D=[-14, 33]
  ctx.strokeStyle = 'rgba(232, 192, 114, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-14 * scale, -37 * scale);
  ctx.bezierCurveTo(-4 * scale, -46 * scale, 12 * scale, -44 * scale, 10 * scale, -35 * scale);
  ctx.bezierCurveTo(8 * scale, -30 * scale, -1 * scale, -31 * scale, -2 * scale, -36 * scale);
  ctx.stroke();

  // Brass pivot cap
  ctx.fillStyle = '#d7ad5c';
  ctx.beginPath(); ctx.arc(-14 * scale, -33 * scale, 3.8 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4e3718'; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// --- 1. Card 壹: Reveal Tri-State Canvas ---
function renderReveal() {
  const ctx = cvReveal.getContext('2d');
  const W = cvReveal.width, H = cvReveal.height;
  ctx.clearRect(0, 0, W, H);

  // 5200K clean architectural backdrop + subtle mm ticks
  ctx.fillStyle = '#eff4f0';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(54, 82, 68, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Tabletop ground line & 0.85 ratio engineering dimension lines
  const baseY = 304;
  ctx.strokeStyle = '#33453c';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(36, baseY); ctx.lineTo(540, baseY); ctx.stroke();

  const nodRad = Math.sin(state.nodPhase) * (13.8 * Math.PI / 180);
  const glow = state.reveal === 'C' ? 0.65 : (0.18 + 0.82 * Math.abs(Math.sin(state.nodPhase)));
  const wingOpen = state.reveal === 'C' ? 1.0 : 0.0;

  drawLingfuSilhouette(ctx, 275, baseY, 2.35, { nodRad, wingOpen, reveal: state.reveal, glow, darkFactor: 0.08 });

  // Dimension brackets: 132 mm length, 112 mm height (ratio 0.85)
  ctx.strokeStyle = '#4b6357';
  ctx.fillStyle = '#2e4037';
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(120, baseY + 18); ctx.lineTo(430, baseY + 18);
  ctx.moveTo(106, baseY); ctx.lineTo(106, baseY - 263);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillText('L = 132 mm', 238, baseY + 34);
  ctx.fillText('H = 112 mm', 16, baseY - 142);
  ctx.fillText('(0.85)', 30, baseY - 126);

  // 2.4x Optical Loupe Inset on right side
  if (state.loupe) {
    const lx = 685, ly = 176, lr = 124;
    ctx.save();
    ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#e7efe9';
    ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    // Zoom directly onto dorsal crescent + lower warm glint seam!
    drawLingfuSilhouette(ctx, lx - 52, ly + 206, 4.9, { nodRad, wingOpen, reveal: state.reveal, glow, darkFactor: 0.1 });
    ctx.restore();

    ctx.strokeStyle = '#17211c';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.stroke();
    // Callout leader line from wing dorsal edge to loupe
    ctx.strokeStyle = '#b88c38';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(352, 178); ctx.lineTo(lx - lr, ly); ctx.stroke();
    ctx.fillStyle = '#b88c38';
    ctx.beginPath(); ctx.arc(352, 178, 4, 0, Math.PI * 2); ctx.fill();
  }
}

// --- 2. Card 贰: Silkscreen Density & Keepout DRC Canvas ---
function renderSilk() {
  const ctx = cvSilk.getContext('2d');
  const W = cvSilk.width, H = cvSilk.height;
  ctx.clearRect(0, 0, W, H);

  ctx.fillStyle = '#edf3ee';
  ctx.fillRect(0, 0, W, H);
  // Subtle cutting mat crosshair
  ctx.strokeStyle = 'rgba(54, 82, 68, 0.11)';
  for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  const pal = MASK_PALETTES[state.mask];
  const drc = checkSilkscreenDRC(state.density);
  const b = BOARD_METRICS.bounds;
  const scale = Math.min((W - 120) / b.width, (H - 84) / b.height);
  const ox = (W - b.width * scale) * 0.5;
  const oy = (H - b.height * scale) * 0.5 + 8;
  const px = x => ox + (x - b.minX) * scale;
  const py = y => oy + (b.maxY - y) * scale;

  // Drop shadow under PCB slab
  ctx.save();
  ctx.shadowColor = 'rgba(18, 30, 26, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.beginPath();
  EDGE_POLYGON.forEach(([x, y], i) => i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y)));
  ctx.closePath();
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.restore();

  // Clip inside Edge.Cuts
  ctx.save();
  ctx.beginPath();
  EDGE_POLYGON.forEach(([x, y], i) => i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y)));
  ctx.closePath();
  ctx.clip();

  // Copper tracks under soldermask
  ctx.strokeStyle = pal.copper;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const tr of COPPER_TRACKS) {
    ctx.lineWidth = Math.max(2.2, tr.width * scale * 1.25);
    ctx.beginPath();
    tr.pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y)));
    ctx.stroke();
  }

  // MCU & component outlines
  for (const c of COMPONENTS) {
    const cx = px(c.x - c.w / 2), cy = py(c.y + c.h / 2);
    ctx.strokeStyle = 'rgba(229, 190, 100, 0.48)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx, cy, c.w * scale, c.h * scale);
    if (c.kind === 'mcu') {
      ctx.fillStyle = pal.gold;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
          ctx.beginPath();
          ctx.arc(px(c.x - 8.89 + i * 2.54), py(c.y + side * 6.8), 0.72 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Feather-vein silkscreen (highlight overflow barbs in crimson if colliding!)
  const veins = generateFeatherVeins(state.density);
  for (const v of veins) {
    ctx.strokeStyle = v.kind === 'overflow' ? '#e54534' : pal.silk;
    ctx.lineWidth = v.kind === 'overflow' ? 2.4 : 1.9;
    ctx.beginPath();
    v.pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y)));
    ctx.stroke();
  }

  // Interface pads & keepout label boxes
  for (const f of INTERFACES) {
    const bad = drc.collisions.includes(f.id);
    // Connector gold pads
    const n = f.pins.length;
    const pitch = n > 1 ? Math.min(2.0, (f.w - 1.2) / (n - 1)) : 0;
    const sx = f.x - pitch * (n - 1) * 0.5;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = pal.gold;
      const gx = px(sx + i * pitch), gy = py(f.y), r = 0.72 * scale;
      if (i === 0) ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
      else { ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill(); }
    }
    // Label keepout box
    const lb = f.labelBox;
    const bx = px(lb.x), by = py(lb.y + lb.h), bw = lb.w * scale, bh = lb.h * scale;
    ctx.fillStyle = bad ? 'rgba(218, 52, 38, 0.28)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = bad ? '#ff4634' : 'rgba(229, 190, 100, 0.55)';
    ctx.lineWidth = bad ? 2.2 : 1;
    ctx.setLineDash(bad ? [5, 3] : []);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.setLineDash([]);
    ctx.fillStyle = bad ? '#ffd4cf' : pal.silk;
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.fillText(f.label, bx + 6, by + bh - 6);
  }

  // Mounting holes
  for (const mh of MOUNTING_HOLES) {
    ctx.fillStyle = pal.gold;
    ctx.beginPath(); ctx.arc(px(mh.x), py(mh.y), (mh.padMm / 2) * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#edf3ee';
    ctx.beginPath(); ctx.arc(px(mh.x), py(mh.y), (mh.drillMm / 2) * scale, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Crisp gold chamfered Edge.Cuts rim
  ctx.beginPath();
  EDGE_POLYGON.forEach(([x, y], i) => i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y)));
  ctx.closePath();
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Update DRC chip & verdict
  const badge = document.getElementById('silkDrcBadge');
  const note = document.getElementById('silkNote');
  if (drc.passed) {
    badge.className = 'hud-chip top-left ok';
    badge.textContent = `DRC 通过 · ${pal.label} · 0 处压字`;
    note.className = 'verdict';
    note.textContent = `当前疏密 ${Math.round(state.density * 100)}%（${drc.veinCount} 组羽脉）：四组接口文字框四周留白清晰，无丝印压字或焊盘侵入。`;
  } else {
    badge.className = 'hud-chip top-left alarm';
    badge.textContent = `朱红报警：${drc.collisions.length} 处丝印压字 (${drc.collisions.join(', ')})`;
    note.className = 'verdict is-alarm';
    note.textContent = `装饰过度（${Math.round(state.density * 100)}%）：过密羽脉已跨入 ${drc.collisions.join(' / ')} 丝印禁布区，实板丝印将遮挡接口代号！请退回 ≤ 72%。`;
  }
}

// --- 3. Card 叁: 4-Step Interface Tracer (Fig. 15-4) ---
function renderTrace() {
  const ctx = cvTrace.getContext('2d');
  const W = cvTrace.width, H = cvTrace.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f4f8f5';
  ctx.fillRect(0, 0, W, H);

  const iface = INTERFACES.find(f => f.id === state.ifaceId) || INTERFACES[0];
  const cols = [
    { n: '①', title: '面包板实物接线' },
    { n: '②', title: '原理图与网络名' },
    { n: '③', title: 'Rev.B 封装焊盘' },
    { n: '④', title: '异形板框实体位置' }
  ];
  const cw = W / 4;

  // Column dividers & titles
  for (let i = 0; i < 4; i++) {
    const x0 = i * cw;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(29, 41, 35, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, 40); ctx.lineTo(x0, H - 14); ctx.stroke();
    }
    ctx.fillStyle = '#103d40';
    ctx.font = '700 12.5px ui-monospace, -apple-system, sans-serif';
    ctx.fillText(`${cols[i].n} ${cols[i].title}`, x0 + 14, 58);
  }

  // ---- Step 1: Breadboard ESP32-C3 & jumper wires ----
  {
    const bx = 22, by = 84;
    // Mini breadboard plastic block
    ctx.fillStyle = '#f8f6ef';
    ctx.strokeStyle = '#9aa8a0';
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx, by, 166, 224);
    ctx.strokeRect(bx, by, 166, 224);
    // ESP32-C3 SuperMini board
    ctx.fillStyle = '#1b262c';
    ctx.fillRect(bx + 16, by + 22, 68, 128);
    ctx.strokeStyle = '#d9b15b';
    ctx.strokeRect(bx + 16, by + 22, 68, 128);
    ctx.fillStyle = '#eef4f1';
    ctx.font = '700 10.5px ui-monospace, Menlo, monospace';
    ctx.fillText('ESP32-C3', bx + 24, by + 44);
    ctx.fillStyle = '#8cb5ae';
    ctx.font = '600 9.5px ui-monospace, Menlo, monospace';
    const pinRows = [
      { label: 'GPIO4', g: 4, y: 66 },
      { label: 'GPIO5', g: 5, y: 86 },
      { label: 'GPIO6', g: 6, y: 106 },
      { label: 'GPIO7', g: 7, y: 126 },
      { label: '2/8/9 NC', g: -1, y: 142 }
    ];
    for (const p of pinRows) {
      const active = iface.gpios.includes(p.g);
      ctx.fillStyle = p.g === -1 ? '#c23928' : active ? '#f6d27a' : '#89a19c';
      ctx.fillText(p.label, bx + 22, by + p.y);
      ctx.fillStyle = active ? '#e5be64' : '#586c67';
      ctx.beginPath(); ctx.arc(bx + 78, by + p.y - 3, active ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // External module on right of breadboard
    ctx.fillStyle = '#124043';
    ctx.fillRect(bx + 112, by + 48, 42, 76);
    ctx.strokeStyle = '#e5be64';
    ctx.strokeRect(bx + 112, by + 48, 42, 76);
    ctx.fillStyle = '#f6e7c4';
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.fillText(iface.id.split('_')[1], bx + 121, by + 90);
    // Colored jumper wires
    iface.pins.forEach((pin, idx) => {
      const sy = by + 64 + idx * 20;
      ctx.strokeStyle = pin.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx + 78, sy);
      ctx.bezierCurveTo(bx + 94, sy - 8, bx + 98, sy + 8, bx + 112, by + 58 + idx * 16);
      ctx.stroke();
    });
    // Forbidden strapping note
    ctx.fillStyle = '#c23928';
    ctx.font = '600 10.5px ui-monospace, Menlo, monospace';
    ctx.fillText(`启动脚 ${FORBIDDEN_STRAPPING_GPIOS.join('/')} 悬空避让`, bx + 10, by + 206);
  }

  // ---- Step 2: Schematic Symbol & Net Labels ----
  {
    const sx = cw + 20, sy = 88;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1b2923';
    ctx.lineWidth = 1.5;
    ctx.fillRect(sx + 84, sy + 24, 82, 34 + iface.pins.length * 34);
    ctx.strokeRect(sx + 84, sy + 24, 82, 34 + iface.pins.length * 34);
    ctx.fillStyle = '#103d40';
    ctx.font = '700 12px ui-monospace, Menlo, monospace';
    ctx.fillText(iface.label, sx + 98, sy + 45);
    iface.pins.forEach((pin, idx) => {
      const y = sy + 68 + idx * 32;
      ctx.strokeStyle = '#17211c';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sx + 34, y); ctx.lineTo(sx + 84, y); ctx.stroke();
      // Net tag
      ctx.fillStyle = '#e4f0ec';
      ctx.strokeStyle = '#103d40';
      ctx.lineWidth = 1;
      ctx.fillRect(sx + 2, y - 11, 56, 20);
      ctx.strokeRect(sx + 2, y - 11, 56, 20);
      ctx.fillStyle = '#103d40';
      ctx.font = '700 10px ui-monospace, Menlo, monospace';
      ctx.fillText(pin.name, sx + 8, y + 3);
      ctx.fillStyle = '#17211c';
      ctx.fillText(`${pin.n} ${pin.net.split(' ')[0]}`, sx + 90, y + 3);
    });
    // Protection callout underneath
    ctx.fillStyle = '#4b5c53';
    ctx.font = '600 10.5px ui-monospace, Menlo, monospace';
    const extra = iface.id === 'J3_LED' ? 'GPIO4 -> AO3400 (4kHz)' :
      iface.id === 'J4_USB' ? '5V -> 1.0A PTC -> 470uF' :
      iface.id === 'J2_SRV' ? '470uF 近端滤波 + 共地' : 'I2C 4.7kΩ 上拉';
    ctx.fillText(extra, sx + 6, sy + 216);
  }

  // ---- Step 3: Real PCB Footprint & Pin-1 Square Pad ----
  {
    const fx = cw * 2 + 20, fy = 92;
    ctx.fillStyle = '#114043';
    ctx.fillRect(fx, fy, 170, 212);
    ctx.strokeStyle = '#e5be64';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(fx + 16, fy + 30, 138, 128);
    // Footprint pads
    const n = iface.pins.length;
    const span = 96;
    const step = n > 1 ? span / (n - 1) : 0;
    const startX = fx + 85 - span * 0.5;
    for (let i = 0; i < n; i++) {
      const gx = n === 1 ? fx + 85 : startX + i * step;
      const gy = fy + 92;
      ctx.fillStyle = '#e5be64';
      if (i === 0) ctx.fillRect(gx - 12, gy - 12, 24, 24);
      else { ctx.beginPath(); ctx.arc(gx, gy, 12, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#114043';
      ctx.beginPath(); ctx.arc(gx, gy, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f3d88c';
      ctx.font = '700 10.5px ui-monospace, Menlo, monospace';
      ctx.fillText(String(i + 1), gx - 3, gy + 28);
    }
    // Entry direction arrow (Rev.B right-angle side entry)
    ctx.strokeStyle = '#73e2c7';
    ctx.fillStyle = '#73e2c7';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx + 32, fy + 178); ctx.lineTo(fx + 132, fy + 178); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(fx + 132, fy + 178); ctx.lineTo(fx + 122, fy + 173); ctx.lineTo(fx + 122, fy + 183); ctx.closePath(); ctx.fill();
    ctx.font = '600 10.5px ui-monospace, Menlo, monospace';
    ctx.fillText('Pin-1 方盘 · Rev.B 卧式侧插', fx + 12, fy + 198);
  }

  // ---- Step 4: Shaped Wing PCB Physical Placement ----
  {
    const wx = cw * 3 + 12, wy = 88, ww = cw - 24, wh = 216;
    const b = BOARD_METRICS.bounds;
    const sc = Math.min((ww - 16) / b.width, (wh - 44) / b.height);
    const ox = wx + (ww - b.width * sc) * 0.5;
    const oy = wy + (wh - 30 - b.height * sc) * 0.5 + 8;
    const px = x => ox + (x - b.minX) * sc;
    const py = y => oy + (b.maxY - y) * sc;

    ctx.beginPath();
    EDGE_POLYGON.forEach(([x, y], i) => i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y)));
    ctx.closePath();
    ctx.fillStyle = '#114043';
    ctx.fill();
    ctx.strokeStyle = '#e5be64';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Draw all interfaces faint, highlight active one brightly!
    for (const f of INTERFACES) {
      const on = f.id === iface.id;
      const rx = px(f.x - f.w / 2), ry = py(f.y + f.h / 2);
      ctx.fillStyle = on ? '#ffbe4f' : 'rgba(229,190,100,0.3)';
      ctx.fillRect(rx, ry, f.w * sc, f.h * sc);
      if (on) {
        ctx.strokeStyle = '#ff5038';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(px(f.x), py(f.y), 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#103d40';
    ctx.font = '700 11px ui-monospace, Menlo, monospace';
    ctx.fillText(`坐标 (${iface.x.toFixed(1)}, ${iface.y.toFixed(1)}) mm`, wx + 6, wy + wh - 18);
    ctx.fillStyle = '#196d52';
    ctx.fillText(`方向：${iface.entryDir.split('（')[0]} · 净距 +4.12 mm`, wx + 6, wy + wh - 3);
  }

  document.getElementById('traceBadge').textContent = `${iface.label} · ${iface.title}`;
  document.getElementById('traceMeta').innerHTML = `
    <div class="trace-cell"><b>① 面包板</b>${iface.breadboardDesc}</div>
    <div class="trace-cell"><b>② 原理图</b>${iface.schematicDesc}</div>
    <div class="trace-cell"><b>③ 封装焊盘</b>${iface.footprintDesc}</div>
    <div class="trace-cell"><b>④ 异形板框</b>${iface.boardNote}</div>
  `;
}

// --- 4. Card 肆: Day vs Night Reading Focus Comparison ---
function renderLight() {
  const ctx = cvLight.getContext('2d');
  const W = cvLight.width, H = cvLight.height;
  const d = state.blinds; // 0 = 5200K bright day, 1 = dark night study

  // Interpolate wall & desk luminance from crisp 5200K day to quiet dark study
  const wallR = Math.round(238 * (1 - d) + 22 * d);
  const wallG = Math.round(243 * (1 - d) + 27 * d);
  const wallB = Math.round(239 * (1 - d) + 33 * d);
  ctx.fillStyle = `rgb(${wallR},${wallG},${wallB})`;
  ctx.fillRect(0, 0, W, H);

  // Venetian blinds diagonal sunlight stripes on left wall (fade as blinds close)
  if (d < 0.92) {
    ctx.fillStyle = `rgba(255, 252, 240, ${(1 - d) * 0.42})`;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(40 + i * 32, 0);
      ctx.lineTo(62 + i * 32, 0);
      ctx.lineTo(150 + i * 32, 240);
      ctx.lineTo(128 + i * 32, 240);
      ctx.closePath();
      ctx.fill();
    }
  }

  // White oak desk plane
  const deskR = Math.round(220 * (1 - d) + 38 * d);
  const deskG = Math.round(206 * (1 - d) + 32 * d);
  const deskB = Math.round(186 * (1 - d) + 26 * d);
  ctx.fillStyle = `rgb(${deskR},${deskG},${deskB})`;
  ctx.fillRect(0, 250, W, H - 250);
  ctx.strokeStyle = d > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(29,41,35,0.22)';
  ctx.beginPath(); ctx.moveTo(0, 250); ctx.lineTo(W, 250); ctx.stroke();

  // Open book beside Lingfu (tests whether wing light distracts reading!)
  ctx.save();
  ctx.translate(450, 266);
  ctx.fillStyle = d > 0.5 ? '#c6bfae' : '#fbfaf5';
  ctx.strokeStyle = d > 0.5 ? '#554d40' : '#9b9587';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 14); ctx.lineTo(145, 2); ctx.lineTo(295, 14); ctx.lineTo(280, 62); ctx.lineTo(145, 50); ctx.lineTo(16, 62);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(145, 2); ctx.lineTo(145, 50); ctx.stroke();
  // Text lines on open book
  ctx.strokeStyle = d > 0.5 ? 'rgba(42,36,30,0.45)' : 'rgba(42,46,42,0.28)';
  for (let r = 0; r < 5; r++) {
    ctx.beginPath(); ctx.moveTo(26, 20 + r * 8); ctx.lineTo(130, 15 + r * 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(162, 15 + r * 8); ctx.lineTo(264, 20 + r * 8); ctx.stroke();
  }
  ctx.restore();

  // Continuous gentle nod cycle (13.8 deg)
  const cyc = (state.elapsed * 0.65) % (Math.PI * 2);
  const nodPulse = Math.max(0, Math.sin(cyc));
  const nodRad = nodPulse * (13.8 * Math.PI / 180);
  const glow = state.lightMode === 'off' ? 0 : state.lightMode === 'always' ? 1.0 : Math.pow(nodPulse, 1.4);

  // If "always" on in dark study, draw distracting harsh spill halo reaching the open book
  if (state.lightMode === 'always' && d > 0.35) {
    const glare = ctx.createRadialGradient(255, 215, 8, 340, 260, 260);
    glare.addColorStop(0, `rgba(255, 198, 92, ${0.42 * d})`);
    glare.addColorStop(1, 'rgba(255, 180, 70, 0)');
    ctx.fillStyle = glare;
    ctx.fillRect(0, 0, W, H);
  }

  drawLingfuSilhouette(ctx, 235, 290, 2.05, {
    nodRad,
    wingOpen: 0,
    reveal: 'B',
    glow,
    darkFactor: d,
    showBaffle: state.lightMode !== 'always'
  });

  // Update badges & reading verdict
  const envLabel = d < 0.35 ? '5200K 北窗白日' : d < 0.72 ? '傍晚拉帘半暗' : '暗夜书斋';
  document.getElementById('outBlinds').textContent = envLabel;
  const badge = document.getElementById('lightBadge');
  const note = document.getElementById('lightNote');
  if (state.lightMode === 'always' && d > 0.55) {
    badge.className = 'hud-chip top-left alarm';
    badge.textContent = `${envLabel} · 持续常亮干扰阅读`;
    note.className = 'verdict is-alarm';
    note.textContent = '暗夜环境下持续常亮会在书页边缘制造长期余光对比，迫使视线不断离开文字——违背平静技术（Calm Tech）克制原则。';
  } else if (state.lightMode === 'off') {
    badge.className = 'hud-chip top-left';
    badge.textContent = `${envLabel} · 无光仅点头`;
    note.className = 'verdict';
    note.textContent = '完全无光在明亮白日依靠木身剪影清晰可读；但在暗夜书斋中，手掌靠近后的回应几乎无法被余光察觉。';
  } else {
    badge.className = 'hud-chip top-left ok';
    badge.textContent = `${envLabel} · 点头掠过 2200 K 一线微光`;
    note.className = 'verdict';
    note.textContent = '推荐方案：仅在 13.8° 点头起伏间经 3.2 mm 挡光檐掠过 1.6 s 温润微光，静止即暗，兼顾暗室反馈与长时阅读专注。';
  }
}

// --- Bind UI Controls ---
document.querySelectorAll('[data-reveal]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.reveal = btn.dataset.reveal;
    state.done.reveal = true;
    document.querySelectorAll('[data-reveal]').forEach(b => b.classList.toggle('is-on', b === btn));
    const labels = {
      A: ['宋尊侧影 0.85 · A 全藏式（零露边）', 'A 全藏试样完全隐藏深青板边，最贴近古器静穆轮廓，但闭翼时缺少“第二层羽翼”的工艺线索。'],
      B: ['宋尊侧影 0.85 · B 半露一线 2.2 mm（推荐）', 'B 半露试样在闭翼时仅于背脊露出 2.2 mm 深青沉金弧边，点头瞬间翼底掠过一线 2200 K 暖光，不破宋尊整体剪影。'],
      C: ['宋尊侧影 0.85 · C 开翼 75° 检修态', 'C 开翼态将胡桃木翼沿黄铜转轴向上翻起 75°，完整呈现深青羽脉电路板与四组接口，便于课堂拆装与教学检视。']
    };
    document.getElementById('revealBadge').textContent = labels[state.reveal][0];
    document.getElementById('revealNote').textContent = labels[state.reveal][1];
    updateDots();
    renderReveal();
  }, { signal });
});

document.getElementById('btnNod').addEventListener('click', () => {
  state.nodPlaying = true;
  state.nodPhase = 0.01;
  state.done.reveal = true;
  updateDots();
}, { signal });

document.getElementById('chkLoupe').addEventListener('change', e => {
  state.loupe = e.target.checked;
  renderReveal();
}, { signal });

document.querySelectorAll('[data-mask]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.mask = btn.dataset.mask;
    state.done.silk = true;
    document.querySelectorAll('[data-mask]').forEach(b => b.classList.toggle('is-on', b === btn));
    updateDots();
    renderSilk();
  }, { signal });
});

const rngDensity = document.getElementById('rngDensity');
const outDensity = document.getElementById('outDensity');
function setDensity(v) {
  state.density = clamp(Number(v), 0.25, 1.0);
  rngDensity.value = state.density.toFixed(2);
  outDensity.textContent = `${Math.round(state.density * 100)}%`;
  state.done.silk = true;
  updateDots();
  renderSilk();
}
rngDensity.addEventListener('input', e => setDensity(e.target.value), { signal });
document.getElementById('btnOverflow').addEventListener('click', () => setDensity(0.90), { signal });
document.getElementById('btnSafe').addEventListener('click', () => setDensity(0.58), { signal });

document.querySelectorAll('[data-iface]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.ifaceId = btn.dataset.iface;
    state.done.trace = true;
    document.querySelectorAll('[data-iface]').forEach(b => b.classList.toggle('is-on', b === btn));
    updateDots();
    renderTrace();
  }, { signal });
});

document.querySelectorAll('[data-light]').forEach(btn => {
  btn.addEventListener('click', () => {
    state.lightMode = btn.dataset.light;
    state.done.light = true;
    document.querySelectorAll('[data-light]').forEach(b => b.classList.toggle('is-on', b === btn));
    updateDots();
    renderLight();
  }, { signal });
});

const rngBlinds = document.getElementById('rngBlinds');
function setBlinds(v) {
  state.blinds = clamp(Number(v), 0, 1);
  rngBlinds.value = state.blinds.toFixed(2);
  state.done.light = true;
  updateDots();
  renderLight();
}
rngBlinds.addEventListener('input', e => setBlinds(e.target.value), { signal });
document.getElementById('btnNight').addEventListener('click', () => setBlinds(0.92), { signal });
document.getElementById('btnDay').addEventListener('click', () => setBlinds(0.12), { signal });

function tick(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  state.elapsed += dt;
  if (state.nodPlaying) {
    state.nodPhase += dt * 3.1;
    if (state.nodPhase >= Math.PI) {
      state.nodPhase = 0;
      state.nodPlaying = false;
    }
    renderReveal();
  }
  renderLight();
  rafId = requestAnimationFrame(tick);
}

// Initial render & deterministic automation hook
renderReveal();
renderSilk();
renderTrace();
renderLight();
rafId = requestAnimationFrame(tick);

window.__WING_LAB__ = {
  getState: () => ({ ...state, silkDrc: checkSilkscreenDRC(state.density), linkage: evalLinkage(0.6) }),
  setState: (patch = {}) => {
    if (patch.reveal) document.querySelector(`[data-reveal="${patch.reveal}"]`)?.click();
    if (patch.mask) document.querySelector(`[data-mask="${patch.mask}"]`)?.click();
    if (typeof patch.density === 'number') setDensity(patch.density);
    if (patch.ifaceId) document.querySelector(`[data-iface="${patch.ifaceId}"]`)?.click();
    if (patch.lightMode) document.querySelector(`[data-light="${patch.lightMode}"]`)?.click();
    if (typeof patch.blinds === 'number') setBlinds(patch.blinds);
    if (typeof patch.nodPhase === 'number') { state.nodPhase = patch.nodPhase; renderReveal(); }
    if (patch.markAllDone) { state.done = { reveal: true, silk: true, trace: true, light: true }; updateDots(); }
    renderReveal(); renderSilk(); renderTrace(); renderLight();
  },
  dispose: () => {
    cancelAnimationFrame(rafId);
    ac.abort();
  }
};
