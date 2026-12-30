// B-01 的确定性 120 Hz 观测量子时间轴。
// 这里不虚构“碰撞/接触”：唯一的状态量是开片显影度
//   g(t) = 1 - exp(-t / τ),  t = tick / 120 s
// 它在暂停、单步、拖动与回放时都可由 tick 精确复算。
import {H} from '../../../shared/clock.js';
import {check, exact, validate} from './preset.js';

export const TAU = 2.40;              // 秒
export const OBSERVATION_END = 720;   // 6 s 观测窗

export function growthAt(timeSeconds) {
  return 1 - Math.exp(-Math.max(0, timeSeconds) / TAU);
}

export class Timeline {
  constructor(p) { this.reset(p); }

  reset(p) {
    this.tape = {version: 1, initial: p, events: [], end: 0};
    this.values = {...p.knobs};
    this.s = {tick: 0, time: 0, growth: 0, hits: 0, last: null};
    this.i = 0; this.samples = []; this.hits = [];
  }

  input(key, value) {
    const t = this.tape;
    t.events.length = this.i;
    t.end = this.s.tick;
    t.events.push({tick: this.s.tick, seq: this.i++, key, value});
    this.values[key] = value;
  }

  due() {
    const a = this.tape.events; let changed = false;
    while (this.i < a.length && a[this.i].tick <= this.s.tick) {
      const e = a[this.i++]; this.values[e.key] = e.value; changed = true;
    }
    return changed;
  }

  step() {
    const changed = this.due();
    this.s.tick++;
    this.s.time = this.s.tick * H;
    this.s.growth = growthAt(this.s.time);
    this.tape.end = Math.max(this.s.tick, this.tape.end);
    this.samples.push([this.s.growth, false]);
    if (this.samples.length > 480) this.samples.shift();
    return {hit: null, changed};
  }

  seek(tick) {
    const t = this.tape;
    const initial = t.initial;
    this.reset(initial);
    this.tape = t;
    this.i = 0;
    this.due();
    while (this.s.tick < tick) this.step();
    this.tape.end = Math.max(this.tape.end, tick);
  }

  load(t, defs) {
    exact(t, ['version', 'initial', 'events', 'end']);
    check(t.version === 1 && Number.isInteger(t.end) && t.end >= 0 && t.end <= 4320000, '回放版本或时长不符');
    const k = validate(t.initial, defs);
    check(Array.isArray(t.events) && t.events.length < 200000, '事件记录过长');
    let last = 0;
    t.events.forEach((e, i) => {
      exact(e, ['seq', 'tick', 'key', 'value']);
      check(e.seq === i && Number.isInteger(e.tick) && e.tick >= last && e.tick <= t.end, '事件无效 #' + i);
      check(typeof e.key === 'string' && Object.hasOwn(defs, e.key), '事件键无效 #' + i);
      k[e.key] = e.value;
      validate({...t.initial, knobs: k}, defs);
      last = e.tick;
    });
    this.tape = structuredClone(t);
    this.seek(0);
  }
}
