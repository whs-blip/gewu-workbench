import * as THREE from 'three/webgpu';
import {
  Fn,
  abs,
  clamp,
  color,
  cos,
  cross,
  dFdx,
  dFdy,
  dot,
  faceDirection,
  float,
  interleavedGradientNoise,
  length,
  max,
  min,
  mix,
  normalView,
  normalize,
  pass,
  positionLocal,
  positionView,
  renderOutput,
  screenCoordinate,
  sign,
  sin,
  smoothstep,
  sqrt,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4
} from 'three/tsl';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  TABLE_W,
  TABLE_D,
  HALF_W,
  HALF_D,
  BALL_R,
  BALL_DEFS,
  POCKETS,
  TOTAL_FRAMES,
  STRIKE_FRAME,
  FILM_FPS,
  EASINGS,
  createBallsState,
  stepPhysicsSubstep,
  bakeShotTimeline,
  search60Shots
} from './physics.js';
import { BilliardSoundEngine, synthesizeImpactPreview } from './audio.js';

const $ = id => document.getElementById(id);

// Honor ?clean=1 from first paint (vitrine-visual-qa Stage Protocol §3.4)
const urlParams = new URLSearchParams(location.search);
if (urlParams.get('clean') === '1') {
  document.body.classList.add('clean');
}

// Exact full-frame (24 mm vertical gate) focal length <-> vertical FOV conversion (vitrine-visual-qa)
function focalMmToVFov(mm) {
  return (2 * Math.atan(12 / Math.max(12, mm)) * 180) / Math.PI;
}

// Pixel-budget DPR helper (vitrine-threejs-webgpu renderer-bootstrap.md §1)
function computePixelBudgetDpr(cssW, cssH, maxDpr = 2, pixelBudget = 3_800_000) {
  const nativeDpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const area = Math.max(1, cssW || 1) * Math.max(1, cssH || 1);
  const budgetDpr = Math.sqrt(pixelBudget / area);
  return Math.max(Math.min(nativeDpr, 1), Math.min(nativeDpr, maxDpr, budgetDpr));
}

// Mikkelsen 2010 screen-space procedural bump normal (vitrine-threejs-webgpu tsl-surface-and-bump.md §1)
function proceduralBumpNormal(heightNode, reliefMeters = 0.001) {
  const scale = typeof reliefMeters === 'number' ? float(reliefMeters) : reliefMeters;
  const dPx = dFdx(positionView);
  const dPy = dFdy(positionView);
  const vN = normalize(normalView);
  const r1 = cross(dPy, vN);
  const r2 = cross(vN, dPx);
  const fDet = dot(dPx, r1).mul(faceDirection);
  const denom = max(abs(fDet), float(1e-7));
  const vGrad = sign(fDet).mul(
    r1.mul(dFdx(heightNode).mul(scale)).add(r2.mul(dFdy(heightNode).mul(scale)))
  );
  const rawSlope = vGrad.div(denom);
  const slopeLen = length(rawSlope);
  const clamped = rawSlope.mul(min(slopeLen, float(1.1)).div(max(slopeLen, float(1e-6))));
  return normalize(vN.sub(clamped));
}

// 8-Step Curriculum Metadata & "对 AI 这样说" Prompts
const STEPS = [
  {
    id: 0,
    theme: 'baize',
    sub: '全链路 8 道白盒工序合拢 · Vitrine 电影级光学与物理校准',
    title: '这一杆，全是用代码写出来的',
    desc: '点选上方 1～8 号台球可逐层拆开三维网格与焦距压缩、53 件入场时间线、缓动曲线、60 杆刚体寻优、TSL 微凹凸公式木纹、物理模态撞球声、按帧总控与宏块压缩；也可点击右上「亲手瞄准打一杆」亲自挥杆击球。',
    prompt: '请用代码生成一部 12 秒 60fps 确定性三维台球短片：Three.js 搭真开孔球桌、三罩吊灯软箱 PMREM 与 85mm 长焦，53 个构件按 36ms 错峰入场，Cubic.InOut 缓入缓出推镜，1920Hz 刚体求解试打 60 杆挑出黑八进袋杆，TSL 公式写微凹凸胡桃木纹与接触 AO，噪声+模态共振合成撞球声，按帧号确定性总控并按 -14 LUFS 准出。',
    diagTitle: '八颗台球 · 八道确定性制片工种（点击任意球号直达）'
  },
  {
    id: 1,
    theme: 'cream',
    sub: '① Three.js · 几何细分、软箱布光与全画幅焦距压缩',
    title: '搭三维世界：面越多越圆，长焦压出电影质感',
    desc: '拖动「球体细分」从 6 段拉到 48 段，观察 72 个生硬三角面如何变成圆润球体；再拉动「镜头真实焦距（24mm 广角 ⇄ 105mm 微距长焦）」，自动滑动变焦保持球体大小不变，亲眼看清长焦如何压缩背景空间！',
    prompt: '“用 Three.js 搭真开孔台球桌与 15 颗球场景，球体细分 48 段，配顶置三罩台球灯软箱反射与 85mm（vFOV 16.1°）电影长焦镜头。”',
    diagTitle: '球体经纬细分三角面剖解 & 24–105mm 光学视角对照'
  },
  {
    id: 2,
    theme: 'cream',
    sub: '② Anime.js · 时间线与错峰编排 (Stagger)',
    title: '编排动作：53 件精密构件谁先落位、隔多少毫秒',
    desc: '整张球桌共有 53 个独立零件（车削桌腿×4、开孔石板与木框×3、斜切 K-66 胶边×6、锻造黄铜牛皮袋斗×6、菱形母贝星位×18、台球×16）。0 ms 齐砸像一块死砖；错开 36 ms 立刻长出精密机械组装韵律。',
    prompt: '“用时间线编排球桌 53 个部件入场：按桌腿、开孔台面、斜切胶边、黄铜皮袋口、母贝星位、台球分组，每件依次错开 36 毫秒落位。”',
    diagTitle: '53 构件入场甘特时间线（红线为当前帧）'
  },
  {
    id: 3,
    theme: 'cream',
    sub: '③ Tween.js · 缓动曲线 (Easing Curve)',
    title: '调整手感：线越平跑得越快，缓入缓出才像电影',
    desc: '同样的路程和总耗时，匀速（Linear）像死板的监控探头；先加速再减速（Cubic.InOut）才有摄影师推轨的呼吸感；冲过头再拉回（Back.Out）则让零件卡入榫槽时自带清脆弹性。',
    prompt: '“镜头推进用缓动函数控制：推镜选 Cubic.InOut 缓入缓出，球桌零件落位用 Back.Out 微回弹，不要机械匀速。”',
    diagTitle: '三球同程同耗时赛跑 · 位置—时间刻度图'
  },
  {
    id: 4,
    theme: 'cream',
    sub: '④ Ammo / 刚体求解器 · 1,920 Hz 固定步长与 60 杆寻优',
    title: '算物理：每秒 1,920 步，试打 60 杆挑出神准一杆',
    desc: '片头一杆把黑 8 送进底袋绝不是手调假路径，而是设好球重 170g、弹性 0.95、摩擦 0.20，让物理引擎批量试打 60 个角度自动挑出来的！点击下方俯视球路图中的进袋线即可切换实机回放。',
    prompt: '“做 1920Hz 固定步长刚体碰撞与无滑滚动，设球重 170g、摩擦 0.20、弹性 0.95；批量试打 60 个角度，自动挑出黑八进袋的一杆。”',
    diagTitle: '60 杆自动试打轨迹扇面图（金线为黑八进袋杆，点击切换）'
  },
  {
    id: 5,
    theme: 'baize',
    sub: '⑤ TSL Textures · 数学公式木纹、微凹凸法线与接触 AO',
    title: '写材质：零外部贴图，Mikkelsen 导数算出木孔立体高光',
    desc: '不用一张外部木纹 JPG！直接用 WebGPU TSL 节点公式算出胡桃木年轮湍流、屏幕空间 dFdx/dFdy 微凹凸法线、台呢掠射绒感（Sheen）与 16 球实时接触暗影（Contact AO），断网永不丢贴图。',
    prompt: '“用 TSL 程序化着色器生成胡桃木年轮与 dFdx/dFdy 微凹凸法线、台呢丝绒掠射光泽、球底接触暗影及酚醛双层清漆，不要外部贴图。”',
    diagTitle: 'TSL 胡桃木年轮湍流与微凹凸公式实时切片'
  },
  {
    id: 6,
    theme: 'baize',
    sub: '⑥ SuperCollider / Web Audio · 物理模态声学与球房混响',
    title: '造声音：3ms 瞬态噪声 + 四阶球体共振 + 台呢滚动声',
    desc: '真实撞球声 = 短促带通冲击噪声 + 酚醛球体四阶本征共振，外加球滚动擦过台呢的粉红噪声细响与 0.52s 木饰球房混响。碰撞速度直接驱动音量与滤波亮度！（点右上开启声音试听）',
    prompt: '“用物理声学代码合成撞球声：3 毫秒短促带通噪声叠加球体四阶衰减共振与台呢滚动声，由碰撞速度实时控制音量与滤波明亮度。”',
    diagTitle: '声学双波合成示波器（青：噪声 + 金：共振 = 白：合成波）'
  },
  {
    id: 7,
    theme: 'baize',
    sub: '⑦ Remotion & Stage 协议 · 按帧号确定性总导演',
    title: '做导演：只问“现在第几帧”，倒着放也毫厘不差',
    desc: '全场景接入共享确定性时钟 uElapsed 与 window.__STAGE__ 帧步进协议：机位、零件入场、刚体四元数、声效与字幕均为帧号 f (0..720) 的纯函数，随便跳帧或倒放验真，误差恒为 0.0000 mm。',
    prompt: '“按帧号（60fps，共 720 帧）与确定性 Stage 步进协议做总控：输入任意帧号 f，同步算出机位、球体四元数、声效与字幕。”',
    diagTitle: '按帧函数映射 f → { 光学机位, 刚体四元数, 声波, 字幕 }'
  },
  {
    id: 8,
    theme: 'baize',
    sub: '⑧ FFmpeg & TPDF 抖动 · 帧间变化宏块与 -14 LUFS 准出',
    title: '做交付：静止台呢不重存，每帧只存变化方块 + 消除色带',
    desc: '画面已开启「16×16 帧间变化宏块透视网」与后处理 TPDF ±1 LSB 蓝噪三角抖动（彻底消除暗部 8-bit 色带）！整张台呢静止时 95% 以上区域免重存，仅记录滚动台球的金色变化方块。',
    prompt: '“输出前经 AgX 色调映射与 TPDF ±1 LSB 抖动消除暗部色带，再用 FFmpeg 编码 H.264（CRF 18，BT.709）与 -14 LUFS 响度准出。”',
    diagTitle: 'I-Frame 整帧 vs P-Frame 变化宏块占比 & -14 LUFS 响度计'
  }
];

const BALL_COLORS = ['#dfb05c', '#ebb424', '#1d56b8', '#cf2929', '#62319e', '#e56b1f', '#167c46', '#7e2226', '#252a2e'];

// App State
const state = {
  step: 0,
  playing: true,
  reverse: false,
  freePlay: false,
  manualLoop: false,
  timeScale: 1,
  frame: 0,
  floatFrame: 0,
  elapsed: 0,
  camOverride: 'director',
  // Step 1 knobs (true focal length in mm!)
  sphereSegs: 48,
  wireframe: false,
  lightMode: 2,
  heroFocalMm: 85,
  // Step 2 knobs
  staggerMs: 36,
  // Step 3 knobs
  easeType: 'cubicInOut',
  racePhase: 0,
  // Step 4 knobs
  restitution: 0.95,
  friction: 0.20,
  selectedCandidateIdx: -1,
  // Step 5 knobs
  matMode: 2,
  woodRings: 9.5,
  woodTurb: 0.55,
  clearcoat: 0.95,
  // Step 6 knobs
  audioBranch: 'both',
  demoSpeed: 4.2,
  // Step 8 knobs
  showMacroblocks: false,
  changedBlockPct: 3.4
};

const sound = new BilliardSoundEngine();
let searchResult = search60Shots({ restitution: state.restitution, friction: state.friction });
state.selectedCandidateIdx = searchResult.best.index;
let bakedTimeline = bakeShotTimeline({
  angleRad: searchResult.best.angleRad,
  speed: searchResult.best.speed,
  restitution: state.restitution,
  friction: state.friction
});

let liveBalls = createBallsState();
let aimDrag = null;

// Cached offscreen canvas for Step 5 formula preview (zero per-draw DOM allocation!)
const woodPreviewCanvas = document.createElement('canvas');
woodPreviewCanvas.width = 240;
woodPreviewCanvas.height = 150;
const woodPreviewCtx = woodPreviewCanvas.getContext('2d');
let woodPreviewKey = '';

// Step progress dots
const dotsBox = $('stepDots');
for (let i = 1; i <= 8; i++) {
  const dot = document.createElement('i');
  dot.dataset.idx = i;
  dotsBox.append(dot);
}

// Procedural 256×128 pool ball equirectangular textures (vitrine startup noise budget <= 256²!)
const disposableTextures = [];
const disposableGeometries = [];
const disposableMaterials = [];

function trackGeo(g) {
  disposableGeometries.push(g);
  return g;
}
function trackMat(m) {
  disposableMaterials.push(m);
  return m;
}

function createBallTexture(def) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');

  // Warm phenolic ivory (linear ~0.82, never clipped 1.0 white per lookdev-calibration §3)
  const ivory = '#efe8d5';
  if (def.cue) {
    ctx.fillStyle = ivory;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#c82525';
    const spots = [
      [64, 64, 8.5, 1],
      [128, 64, 8.5, 1],
      [192, 64, 8.5, 1],
      [0, 64, 8.5, 1],
      [256, 64, 8.5, 1],
      [128, 23, 8, 1.45],
      [128, 105, 8, 1.45]
    ];
    for (const [x, y, r, sx] of spots) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, 1);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (def.stripe) {
    ctx.fillStyle = ivory;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = def.color;
    ctx.fillRect(0, 33, 256, 62);
  } else {
    ctx.fillStyle = def.color;
    ctx.fillRect(0, 0, 256, 128);
  }

  if (!def.cue) {
    for (const cx of [64, 192]) {
      ctx.fillStyle = ivory;
      ctx.beginPath();
      ctx.arc(cx, 64, 20.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#15181a';
      ctx.font = '800 21px -apple-system, BlinkMacSystemFont, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(def.num), cx, 65);
      if (def.num === 6 || def.num === 9) {
        ctx.fillRect(cx - 6, 76, 12, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  disposableTextures.push(tex);
  return tex;
}

// Build Bespoke 3-Shade Billiard Canopy Softbox PMREM Environment (lookdev-calibration §3)
function buildParlorPMREM(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#0c1411');

  const tmpGeos = [];
  const tmpMats = [];
  const addPanel = (geo, col, x, y, z, rx = 0, ry = 0) => {
    tmpGeos.push(geo);
    const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    tmpMats.push(m);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    envScene.add(mesh);
  };

  // 3 warm 3500K overhead billiard canopy diffuser panels -> gives authentic 3-panel specular reflection on glossy balls!
  for (const ox of [-1.05, 0, 1.05]) {
    addPanel(
      new THREE.PlaneGeometry(0.86, 0.72),
      new THREE.Color(4.2, 3.55, 2.55),
      ox,
      2.2,
      0.08,
      Math.PI / 2
    );
    // Emerald glass outer lamp rim glow
    addPanel(
      new THREE.RingGeometry(0.45, 0.54, 24),
      new THREE.Color(0.22, 1.05, 0.55),
      ox,
      2.18,
      0.08,
      Math.PI / 2
    );
  }

  // Upward emerald baize bounce on lower hemisphere
  addPanel(new THREE.PlaneGeometry(6.5, 4.2), new THREE.Color(0.045, 0.28, 0.16), 0, -1.5, 0, -Math.PI / 2);
  // Warm mahogany wall sconce grazes on sides
  addPanel(new THREE.PlaneGeometry(2.4, 1.1), new THREE.Color(0.55, 0.34, 0.16), -3.6, 0.6, 2.4, 0, 0.8);
  addPanel(new THREE.PlaneGeometry(2.4, 1.1), new THREE.Color(0.42, 0.28, 0.15), 3.6, 0.7, -2.4, 0, -2.3);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  tmpGeos.forEach(g => g.dispose());
  tmpMats.forEach(m => m.dispose());
  return envRT;
}

// Canvases & Renderer Bootstrap
const glCanvas = $('glCanvas');
const hudCanvas = $('hudCanvas');
const hudCtx = hudCanvas.getContext('2d');
const tlCanvas = $('timelineCanvas');
const tlCtx = tlCanvas.getContext('2d');
const diagCanvas = $('diagCanvas');
const diagCtx = diagCanvas.getContext('2d');

const renderer = new THREE.WebGPURenderer({
  canvas: glCanvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c1512'); // Darkest background >= sRGB 12/255 (never #000000 void)

const camera = new THREE.PerspectiveCamera(focalMmToVFov(50), 16 / 9, 0.045, 16);
camera.position.set(-1.55, 0.85, 1.35);

const controls = new OrbitControls(camera, glCanvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0.05, 0.02, 0.02);
controls.maxPolarAngle = Math.PI * 0.482;
controls.minDistance = 0.24;
controls.maxDistance = 4.4;
controls.enabled = false;

// Calibrated Chiaroscuro Parlor Lighting (lookdev-calibration §2 & §4: <= 3 hues, 1 tight shadow-casting key)
const hemiLight = new THREE.HemisphereLight('#cfe5d8', '#1c1510', 0.38);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight('#fff0d8', 2.85);
keyLight.position.set(0.38, 2.35, 0.52);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -1.56;
keyLight.shadow.camera.right = 1.56;
keyLight.shadow.camera.top = 0.96;
keyLight.shadow.camera.bottom = -0.96;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 4.2;
keyLight.shadow.normalBias = 0.014;
keyLight.shadow.bias = -0.0002;
keyLight.shadow.radius = 2.2;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#8ec5e8', 0.52);
rimLight.position.set(-1.85, 0.95, -1.35);
scene.add(rimLight);

// Shared Deterministic TSL Uniforms
const uElapsed = uniform(0);
const uMatMode = uniform(2.0); // 0 = clay, 1 = flat, 2 = full TSL procedural
const uWoodRings = uniform(state.woodRings);
const uWoodTurb = uniform(state.woodTurb);
const uClearcoat = uniform(state.clearcoat);
const ballCentersArray = Array.from({ length: 16 }, () => new THREE.Vector3(0, BALL_R, 0));
const uBallCenters = uniformArray(ballCentersArray, 'vec3');

// 1. TSL Walnut Heartwood with Mikkelsen Procedural Bump Normal & 3-Tier Roughness Breakup
const walnutHeightFn = Fn(() => {
  const p = positionLocal.mul(2.4);
  const turb = sin(p.x.mul(5.3).add(cos(p.z.mul(4.1))))
    .add(sin(p.z.mul(11.7).sub(p.y.mul(6.2))).mul(0.5))
    .mul(uWoodTurb);
  const ringCoord = p.x.mul(1.35).add(p.y.mul(0.9)).add(p.z.mul(0.45)).add(turb);
  const wave = sin(ringCoord.mul(uWoodRings)).mul(0.5).add(0.5);
  const ring = smoothstep(float(0.14), float(0.88), wave);
  const pore = sin(p.x.mul(62.0).add(p.z.mul(44.0))).mul(0.5).add(0.5);
  return ring.mul(0.75).add(pore.mul(0.25));
});

const walnutMat = trackMat(new THREE.MeshPhysicalNodeMaterial());
walnutMat.colorNode = Fn(() => {
  const h = walnutHeightFn().toVar();
  const darkHeart = vec3(0.088, 0.038, 0.018);
  const warmSap = vec3(0.295, 0.142, 0.058);
  const amberVein = vec3(0.42, 0.22, 0.092);
  const wood = mix(darkHeart, mix(warmSap, amberVein, h.mul(0.45)), h);
  const clay = vec3(0.84, 0.82, 0.78);
  const flatWood = vec3(0.22, 0.105, 0.048);
  const c01 = mix(clay, flatWood, smoothstep(float(0.0), float(1.0), uMatMode));
  return mix(c01, wood, smoothstep(float(1.0), float(2.0), uMatMode));
})();
walnutMat.roughnessNode = Fn(() => {
  const h = walnutHeightFn();
  const breakup = float(0.34).sub(h.mul(0.14)); // 3-tier pore vs polished earlywood roughness
  return mix(float(0.72), clamp(breakup, float(0.16), float(0.54)), smoothstep(float(1.0), float(2.0), uMatMode));
})();
walnutMat.normalNode = proceduralBumpNormal(
  walnutHeightFn().mul(smoothstep(float(1.0), float(2.0), uMatMode)),
  0.0011
);
walnutMat.clearcoatNode = Fn(() =>
  mix(float(0.0), uClearcoat.mul(0.62), smoothstep(float(1.0), float(2.0), uMatMode))
)();
walnutMat.clearcoatRoughness = 0.14;

// 2. TSL Worsted Tournament Baize with Grazing Wool Sheen, Canopy Light-Pool Falloff & 16-Ball Real-Time Contact AO!
const feltNapFn = Fn(() => {
  const p = positionLocal.mul(135.0);
  const weaveA = sin(p.x.mul(4.1).add(cos(p.z.mul(4.7))));
  const weaveB = cos(p.z.mul(5.3).sub(sin(p.x.mul(3.9))));
  return weaveA.add(weaveB).mul(0.25).add(0.5);
});

const baizeMat = trackMat(new THREE.MeshPhysicalNodeMaterial());
baizeMat.colorNode = Fn(() => {
  const nap = feltNapFn().toVar();
  const feltBase = mix(vec3(0.026, 0.245, 0.135), vec3(0.048, 0.325, 0.182), nap.mul(0.55));

  // Overhead 3-shade billiard canopy chiaroscuro pool falloff (bright slate center, moody outer edges)
  const normX = positionLocal.x.div(float(1.42));
  const normZ = positionLocal.z.div(float(0.82));
  const r2 = normX.mul(normX).add(normZ.mul(normZ));
  const canopyPool = mix(float(1.12), float(0.64), smoothstep(float(0.18), float(1.35), r2));

  // 16-Ball Analytical Contact Ambient Occlusion (zero floating balls!)
  let contactAO = float(1.0).toVar();
  for (let i = 0; i < 16; i++) {
    const bc = uBallCenters.element(i);
    const dXZ = length(vec2(positionLocal.x.sub(bc.x), positionLocal.z.sub(bc.z)));
    const grounded = smoothstep(float(0.0), float(0.045), abs(bc.y.sub(float(BALL_R)))).oneMinus();
    const halo = smoothstep(float(0.005), float(0.044), dXZ);
    const occ = mix(float(1.0), mix(float(0.22), float(1.0), halo), grounded);
    contactAO.assign(min(contactAO, occ));
  }

  const litFelt = feltBase.mul(canopyPool).mul(contactAO);
  const clay = vec3(0.89, 0.87, 0.83).mul(mix(float(1.0), contactAO, float(0.65)));
  const flatFelt = vec3(0.038, 0.285, 0.16).mul(contactAO);
  const c01 = mix(clay, flatFelt, smoothstep(float(0.0), float(1.0), uMatMode));
  return mix(c01, litFelt, smoothstep(float(1.0), float(2.0), uMatMode));
})();
baizeMat.roughness = 0.86;
baizeMat.metalness = 0.0;
baizeMat.normalNode = proceduralBumpNormal(
  feltNapFn().mul(smoothstep(float(1.0), float(2.0), uMatMode)),
  0.00032
);
baizeMat.sheenNode = Fn(() =>
  mix(vec3(0.0), vec3(0.09, 0.36, 0.21), smoothstep(float(1.0), float(2.0), uMatMode))
)();
baizeMat.sheenRoughnessNode = float(0.68);

const cushionMat = trackMat(new THREE.MeshPhysicalNodeMaterial());
cushionMat.colorNode = Fn(() => {
  const nap = feltNapFn();
  const cloth = mix(vec3(0.022, 0.215, 0.118), vec3(0.038, 0.275, 0.154), nap.mul(0.45));
  return mix(vec3(0.83, 0.81, 0.77), cloth, smoothstep(float(0.0), float(1.0), uMatMode));
})();
cushionMat.roughness = 0.78;
cushionMat.sheenNode = Fn(() =>
  mix(vec3(0.0), vec3(0.07, 0.30, 0.17), smoothstep(float(1.0), float(2.0), uMatMode))
)();

// Forged Burnished Brass (physical conductor F0 ≈ (0.94, 0.74, 0.34), metalness = 1.0!)
const brassMat = trackMat(new THREE.MeshStandardNodeMaterial());
brassMat.colorNode = Fn(() =>
  mix(vec3(0.80, 0.78, 0.74), vec3(0.92, 0.71, 0.33), smoothstep(float(0.0), float(1.0), uMatMode))
)();
brassMat.metalnessNode = Fn(() => mix(float(0.0), float(1.0), smoothstep(float(0.0), float(1.0), uMatMode)))();
brassMat.roughnessNode = Fn(() => {
  const brush = sin(positionLocal.x.mul(180.0).add(positionLocal.z.mul(180.0))).mul(0.04).add(0.24);
  return mix(float(0.65), brush, smoothstep(float(1.0), float(2.0), uMatMode));
})();

const leatherMat = trackMat(new THREE.MeshStandardNodeMaterial());
leatherMat.colorNode = Fn(() =>
  mix(vec3(0.72, 0.70, 0.67), vec3(0.075, 0.052, 0.038), smoothstep(float(0.0), float(1.0), uMatMode))
)();
leatherMat.roughness = 0.56;

const pearlMat = trackMat(new THREE.MeshPhysicalNodeMaterial());
pearlMat.colorNode = vec3(0.92, 0.90, 0.84);
pearlMat.roughness = 0.18;
pearlMat.clearcoat = 0.8;

// Geometry Builders: Real 6-Hole Cutout Slate/Baize & Mitered K-66 Trapezoidal Cushions!
function createCutoutSlateGeometry(outerHalfW, outerHalfD, thickness, holeScale = 0.96, bevel = 0.002) {
  const shape = new THREE.Shape();
  shape.moveTo(-outerHalfW, -outerHalfD);
  shape.lineTo(outerHalfW, -outerHalfD);
  shape.lineTo(outerHalfW, outerHalfD);
  shape.lineTo(-outerHalfW, outerHalfD);
  shape.closePath();

  // Note: rotating -PI/2 around X sends 2D (x, y) -> 3D (x, 0, -y), so hole center in 2D is (pk.x, -pk.z)!
  for (const pk of POCKETS) {
    const hole = new THREE.Path();
    hole.absarc(pk.x, -pk.z, pk.r * holeScale, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 28
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness, 0);
  return trackGeo(geo);
}

// Mitered K-66 Cushion Profile extruded horizontally with flared corner & side pocket jaws!
function createK66CushionGeometry(lengthM, jawLeftM = 0.036, jawRightM = 0.036) {
  const half = lengthM * 0.5;
  const backD = 0.044;
  const s = new THREE.Shape();
  // Back edge along hardwood rail (y2d = 0), playing nose protruding inward (y2d = +backD) with angled jaw miters!
  s.moveTo(-half, 0);
  s.lineTo(half, 0);
  s.lineTo(half - jawRightM, backD);
  s.lineTo(-half + jawLeftM, backD);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.033,
    bevelEnabled: true,
    bevelThickness: 0.0032,
    bevelSize: 0.0032,
    bevelSegments: 2
  });
  geo.rotateX(-Math.PI / 2);
  return trackGeo(geo);
}

// Build 53 Articulated Table & Ball Assembly Parts (Step 2 Anime.js Stagger Timeline)
const assemblyParts = [];
const tableRoot = new THREE.Group();
scene.add(tableRoot);

function registerPart(mesh, groupIdx, orderInGroup, dropOffset = 0.42) {
  const restPos = mesh.position.clone();
  const startPos = restPos.clone().add(new THREE.Vector3(0, dropOffset, 0));
  assemblyParts.push({
    mesh,
    groupIdx,
    orderInGroup,
    globalOrder: assemblyParts.length,
    restPos,
    startPos
  });
}

// Atmospheric Billiard Parlor Room & Suspended 3-Shade Emerald-Glass Canopy Lamp (Baize cinema mode)
const parlorGroup = new THREE.Group();
scene.add(parlorGroup);

const parlorFloor = new THREE.Mesh(
  trackGeo(new THREE.PlaneGeometry(9.5, 8.0)),
  trackMat(new THREE.MeshStandardMaterial({ color: '#17120e', roughness: 0.86 }))
);
parlorFloor.rotation.x = -Math.PI / 2;
parlorFloor.position.y = -0.62;
parlorFloor.receiveShadow = true;
parlorGroup.add(parlorFloor);

// Overhead 3-Shade Emerald Glass & Burnished Brass Billiard Canopy Lamp (y = 0.96 m above slate)
const canopyGroup = new THREE.Group();
canopyGroup.position.set(0, 0.98, 0);
const canopyBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 1.78, 14)), brassMat);
canopyBar.rotation.z = Math.PI / 2;
canopyBar.position.y = 0.16;
canopyGroup.add(canopyBar);

const emeraldShadeMat = trackMat(
  new THREE.MeshPhysicalMaterial({
    color: '#0d5e36',
    emissive: '#093b21',
    emissiveIntensity: 0.55,
    roughness: 0.16,
    clearcoat: 0.9
  })
);
const bulbGlowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fff3d6' }));

for (const sx of [-0.72, 0, 0.72]) {
  const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 10)), brassMat);
  stem.position.set(sx, 0.08, 0);
  const shade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.21, 0.14, 24, 1, true)), emeraldShadeMat);
  shade.position.set(sx, 0.0, 0);
  const brassTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.21, 0.008, 10, 28)), brassMat);
  brassTrim.rotation.x = Math.PI / 2;
  brassTrim.position.set(sx, -0.07, 0);
  const diffuser = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.195, 24)), bulbGlowMat);
  diffuser.rotation.x = Math.PI / 2;
  diffuser.position.set(sx, -0.062, 0);
  canopyGroup.add(stem, shade, brassTrim, diffuser);
}
parlorGroup.add(canopyGroup);

// Cream Diagram Studio Floor (visible in Steps 1–4 Cream mode)
const creamFloor = new THREE.Mesh(
  trackGeo(new THREE.PlaneGeometry(11, 11)),
  trackMat(new THREE.MeshStandardMaterial({ color: '#ddd8ce', roughness: 0.92 }))
);
creamFloor.rotation.x = -Math.PI / 2;
creamFloor.position.y = -0.62;
creamFloor.receiveShadow = true;
scene.add(creamFloor);

// Group 0: 4 Turned Fluted Walnut Legs with Brass Leveling Ferrules (桌腿 ×4)
const lathePts = [
  new THREE.Vector2(0.046, 0.0),
  new THREE.Vector2(0.052, 0.04),
  new THREE.Vector2(0.044, 0.08),
  new THREE.Vector2(0.066, 0.28),
  new THREE.Vector2(0.058, 0.42),
  new THREE.Vector2(0.082, 0.50),
  new THREE.Vector2(0.084, 0.56)
];
const turnedLegGeo = trackGeo(new THREE.LatheGeometry(lathePts, 24));
const ferruleGeo = trackGeo(new THREE.CylinderGeometry(0.051, 0.054, 0.045, 22));
const legCoords = [
  [-1.06, -0.62, -0.46],
  [ 1.06, -0.62, -0.46],
  [-1.06, -0.62,  0.46],
  [ 1.06, -0.62,  0.46]
];
legCoords.forEach(([lx, ly, lz], idx) => {
  const lg = new THREE.Group();
  lg.position.set(lx, ly, lz);
  const woodLeg = new THREE.Mesh(turnedLegGeo, walnutMat);
  woodLeg.castShadow = true;
  const ferrule = new THREE.Mesh(ferruleGeo, brassMat);
  ferrule.position.y = 0.022;
  lg.add(woodLeg, ferrule);
  tableRoot.add(lg);
  registerPart(lg, 0, idx, -0.36);
});

// Group 1: Beveled Apron Cabinet, Cutout Slate Sub-bed & Real 6-Hole Cutout Tournament Baize (框架、台面 ×3)
const apronGroup = new THREE.Group();
apronGroup.position.set(0, -0.088, 0);
const longApronGeo = trackGeo(new RoundedBoxGeometry(TABLE_W + 0.14, 0.115, 0.045, 3, 0.008));
const shortApronGeo = trackGeo(new RoundedBoxGeometry(0.045, 0.115, TABLE_D + 0.10, 3, 0.008));
for (const s of [-1, 1]) {
  const la = new THREE.Mesh(longApronGeo, walnutMat);
  la.position.z = s * (HALF_D + 0.082);
  la.castShadow = true;
  const sa = new THREE.Mesh(shortApronGeo, walnutMat);
  sa.position.x = s * (HALF_W + 0.082);
  sa.castShadow = true;
  apronGroup.add(la, sa);
}
tableRoot.add(apronGroup);
registerPart(apronGroup, 1, 0, 0.34);

// 6 Beveled RoundedBox Hardwood Top Rails leaving all 6 pocket mouths 100% open! + 1 Blue Chalk Cube
const railFrameGroup = new THREE.Group();
const railW = 0.108;
const railH = 0.046;
const halfLongRailLen = HALF_W - 0.135;
const shortRailLen = TABLE_D - 0.155;
const halfLongRailGeo = trackGeo(new RoundedBoxGeometry(halfLongRailLen, railH, railW, 3, 0.007));
const shortRailBeamGeo = trackGeo(new RoundedBoxGeometry(railW, railH, shortRailLen, 3, 0.007));

for (const sz of [-1, 1]) {
  for (const sx of [-1, 1]) {
    const seg = new THREE.Mesh(halfLongRailGeo, walnutMat);
    seg.position.set(sx * (HALF_W * 0.5 + 0.005), 0.020, sz * (HALF_D + railW * 0.5 + 0.036));
    seg.castShadow = true;
    seg.receiveShadow = true;
    railFrameGroup.add(seg);
  }
}
for (const sx of [-1, 1]) {
  const seg = new THREE.Mesh(shortRailBeamGeo, walnutMat);
  seg.position.set(sx * (HALF_W + railW * 0.5 + 0.036), 0.020, 0);
  seg.castShadow = true;
  seg.receiveShadow = true;
  railFrameGroup.add(seg);
}

// Lived-in detail: 23 mm tournament blue Master chalk cube resting on top-left walnut rail!
const chalkGroup = new THREE.Group();
chalkGroup.position.set(-0.44, 0.054, -HALF_D - 0.09);
chalkGroup.rotation.y = 0.34;
const chalkBody = new THREE.Mesh(
  trackGeo(new RoundedBoxGeometry(0.023, 0.022, 0.023, 2, 0.002)),
  trackMat(new THREE.MeshStandardMaterial({ color: '#1e5aa8', roughness: 0.85 }))
);
chalkBody.castShadow = true;
chalkGroup.add(chalkBody);
railFrameGroup.add(chalkGroup);

tableRoot.add(railFrameGroup);
registerPart(railFrameGroup, 1, 1, 0.42);

// Real 6-Hole Cutout Tournament Baize Slate (top surface flush at y = 0.000 m!)
const cutoutBaizeGeo = createCutoutSlateGeometry(HALF_W + 0.044, HALF_D + 0.044, 0.030, 0.96, 0.0022);
const baizeMesh = new THREE.Mesh(cutoutBaizeGeo, baizeMat);
baizeMesh.receiveShadow = true;
tableRoot.add(baizeMesh);
registerPart(baizeMesh, 1, 2, 0.28);

// Group 2: 6 Mitered K-66 Trapezoidal Cushions with Authentic Corner (42°) & Side (16°) Jaw Angles (胶边 ×6)
const longCushLen = HALF_W - 0.130;
const shortCushLen = TABLE_D - 0.150;
// Top-left, Top-right, Bottom-left, Bottom-right, Left, Right
const cushionConfigs = [
  { x: -HALF_W * 0.5 - 0.004, z: -HALF_D - 0.038, rotY: 0,           len: longCushLen,  jl: 0.040, jr: 0.018 },
  { x:  HALF_W * 0.5 + 0.004, z: -HALF_D - 0.038, rotY: 0,           len: longCushLen,  jl: 0.018, jr: 0.040 },
  { x: -HALF_W * 0.5 - 0.004, z:  HALF_D + 0.038, rotY: Math.PI,     len: longCushLen,  jl: 0.018, jr: 0.040 },
  { x:  HALF_W * 0.5 + 0.004, z:  HALF_D + 0.038, rotY: Math.PI,     len: longCushLen,  jl: 0.040, jr: 0.018 },
  { x: -HALF_W - 0.038,       z: 0,               rotY: Math.PI / 2, len: shortCushLen, jl: 0.040, jr: 0.040 },
  { x:  HALF_W + 0.038,       z: 0,               rotY: -Math.PI / 2,len: shortCushLen, jl: 0.040, jr: 0.040 }
];
cushionConfigs.forEach((cfg, idx) => {
  const geo = createK66CushionGeometry(cfg.len, cfg.jl, cfg.jr);
  const cm = new THREE.Mesh(geo, cushionMat);
  cm.position.set(cfg.x, 0.001, cfg.z);
  cm.rotation.y = cfg.rotY;
  cm.castShadow = true;
  cm.receiveShadow = true;
  tableRoot.add(cm);
  registerPart(cm, 2, idx, 0.36);
});

// Group 3: 6 Recessed Forged-Brass Saddle Castings & Deep Ribbed Leather Drop Baskets (袋口 ×6)
const darkWellMat = trackMat(new THREE.MeshStandardMaterial({ color: '#090807', roughness: 0.92, side: THREE.BackSide }));
POCKETS.forEach((pk, idx) => {
  const pg = new THREE.Group();
  pg.position.set(pk.x, 0, pk.z);

  // Outer angle pointing away from table center
  const outwardAngle = pk.corner ? Math.atan2(pk.z, pk.x) : (pk.z < 0 ? -Math.PI / 2 : Math.PI / 2);
  const arcSpan = pk.corner ? Math.PI * 1.28 : Math.PI * 1.06;

  // Deep recessed pocket basket below the cutout hole (y = -0.11 .. +0.018 m)
  const basket = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(pk.r * 0.95, pk.r * 0.78, 0.13, 24, 1, false)),
    darkWellMat
  );
  basket.position.y = -0.055;
  pg.add(basket);

  // Molded dark cowhide leather throat shield wrapping the outer 210°/185° of the pocket
  const leatherArc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(pk.r * 1.02, pk.r * 0.96, 0.056, 24, 1, true, outwardAngle - arcSpan * 0.5 + Math.PI * 0.5, arcSpan)),
    leatherMat
  );
  leatherArc.position.y = 0.016;
  pg.add(leatherArc);

  // Forged burnished-brass outer saddle casting flush with hardwood rail height (y = 0.043 m)
  const brassSaddle = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(pk.r * 1.08, 0.022, 12, 26, arcSpan)),
    brassMat
  );
  brassSaddle.rotation.x = Math.PI / 2;
  brassSaddle.rotation.z = outwardAngle - arcSpan * 0.5;
  brassSaddle.position.y = 0.036;
  brassSaddle.castShadow = true;
  pg.add(brassSaddle);

  // 6 vertical leather drop-net ribs inside the pocket basket (visible in 100mm macro Shot 4!)
  for (let r = 0; r < 5; r++) {
    const a = outwardAngle - arcSpan * 0.38 + (r / 4) * arcSpan * 0.76;
    const rib = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0032, 0.0026, 0.095, 8)), leatherMat);
    rib.position.set(Math.cos(a) * pk.r * 0.89, -0.032, Math.sin(a) * pk.r * 0.89);
    pg.add(rib);
  }

  tableRoot.add(pg);
  registerPart(pg, 3, idx, 0.44);
});

// Group 4: 18 Flush Inlaid Mother-of-Pearl Diamond Sights (星位 ×18)
const sightGeo = trackGeo(new THREE.OctahedronGeometry(0.0105, 0));
sightGeo.scale(1.15, 0.16, 0.68);
const sightCoords = [];
for (const s of [-1, 1]) {
  for (const k of [1, 2, 3]) {
    sightCoords.push([-HALF_W + (k * HALF_W) / 4, s * (HALF_D + 0.090)]);
    sightCoords.push([(k * HALF_W) / 4, s * (HALF_D + 0.090)]);
  }
  for (const k of [1, 2, 3]) {
    sightCoords.push([s * (HALF_W + 0.090), -HALF_D + (k * TABLE_D) / 4]);
  }
}
sightCoords.forEach(([sx, sz], idx) => {
  const sm = new THREE.Mesh(sightGeo, pearlMat);
  sm.position.set(sx, 0.0435, sz); // Flush +0.5mm inlay on top of RoundedBox walnut rail
  tableRoot.add(sm);
  registerPart(sm, 4, idx, 0.28);
});

// Group 5: 16 Calibrated Phenolic-Resin Billiard Balls (IOR 1.54, clearcoat 0.95, 3-panel canopy reflections!)
let currentSphereGeo = new THREE.SphereGeometry(BALL_R, state.sphereSegs, Math.max(4, Math.round(state.sphereSegs * 0.66)));
const ballMeshes = [];
const wireMat = trackMat(
  new THREE.MeshBasicMaterial({
    color: '#18201c',
    wireframe: true,
    transparent: true,
    opacity: 0.34
  })
);

BALL_DEFS.forEach((def, idx) => {
  const tex = createBallTexture(def);
  const mat = trackMat(new THREE.MeshPhysicalNodeMaterial());
  mat.map = tex;
  mat.ior = 1.54; // Authentic cast phenolic resin refractive index (Aramith tournament spec!)
  mat.roughnessNode = Fn(() =>
    mix(float(0.66), float(1.0).sub(uClearcoat.mul(0.91)), smoothstep(float(0.0), float(1.5), uMatMode))
  )();
  mat.clearcoatNode = Fn(() =>
    mix(float(0.0), uClearcoat, smoothstep(float(0.5), float(2.0), uMatMode))
  )();
  mat.clearcoatRoughness = 0.042;

  const mesh = new THREE.Mesh(currentSphereGeo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const wire = new THREE.Mesh(currentSphereGeo, wireMat);
  wire.scale.setScalar(1.004);
  wire.visible = state.wireframe;
  mesh.add(wire);
  mesh.userData.wire = wire;

  scene.add(mesh);
  ballMeshes.push(mesh);
  registerPart(mesh, 5, idx, 0.34);
});

// Tapered Hard-Rock Maple, Ivory Ferrule & Leather Tip Pool Cue Stick
const cueGroup = new THREE.Group();
const cueShaft = new THREE.Mesh(
  trackGeo(new THREE.CylinderGeometry(0.0062, 0.0132, 1.36, 18)),
  trackMat(new THREE.MeshPhysicalMaterial({ color: '#e2be8a', roughness: 0.28, clearcoat: 0.55 }))
);
cueShaft.rotation.z = Math.PI / 2;
cueShaft.position.x = -0.73;
cueShaft.castShadow = true;

const cueFerrule = new THREE.Mesh(
  trackGeo(new THREE.CylinderGeometry(0.0062, 0.0063, 0.022, 16)),
  trackMat(new THREE.MeshStandardMaterial({ color: '#f3efe4', roughness: 0.25 }))
);
cueFerrule.rotation.z = Math.PI / 2;
cueFerrule.position.x = -0.046;

const cueTip = new THREE.Mesh(
  trackGeo(new THREE.CylinderGeometry(0.0060, 0.0062, 0.011, 16)),
  trackMat(new THREE.MeshStandardMaterial({ color: '#2162a8', roughness: 0.78 }))
);
cueTip.rotation.z = Math.PI / 2;
cueTip.position.x = -0.030;

const cueButt = new THREE.Mesh(
  trackGeo(new THREE.CylinderGeometry(0.0133, 0.0158, 0.46, 18)),
  walnutMat
);
cueButt.rotation.z = Math.PI / 2;
cueButt.position.x = -1.18;

const cueBrassJoint = new THREE.Mesh(
  trackGeo(new THREE.CylinderGeometry(0.0108, 0.0112, 0.024, 18)),
  brassMat
);
cueBrassJoint.rotation.z = Math.PI / 2;
cueBrassJoint.position.x = -0.95;

cueGroup.add(cueShaft, cueFerrule, cueTip, cueButt, cueBrassJoint);
scene.add(cueGroup);

// Linear HDR RenderPipeline + Single renderOutput() + Post-OETF TPDF ±1 LSB Dither (post-and-shadows.md §1)
const scenePass = pass(scene, camera);
const displayPass = renderOutput(scenePass);
const ign = interleavedGradientNoise(screenCoordinate.xy).mul(2.0).sub(1.0);
const tpdf = sign(ign).mul(float(1.0).sub(sqrt(max(float(1.0).sub(abs(ign)), float(0.0)))));
const ditheredRGB = clamp(displayPass.rgb.add(vec3(tpdf.mul(1.0 / 255.0))), float(0.0), float(1.0));

const renderPipeline = new THREE.RenderPipeline(renderer);
renderPipeline.outputColorTransform = false;
renderPipeline.outputNode = vec4(ditheredRGB, displayPass.a);

function rebuildSphereLOD(segs) {
  state.sphereSegs = segs;
  const rings = Math.max(4, Math.round(segs * 0.66));
  const nextGeo = new THREE.SphereGeometry(BALL_R, segs, rings);
  const oldGeo = currentSphereGeo;
  currentSphereGeo = nextGeo;
  for (const m of ballMeshes) {
    m.geometry = nextGeo;
    m.userData.wire.geometry = nextGeo;
  }
  oldGeo.dispose();
}

function updateLightingAndTheme() {
  const stepMeta = STEPS[state.step];
  const isCream = stepMeta.theme === 'cream' && !state.freePlay;
  document.body.dataset.theme = isCream ? 'cream' : 'baize';
  scene.background.set(isCream ? '#e6e1d6' : '#0b1411');
  creamFloor.visible = isCream;
  parlorGroup.visible = !isCream;

  const lm = state.step === 1 ? state.lightMode : 2;
  if (lm === 0) {
    keyLight.intensity = 0;
    hemiLight.intensity = 0.03;
    rimLight.intensity = 0;
    scene.environmentIntensity = 0.0;
  } else if (lm === 1) {
    keyLight.intensity = 2.85;
    hemiLight.intensity = 0.14;
    rimLight.intensity = 0;
    scene.environmentIntensity = 0.35;
  } else {
    keyLight.intensity = isCream ? 2.45 : 2.95;
    hemiLight.intensity = isCream ? 0.78 : 0.36;
    rimLight.intensity = isCream ? 0.38 : 0.56;
    scene.environmentIntensity = isCream ? 0.48 : 0.96;
  }

  const effectiveMat =
    state.step === 5
      ? state.matMode
      : isCream && state.step !== 1
        ? 0
        : state.step === 1
          ? (state.lightMode === 0 ? 1 : 0)
          : state.matMode;
  uMatMode.value = effectiveMat;
  uWoodRings.value = state.woodRings;
  uWoodTurb.value = state.woodTurb;
  uClearcoat.value = state.clearcoat;

  for (const m of ballMeshes) {
    m.userData.wire.visible = state.wireframe || (state.step === 1 && state.sphereSegs <= 18);
  }

  const dots = dotsBox.querySelectorAll('i');
  dots.forEach((d, idx) => {
    const n = idx + 1;
    const lit = state.step === 0 || n <= state.step;
    d.classList.toggle('done', lit);
    d.style.background = lit ? BALL_COLORS[n] : 'transparent';
  });
}

// Evaluate Deterministic 720-Frame Scene State & Sync 16-Ball Contact AO Uniforms
const GROUP_COUNTS = [4, 3, 6, 6, 18, 16];
const GROUP_NAMES = ['桌腿 ×4', '开孔台面 ×3', 'K-66胶边 ×6', '黄铜袋口 ×6', '母贝星位 ×18', '台球 ×16'];

function syncContactAOFromMeshes() {
  for (let i = 0; i < 16; i++) {
    const m = ballMeshes[i];
    if (m.visible) {
      ballCentersArray[i].copy(m.position);
    } else {
      ballCentersArray[i].set(0, 2.0, 0); // Lift off-table so invisible/pocketed balls cast zero contact AO
    }
  }
}

function applyFrameState(frameIdx) {
  const f = Math.max(0, Math.min(TOTAL_FRAMES, Math.round(frameIdx)));
  const snap = bakedTimeline.frames[f];
  const easeFn = EASINGS[state.easeType] || EASINGS.cubicInOut;

  // 1. Assembly progress (Frames 0 .. 165)
  const staggerFrames = (state.staggerMs / 1000) * FILM_FPS;
  const partDurFrames = 26;
  for (const part of assemblyParts) {
    if (part.groupIdx === 5 && f >= 165) continue;
    const startF = part.globalOrder * staggerFrames * 0.48;
    const rawT = Math.max(0, Math.min(1, (f - startF) / partDurFrames));
    const eT = f >= 165 ? 1 : easeFn(rawT);
    part.mesh.position.lerpVectors(part.startPos, part.restPos, eT);
    part.mesh.visible = f >= 165 || rawT > 0.005;
  }

  // 2. Ball poses & slip-free rolling quaternions
  for (let i = 0; i < snap.length; i++) {
    const b = snap[i];
    const mesh = ballMeshes[i];
    if (f < 165) {
      const part = assemblyParts.find(p => p.groupIdx === 5 && p.orderInGroup === i);
      const startF = part.globalOrder * staggerFrames * 0.48;
      const rawT = Math.max(0, Math.min(1, (f - startF) / partDurFrames));
      const eT = easeFn(rawT);
      mesh.position.set(b.x, b.y + (1 - eT) * 0.34, b.z);
      mesh.visible = rawT > 0.005;
    } else {
      // Because pockets are now REAL physical cutouts, keep pocketed ball visible inside the leather basket!
      mesh.visible = true;
      mesh.position.set(b.x, b.y, b.z);
    }
    mesh.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
  }
  syncContactAOFromMeshes();

  // 3. Cue stick pull-back & crisp post-impact retraction (Frames 180 .. STRIKE_FRAME + 9)
  if (f >= 180 && f <= STRIKE_FRAME + 9 && !state.freePlay) {
    cueGroup.visible = true;
    const cueBall = snap[0];
    cueGroup.position.set(cueBall.x, BALL_R + 0.003, cueBall.z);
    cueGroup.rotation.set(0, -bakedTimeline.angleRad, -0.052);
    let pull = 0.02;
    if (f < STRIKE_FRAME - 8) {
      const u = Math.max(0, Math.min(1, (f - 185) / (STRIKE_FRAME - 193)));
      pull = 0.03 + EASINGS.cubicInOut(u) * 0.24;
    } else if (f <= STRIKE_FRAME) {
      const u = (f - (STRIKE_FRAME - 8)) / 8;
      pull = 0.27 * (1 - u * u);
    } else {
      pull = 0.015 + ((f - STRIKE_FRAME) / 9) * 0.30;
    }
    cueShaft.position.x = -0.73 - pull;
    cueFerrule.position.x = -0.046 - pull;
    cueTip.position.x = -0.030 - pull;
    cueBrassJoint.position.x = -0.95 - pull;
    cueButt.position.x = -1.18 - pull;
  } else if (!state.freePlay) {
    cueGroup.visible = false;
  }

  // 4. Calibrated Full-Frame Optical Camera Choreography (vitrine-visual-qa §2)
  const hit8F = bakedTimeline.first8HitFrame;
  const pock8F = bakedTimeline.pocket8Frame;
  let shotTitle = '镜头 01 · 35mm 错峰组装全景';
  let caption = '这一杆，全是用代码写出来的';

  if (state.step === 1) {
    // Step 1 True Dolly-Zoom Focal Length Compression Test (24mm .. 105mm keeping hero #8 constant height!)
    const hero8 = snap[8];
    const vFovDeg = focalMmToVFov(state.heroFocalMm);
    camera.fov = vFovDeg;
    const dist = 0.095 / Math.tan((vFovDeg * 0.5 * Math.PI) / 180);
    camera.position.set(hero8.x - dist * 0.58, BALL_R + dist * 0.22, hero8.z + dist * 0.78);
    camera.lookAt(hero8.x, BALL_R * 0.96, hero8.z);
    camera.updateProjectionMatrix();
    shotTitle = `步骤 ① · 球体 ${state.sphereSegs} 段细分 · 全画幅 ${state.heroFocalMm}mm (vFOV ${vFovDeg.toFixed(1)}°)`;
    caption = state.lightMode === 0
      ? '没打灯前，三维球体只是一个扁平剪影'
      : '面越多越圆；85mm+ 长焦压出电影浅透视与三罩灯软箱反射';
  } else if (state.camOverride === 'orbit' || state.freePlay) {
    controls.enabled = !aimDrag;
    shotTitle = state.freePlay ? '实玩模式 · 按住母球拖拽瞄准出杆' : '自由环视机位 · 审视真开孔皮袋口与三罩玻璃吊灯';
    caption = state.freePlay ? '1,920 Hz 实时刚体求解 · 撞击速度驱动模态声学' : '自由审视 TSL 微凹凸胡桃木纹、接触暗影与三罩软箱高光';
  } else {
    controls.enabled = false;
    if (state.camOverride === 'overhead' || state.step === 4) {
      camera.fov = focalMmToVFov(50);
      camera.position.set(0, 3.12, 0.001);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      shotTitle = '50mm 正交俯视战术台 · 60 杆刚体碰撞寻优';
      caption = `每秒 1,920 步物理求解 · 试打 60 杆挑出 ${searchResult.winCount} 杆进袋`;
    } else if (state.camOverride === 'cue85') {
      const c0 = snap[0];
      camera.fov = focalMmToVFov(85); // True 16.1° vFOV telephoto!
      camera.position.set(c0.x - 0.88, 0.21, c0.z + 0.48);
      camera.lookAt(c0.x + 0.24, BALL_R, c0.z);
      camera.updateProjectionMatrix();
      shotTitle = '85mm 电影长焦 (vFOV 16.1°) · 红点母球滚动与软箱反射';
      caption = '无滑滚动四元数积分：球走多远，红点严丝合缝转多少度';
    } else if (state.camOverride === 'pocketMacro') {
      const pk = POCKETS.find(p => p.id === (bakedTimeline.eightPocketId || 'BR')) || POCKETS[5];
      camera.fov = focalMmToVFov(100); // True 13.7° vFOV 100mm macro insert!
      const signX = pk.x >= 0 ? 1 : -1;
      const signZ = pk.z >= 0 ? 1 : -1;
      camera.position.set(pk.x - signX * 0.68, 0.36, pk.z - signZ * 0.56);
      camera.lookAt(pk.x - signX * 0.04, -0.005, pk.z - signZ * 0.04);
      camera.updateProjectionMatrix();
      shotTitle = '100mm 袋口微距 (vFOV 13.7°) · 真开孔牛皮袋斗与锻造黄铜鞍座';
      caption = '真开孔石板与斜切 K-66 袋角：黑八越过袋唇真实坠入牛皮网兜';
    } else {
      // 4-Shot Director Automatic Cut with Judder-Safe Eased Motion (<= 2.5 px/frame drift)
      if (f < 168) {
        const u = easeFn(Math.min(1, f / 165));
        camera.fov = focalMmToVFov(38);
        camera.position.set(-1.82 + u * 0.24, 1.16 - u * 0.22, 1.56 - u * 0.16);
        camera.lookAt(0, 0.02, 0);
        shotTitle = '镜头 01 (38mm) · 53 构件错峰组装 (Anime.js Stagger)';
        caption = `53 个台球桌精密构件按 ${state.staggerMs}ms 错峰落位`;
      } else if (f < STRIKE_FRAME + 10) {
        const u = easeFn(Math.max(0, Math.min(1, (f - 168) / 92)));
        const c0 = snap[0];
        camera.fov = focalMmToVFov(58 + u * 27); // Smooth compression from 58mm -> true 85mm (16.1°)!
        const dist = 0.96 + u * 0.18;
        const backX = Math.cos(bakedTimeline.angleRad) * dist;
        const backZ = Math.sin(bakedTimeline.angleRad) * dist;
        camera.position.set(c0.x - backX, 0.29 - u * 0.08, c0.z - backZ + 0.26);
        camera.lookAt(
          c0.x + Math.cos(bakedTimeline.angleRad) * 0.36,
          BALL_R * 1.05,
          c0.z + Math.sin(bakedTimeline.angleRad) * 0.36
        );
        shotTitle = '镜头 02 (85mm 长焦) · 缓入缓出推近母球 (Tween.js)';
        caption = f < STRIKE_FRAME ? '85mm 长焦缓入缓出压景 · 枫木球杆蓄力瞄准' : '第 264 帧：皮头清脆出杆！';
      } else if (f < pock8F - 20) {
        const c0 = snap[0];
        const b8 = snap[8];
        const focusX = f < hit8F ? c0.x * 0.62 + b8.x * 0.38 : b8.x;
        const focusZ = f < hit8F ? c0.z * 0.62 + b8.z * 0.38 : b8.z;
        camera.fov = focalMmToVFov(57); // 57mm short-telephoto tabletop compression (23.8° vFOV)
        camera.position.set(focusX * 0.42 - 0.46, 0.64, 1.38);
        camera.lookAt(focusX, BALL_R, focusZ * 0.85);
        shotTitle = '镜头 03 (57mm) · 1,920 Hz 刚体走位与碰撞跟拍 (Ammo + Audio)';
        caption = f < hit8F ? '母球走库寻路 · 60 杆试打挑出的黄金角度' : '撞击瞬间：瞬态噪声 + 球体共振随速度激发！';
      } else {
        const pk = POCKETS.find(p => p.id === (bakedTimeline.eightPocketId || 'BR')) || POCKETS[5];
        const b8 = snap[8];
        const signX = pk.x >= 0 ? 1 : -1;
        const signZ = pk.z >= 0 ? 1 : -1;
        camera.fov = focalMmToVFov(95); // 95mm macro pocket insert (14.4° vFOV)
        camera.position.set(pk.x - signX * 0.72, 0.38, pk.z - signZ * 0.60);
        camera.lookAt(b8.x * 0.35 + (pk.x - signX * 0.04) * 0.65, -0.004, b8.z * 0.35 + (pk.z - signZ * 0.04) * 0.65);
        shotTitle = '镜头 04 (95mm 微距) · 真开孔牛皮袋口黑八落袋';
        caption = b8.pocketed ? '黑八坠入牛皮网袋 · 这一杆，全是用代码写出来的' : '黑八旋过斜切袋角 · 倒拖帧号也分毫不差';
      }
      camera.updateProjectionMatrix();
    }
  }

  const trisPerSphere = state.sphereSegs * Math.max(4, Math.round(state.sphereSegs * 0.66)) * 2;
  $('shotBadge').textContent = shotTitle;
  $('telemetryBadge').textContent = `单球 ${trisPerSphere.toLocaleString()} 面 · 接触AO + 软箱PMREM · 1,920 Hz`;
  $('filmCaption').textContent = caption;
  $('frameReadout').textContent = `第 ${String(f).padStart(3, '0')} / ${TOTAL_FRAMES} 帧　(${(f / FILM_FPS).toFixed(2)} s · 60 fps)`;
}

// 2D Overlay HUD: Step 8 FFmpeg Macroblock Diff Grid & Free-Play Ghost-Ball Guide
const projVec = new THREE.Vector3();
function drawHudOverlay() {
  const w = hudCanvas.width;
  const h = hudCanvas.height;
  hudCtx.clearRect(0, 0, w, h);
  if (document.body.classList.contains('clean')) return;

  if ((state.step === 8 || state.showMacroblocks) && !state.freePlay) {
    const f = state.frame;
    const prevF = Math.max(0, f - 1);
    const curSnap = bakedTimeline.frames[f];
    const prevSnap = bakedTimeline.frames[prevF];
    const cell = Math.max(18, Math.round(w / 44));
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const activeCells = new Set();

    for (let i = 0; i < curSnap.length; i++) {
      const b = curSnap[i];
      const pb = prevSnap[i];
      const moved = Math.hypot(b.x - pb.x, b.y - pb.y, b.z - pb.z) > 0.0004 || (f < 165 && ballMeshes[i].visible);
      if (moved) {
        projVec.set(b.x, b.y, b.z).project(camera);
        if (projVec.z < 1) {
          const sx = (projVec.x * 0.5 + 0.5) * w;
          const sy = (-projVec.y * 0.5 + 0.5) * h;
          const rad = Math.max(cell * 1.15, w * 0.032);
          const c0 = Math.max(0, Math.floor((sx - rad) / cell));
          const c1 = Math.min(cols - 1, Math.floor((sx + rad) / cell));
          const r0 = Math.max(0, Math.floor((sy - rad) / cell));
          const r1 = Math.min(rows - 1, Math.floor((sy + rad) / cell));
          for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) activeCells.add(r * cols + c);
          }
        }
      }
    }

    hudCtx.strokeStyle = 'rgba(255,255,255,0.055)';
    hudCtx.lineWidth = 1;
    for (let c = 0; c <= cols; c++) {
      hudCtx.beginPath();
      hudCtx.moveTo(c * cell, 0);
      hudCtx.lineTo(c * cell, h);
      hudCtx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      hudCtx.beginPath();
      hudCtx.moveTo(0, r * cell);
      hudCtx.lineTo(w, r * cell);
      hudCtx.stroke();
    }

    hudCtx.fillStyle = 'rgba(235, 180, 36, 0.22)';
    hudCtx.strokeStyle = '#ffd666';
    hudCtx.lineWidth = 1.4;
    for (const key of activeCells) {
      const r = Math.floor(key / cols);
      const c = key % cols;
      hudCtx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
      hudCtx.strokeRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
    }

    const totalCells = cols * rows;
    const pct = totalCells ? (activeCells.size / totalCells) * 100 : 0;
    state.changedBlockPct = pct;

    const dpr = Math.max(1, w / Math.max(320, wrapEl.clientWidth || 860));
    const bx = Math.round(12 * dpr);
    const by = Math.round(46 * dpr);
    const bw = Math.round(326 * dpr);
    const bh = Math.round(28 * dpr);
    hudCtx.fillStyle = 'rgba(10,18,15,0.88)';
    hudCtx.fillRect(bx, by, bw, bh);
    hudCtx.strokeStyle = '#dfb05c';
    hudCtx.lineWidth = 1.2 * dpr;
    hudCtx.strokeRect(bx, by, bw, bh);
    hudCtx.fillStyle = '#ffe29a';
    hudCtx.font = `700 ${Math.round(12.2 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    hudCtx.fillText(`P-Frame 帧间差分：只存 ${pct.toFixed(1)}% 变化宏块 (TPDF Dither)`, bx + Math.round(10 * dpr), by + Math.round(18.5 * dpr));
  }

  if (state.freePlay && aimDrag && !liveBalls[0].pocketed) {
    const c0 = liveBalls[0];
    const dx = c0.x - aimDrag.curX;
    const dz = c0.z - aimDrag.curZ;
    const pullDist = Math.hypot(dx, dz);
    if (pullDist > 0.015) {
      const dirX = dx / pullDist;
      const dirZ = dz / pullDist;
      const power = Math.min(6.4, Math.max(0.8, pullDist * 9.5));

      const toScreen = (wx, wy, wz) => {
        projVec.set(wx, wy, wz).project(camera);
        return [(projVec.x * 0.5 + 0.5) * w, (-projVec.y * 0.5 + 0.5) * h];
      };

      let hitT = 3.2;
      let hitBall = null;
      for (let i = 1; i < liveBalls.length; i++) {
        const b = liveBalls[i];
        if (b.pocketed) continue;
        const ocX = b.x - c0.x;
        const ocZ = b.z - c0.z;
        const proj = ocX * dirX + ocZ * dirZ;
        if (proj <= 0) continue;
        const perp2 = ocX * ocX + ocZ * ocZ - proj * proj;
        const sumR = BALL_R * 2;
        if (perp2 < sumR * sumR) {
          const t = proj - Math.sqrt(sumR * sumR - perp2);
          if (t > 0 && t < hitT) {
            hitT = t;
            hitBall = b;
          }
        }
      }
      if (dirX > 1e-4) hitT = Math.min(hitT, (HALF_W - BALL_R - c0.x) / dirX);
      if (dirX < -1e-4) hitT = Math.min(hitT, (-HALF_W + BALL_R - c0.x) / dirX);
      if (dirZ > 1e-4) hitT = Math.min(hitT, (HALF_D - BALL_R - c0.z) / dirZ);
      if (dirZ < -1e-4) hitT = Math.min(hitT, (-HALF_D + BALL_R - c0.z) / dirZ);

      const gx = c0.x + dirX * hitT;
      const gz = c0.z + dirZ * hitT;
      const [sx0, sy0] = toScreen(c0.x, BALL_R, c0.z);
      const [sx1, sy1] = toScreen(gx, BALL_R, gz);

      hudCtx.save();
      hudCtx.strokeStyle = '#ffe18c';
      hudCtx.lineWidth = 2.2;
      hudCtx.setLineDash([7, 5]);
      hudCtx.beginPath();
      hudCtx.moveTo(sx0, sy0);
      hudCtx.lineTo(sx1, sy1);
      hudCtx.stroke();
      hudCtx.setLineDash([]);

      hudCtx.beginPath();
      hudCtx.arc(sx1, sy1, 9, 0, Math.PI * 2);
      hudCtx.strokeStyle = '#6cf0b2';
      hudCtx.stroke();

      if (hitBall) {
        const nX = (hitBall.x - gx) / (BALL_R * 2);
        const nZ = (hitBall.z - gz) / (BALL_R * 2);
        const [bx0, by0] = toScreen(hitBall.x, BALL_R, hitBall.z);
        const [bx1, by1] = toScreen(hitBall.x + nX * 0.42, BALL_R, hitBall.z + nZ * 0.42);
        hudCtx.strokeStyle = '#6cf0b2';
        hudCtx.lineWidth = 2.4;
        hudCtx.beginPath();
        hudCtx.moveTo(bx0, by0);
        hudCtx.lineTo(bx1, by1);
        hudCtx.stroke();
      }

      hudCtx.fillStyle = 'rgba(12,22,18,0.88)';
      hudCtx.fillRect(sx0 - 58, sy0 - 40, 116, 24);
      hudCtx.fillStyle = '#ffe18c';
      hudCtx.font = '700 12px ui-monospace, monospace';
      hudCtx.textAlign = 'center';
      hudCtx.fillText(`出杆 ${power.toFixed(1)} m/s`, sx0, sy0 - 24);
      hudCtx.restore();
    }
  }
}

// 4-Track Remotion Director Timeline (#timelineCanvas)
function drawTimeline() {
  if (document.body.classList.contains('clean')) return;
  const w = tlCanvas.width;
  const h = tlCanvas.height;
  tlCtx.clearRect(0, 0, w, h);

  tlCtx.fillStyle = '#0d1513';
  tlCtx.fillRect(0, 0, w, h);

  const leftPad = 56;
  const trackW = w - leftPad - 14;
  const xOf = f => leftPad + (f / TOTAL_FRAMES) * trackW;

  const labels = ['镜头', '工序', '字幕', '声效'];
  tlCtx.font = '600 11px "PingFang SC", sans-serif';
  tlCtx.fillStyle = '#8aa398';
  labels.forEach((lb, idx) => {
    const y = 14 + idx * 19;
    tlCtx.fillText(lb, 12, y + 8);
    tlCtx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.055)';
    tlCtx.fillRect(leftPad, y - 4, trackW, 16);
    tlCtx.fillStyle = '#8aa398';
  });

  const p8 = bakedTimeline.pocket8Frame;
  const shots = [
    [0, 168, '#1e5b3f', '01 38mm组装全景'],
    [168, STRIKE_FRAME + 10, '#275985', '02 85mm长焦推镜'],
    [STRIKE_FRAME + 10, Math.max(STRIKE_FRAME + 30, p8 - 20), '#6b3b8c', '03 57mm碰撞走位'],
    [Math.max(STRIKE_FRAME + 30, p8 - 20), TOTAL_FRAMES, '#823329', '04 95mm真开孔袋口微距']
  ];
  tlCtx.font = '600 10.5px "PingFang SC", sans-serif';
  for (const [f0, f1, col, name] of shots) {
    const x0 = xOf(f0);
    const sw = Math.max(4, xOf(f1) - x0 - 2);
    tlCtx.fillStyle = col;
    tlCtx.fillRect(x0, 10, sw, 15);
    if (sw > 68) {
      tlCtx.fillStyle = '#f3f7f4';
      tlCtx.fillText(name, x0 + 6, 21);
    }
  }

  const physBlocks = [
    [0, 165, '#996b1f', 'Anime.js 53件错峰落位'],
    [185, STRIKE_FRAME, '#8a322d', '拉杆蓄力'],
    [STRIKE_FRAME, TOTAL_FRAMES, '#166943', '1,920 Hz 刚体滚动 + 接触AO']
  ];
  for (const [f0, f1, col, name] of physBlocks) {
    const x0 = xOf(f0);
    const sw = Math.max(4, xOf(f1) - x0 - 2);
    tlCtx.fillStyle = col;
    tlCtx.fillRect(x0, 29, sw, 15);
    if (sw > 64) {
      tlCtx.fillStyle = '#fff9ec';
      tlCtx.fillText(name, x0 + 6, 40);
    }
  }

  for (const [f0, f1, txt] of [
    [4, 162, '这一杆，全是用代码写出来的'],
    [172, 263, '85mm 长焦缓入缓出瞄准'],
    [264, p8, '刚体碰撞 · 速度驱动模态声'],
    [p8, 718, '黑八坠入真开孔皮袋 · 零误差']
  ]) {
    const x0 = xOf(f0);
    const sw = Math.max(4, xOf(f1) - x0 - 2);
    tlCtx.fillStyle = '#204556';
    tlCtx.fillRect(x0, 48, sw, 15);
    if (sw > 80) {
      tlCtx.fillStyle = '#d7ecf7';
      tlCtx.fillText(txt, x0 + 6, 59);
    }
  }

  tlCtx.strokeStyle = 'rgba(110,226,168,0.28)';
  tlCtx.beginPath();
  tlCtx.moveTo(leftPad, 75);
  tlCtx.lineTo(leftPad + trackW, 75);
  tlCtx.stroke();
  for (const ev of bakedTimeline.events) {
    const ex = xOf(ev.frame);
    const amp = Math.min(7, 2.5 + ev.speed * 1.1);
    tlCtx.strokeStyle = ev.kind === 'pocket' ? '#ffd166' : ev.kind === 'ball' ? '#5ce6a0' : '#8ecae6';
    tlCtx.lineWidth = 1.8;
    tlCtx.beginPath();
    tlCtx.moveTo(ex, 75 - amp);
    tlCtx.lineTo(ex, 75 + amp);
    tlCtx.stroke();
  }

  const px = xOf(state.frame);
  tlCtx.strokeStyle = '#ff4d4d';
  tlCtx.lineWidth = 2;
  tlCtx.beginPath();
  tlCtx.moveTo(px, 2);
  tlCtx.lineTo(px, h - 2);
  tlCtx.stroke();
  tlCtx.fillStyle = '#ff4d4d';
  tlCtx.beginPath();
  tlCtx.arc(px, 6, 4, 0, Math.PI * 2);
  tlCtx.fill();
}

// Right-Side Principle Diagram Renderer (#diagCanvas)
let step4Bounds = null;
let step0HitCircles = [];

function drawDiagram() {
  if (document.body.classList.contains('clean')) return;
  const w = diagCanvas.width;
  const h = diagCanvas.height;
  diagCtx.clearRect(0, 0, w, h);
  const isCream = document.body.dataset.theme === 'cream';
  diagCtx.fillStyle = isCream ? '#f4efe4' : '#0e1915';
  diagCtx.fillRect(0, 0, w, h);

  const ink = isCream ? '#1b2420' : '#ebf3ee';
  const subInk = isCream ? '#5d6862' : '#8fa89d';

  if (state.step === 0) {
    step0HitCircles = [];
    const labels = [
      ['1', 'Three.js', '三维与长焦'],
      ['2', 'Anime.js', '编排动作'],
      ['3', 'Tween.js', '缓动手感'],
      ['4', 'Ammo.js', '刚体寻优'],
      ['5', 'TSL 公式', '微凹凸材质'],
      ['6', '模态声学', '物理合成音'],
      ['7', 'Stage/帧', '确定性总控'],
      ['8', 'FFmpeg', '宏块与抖动']
    ];
    labels.forEach(([num, t1, t2], idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const cx = 92 + col * 164;
      const cy = 74 + row * 124;
      step0HitCircles.push({ step: idx + 1, cx, cy, r: 46 });

      if (col < 3) {
        diagCtx.strokeStyle = 'rgba(223,176,92,0.32)';
        diagCtx.lineWidth = 1.6;
        diagCtx.beginPath();
        diagCtx.moveTo(cx + 34, cy);
        diagCtx.lineTo(cx + 128, cy);
        diagCtx.stroke();
      }

      diagCtx.fillStyle = BALL_COLORS[idx + 1];
      diagCtx.beginPath();
      diagCtx.arc(cx, cy - 14, 22, 0, Math.PI * 2);
      diagCtx.fill();

      diagCtx.fillStyle = '#f8f4ea';
      diagCtx.beginPath();
      diagCtx.arc(cx, cy - 14, 10, 0, Math.PI * 2);
      diagCtx.fill();

      diagCtx.fillStyle = '#111';
      diagCtx.font = '800 11px ui-monospace, monospace';
      diagCtx.textAlign = 'center';
      diagCtx.textBaseline = 'middle';
      diagCtx.fillText(num, cx, cy - 13);

      diagCtx.fillStyle = ink;
      diagCtx.font = '700 13.5px -apple-system, "PingFang SC", sans-serif';
      diagCtx.fillText(t1, cx, cy + 22);
      diagCtx.fillStyle = subInk;
      diagCtx.font = '500 12px "PingFang SC", sans-serif';
      diagCtx.fillText(t2, cx, cy + 41);
    });
    $('diagMeta').textContent = '点击任意彩球剥开该层';
  } else if (state.step === 1) {
    const segs = state.sphereSegs;
    const rings = Math.max(4, Math.round(segs * 0.66));
    const tris = segs * rings * 2;
    const cx = 195;
    const cy = 135;
    const r = 92;

    diagCtx.strokeStyle = '#1f2824';
    diagCtx.lineWidth = 1.3;
    diagCtx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) diagCtx.moveTo(px, py);
      else diagCtx.lineTo(px, py);
    }
    diagCtx.stroke();

    diagCtx.strokeStyle = 'rgba(28,38,34,0.42)';
    diagCtx.lineWidth = 0.9;
    for (let j = 1; j < rings; j++) {
      const lat = (j / rings - 0.5) * Math.PI;
      const ry = Math.sin(lat) * r;
      const rx = Math.cos(lat) * r;
      diagCtx.beginPath();
      diagCtx.moveTo(cx - rx, cy + ry);
      diagCtx.lineTo(cx + rx, cy + ry);
      diagCtx.stroke();
    }
    for (let i = 0; i < Math.min(24, segs); i++) {
      const lon = (i / Math.min(24, segs)) * Math.PI;
      const rx = Math.cos(lon) * r;
      diagCtx.beginPath();
      diagCtx.ellipse(cx, cy, Math.abs(rx), r, 0, 0, Math.PI * 2);
      diagCtx.stroke();
    }

    const vFov = focalMmToVFov(state.heroFocalMm);
    diagCtx.fillStyle = ink;
    diagCtx.textAlign = 'left';
    diagCtx.font = '600 13.5px "PingFang SC", sans-serif';
    diagCtx.fillText('单球三角面数', 344, 82);
    diagCtx.font = '800 42px ui-monospace, SFMono-Regular, Menlo, monospace';
    diagCtx.fillText(tris.toLocaleString(), 344, 128);
    diagCtx.fillStyle = subInk;
    diagCtx.font = '600 13px "PingFang SC", sans-serif';
    diagCtx.fillText(segs < 14 ? '低面多面体（棱角分明）' : '光滑球面轮廓（面越多，越圆）', 344, 162);
    diagCtx.fillText(`全画幅焦距: ${state.heroFocalMm} mm (vFOV ${vFov.toFixed(1)}°)`, 344, 190);
    diagCtx.fillText('滑动变焦：物距随 1/tan(vFOV/2) 补偿', 344, 214);
    $('diagMeta').textContent = `${segs} 段 · ${state.heroFocalMm}mm`;
  } else if (state.step === 2) {
    const staggerF = (state.staggerMs / 1000) * FILM_FPS;
    const x0 = 136;
    const chartW = w - x0 - 30;
    const maxF = 165;
    let cursor = 0;
    let y = 24;

    diagCtx.font = '600 11.8px "PingFang SC", sans-serif';
    GROUP_COUNTS.forEach((cnt, gi) => {
      const rowH = gi >= 4 ? 2.1 : 4.2;
      const groupTop = y;
      for (let k = 0; k < cnt; k++) {
        const sf = cursor * staggerF * 0.48;
        const ef = Math.min(maxF, sf + 26);
        const bx = x0 + (sf / maxF) * chartW;
        const bw = Math.max(6, ((ef - sf) / maxF) * chartW);
        diagCtx.fillStyle = state.frame >= sf ? '#1d56b8' : 'rgba(30,45,38,0.22)';
        diagCtx.fillRect(bx, y, bw, Math.max(1.5, rowH - 0.8));
        y += rowH;
        cursor++;
      }
      diagCtx.fillStyle = ink;
      diagCtx.textAlign = 'right';
      diagCtx.fillText(GROUP_NAMES[gi], x0 - 10, (groupTop + y) * 0.5 + 4);
      y += 7;
    });

    const playX = x0 + (Math.min(maxF, state.frame) / maxF) * chartW;
    diagCtx.strokeStyle = '#cf2929';
    diagCtx.lineWidth = 2;
    diagCtx.beginPath();
    diagCtx.moveTo(playX, 14);
    diagCtx.lineTo(playX, h - 22);
    diagCtx.stroke();

    diagCtx.fillStyle = subInk;
    diagCtx.textAlign = 'left';
    diagCtx.font = '700 12px ui-monospace, monospace';
    diagCtx.fillText(`stagger: ${state.staggerMs} ms  |  精密开孔构件: 53 件`, x0, h - 8);
    $('diagMeta').textContent = `错峰 ${state.staggerMs} ms`;
  } else if (state.step === 3) {
    const u = state.racePhase;
    const rows = [
      ['匀速', 'Linear.None', EASINGS.linear],
      ['先加速，再减速', 'Cubic.InOut', EASINGS.cubicInOut],
      ['冲过头，再拉回', 'Back.Out', EASINGS.backOut]
    ];
    const xStart = 58;
    const trackLen = 405;

    rows.forEach(([cn, en, fn], idx) => {
      const baseY = 42 + idx * 82;
      diagCtx.strokeStyle = 'rgba(30,40,36,0.34)';
      diagCtx.lineWidth = 1.2;
      for (let k = 0; k <= 10; k++) {
        const tx = xStart + fn(k / 10) * trackLen;
        diagCtx.beginPath();
        diagCtx.moveTo(tx, baseY - 12);
        diagCtx.lineTo(tx, baseY + 6);
        diagCtx.stroke();
      }
      diagCtx.strokeStyle = '#3f7ea6';
      diagCtx.lineWidth = 2.4;
      diagCtx.beginPath();
      for (let s = 0; s <= 40; s++) {
        const t = s / 40;
        const px = xStart + fn(t) * trackLen;
        const py = baseY + 12 + t * 28;
        if (s === 0) diagCtx.moveTo(px, py);
        else diagCtx.lineTo(px, py);
      }
      diagCtx.stroke();

      const bx = xStart + fn(u) * trackLen;
      diagCtx.fillStyle = '#1b1f1d';
      diagCtx.beginPath();
      diagCtx.arc(bx, baseY - 3, 9.5, 0, Math.PI * 2);
      diagCtx.fill();

      diagCtx.textAlign = 'left';
      diagCtx.fillStyle = ink;
      diagCtx.font = '700 13.5px "PingFang SC", sans-serif';
      diagCtx.fillText(cn, xStart + trackLen + 36, baseY + 2);
      diagCtx.fillStyle = '#3f7ea6';
      diagCtx.font = '600 11.5px ui-monospace, monospace';
      diagCtx.fillText(en, xStart + trackLen + 36, baseY + 19);
    });
    $('diagMeta').textContent = '线越平，球跑得越快';
  } else if (state.step === 4) {
    const padX = 48;
    const padY = 22;
    const tw = w - padX * 2;
    const th = h - padY * 2;
    step4Bounds = { padX, padY, tw, th };

    const mapX = x => padX + ((x + HALF_W) / TABLE_W) * tw;
    const mapZ = z => padY + ((z + HALF_D) / TABLE_D) * th;

    diagCtx.fillStyle = '#fcfaf4';
    diagCtx.strokeStyle = '#9ea69f';
    diagCtx.lineWidth = 2;
    diagCtx.fillRect(padX, padY, tw, th);
    diagCtx.strokeRect(padX, padY, tw, th);

    for (const pk of POCKETS) {
      diagCtx.fillStyle = '#cfd5cf';
      diagCtx.beginPath();
      diagCtx.arc(mapX(pk.x), mapZ(pk.z), 8, 0, Math.PI * 2);
      diagCtx.fill();
    }

    for (const c of searchResult.candidates) {
      if (c.win) continue;
      diagCtx.strokeStyle = 'rgba(72, 98, 118, 0.24)';
      diagCtx.lineWidth = 1.05;
      diagCtx.beginPath();
      c.cuePath.forEach(([x, z], i) => (i === 0 ? diagCtx.moveTo(mapX(x), mapZ(z)) : diagCtx.lineTo(mapX(x), mapZ(z))));
      diagCtx.stroke();
    }

    for (const c of searchResult.winners) {
      const isSel = c.index === state.selectedCandidateIdx;
      diagCtx.strokeStyle = isSel ? '#d9820b' : 'rgba(22, 132, 74, 0.72)';
      diagCtx.lineWidth = isSel ? 2.8 : 1.8;
      diagCtx.beginPath();
      c.cuePath.forEach(([x, z], i) => (i === 0 ? diagCtx.moveTo(mapX(x), mapZ(z)) : diagCtx.lineTo(mapX(x), mapZ(z))));
      diagCtx.stroke();

      diagCtx.strokeStyle = isSel ? '#111' : '#167c46';
      diagCtx.setLineDash([4, 3]);
      diagCtx.beginPath();
      c.eightPath.forEach(([x, z], i) => (i === 0 ? diagCtx.moveTo(mapX(x), mapZ(z)) : diagCtx.lineTo(mapX(x), mapZ(z))));
      diagCtx.stroke();
      diagCtx.setLineDash([]);
    }

    diagCtx.fillStyle = 'rgba(252,250,244,0.9)';
    diagCtx.fillRect(padX + 12, padY + th - 58, 148, 46);
    diagCtx.fillStyle = '#1b2420';
    diagCtx.textAlign = 'left';
    diagCtx.font = '700 15px "PingFang SC", sans-serif';
    diagCtx.fillText(`试打 ${searchResult.total}`, padX + 20, padY + th - 36);
    diagCtx.fillStyle = '#157347';
    diagCtx.fillText(`进袋 ${searchResult.winCount}`, padX + 20, padY + th - 16);
    $('diagMeta').textContent = '点选任一球路实机回放';
  } else if (state.step === 5) {
    // Cached dirty-checked wood formula preview (zero per-frame canvas creation!)
    const nextKey = `${state.matMode}:${state.woodRings.toFixed(1)}:${state.woodTurb.toFixed(2)}`;
    if (nextKey !== woodPreviewKey) {
      woodPreviewKey = nextKey;
      const imgW = woodPreviewCanvas.width;
      const imgH = woodPreviewCanvas.height;
      const idata = woodPreviewCtx.createImageData(imgW, imgH);
      const d = idata.data;
      for (let py = 0; py < imgH; py++) {
        for (let px = 0; px < imgW; px++) {
          const x = (px / imgW) * 2.4;
          const z = (py / imgH) * 1.6;
          const turb = (Math.sin(x * 5.3 + Math.cos(z * 4.1)) + 0.5 * Math.sin(z * 11.7)) * state.woodTurb;
          const wave = Math.sin((x * 1.35 + z * 0.45 + turb) * state.woodRings) * 0.5 + 0.5;
          const g = Math.max(0, Math.min(1, (wave - 0.14) / 0.74));
          const grain = g * g * (3 - 2 * g);
          const r = state.matMode === 0 ? 222 : state.matMode === 1 ? 72 : Math.round((0.11 + grain * 0.30) * 255);
          const gg = state.matMode === 0 ? 216 : state.matMode === 1 ? 38 : Math.round((0.05 + grain * 0.16) * 255);
          const b = state.matMode === 0 ? 206 : state.matMode === 1 ? 18 : Math.round((0.024 + grain * 0.072) * 255);
          const idx = (py * imgW + px) * 4;
          d[idx] = r;
          d[idx + 1] = gg;
          d[idx + 2] = b;
          d[idx + 3] = 255;
        }
      }
      woodPreviewCtx.putImageData(idata, 0, 0);
    }
    diagCtx.drawImage(woodPreviewCanvas, 28, 34, 290, 200);
    diagCtx.strokeStyle = '#dfb05c';
    diagCtx.strokeRect(28, 34, 290, 200);

    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.textAlign = 'left';
    diagCtx.font = '700 13.5px ui-monospace, monospace';
    diagCtx.fillText('Vitrine TSL 表面公式 (0 外部图片)：', 340, 56);
    diagCtx.fillStyle = '#7ce2af';
    diagCtx.font = '12.2px ui-monospace, monospace';
    diagCtx.fillText(`turb = sin(5.3x + cos(4.1z)) × ${state.woodTurb.toFixed(2)}`, 340, 88);
    diagCtx.fillText(`ring = sin((1.35x + turb) × ${state.woodRings.toFixed(1)})`, 340, 114);
    diagCtx.fillText(`bump = proceduralBumpNormal(h, 1.1mm)`, 340, 140);
    diagCtx.fillText(`ao   = min_16(smoothstep(5mm,44mm,d))`, 340, 166);
    diagCtx.fillText(`coat = IOR 1.54 · clearcoat(${state.clearcoat.toFixed(2)})`, 340, 192);
    diagCtx.fillStyle = subInk;
    diagCtx.font = '12px "PingFang SC", sans-serif';
    diagCtx.fillText('含三罩灯 PMREM 反射、台呢丝绒 Sheen 与接触暗影', 340, 224);
    $('diagMeta').textContent = 'dFdx/dFdy 微凹凸 + 接触 AO';
  } else if (state.step === 6) {
    const { noiseArr, resArr, sumArr, brightHz } = synthesizeImpactPreview(state.demoSpeed, state.audioBranch, 300);
    const drawWave = (arr, x0, yMid, width, scaleY, col, title) => {
      diagCtx.strokeStyle = col;
      diagCtx.lineWidth = 1.8;
      diagCtx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const px = x0 + (i / (arr.length - 1)) * width;
        const py = yMid - arr[i] * scaleY;
        if (i === 0) diagCtx.moveTo(px, py);
        else diagCtx.lineTo(px, py);
      }
      diagCtx.stroke();
      diagCtx.fillStyle = col;
      diagCtx.font = '700 12.5px "PingFang SC", sans-serif';
      diagCtx.textAlign = 'left';
      diagCtx.fillText(title, x0, yMid - 52);
    };

    drawWave(noiseArr, 24, 92, 185, 48, '#66d9e8', '① 瞬态噪声 (2.8ms)');
    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.font = '700 20px ui-monospace, monospace';
    diagCtx.fillText('+', 221, 98);
    drawWave(resArr, 245, 92, 185, 48, '#ffd166', '② 球体四阶共振');
    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.fillText('=', 442, 98);
    drawWave(sumArr, 466, 92, 190, 48, '#6cf0b2', '合成撞击声波');

    diagCtx.fillStyle = 'rgba(255,255,255,0.06)';
    diagCtx.fillRect(24, 178, w - 48, 68);
    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.font = '700 13.5px ui-monospace, monospace';
    diagCtx.fillText(
      `速度: ${state.demoSpeed.toFixed(1)} m/s → 滤波亮度: ${(brightHz / 1000).toFixed(2)} kHz | 球房混响 RT60: 0.52s + 台呢滚动层`,
      36,
      217
    );
    $('diagMeta').textContent = `${state.demoSpeed.toFixed(1)} m/s · ${(brightHz / 1000).toFixed(1)} kHz`;
  } else if (state.step === 7) {
    const f = state.frame;
    const b0 = bakedTimeline.frames[f][0];
    const b8 = bakedTimeline.frames[f][8];
    diagCtx.fillStyle = 'rgba(255,255,255,0.05)';
    diagCtx.fillRect(22, 22, w - 44, h - 44);
    diagCtx.strokeStyle = '#dfb05c';
    diagCtx.strokeRect(22, 22, w - 44, h - 44);

    diagCtx.textAlign = 'left';
    diagCtx.fillStyle = '#ffd166';
    diagCtx.font = '800 21px ui-monospace, monospace';
    diagCtx.fillText(`__STAGE__.seekFrame( f = ${f} )  // ${(f / FILM_FPS).toFixed(3)} s`, 40, 62);

    diagCtx.fillStyle = '#d8ebe2';
    diagCtx.font = '13.2px ui-monospace, monospace';
    const lines = [
      `├─ 母球 #0 位置 : (${b0.x.toFixed(4)} m, ${b0.z.toFixed(4)} m)  速度 ${Math.hypot(b0.vx, b0.vz).toFixed(3)} m/s`,
      `├─ 黑八 #8 位置 : (${b8.x.toFixed(4)} m, ${b8.z.toFixed(4)} m)  ${b8.pocketed ? '✅ 坠入真开孔袋斗 (' + b8.pocketId + ')' : '台面无滑滚动'}`,
      `├─ 黑八四元数   : [${b8.q.map(v => v.toFixed(3)).join(', ')}]`,
      `├─ 光学镜头 vFOV: ${camera.fov.toFixed(1)}°   |   正放/倒放坐标误差 : 0.0000 mm`,
      `└─ Vitrine Stage: window.__STAGE__.stepFrame(1/60) & ?clean=1 就绪`
    ];
    lines.forEach((ln, idx) => diagCtx.fillText(ln, 40, 104 + idx * 28));
    $('diagMeta').textContent = `帧 #${f} Stage 就绪`;
  } else if (state.step === 8) {
    const pct = Math.max(0.6, Math.min(98, state.changedBlockPct));
    diagCtx.textAlign = 'left';
    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.font = '700 13.5px "PingFang SC", sans-serif';
    diagCtx.fillText('关键帧 I-Frame（存整张 100% 像素块）', 34, 52);
    diagCtx.fillStyle = '#5a7d6c';
    diagCtx.fillRect(34, 64, 590, 24);

    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.fillText(`当前预测帧 P-Frame（只存 ${pct.toFixed(1)}% 运动变化宏块 · TPDF ±1 LSB 无色带抖动）`, 34, 120);
    diagCtx.fillStyle = 'rgba(255,255,255,0.1)';
    diagCtx.fillRect(34, 132, 590, 24);
    diagCtx.fillStyle = '#dfb05c';
    diagCtx.fillRect(34, 132, Math.max(6, (pct / 100) * 590), 24);

    diagCtx.fillStyle = '#ebf3ee';
    diagCtx.fillText('音频广播响度准出：-14.0 LUFS  /  W3C 压缩补偿上限 -1.0 dBTP', 34, 194);
    diagCtx.fillStyle = 'rgba(255,255,255,0.1)';
    diagCtx.fillRect(34, 206, 590, 22);
    const lufsNorm = Math.max(0.1, Math.min(0.92, (sound.lastLufs + 36) / 26));
    diagCtx.fillStyle = '#34ae6b';
    diagCtx.fillRect(34, 206, lufsNorm * 590, 22);
    const targetX = 34 + (22 / 26) * 590;
    diagCtx.strokeStyle = '#ff6b6b';
    diagCtx.lineWidth = 2.5;
    diagCtx.beginPath();
    diagCtx.moveTo(targetX, 201);
    diagCtx.lineTo(targetX, 233);
    diagCtx.stroke();
    $('diagMeta').textContent = `仅存 ${pct.toFixed(1)}% 宏块`;
  }
}

// Dynamic Step-Specific Knobs
function renderKnobs() {
  const box = $('knobsBox');
  box.replaceChildren();

  const addSlider = (label, valText, min, max, step, val, onInput) => {
    const row = document.createElement('div');
    row.className = 'knob-row';
    const top = document.createElement('div');
    top.className = 'knob-top';
    const out = document.createElement('output');
    out.textContent = valText;
    top.append(document.createTextNode(label), out);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = val;
    input.oninput = () => onInput(Number(input.value), out);
    row.append(top, input);
    box.append(row);
  };

  const addButtons = buttons => {
    const grid = document.createElement('div');
    grid.className = 'btn-grid';
    for (const [label, active, fn] of buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini-btn' + (active ? ' on' : '');
      b.textContent = label;
      b.onclick = fn;
      grid.append(b);
    }
    box.append(grid);
  };

  if (state.step === 0) {
    addButtons([
      ['▷ 从头放映 12s 成片', false, () => { state.freePlay = false; $('freePlayHint').hidden = true; $('viewportWrap').classList.remove('playable'); state.reverse = false; state.frame = 0; state.floatFrame = 0; state.playing = true; syncTransportUI(); }],
      ['🎱 亲手瞄准打一杆', state.freePlay, () => toggleFreePlay(true)],
      ['📋 复制全片 8 步总提示词', false, e => copyText(STEPS[0].prompt, e.currentTarget)]
    ]);
  } else if (state.step === 1) {
    addSlider('球体经纬细分 (面越多越圆)', `${state.sphereSegs} 段`, 6, 64, 2, state.sphereSegs, (v, out) => {
      rebuildSphereLOD(v);
      out.textContent = `${v} 段`;
      updateLightingAndTheme();
      drawDiagram();
    });
    addSlider('全画幅镜头焦距 (滑动变焦压缩)', `${state.heroFocalMm} mm`, 24, 105, 1, state.heroFocalMm, (v, out) => {
      state.heroFocalMm = v;
      out.textContent = `${v} mm`;
      drawDiagram();
    });
    addButtons([
      ['无光黑圆', state.lightMode === 0, () => { state.lightMode = 0; updateLightingAndTheme(); renderKnobs(); }],
      ['单主光+阴影', state.lightMode === 1, () => { state.lightMode = 1; updateLightingAndTheme(); renderKnobs(); }],
      ['三罩灯软箱布光', state.lightMode === 2, () => { state.lightMode = 2; updateLightingAndTheme(); renderKnobs(); }],
      ['显隐三角线框', state.wireframe, () => { state.wireframe = !state.wireframe; updateLightingAndTheme(); renderKnobs(); }]
    ]);
  } else if (state.step === 2) {
    addSlider('构件错峰间隔 stagger', `${state.staggerMs} ms`, 0, 70, 2, state.staggerMs, (v, out) => {
      state.staggerMs = v;
      out.textContent = `${v} ms`;
      if (state.frame > 165) { state.frame = 65; state.floatFrame = 65; }
    });
    addButtons([
      ['0 ms 齐砸反例', state.staggerMs === 0, () => { state.staggerMs = 0; state.frame = 0; state.floatFrame = 0; state.playing = true; renderKnobs(); }],
      ['36 ms 优雅错峰 (推荐)', state.staggerMs === 36, () => { state.staggerMs = 36; state.frame = 0; state.floatFrame = 0; state.playing = true; renderKnobs(); }],
      ['↻ 重播 53 件入场', false, () => { state.frame = 0; state.floatFrame = 0; state.playing = true; syncTransportUI(); }]
    ]);
  } else if (state.step === 3) {
    addButtons([
      ['匀速 Linear (机械反例)', state.easeType === 'linear', () => { state.easeType = 'linear'; state.frame = 168; state.floatFrame = 168; state.playing = true; renderKnobs(); }],
      ['缓入缓出 Cubic.InOut', state.easeType === 'cubicInOut', () => { state.easeType = 'cubicInOut'; state.frame = 168; state.floatFrame = 168; state.playing = true; renderKnobs(); }],
      ['过冲拉回 Back.Out', state.easeType === 'backOut', () => { state.easeType = 'backOut'; state.frame = 0; state.floatFrame = 0; state.playing = true; renderKnobs(); }]
    ]);
  } else if (state.step === 4) {
    const rebake = () => {
      searchResult = search60Shots({ restitution: state.restitution, friction: state.friction });
      state.selectedCandidateIdx = searchResult.best.index;
      bakedTimeline = bakeShotTimeline({
        angleRad: searchResult.best.angleRad,
        speed: searchResult.best.speed,
        restitution: state.restitution,
        friction: state.friction
      });
      state.frame = STRIKE_FRAME - 6;
      state.floatFrame = state.frame;
      state.playing = true;
      drawDiagram();
    };
    addSlider('球体弹性恢复系数 e', state.restitution.toFixed(2), 0.65, 0.98, 0.01, state.restitution, (v, out) => {
      state.restitution = v;
      out.textContent = v.toFixed(2);
      rebake();
    });
    addSlider('台呢滚动摩擦系数 μ', state.friction.toFixed(2), 0.08, 0.42, 0.02, state.friction, (v, out) => {
      state.friction = v;
      out.textContent = v.toFixed(2);
      rebake();
    });
    addButtons(
      searchResult.winners.slice(0, 4).map((w, idx) => [
        `进袋方案 #${idx + 1} (${w.pocketId})`,
        w.index === state.selectedCandidateIdx,
        () => selectCandidateShot(w)
      ])
    );
  } else if (state.step === 5) {
    addButtons([
      ['素胚白模 (Clay)', state.matMode === 0, () => { state.matMode = 0; updateLightingAndTheme(); renderKnobs(); drawDiagram(); }],
      ['纯色无微凹凸', state.matMode === 1, () => { state.matMode = 1; updateLightingAndTheme(); renderKnobs(); drawDiagram(); }],
      ['TSL 微凹凸木纹+清漆', state.matMode === 2, () => { state.matMode = 2; updateLightingAndTheme(); renderKnobs(); drawDiagram(); }]
    ]);
    addSlider('胡桃木年轮密度 ringFreq', state.woodRings.toFixed(1), 3.0, 18.0, 0.5, state.woodRings, (v, out) => {
      state.woodRings = v;
      state.matMode = 2;
      out.textContent = v.toFixed(1);
      updateLightingAndTheme();
      drawDiagram();
    });
    addSlider('木纹湍流扰动 turbulence', state.woodTurb.toFixed(2), 0.0, 1.1, 0.05, state.woodTurb, (v, out) => {
      state.woodTurb = v;
      state.matMode = 2;
      out.textContent = v.toFixed(2);
      updateLightingAndTheme();
      drawDiagram();
    });
  } else if (state.step === 6) {
    const fireDemo = spd => {
      state.demoSpeed = spd;
      if (sound.muted) {
        const on = sound.unlockAndToggle(true);
        syncSoundUI(on);
      }
      sound.triggerEvent({ kind: 'demo', speed: spd, x: 0 }, state.audioBranch);
      drawDiagram();
      renderKnobs();
    };
    addButtons([
      ['只听瞬态噪声', state.audioBranch === 'noise', () => { state.audioBranch = 'noise'; sound.branch = 'noise'; fireDemo(state.demoSpeed); }],
      ['只听球体共振', state.audioBranch === 'res', () => { state.audioBranch = 'res'; sound.branch = 'res'; fireDemo(state.demoSpeed); }],
      ['噪声 + 共振合成', state.audioBranch === 'both', () => { state.audioBranch = 'both'; sound.branch = 'both'; fireDemo(state.demoSpeed); }]
    ]);
    addButtons([
      ['轻碰 0.4 m/s (2.8kHz)', Math.abs(state.demoSpeed - 0.4) < 0.1, () => fireDemo(0.4)],
      ['中杆 1.6 m/s (3.3kHz)', Math.abs(state.demoSpeed - 1.6) < 0.1, () => fireDemo(1.6)],
      ['大力 6.0 m/s (5.4kHz)', Math.abs(state.demoSpeed - 6.0) < 0.1, () => fireDemo(6.0)]
    ]);
  } else if (state.step === 7) {
    addButtons([
      ['跳至 #080 帧 (组装中途)', false, () => jumpToFrame(80)],
      ['跳至 #264 帧 (出杆瞬间)', false, () => jumpToFrame(STRIKE_FRAME)],
      [`跳至 #${bakedTimeline.first8HitFrame} 帧 (撞击黑八)`, false, () => jumpToFrame(bakedTimeline.first8HitFrame)],
      [`跳至 #${bakedTimeline.pocket8Frame} 帧 (落袋微距)`, false, () => jumpToFrame(bakedTimeline.pocket8Frame)],
      ['◀ 开启倒放验证零误差', state.reverse, () => toggleReverse()]
    ]);
  } else if (state.step === 8) {
    addButtons([
      ['显隐 16×16 变化宏块网', state.showMacroblocks || state.step === 8, () => { state.showMacroblocks = !state.showMacroblocks; renderKnobs(); }],
      ['📸 导出当前帧高清 PNG', false, () => exportCurrentPNG()],
      ['📋 复制全套 8 步拍片提示词', false, e => copyText(STEPS[0].prompt, e.currentTarget)]
    ]);
  }
}

function selectCandidateShot(cand) {
  state.selectedCandidateIdx = cand.index;
  bakedTimeline = bakeShotTimeline({
    angleRad: cand.angleRad,
    speed: cand.speed,
    restitution: state.restitution,
    friction: state.friction
  });
  state.frame = STRIKE_FRAME - 4;
  state.floatFrame = state.frame;
  state.playing = true;
  syncTransportUI();
  renderKnobs();
  drawDiagram();
}

function selectStep(stepId) {
  state.step = stepId;
  state.freePlay = false;
  $('freePlayHint').hidden = true;
  $('viewportWrap').classList.remove('playable');

  document.querySelectorAll('.step-chip').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.step) === stepId);
  });

  const meta = STEPS[stepId];
  const pb = $('panelBall');
  pb.className = `ball-icon big b${stepId}`;
  pb.textContent = stepId === 0 ? '★' : String(stepId);
  $('panelSub').textContent = meta.sub;
  $('panelTitle').textContent = meta.title;
  $('panelDesc').textContent = meta.desc;
  $('aiPromptText').textContent = meta.prompt;
  $('diagTitle').textContent = meta.diagTitle;

  if (stepId === 2 && state.frame > 165) {
    state.frame = 0;
    state.floatFrame = 0;
    state.playing = true;
  } else if (stepId === 4 || stepId === 8) {
    if (state.frame < STRIKE_FRAME || state.frame > bakedTimeline.pocket8Frame + 20) {
      state.frame = STRIKE_FRAME - 6;
      state.floatFrame = state.frame;
      state.playing = true;
    }
  }
  syncTransportUI();
  updateLightingAndTheme();
  renderKnobs();
  drawDiagram();
}

function jumpToFrame(f) {
  state.freePlay = false;
  $('freePlayHint').hidden = true;
  $('viewportWrap').classList.remove('playable');
  state.playing = false;
  state.frame = Math.max(0, Math.min(TOTAL_FRAMES, Math.round(f)));
  state.floatFrame = state.frame;
  syncTransportUI();
  applyFrameState(state.frame);
  renderFrameNow();
  drawTimeline();
  drawDiagram();
}

function toggleFreePlay(force = null) {
  state.freePlay = force !== null ? force : !state.freePlay;
  $('freePlayHint').hidden = !state.freePlay;
  $('viewportWrap').classList.toggle('playable', state.freePlay);
  if (state.freePlay) {
    liveBalls = createBallsState();
    for (const p of assemblyParts) {
      if (p.groupIdx !== 5) {
        p.mesh.position.copy(p.restPos);
        p.mesh.visible = true;
      }
    }
    camera.fov = focalMmToVFov(45);
    camera.position.set(-0.42, 1.48, 1.64);
    controls.target.set(0, 0, 0);
    camera.updateProjectionMatrix();
    updateLightingAndTheme();
  }
  renderKnobs();
}

function syncSoundUI(unmuted) {
  const b = $('btnSound');
  b.setAttribute('aria-pressed', String(unmuted));
  b.textContent = unmuted ? '🔊 模态物理声：已开启 (M)' : '🔇 声音：默认静音 (M)';
}

function syncTransportUI() {
  $('btnPlayPause').textContent = state.playing ? '⏸ 暂停' : '▷ 播放';
  $('btnReverse').setAttribute('aria-pressed', String(state.reverse));
}

function toggleReverse() {
  state.reverse = !state.reverse;
  if (!state.playing) state.playing = true;
  syncTransportUI();
  renderKnobs();
}

async function copyText(text, btnEl) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  const prev = btnEl.textContent;
  btnEl.textContent = '已复制 ✓';
  setTimeout(() => { btnEl.textContent = prev; }, 1400);
}

let ready = false;
function renderFrameNow() {
  if (!ready) return;
  renderPipeline.render();
  drawHudOverlay();
}

function exportCurrentPNG() {
  renderFrameNow();
  const a = document.createElement('a');
  a.download = `code2video_pool_frame_${String(state.frame).padStart(3, '0')}.png`;
  a.href = glCanvas.toDataURL('image/png');
  a.click();
}

// UI Event Wiring
document.querySelectorAll('.step-chip').forEach(btn => {
  btn.onclick = () => selectStep(Number(btn.dataset.step));
});
$('btnSound').onclick = () => syncSoundUI(sound.unlockAndToggle());
$('btnPlayMode').onclick = () => toggleFreePlay();
$('btnResetRack').onclick = () => { liveBalls = createBallsState(); };
$('btnExitFreePlay').onclick = () => toggleFreePlay(false);
$('btnCopyPrompt').onclick = e => copyText(STEPS[state.step].prompt, e.currentTarget);
$('btnPlayPause').onclick = () => { state.playing = !state.playing; syncTransportUI(); };
$('btnReverse').onclick = () => toggleReverse();
$('btnPrevFrame').onclick = () => jumpToFrame(state.frame - 1);
$('btnNextFrame').onclick = () => jumpToFrame(state.frame + 1);
$('camMode').onchange = e => { state.camOverride = e.target.value; applyFrameState(state.frame); renderFrameNow(); };

let scrubbing = false;
const scrubFromEvent = e => {
  const rect = tlCanvas.getBoundingClientRect();
  const scaleX = tlCanvas.width / rect.width;
  const x = (e.clientX - rect.left) * scaleX;
  const leftPad = 56;
  const trackW = tlCanvas.width - leftPad - 14;
  const u = Math.max(0, Math.min(1, (x - leftPad) / trackW));
  jumpToFrame(Math.round(u * TOTAL_FRAMES));
};
tlCanvas.addEventListener('pointerdown', e => {
  scrubbing = true;
  tlCanvas.setPointerCapture(e.pointerId);
  scrubFromEvent(e);
});
tlCanvas.addEventListener('pointermove', e => { if (scrubbing) scrubFromEvent(e); });
tlCanvas.addEventListener('pointerup', () => { scrubbing = false; });

diagCanvas.addEventListener('click', e => {
  const rect = diagCanvas.getBoundingClientRect();
  const mx = ((e.clientX - rect.left) / rect.width) * diagCanvas.width;
  const my = ((e.clientY - rect.top) / rect.height) * diagCanvas.height;

  if (state.step === 0) {
    for (const c of step0HitCircles) {
      if (Math.hypot(mx - c.cx, my - c.cy) <= c.r) {
        selectStep(c.step);
        return;
      }
    }
  } else if (state.step === 4 && step4Bounds) {
    const { padX, padY, tw, th } = step4Bounds;
    const wx = ((mx - padX) / tw) * TABLE_W - HALF_W;
    const wz = ((my - padY) / th) * TABLE_D - HALF_D;
    let bestCand = null;
    let bestDist = 0.14;
    for (const cand of searchResult.candidates) {
      for (const [px, pz] of cand.cuePath) {
        const d = Math.hypot(wx - px, wz - pz);
        const score = cand.win ? d * 0.45 : d;
        if (score < bestDist) {
          bestDist = score;
          bestCand = cand;
        }
      }
    }
    if (bestCand) selectCandidateShot(bestCand);
  }
});

// Free-play cue aiming via raycasting onto Y = BALL_R slate plane
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const slatePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_R);
const hitPt = new THREE.Vector3();

function pointerToTable(e) {
  const rect = hudCanvas.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray.intersectPlane(slatePlane, hitPt) ? { x: hitPt.x, z: hitPt.z } : null;
}

hudCanvas.addEventListener('pointerdown', e => {
  if (!state.freePlay) return;
  const pt = pointerToTable(e);
  if (!pt) return;
  if (liveBalls[0].pocketed) {
    liveBalls[0].pocketed = false;
    liveBalls[0].pocketDrop = 0;
    liveBalls[0].x = -0.68;
    liveBalls[0].y = BALL_R;
    liveBalls[0].z = 0;
  }
  hudCanvas.setPointerCapture(e.pointerId);
  aimDrag = { startX: pt.x, startZ: pt.z, curX: pt.x, curZ: pt.z };
});

hudCanvas.addEventListener('pointermove', e => {
  if (!state.freePlay || !aimDrag) return;
  const pt = pointerToTable(e);
  if (pt) {
    aimDrag.curX = pt.x;
    aimDrag.curZ = pt.z;
    const c0 = liveBalls[0];
    const dx = c0.x - pt.x;
    const dz = c0.z - pt.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.01) {
      const ang = Math.atan2(dz, dx);
      cueGroup.visible = true;
      cueGroup.position.set(c0.x, BALL_R + 0.003, c0.z);
      cueGroup.rotation.set(0, -ang, -0.052);
      const pull = Math.min(0.35, dist * 0.55);
      cueShaft.position.x = -0.73 - pull;
      cueFerrule.position.x = -0.046 - pull;
      cueTip.position.x = -0.030 - pull;
      cueBrassJoint.position.x = -0.95 - pull;
      cueButt.position.x = -1.18 - pull;
    }
  }
});

hudCanvas.addEventListener('pointerup', () => {
  if (!state.freePlay || !aimDrag) return;
  const c0 = liveBalls[0];
  const dx = c0.x - aimDrag.curX;
  const dz = c0.z - aimDrag.curZ;
  const pullDist = Math.hypot(dx, dz);
  if (pullDist > 0.015) {
    const power = Math.min(6.4, Math.max(0.8, pullDist * 9.5));
    c0.vx = (dx / pullDist) * power;
    c0.vz = (dz / pullDist) * power;
    sound.triggerEvent({ kind: 'cue', speed: power, x: c0.x });
  }
  cueGroup.visible = false;
  aimDrag = null;
});

window.addEventListener('keydown', e => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    state.playing = !state.playing;
    syncTransportUI();
  } else if (e.key === 'm' || e.key === 'M') {
    syncSoundUI(sound.unlockAndToggle());
  } else if (e.key === 'h' || e.key === 'H') {
    document.body.classList.toggle('clean');
    resizeViewport();
  } else if (e.key === 'ArrowLeft') {
    jumpToFrame(state.frame - 1);
  } else if (e.key === 'ArrowRight') {
    jumpToFrame(state.frame + 1);
  } else if (e.key >= '0' && e.key <= '8') {
    selectStep(Number(e.key));
  }
});

// Atomic ResizeObserver with computePixelBudgetDpr (vitrine-threejs-webgpu §1)
const wrapEl = $('viewportWrap');
let envRT = null;
let cancelled = false;

function resizeViewport() {
  const rect = wrapEl.getBoundingClientRect();
  const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
  const h = Math.max(200, Math.floor(rect.height || window.innerHeight));
  const dpr = computePixelBudgetDpr(w, h, 2, 3_800_000);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (ready) {
    renderer.setDrawingBufferSize(w, h, dpr);
  }
  hudCanvas.width = Math.round(w * dpr);
  hudCanvas.height = Math.round(h * dpr);
}

const ro = new ResizeObserver(() => resizeViewport());

// Deterministic Step Simulation Function shared by live loop & window.__STAGE__.stepFrame(dt)
let lastAudioFrame = -1;
function advanceSimulation(dt) {
  const clampedDt = Math.min(0.1, Math.max(0, dt)) * state.timeScale;
  state.elapsed += clampedDt;
  uElapsed.value = state.elapsed;
  state.racePhase = (state.racePhase + clampedDt * 0.52) % 1;

  if (state.freePlay) {
    controls.enabled = !aimDrag;
    const liveEvents = [];
    if (clampedDt > 0) {
      for (let s = 0; s < 32; s++) {
        stepPhysicsSubstep(liveBalls, { restitution: state.restitution, friction: state.friction }, liveEvents, 0, s);
      }
    }
    const seen = new Set();
    for (const ev of liveEvents) {
      const k = `${ev.kind}:${ev.a}:${ev.b ?? -1}`;
      if (!seen.has(k)) {
        seen.add(k);
        sound.triggerEvent(ev);
      }
    }
    let pocketedCount = 0;
    let totalSpd = 0;
    for (let i = 0; i < liveBalls.length; i++) {
      const b = liveBalls[i];
      if (i > 0 && b.pocketed) pocketedCount++;
      if (!b.pocketed) totalSpd += Math.hypot(b.vx, b.vz);
      const m = ballMeshes[i];
      m.visible = true;
      m.position.set(b.x, b.y, b.z);
      m.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    }
    syncContactAOFromMeshes();
    sound.updateRollingBed(totalSpd, state.elapsed * 1000);
    $('shotBadge').textContent = `实玩模式 · 已进袋 ${pocketedCount} / 15 球 (黑八 ${liveBalls[8].pocketed ? '已清台 ✓' : '在台'})`;
    $('filmCaption').textContent = aimDrag
      ? '向后拉动球杆控制出杆速度，虚线圆圈为母球撞击目标点'
      : '按住台面任意处向后拉杆瞄准，松手击球（按 H 可切换纯净全屏）';
  } else {
    if (state.playing && clampedDt > 0) {
      const dir = state.reverse ? -1 : 1;
      state.floatFrame += dir * clampedDt * FILM_FPS;
      const maxLoop = state.step === 2 ? 170 : TOTAL_FRAMES;
      if (state.floatFrame > maxLoop) state.floatFrame = 0;
      if (state.floatFrame < 0) state.floatFrame = maxLoop;
      state.frame = Math.round(state.floatFrame);

      if (state.frame !== lastAudioFrame) {
        for (const ev of bakedTimeline.events) {
          if (ev.frame === state.frame) sound.triggerEvent(ev);
        }
        lastAudioFrame = state.frame;
      }
    }
    applyFrameState(state.frame);

    // Feed live rolling velocity to wool felt friction audio bed
    const snap = bakedTimeline.frames[state.frame];
    let totalSpd = 0;
    if (state.playing && state.frame >= STRIKE_FRAME) {
      for (let i = 0; i < snap.length; i++) {
        if (!snap[i].pocketed) totalSpd += Math.hypot(snap[i].vx, snap[i].vz);
      }
    }
    sound.updateRollingBed(totalSpd, state.elapsed * 1000);
  }

  if (controls.enabled) controls.update();
  renderFrameNow();
  drawTimeline();
  if (state.step === 2 || state.step === 3 || state.step === 7 || state.step === 8) {
    drawDiagram();
  }
}

// Strict Unmount Disposal (vitrine-threejs-webgpu §3)
function teardown() {
  if (cancelled) return;
  cancelled = true;
  renderer.setAnimationLoop(null);
  ro.disconnect();
  if (window.__STAGE__?.sceneId === 'code2video-pool') {
    delete window.__STAGE__;
  }
  sound.dispose();
  controls.dispose();
  renderPipeline.dispose?.();
  envRT?.dispose();
  currentSphereGeo.dispose();
  disposableGeometries.forEach(g => g.dispose());
  disposableTextures.forEach(t => t.dispose());
  disposableMaterials.forEach(m => m.dispose());
  scene.clear();
  if (ready) renderer.dispose();
}
window.addEventListener('pagehide', teardown, { once: true });

// Boot WebGPU / TSL Pipeline & Install Vitrine window.__STAGE__ Controller
const initStep = Number(urlParams.get('step') || 0);
const initShot = Number(urlParams.get('shot') || 0);
const initFrameParam = urlParams.get('frame');

(async () => {
  await renderer.init();
  if (cancelled) {
    renderer.dispose();
    return;
  }
  ready = true;
  resizeViewport();
  ro.observe(wrapEl);

  envRT = buildParlorPMREM(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.96;

  const isWebGPU = Boolean(renderer.backend?.isWebGPUBackend);
  $('backendTag').textContent = isWebGPU ? 'WEBGPU · TSL · VITRINE CALIBRATED' : 'WEBGL 2 · TSL · VITRINE CALIBRATED';

  selectStep(initStep >= 0 && initStep <= 8 ? initStep : 0);
  if (urlParams.get('mode') === 'play') toggleFreePlay(true);
  if (initFrameParam !== null) {
    jumpToFrame(Number(initFrameParam));
  }

  const directorActions = {
    setShot: n => {
      const shotNum = Number(n);
      state.freePlay = false;
      state.camOverride = 'director';
      controls.enabled = false;
      if (shotNum === 1) jumpToFrame(96);
      else if (shotNum === 2) jumpToFrame(246);
      else if (shotNum === 3) jumpToFrame(bakedTimeline.first8HitFrame);
      else if (shotNum === 4) jumpToFrame(Math.max(bakedTimeline.first8HitFrame + 6, bakedTimeline.pocket8Frame - 5));
      state.playing = true;
      syncTransportUI();
    },
    setStep: s => selectStep(Math.max(0, Math.min(8, Number(s) || 0))),
    seekFrame: f => jumpToFrame(Number(f) || 0)
  };
  if (initShot >= 1 && initShot <= 4) {
    directorActions.setShot(initShot);
  }

  // Pre-compile pipelines sequentially before starting loop (post-and-shadows.md §4.4)
  applyFrameState(state.frame);
  await renderer.compileAsync(scene, camera);
  renderFrameNow();

  let lastTs = performance.now();
  const tick = now => {
    if (document.visibilityState !== 'visible') {
      lastTs = now;
      return;
    }
    const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    advanceSimulation(dt);
  };
  renderer.setAnimationLoop(tick);

  // Install official vitrine-visual-qa Stage Protocol controller
  window.__STAGE__ = {
    sceneId: 'code2video-pool',
    getCanvas: () => renderer.domElement,
    getRenderer: () => renderer,
    setManualLoop: enabled => {
      state.manualLoop = Boolean(enabled);
      if (!enabled) lastTs = performance.now();
      renderer.setAnimationLoop(enabled ? null : tick);
    },
    stepFrame: async (dtSeconds = 1 / 60) => {
      advanceSimulation(dtSeconds);
      await new Promise(r => requestAnimationFrame(() => r()));
    },
    setTimeScale: s => { state.timeScale = Math.max(0, Number(s) || 1); },
    setPaused: p => { state.playing = !p; syncTransportUI(); },
    setHudVisible: visible => {
      document.body.classList.toggle('clean', !visible);
      resizeViewport();
      renderFrameNow();
    },
    reset: () => {
      state.elapsed = 0;
      uElapsed.value = 0;
      state.reverse = false;
      state.freePlay = false;
      state.frame = 0;
      state.floatFrame = 0;
      state.playing = true;
      lastAudioFrame = -1;
      applyFrameState(0);
      renderFrameNow();
    },
    call: (action, ...args) => directorActions[action]?.(...args),
    actions: () => Object.keys(directorActions)
  };
})();
