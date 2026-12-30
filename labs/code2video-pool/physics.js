// 1,920 Hz Fixed-Step Deterministic Billiards Rigid-Body Solver,
// 60-Shot Trajectory Search & 720-Frame (60 fps) Director Timeline Evaluator

export const TABLE_W = 2.54;
export const TABLE_D = 1.27;
export const HALF_W = TABLE_W * 0.5;
export const HALF_D = TABLE_D * 0.5;
export const BALL_R = 0.028575; // Standard 57.15 mm tournament pool ball
export const BALL_M = 0.170;    // 170 g phenolic resin
export const PHYS_HZ = 1920;
export const FILM_FPS = 60;
export const SUBSTEPS = PHYS_HZ / FILM_FPS; // 32 substeps per video frame
export const TOTAL_FRAMES = 720;            // 12.00 s @ 60 fps
export const STRIKE_FRAME = 264;            // Cue tip impacts cue ball at 4.40 s

export const POCKETS = [
  { id: 'TL', x: -HALF_W + 0.015, z: -HALF_D + 0.015, r: 0.074, corner: true },
  { id: 'TC', x: 0,               z: -HALF_D - 0.008, r: 0.066, corner: false },
  { id: 'TR', x:  HALF_W - 0.015, z: -HALF_D + 0.015, r: 0.074, corner: true },
  { id: 'BL', x: -HALF_W + 0.015, z:  HALF_D - 0.015, r: 0.074, corner: true },
  { id: 'BC', x: 0,               z:  HALF_D + 0.008, r: 0.066, corner: false },
  { id: 'BR', x:  HALF_W - 0.015, z:  HALF_D - 0.015, r: 0.076, corner: true }
];

// Ball catalog: 0 = red-dot cue ball, 1..8 solids, 9..15 stripes
export const BALL_DEFS = [
  { id: 0,  num: 0,  name: '红点母球', color: '#f7f3e8', stripe: false, cue: true },
  { id: 1,  num: 1,  name: '1号黄球',  color: '#ebb424', stripe: false },
  { id: 2,  num: 2,  name: '2号蓝球',  color: '#1d56b8', stripe: false },
  { id: 3,  num: 3,  name: '3号红球',  color: '#cf2929', stripe: false },
  { id: 4,  num: 4,  name: '4号紫球',  color: '#62319e', stripe: false },
  { id: 5,  num: 5,  name: '5号橙球',  color: '#e56b1f', stripe: false },
  { id: 6,  num: 6,  name: '6号绿球',  color: '#167c46', stripe: false },
  { id: 7,  num: 7,  name: '7号棕红',  color: '#7e2226', stripe: false },
  { id: 8,  num: 8,  name: '8号黑八',  color: '#141618', stripe: false, hero: true },
  { id: 9,  num: 9,  name: '9号黄带',  color: '#ebb424', stripe: true },
  { id: 10, num: 10, name: '10号蓝带', color: '#1d56b8', stripe: true },
  { id: 11, num: 11, name: '11号红带', color: '#cf2929', stripe: true },
  { id: 12, num: 12, name: '12号紫带', color: '#62319e', stripe: true },
  { id: 13, num: 13, name: '13号橙带', color: '#e56b1f', stripe: true },
  { id: 14, num: 14, name: '14号绿带', color: '#167c46', stripe: true },
  { id: 15, num: 15, name: '15号棕带', color: '#7e2226', stripe: true }
];

// Curated artistic endgame layout: clear cut/bank lanes to bottom-right pocket for #8,
// while surrounding object balls create rich collisions across the 60-angle search fan.
export function initialTableLayout() {
  return [
    { id: 0,  x: -0.68, z: -0.06 }, // Cue ball
    { id: 8,  x:  0.48, z:  0.22 }, // Hero Black 8-ball poised near bottom-right lane
    { id: 1,  x: -0.12, z: -0.36 },
    { id: 2,  x:  0.22, z: -0.31 },
    { id: 3,  x: -0.24, z:  0.34 },
    { id: 4,  x:  0.76, z: -0.26 },
    { id: 5,  x: -0.88, z: -0.38 },
    { id: 6,  x:  0.08, z:  0.43 },
    { id: 7,  x:  0.86, z:  0.02 },
    { id: 9,  x: -0.46, z:  0.44 },
    { id: 10, x:  0.46, z: -0.44 },
    { id: 11, x: -0.96, z:  0.29 },
    { id: 12, x:  0.98, z: -0.39 },
    { id: 13, x: -0.04, z: -0.09 }, // Mid-table obstacle forcing crisp cut/bank angles
    { id: 14, x:  0.64, z: -0.08 },
    { id: 15, x: -0.52, z: -0.45 }
  ];
}

// Quaternion helpers [x, y, z, w] for slip-free rolling integration
function quatMul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
}

function quatFromAxisAngle(ax, ay, az, angle) {
  const half = angle * 0.5;
  const s = Math.sin(half);
  return [ax * s, ay * s, az * s, Math.cos(half)];
}

function quatNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

function initialQuatForBall(id) {
  // Orient hero #8 and numbered faces gently upward/toward camera at rest
  if (id === 8) return quatFromAxisAngle(1, 0, 0, -0.42);
  if (id === 0) return [0, 0, 0, 1];
  const a = ((id * 1.6180339) % 1) * Math.PI * 1.4 - 0.7;
  return quatNormalize(quatMul(quatFromAxisAngle(0, 1, 0, a), quatFromAxisAngle(1, 0, 0, -0.35)));
}

function inPocketMouth(x, z) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  // Corner mouth clearance
  if (ax > HALF_W - 0.088 && az > HALF_D - 0.088) return true;
  // Side pocket mouth clearance
  if (ax < 0.064 && az > HALF_D - 0.052) return true;
  return false;
}

export function createBallsState(layout = initialTableLayout()) {
  const byId = new Map(layout.map(b => [b.id, b]));
  return BALL_DEFS.map(def => {
    const pos = byId.get(def.id) || { x: 0, z: 0 };
    return {
      id: def.id,
      x: pos.x,
      y: BALL_R,
      z: pos.z,
      vx: 0,
      vz: 0,
      q: initialQuatForBall(def.id),
      pocketed: false,
      pocketId: null,
      pocketDrop: 0,
      pocketX: pos.x,
      pocketZ: pos.z
    };
  });
}

// Steps the rigid-body world by 1 substep (dt = 1/1920 s)
export function stepPhysicsSubstep(balls, params, events, frameIndex, substepIndex) {
  const dt = 1 / PHYS_HZ;
  const eBall = params.restitution ?? 0.95;
  const eRail = Math.min(0.94, eBall * 0.89);
  const mu = params.friction ?? 0.20;
  const dragDecel = mu * 9.81 * 0.44; // Calibrated rolling cloth deceleration
  const minX = -HALF_W + BALL_R;
  const maxX =  HALF_W - BALL_R;
  const minZ = -HALF_D + BALL_R;
  const maxZ =  HALF_D - BALL_R;

  // 1. Advance positions, rolling quaternions, rail rebounds, and pocket captures
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.pocketed) {
      if (b.pocketDrop < 1) {
        b.pocketDrop = Math.min(1, b.pocketDrop + dt * 4.2);
        b.x += (b.pocketX - b.x) * 0.14;
        b.z += (b.pocketZ - b.z) * 0.14;
        b.y = BALL_R - 0.082 * (b.pocketDrop * b.pocketDrop);
      }
      continue;
    }

    const speed = Math.hypot(b.vx, b.vz);
    if (speed > 1e-5) {
      const dx = b.vx * dt;
      const dz = b.vz * dt;
      b.x += dx;
      b.z += dz;

      // Non-slipping rolling rotation: omega = (+vz/R, 0, -vx/R)
      const dist = Math.hypot(dx, dz);
      const angle = dist / BALL_R;
      if (angle > 1e-6) {
        const ax = dz / dist;
        const az = -dx / dist;
        b.q = quatNormalize(quatMul(quatFromAxisAngle(ax, 0, az, angle), b.q));
      }

      // Rolling resistance + gentle high-speed air/nap damping
      const nextSpeed = Math.max(0, speed - (dragDecel + speed * 0.12) * dt);
      const scale = nextSpeed / speed;
      b.vx *= scale;
      b.vz *= scale;
    } else {
      b.vx = 0;
      b.vz = 0;
    }

    // Check pocket capture
    for (let p = 0; p < POCKETS.length; p++) {
      const pk = POCKETS[p];
      const pd = Math.hypot(b.x - pk.x, b.z - pk.z);
      if (pd < pk.r) {
        const hitSpd = Math.hypot(b.vx, b.vz);
        b.pocketed = true;
        b.pocketId = pk.id;
        b.pocketDrop = 0.01;
        b.pocketX = pk.x;
        b.pocketZ = pk.z;
        b.vx = 0;
        b.vz = 0;
        if (events) {
          events.push({
            frame: frameIndex,
            substep: substepIndex,
            kind: 'pocket',
            speed: Math.max(0.5, hitSpd),
            x: pk.x,
            z: pk.z,
            a: b.id,
            pocketId: pk.id
          });
        }
        break;
      }
    }
    if (b.pocketed) continue;

    // Cushion rebounds (outside pocket jaws)
    if (!inPocketMouth(b.x, b.z)) {
      let railImpact = 0;
      if (b.x < minX) {
        railImpact = Math.abs(b.vx);
        b.x = minX;
        b.vx = Math.abs(b.vx) * eRail;
      } else if (b.x > maxX) {
        railImpact = Math.abs(b.vx);
        b.x = maxX;
        b.vx = -Math.abs(b.vx) * eRail;
      }
      if (b.z < minZ) {
        railImpact = Math.max(railImpact, Math.abs(b.vz));
        b.z = minZ;
        b.vz = Math.abs(b.vz) * eRail;
      } else if (b.z > maxZ) {
        railImpact = Math.max(railImpact, Math.abs(b.vz));
        b.z = maxZ;
        b.vz = -Math.abs(b.vz) * eRail;
      }
      if (railImpact > 0.14 && events) {
        events.push({
          frame: frameIndex,
          substep: substepIndex,
          kind: 'rail',
          speed: railImpact,
          x: b.x,
          z: b.z,
          a: b.id
        });
      }
    } else {
      // Safety outer clamp behind pocket leather backstop
      const backW = HALF_W + 0.03;
      const backD = HALF_D + 0.03;
      if (b.x < -backW || b.x > backW || b.z < -backD || b.z > backD) {
        b.x = Math.max(-backW, Math.min(backW, b.x));
        b.z = Math.max(-backD, Math.min(backD, b.z));
        b.vx *= -0.4;
        b.vz *= -0.4;
      }
    }
  }

  // 2. Pairwise equal-mass sphere-sphere impulse resolution
  const minDist = BALL_R * 2;
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (a.pocketed) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (b.pocketed) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDist * minDist && d2 > 1e-12) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;

        // Positional de-penetration
        const overlap = (minDist - d) * 0.5;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        // Relative normal velocity
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relVn = rvx * nx + rvz * nz;
        if (relVn < 0) {
          const jImp = -(1 + eBall) * relVn * 0.5;
          a.vx -= jImp * nx;
          a.vz -= jImp * nz;
          b.vx += jImp * nx;
          b.vz += jImp * nz;

          // Subtle tangential throw friction
          const tx = -nz;
          const tz = nx;
          const relVt = rvx * tx + rvz * tz;
          const jt = Math.max(-0.04 * jImp, Math.min(0.04 * jImp, -relVt * 0.02));
          a.vx -= jt * tx;
          a.vz -= jt * tz;
          b.vx += jt * tx;
          b.vz += jt * tz;

          const hitSpeed = -relVn;
          if (hitSpeed > 0.06 && events) {
            events.push({
              frame: frameIndex,
              substep: substepIndex,
              kind: 'ball',
              speed: hitSpeed,
              x: (a.x + b.x) * 0.5,
              z: (a.z + b.z) * 0.5,
              a: a.id,
              b: b.id
            });
          }
        }
      }
    }
  }
}

// Bake a deterministic 720-frame shot trajectory starting from STRIKE_FRAME
export function bakeShotTimeline({ angleRad, speed = 5.35, restitution = 0.95, friction = 0.20, layout } = {}) {
  const balls = createBallsState(layout);
  const frames = new Array(TOTAL_FRAMES + 1);
  const events = [];

  const snapshot = () =>
    balls.map(b => ({
      id: b.id,
      x: b.x,
      y: b.y,
      z: b.z,
      vx: b.vx,
      vz: b.vz,
      q: [b.q[0], b.q[1], b.q[2], b.q[3]],
      pocketed: b.pocketed,
      pocketId: b.pocketId,
      pocketDrop: b.pocketDrop
    }));

  for (let f = 0; f <= TOTAL_FRAMES; f++) {
    if (f === STRIKE_FRAME) {
      balls[0].vx = Math.cos(angleRad) * speed;
      balls[0].vz = Math.sin(angleRad) * speed;
      events.push({
        frame: f,
        substep: 0,
        kind: 'cue',
        speed,
        x: balls[0].x,
        z: balls[0].z,
        a: 0
      });
    }
    if (f >= STRIKE_FRAME && f > 0) {
      const frameEvents = [];
      for (let s = 0; s < SUBSTEPS; s++) {
        stepPhysicsSubstep(balls, { restitution, friction }, frameEvents, f, s);
      }
      // Deduplicate micro-chatter events within the same frame
      const seenPairs = new Set();
      for (const ev of frameEvents) {
        const key = `${ev.kind}:${Math.min(ev.a, ev.b ?? -1)}:${Math.max(ev.a, ev.b ?? -1)}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          events.push(ev);
        }
      }
    }
    frames[f] = snapshot();
  }

  const final8 = frames[TOTAL_FRAMES][8];
  const final0 = frames[TOTAL_FRAMES][0];
  const first8Hit = events.find(e => e.kind === 'ball' && (e.a === 8 || e.b === 8));
  const pocket8Event = events.find(e => e.kind === 'pocket' && e.a === 8);

  return {
    angleRad,
    speed,
    restitution,
    friction,
    frames,
    events,
    eightPocketed: final8.pocketed,
    eightPocketId: final8.pocketId,
    cueScratched: final0.pocketed,
    first8HitFrame: first8Hit ? first8Hit.frame : 340,
    pocket8Frame: pocket8Event ? pocket8Event.frame : 520
  };
}

// Step 4: Monte-Carlo / Sweep 60 candidate cue shots to discover winning 8-ball pockets!
export function search60Shots({ restitution = 0.95, friction = 0.20, count = 60 } = {}) {
  const baseLayout = initialTableLayout();
  const cue0 = baseLayout.find(b => b.id === 0);
  const eight0 = baseLayout.find(b => b.id === 8);
  const directAngle = Math.atan2(eight0.z - cue0.z, eight0.x - cue0.x);

  const candidates = [];
  // 34 fine cut angles around #8 (cinematic 3.5–4.5 m/s pace) + 26 bank/combo angles across cushions = 60 shots
  for (let i = 0; i < count; i++) {
    let angleRad;
    let speed;
    if (i < 34) {
      const u = (i / 33) * 2 - 1; // -1 .. +1
      angleRad = directAngle + u * 0.26;
      speed = 3.55 + (i % 3) * 0.42;
    } else {
      const k = i - 34; // 0 .. 25
      angleRad = -1.24 + (k / 25) * 2.48;
      speed = 4.65 + (k % 2) * 0.55;
    }

    const balls = createBallsState(baseLayout);
    balls[0].vx = Math.cos(angleRad) * speed;
    balls[0].vz = Math.sin(angleRad) * speed;

    const cuePath = [[balls[0].x, balls[0].z]];
    const eightPath = [[balls[8].x, balls[8].z]];
    let hitEight = false;
    let pocketFrame = 999;
    const maxFrames = 340;
    // Use 8 substeps (480 Hz) for ultra-fast 60-shot interactive scout (<90ms), full 1920 Hz on selected bake
    const scoutSubsteps = 8;
    const dtScale = SUBSTEPS / scoutSubsteps;

    for (let f = 0; f < maxFrames; f++) {
      const fev = [];
      for (let s = 0; s < scoutSubsteps; s++) {
        // Run scaled dt substep for fast interactive 60-fan preview
        for (let r = 0; r < dtScale; r++) {
          stepPhysicsSubstep(balls, { restitution, friction }, r === 0 ? fev : null, f, s);
        }
      }
      if (!hitEight && balls[8].vx * balls[8].vx + balls[8].vz * balls[8].vz > 1e-4) {
        hitEight = true;
      }
      if (balls[8].pocketed && pocketFrame === 999) {
        pocketFrame = f;
      }
      if (f % 3 === 0) {
        if (!balls[0].pocketed) cuePath.push([balls[0].x, balls[0].z]);
        if (hitEight && !balls[8].pocketed) eightPath.push([balls[8].x, balls[8].z]);
      }
      let moving = false;
      for (let m = 0; m < balls.length; m++) {
        if (!balls[m].pocketed && (Math.abs(balls[m].vx) > 1e-3 || Math.abs(balls[m].vz) > 1e-3)) {
          moving = true;
          break;
        }
      }
      if (!moving) break;
    }

    if (balls[0].pocketed) cuePath.push([balls[0].pocketX, balls[0].pocketZ]);
    if (balls[8].pocketed) eightPath.push([balls[8].pocketX, balls[8].pocketZ]);

    const win = balls[8].pocketed && !balls[0].pocketed;
    candidates.push({
      index: i,
      angleRad,
      speed,
      cuePath,
      eightPath,
      hitEight,
      win,
      pocketFrame,
      pocketId: balls[8].pocketId
    });
  }

  const winners = candidates.filter(c => c.win);
  // Prefer a dramatic corner-pocket ('BR' or 'TR') shot with rich roll duration
  const best =
    winners.find(w => w.pocketId === 'BR' && w.pocketFrame >= 45) ||
    winners.find(w => w.pocketId === 'BR') ||
    winners.find(w => w.pocketFrame >= 55) ||
    winners[0] ||
    candidates.find(c => c.hitEight) ||
    candidates[16];

  return {
    total: count,
    winCount: winners.length,
    candidates,
    winners,
    best
  };
}

// Standard easing functions for Step 2 (Anime.js assembly) & Step 3 (Tween.js feel)
export const EASINGS = {
  linear: t => t,
  cubicInOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  backOut: t => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  quadOut: t => 1 - (1 - t) * (1 - t)
};
