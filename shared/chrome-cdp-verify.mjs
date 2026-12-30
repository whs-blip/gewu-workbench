/**
 * 《格物工坊》零依赖 Chrome CDP 自动化验真与高清截帧脚手架 (shared/verify-harness.mjs)
 * - 依赖 Node.js >= 22 内置 WebSocket & fetch，以及本机已安装的 Google Chrome / Chromium
 * - 供 Pack-00 以及后续 Pack-01 ～ Pack-17 的 verify.mjs 直接复用：
 *   自动启动本地静态服务器 -> 拉起无头 Chrome -> 监听 0 控制台报错 ->
 *   执行真实 JS 断言 -> 导出 1440×900 或 3840×2160 (4K) PNG 清样截图！
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

export function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('未在本机检测到 Chrome/Chromium，请通过环境变量 CHROME_PATH 指定可执行路径。');
}

export async function startLocalServer(rootDir, port = 8791) {
  const serverPath = path.join(rootDir, 'server.mjs');
  const child = spawn(process.execPath, [serverPath, `--port=${port}`, '--no-open'], {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return { child, baseUrl, stop: () => child.kill('SIGTERM') };
    } catch {
      // wait
    }
    await sleep(150);
  }
  child.kill('SIGTERM');
  throw new Error(`本地服务未在预期时间内启动 (${baseUrl})`);
}

export async function launchHeadlessChrome({ width = 1440, height = 900 } = {}) {
  const chromeBin = findChromeBinary();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gewu-chrome-'));
  const port = 9222 + Math.floor(Math.random() * 500);

  const chromeArgs = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    'about:blank'
  ];

  const proc = spawn(chromeBin, chromeArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

  let wsUrl = null;
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (r.ok) {
        const targets = await r.json();
        const page = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {
      // wait
    }
    await sleep(180);
  }

  if (!wsUrl) {
    proc.kill('SIGKILL');
    throw new Error('无头 Chrome CDP 调试端口未能就绪');
  }

  const client = await connectCDP(wsUrl);
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: false
  });

  const close = async () => {
    try { client.close(); } catch {}
    try { proc.kill('SIGTERM'); } catch {}
    await sleep(250);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };

  return { client, close };
}

function connectCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();

    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(event, fn) {
          if (!listeners.has(event)) listeners.set(event, []);
          listeners.get(event).push(fn);
        },
        close() {
          ws.close();
        }
      });
    });

    ws.addEventListener('message', ev => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(`CDP ${msg.error.message}`));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) fn(msg.params);
      }
    });

    ws.addEventListener('error', err => reject(err));
  });
}

export async function navigateAndWait(client, url, waitMs = 1800) {
  await client.send('Page.navigate', { url });
  await sleep(waitMs);
}

export async function evalJS(client, expression) {
  const res = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (res.exceptionDetails) {
    throw new Error(`Eval Error: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
  }
  return res.result?.value;
}

export async function captureScreenshot(client, outputPngPath) {
  const res = await client.send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(outputPngPath), { recursive: true });
  fs.writeFileSync(outputPngPath, Buffer.from(res.data, 'base64'));
  return outputPngPath;
}

export function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}
