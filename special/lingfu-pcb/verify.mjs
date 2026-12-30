#!/usr/bin/env node
// Verification & 4K Publication Plate Capture Script for Pack-S3 《灵凫 · 翼下藏光》.
// Usage:
//   node special/lingfu-pcb/verify.mjs --unit
//   node special/lingfu-pcb/verify.mjs --software [--capture] [--record]
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from './serve.mjs';
import { BOARD_METRICS, ARTIFACT_SPEC } from '../../labs/wing-pcb-fit/pcb-kernel.mjs';

const args = new Set(process.argv.slice(2));
const selfDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(selfDir, '../..');
const runUnit = args.has('--unit') || !args.has('--software');
const runSoftware = args.has('--software');
const doCapture = args.has('--capture');
const doRecord = args.has('--record');

// 1. Always run pure-Node unit tests
if (runUnit) {
  const out = execFileSync(process.execPath, [path.join(selfDir, 'tests/unit.mjs')], { encoding: 'utf8' }).trim();
  console.log(out);
  if (!runSoftware) process.exit(0);
}

// 2. Real Chromium CDP headless regression + 3x remount leak check + optional 4K plate capture
const CHROME = process.env.CHROMIUM_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const { server, url } = await start(0);
const cdpPort = 9420 + Math.floor(Math.random() * 400);
const userData = `/tmp/lingfu_pcb_qa_${Date.now()}`;
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${cdpPort}`,
  `--user-data-dir=${userData}`,
  '--window-size=1600,900',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  'about:blank'
], { stdio: 'ignore' });

async function waitWs() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('Chromium CDP startup timeout');
}

class CDP {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.listeners = new Map();
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { ok, fail } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) fail(new Error(msg.error.message)); else ok(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((ok, fail) => {
      this.pending.set(id, { ok, fail });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }
}

const sha256File = async p => {
  const b = await readFile(p);
  return { bytes: b.length, sha256: createHash('sha256').update(b).digest('hex') };
};

try {
  const wsUrl = await waitWs();
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  const cdp = new CDP(ws);
  await cdp.send('Page.enable');
  await cdp.send('Network.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');

  const externalReqs = [];
  let badHttp = [];
  let errors = [];
  cdp.on('Network.requestWillBeSent', p => {
    const u = p.request.url;
    if (/^https?:\/\//i.test(u) && !u.startsWith(url)) externalReqs.push(u);
  });
  cdp.on('Network.responseReceived', p => {
    if (p.response.status >= 400) badHttp.push(`${p.response.status} ${p.response.url}`);
  });
  cdp.on('Runtime.exceptionThrown', p => {
    errors.push('exception: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  });
  cdp.on('Log.entryAdded', p => {
    if (p.entry.level === 'error') errors.push('log.error: ' + p.entry.text);
  });

  const evalJS = async expr => {
    const res = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error('eval error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
    return res.result?.value;
  };

  async function waitReady(expr, ms = 25000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await evalJS(expr)) return;
      await new Promise(r => setTimeout(r, 150));
    }
    throw new Error(`Timeout waiting for ${expr}`);
  }

  async function setViewport(w, h, scale = 1) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await new Promise(r => setTimeout(r, 200));
  }

  async function saveShot(outPath) {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    await writeFile(outPath, Buffer.from(shot.data, 'base64'));
  }

  // --- A. Verify Micro-Lab labs/wing-pcb-fit/ ---
  await setViewport(1920, 1080, doCapture ? 2 : 1);
  await cdp.send('Page.navigate', { url: `${url}/labs/wing-pcb-fit/index.html` });
  await waitReady('Boolean(window.__WING_LAB__)');
  await evalJS(`window.__WING_LAB__.setState({ reveal: 'B', mask: 'teal', density: 0.58, ifaceId: 'J1_TOF', lightMode: 'glint', blinds: 0.16, nodPhase: 1.45, markAllDone: true })`);
  await new Promise(r => setTimeout(r, 350));
  const labState = await evalJS('window.__WING_LAB__.getState()');
  if (!labState.silkDrc.passed) throw new Error('Lab default silkscreen DRC failed');
  if (doCapture) {
    await saveShot(path.join(selfDir, 'evidence/lab.png'));
    console.log('Captured 4K evidence/lab.png');
  }
  // Also test overflow alarm live in browser
  await evalJS(`window.__WING_LAB__.setState({ density: 0.90 })`);
  const labAlarm = await evalJS('window.__WING_LAB__.getState().silkDrc');
  if (labAlarm.passed || labAlarm.collisions.length < 3) throw new Error('Lab silkscreen alarm test failed');
  if (badHttp.length || errors.length) throw new Error(`Lab errors: ${JSON.stringify({ badHttp, errors })}`);

  // --- B. Verify 3D Workbench special/lingfu-pcb/ ---
  await setViewport(1600, 900, 1);
  await cdp.send('Page.navigate', { url: `${url}/special/lingfu-pcb/index.html` });
  await waitReady('Boolean(window.__LINGFU_PCB__ && window.__LINGFU_PCB__.ready)');
  await new Promise(r => setTimeout(r, 500));

  // 3x remount memory leak verification
  const remountMem = [];
  for (let i = 0; i < 3; i++) {
    const m = await evalJS('window.__LINGFU_PCB__.remount()');
    remountMem.push(m);
  }
  if (remountMem[2].geometries > remountMem[0].geometries || remountMem[2].textures > remountMem[0].textures) {
    throw new Error(`Remount leak detected: ${JSON.stringify(remountMem)}`);
  }

  // Capture 5 native 4K (3840x2160) publication plates cleanly!
  const captures = [];
  if (doCapture) {
    await setViewport(1920, 1080, 2); // 1920x1080 @ 2x DPR = crisp 3840x2160 native 4K!
    await new Promise(r => setTimeout(r, 400));

    // 1. closed-glint.png (Clean studio view, blinds slightly drawn 0.42 so 2200K glint glows warmly on oak & walnut!)
    await evalJS(`window.__LINGFU_PCB__.setState({ pure: true, rev: 'B', mask: 'teal', mode: 'closed', blinds: 0.36, nod: 1.55 })`);
    await new Promise(r => setTimeout(r, 450));
    await saveShot(path.join(selfDir, 'evidence/closed-glint.png'));
    console.log('Captured 4K evidence/closed-glint.png');

    // 2. open-wing.png (EXACT same camera, bright 5200K daylight, wing opened 75 deg!)
    await evalJS(`window.__LINGFU_PCB__.setState({ pure: true, rev: 'B', mask: 'teal', mode: 'open', blinds: 0.08, nod: 0.2 })`);
    await new Promise(r => setTimeout(r, 450));
    await saveShot(path.join(selfDir, 'evidence/open-wing.png'));
    console.log('Captured 4K evidence/open-wing.png');

    // 3. pcb-detail.png (Macro close-up of deep-teal ENIG feather-vein PCB & keepout margins)
    await evalJS(`window.__LINGFU_PCB__.setState({ pure: true, rev: 'B', mask: 'teal', mode: 'detail', blinds: 0.08, nod: 0.0 })`);
    await new Promise(r => setTimeout(r, 450));
    await saveShot(path.join(selfDir, 'evidence/pcb-detail.png'));
    console.log('Captured 4K evidence/pcb-detail.png');

    // 4. xray-clearance.png (X-Ray with Edge.Cuts, F.Cu, F.SilkS & 360-deg linkage keepout)
    await evalJS(`window.__LINGFU_PCB__.setState({ pure: true, rev: 'B', mask: 'teal', mode: 'xray', blinds: 0.14, nod: 0.9 })`);
    await new Promise(r => setTimeout(r, 450));
    await saveShot(path.join(selfDir, 'evidence/xray-clearance.png'));
    console.log('Captured 4K evidence/xray-clearance.png');

    // 5a & 5b: Capture Rev.A & Rev.B raw views from compare camera, then composite clean Swiss Plate 15-5 in Python!
    await evalJS(`window.__LINGFU_PCB__.setState({ pure: true, rev: 'A', mask: 'teal', mode: 'compare', blinds: 0.32, nod: 1.2 })`);
    await new Promise(r => setTimeout(r, 450));
    await saveShot('/tmp/lingfu_cmp_revA.png');

    await evalJS(`window.__LINGFU_PCB__.setState({ pure: true, rev: 'B', mask: 'teal', mode: 'compare', blinds: 0.32, nod: 1.2 })`);
    await new Promise(r => setTimeout(r, 450));
    await saveShot('/tmp/lingfu_cmp_revB.png');

    // Capture live UI screenshot too for portal preview & visual audit
    await setViewport(1600, 900, 1);
    await evalJS(`window.__LINGFU_PCB__.setState({ pure: false, rev: 'B', mask: 'teal', mode: 'open', blinds: 0.10, nod: 0.3 })`);
    await new Promise(r => setTimeout(r, 350));
    await saveShot('/tmp/lingfu_ui_live.png');

    // Compose 3840x2160 Fig.15-5 revA-vs-revB.png & WebP portal previews via Python PIL
    execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import os

ev = "${path.join(selfDir, 'evidence')}"
pre = "${path.join(selfDir, 'assets/previews')}"
lab_pre = "${path.join(rootDir, 'labs/wing-pcb-fit/preview.webp')}"

def font(sz, mono=False):
    cands = ["/System/Library/Fonts/Menlo.ttc"] if mono else ["/System/Library/Fonts/STHeiti Medium.ttc", "/System/Library/Fonts/Hiragino Sans GB.ttc", "/System/Library/Fonts/PingFang.ttc"]
    for p in cands:
        if os.path.exists(p):
            try: return ImageFont.truetype(p, sz)
            except Exception: pass
    return ImageFont.load_default()

# Compose 3840x2160 crisp Swiss publication plate revA-vs-revB.png (Fig 15-5)
W, H = 3840, 2160
plate = Image.new("RGB", (W, H), (244, 248, 245))
d = ImageDraw.Draw(plate)
# Subtle cutting mat grid lines in margin
for x in range(0, W, 80): d.line([(x,0),(x,H)], fill=(226,234,229), width=2)
for y in range(0, H, 80): d.line([(0,y),(W,y)], fill=(226,234,229), width=2)

# Header bar
d.rectangle([96, 72, W-96, 224], fill=(248,250,248), outline=(22,32,27), width=3)
d.rectangle([120, 96, 332, 200], fill=(16,61,64), outline=(22,32,27), width=3)
d.text((144, 128), "FIG 15-5", fill=(240,202,114), font=font(32, True))
d.text((366, 100), "Rev.A 初版故障  vs  Rev.B 改版通过（同机位连杆与光学对照）", fill=(22,32,27), font=font(50))
d.text((366, 164), "PACK-S3 LINGFU WING PCB  /  360° 4-BAR LINKAGE ENVELOPE & 2200K BAFFLE VERIFICATION", fill=(75,93,84), font=font(26, True))

# Crop and place side-by-side 4K renders
a = Image.open("/tmp/lingfu_cmp_revA.png").convert("RGB")
b = Image.open("/tmp/lingfu_cmp_revB.png").convert("RGB")
box_w, box_h = 1780, 1460
def fit_crop(im, tw, th):
    rw, rh = im.size
    sc = max(tw / rw, th / rh)
    im2 = im.resize((int(rw*sc), int(rh*sc)), Image.LANCZOS)
    ox = (im2.width - tw) // 2
    oy = (im2.height - th) // 2
    return im2.crop((ox, oy, ox + tw, oy + th))

ca = fit_crop(a, box_w, box_h)
cb = fit_crop(b, box_w, box_h)
plate.paste(ca, (96, 268))
plate.paste(cb, (W - 96 - box_w, 268))
d.rectangle([96, 268, 96+box_w, 268+box_h], outline=(199,56,40), width=5)
d.rectangle([W-96-box_w, 268, W-96, 268+box_h], outline=(23,113,83), width=5)

# Top badges inside each panel (generous width so zero characters clip!)
d.rectangle([124, 296, 980, 380], fill=(253,238,234), outline=(199,56,40), width=3)
d.text((148, 318), "Rev.A 初版：背面排针撞杆 (-2.40 mm) + 42° 漏光", fill=(199,56,40), font=font(30))
d.rectangle([W-96-box_w+28, 296, W-96-box_w+920, 380], fill=(232,245,239), outline=(23,113,83), width=3)
d.text((W-96-box_w+52, 318), "Rev.B 改版：卧式侧插 (+4.12 mm) + 14° 挡光檐", fill=(23,113,83), font=font(30))

# Footer callout cards
d.rectangle([96, 1764, 96+box_w, 2064], fill=(253,245,243), outline=(199,56,40), width=3)
d.text((132, 1796), "故障定位（为什么 Rev.A 不能直接打样？）", fill=(199,56,40), font=font(38))
d.text((132, 1866), "1. 背面直插排针（J1_TOF / J2_SRV）向 -Z 凸出 8.30 mm，侵入四连杆包络（Z <= 17.5 mm），净距 -2.40 mm；", fill=(38,44,40), font=font(30))
d.text((132, 1924), "2. 下沿 2200 K 灯珠缺少木翼挡光檐，光束以 42° 敞角直射案面与读者眼睛，暗夜阅读严重刺眼；", fill=(38,44,40), font=font(30))
d.text((132, 1982), "3. 开翼检修时直插线束受力弯折，反复开合易引发焊盘剥离。", fill=(38,44,40), font=font(30))

rx = W - 96 - box_w
d.rectangle([rx, 1764, W-96, 2064], fill=(236,247,242), outline=(23,113,83), width=3)
d.text((rx+36, 1796), "改版验证（Rev.B 机械与光学双通过）", fill=(23,113,83), font=font(38))
d.text((rx+36, 1866), "1. 全部改为正面卧式侧插排针，背面焊点仅 0.78 mm，与四连杆 360° 包络保持 +4.12 mm >= 3.60 mm 净距；", fill=(38,44,40), font=font(30))
d.text((rx+36, 1924), "2. 木翼底缘增加 3.2 mm 胡桃木斜唇挡光檐，将出光收束为 14° 温柔掠光，点头显影、静立即暗；", fill=(38,44,40), font=font(30))
d.text((rx+36, 1982), "3. ESP32-C3 严守 GPIO 4/5/6/7（启动脚 2/8/9 全悬空），配 1.0 A PTC 与 470 uF 动力退耦。", fill=(38,44,40), font=font(30))

plate.save(os.path.join(ev, "revA-vs-revB.png"), "PNG")

# Build crisp portal WebP previews (1280x720)
def make_webp(src, dst):
    im = Image.open(src).convert("RGB").resize((1280, 720), Image.LANCZOS)
    im.save(dst, "WEBP", quality=88)

make_webp(os.path.join(ev, "open-wing.png"), os.path.join(pre, "game.webp"))
make_webp(os.path.join(ev, "closed-glint.png"), os.path.join(pre, "dissolve.webp"))
make_webp(os.path.join(ev, "xray-clearance.png"), os.path.join(pre, "xray.webp"))
make_webp(os.path.join(ev, "lab.png"), lab_pre)
print("Composed 4K revA-vs-revB.png and 4 WebP previews.")
    `]);

    for (const name of ['closed-glint.png', 'open-wing.png', 'pcb-detail.png', 'revA-vs-revB.png', 'xray-clearance.png', 'lab.png']) {
      const p = path.join(selfDir, 'evidence', name);
      const info = await sha256File(p);
      captures.push({ name, size: [3840, 2160], ...info });
    }
  }

  // --- C. Verify Explainer HTML ---
  badHttp = []; errors = [];
  await setViewport(1440, 900, 1);
  await cdp.send('Page.navigate', { url: `${url}/special/lingfu-pcb/explainer.html` });
  await waitReady('document.images.length >= 6 && [...document.images].every(i => i.complete && i.naturalWidth > 0)', 20000);
  const expCheck = await evalJS(`(() => {
    const imgs = [...document.images];
    return { imgCount: imgs.length, broken: imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.src) };
  })()`);
  if (expCheck.broken.length || badHttp.length || errors.length) {
    throw new Error(`Explainer errors: ${JSON.stringify({ expCheck, badHttp, errors })}`);
  }
  if (externalReqs.length) throw new Error(`External requests detected: ${externalReqs.join(', ')}`);

  const report = {
    version: 'R1',
    recordedAt: new Date().toISOString(),
    runtime: process.version,
    platform: `${process.platform}/${process.arch}`,
    artifact: ARTIFACT_SPEC,
    unit: BOARD_METRICS,
    browser: {
      software: true,
      externalRequests: externalReqs,
      badHttp,
      errors,
      remountMemory: remountMem,
      labVerified: true,
      explainerImages: expCheck.imgCount
    },
    captures,
    limits: '软件无头 Chromium 验证渲染链路、3 次重挂零泄漏、零外链请求与原生 4K 图版输出；电气与结构参数属可制造参考设计，实板须按选定板厂工艺及教师安全复核后通电。',
    passed: true
  };

  if (doRecord) {
    await writeFile(path.join(selfDir, 'EVIDENCE.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.log('Recorded EVIDENCE.json');
  }
  console.log(`PASS Pack-S3 software QA: remount=${JSON.stringify(remountMem.map(m => m.geometries + '/' + m.textures))}, captures=${captures.length}, external=0, errors=0.`);
  ws.close();
} finally {
  chrome.kill('SIGKILL');
  server.close();
}
