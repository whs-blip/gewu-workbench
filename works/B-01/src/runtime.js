// B-01 对共享 EngineShell 的运行期增量：不改写底座，只挂载本案的观测、相机与声景。
import {$, element} from '../../../shared/ui.js';
import {createFrameProbe, drawOpticalHistogram, formatOptical, paintMeter} from './optical.js';
import {tartrateRotation} from './science.js';

const DEG = Math.PI / 180;

/** 与场景构图匹配的导演机位；aspect 越小越后退，保证器物与光具座不被裁断。 */
export function cameraSnapshot(aspect) {
  const target = [0.022, 0.160, -0.014];
  const d = Math.max(1.32, 0.92 / (2 * Math.tan(15 * DEG) * Math.max(aspect, 0.2)));
  const polar = 76 * DEG, azimuth = 24 * DEG;
  const x = target[0] + Math.sin(polar) * Math.sin(azimuth) * d;
  const y = target[1] + Math.cos(polar) * d;
  const z = target[2] + Math.sin(polar) * Math.cos(azimuth) * d;
  return {ortho: false, pos: [x, y, z], target, zoom: 1};
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ensureAudio(shell) {
  const audio = shell.scene.audio;
  if (audio.enabled) return true;
  const button = $('audio');
  button.click();
  for (let i = 0; i < 80 && !audio.enabled; i++) await sleep(25);
  return audio.enabled;
}

function addSoundButtons(shell) {
  const host = $('sounds');
  if (!host) return;
  const choice = element('div', null, 'choice');
  choice.id = 'b01-sounds';
  const celadon = element('button', '青瓷泛音');
  celadon.title = '合成一笔清越的釉面泛音';
  celadon.onclick = async () => {
    if (!(await ensureAudio(shell))) return;
    shell.scene.audio.tone('瓷', .75, [-.17, .27, -.015], shell.scene.audio.hit);
  };
  const piezo = element('button', '晶格压电');
  piezo.title = '高频石英压电微鸣（合成，无采样）';
  piezo.onclick = async () => {
    if (!(await ensureAudio(shell))) return;
    const audio = shell.scene.audio, c = audio.ctx, t = c.currentTime;
    for (const [f, gain, decay] of [[5120, .14, .22], [6480, .10, .26], [7940, .065, .31]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.00001, t);
      g.gain.linearRampToValueAtTime(gain, t + .004);
      g.gain.exponentialRampToValueAtTime(.00001, t + decay);
      o.connect(g).connect(audio.master);
      o.start(t); o.stop(t + decay + .02);
    }
  };
  choice.append(celadon, piezo);
  host.append(choice);
}

function relabel() {
  const strike = $('strike');
  if (strike) {
    strike.title = '从零点显影开片（空格）';
    const knobsHeading = document.querySelector('#knobs > h3');
    if (knobsHeading) knobsHeading.textContent = '暗房光场 · 天青釉';
  }
  const viewport = $('viewport');
  if (viewport) viewport.setAttribute('aria-label', '手性晶格与宋瓷冰裂三维视口，空格从零显影，X 打开 X-Ray，H 隐藏界面');
  const reset = $('reset');
  if (reset) reset.title = '复位到显影前';
}

/**
 * 安装本案运行期钩子。调用方必须先 suspend 帧调度，安装后再恢复。
 * 所有额外 DOM 监听都绑定在 shell.controller.signal 上，随 dispose 释放。
 */
export function installB01Runtime(shell) {
  const {scene, controller} = shell;
  const signal = controller.signal;
  const stageScene = scene.scene;
  // 共享影棚地板与本场景的玄武岩台重复，隐藏其一。
  for (const child of stageScene.children) {
    if (child.isMesh && child.geometry?.type === 'PlaneGeometry') {
      child.visible = false; child.raycast = () => {};
    }
  }

  // 镜头：用本案构图替换复位，并接管复位按钮。
  const resetCamera = () => scene.view.restore(cameraSnapshot(window.innerWidth / Math.max(1, window.innerHeight)));
  scene.view.reset = resetCamera;
  resetCamera();
  $('resetCamera').addEventListener('click', resetCamera, {signal});

  // 真实画布下采样：每 4 帧（capture 时每帧）读 160×90。
  const probe = createFrameProbe();
  const optical = shell.optical = {latest: null, frames: 0, error: null, probe};
  const originalRender = scene.render;
  scene.render = function (state, k, s, now) {
    const out = originalRender.call(this, state, k, s, now);
    optical.frames++;
    if (!optical.latest || state.capture || optical.frames % 4 === 0) {
      const m = probe.sample(scene.canvas);
      if (m) {
        m.tick = s.tick; m.mode = state.mode; m.xray = !!state.xray; m.channel = state.channel;
        m.meanCollapse = k.meanCollapse; m.chiralityBias = k.chiralityBias;
        m.knobs = {...k};
        optical.latest = m; paintMeter(m);
      } else if (!optical.error) {
        optical.error = probe.lastError || '画布读出失败';
        console.warn('B-01 optical probe:', optical.error);
      }
    }
    return out;
  };

  // 分析器泳道：用真实像素的 32 阶 L* 直方图替换默认摆角曲线。
  const originalPaint = shell.stats.paint;
  shell.profiler = (canvas) => drawOpticalHistogram(canvas, optical.latest);
  shell.stats.paint = function (now, raw, stat, line, external) {
    originalPaint.call(shell.stats, now, raw, stat, line, shell.profiler);
    $('measure').textContent = formatOptical(optical.latest);
    const hits = $('hitCount'); if (hits) hits.textContent = '固定子步 1/120 s';
    const values = shell.tape?.values;
    if (values) {
      const ee = values.chiralityBias, alpha = tartrateRotation(ee);
      const eeEl = $('b01-ee'), alphaEl = $('b01-alpha');
      if (eeEl) eeEl.textContent = (ee >= 0 ? '+' : '') + ee.toFixed(2);
      if (alphaEl) alphaEl.textContent = (alpha >= 0 ? '+' : '') + alpha.toFixed(2) + '°';
    }
  };

  // 让本案的谱系可见：打开分析器并渲染一帧，避免首屏空图。
  document.querySelector('[data-pane="profiler"]')?.click();
  shell.render();

  addSoundButtons(shell);
  relabel();
  return {optical, cameraSnapshot};
}
