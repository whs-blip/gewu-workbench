// B-01 配方编解码。字段、单位与步长由 KNOBS.json 与本地 schema 双重约束。
import {check, exact, defaults as readDefaults} from '../../../shared/preset.js';

export const CASE_ID = 'B-01';
export const SEED = 20210410;
export const defaults = readDefaults;

export const units = (defs) => Object.fromEntries(Object.entries(defs).map(([k, d]) => [k, d.unit]));

export const preset = (defs, knobs) => ({
  version: 1, caseId: CASE_ID, seed: SEED, units: units(defs), knobs: {...knobs},
});

export function validate(p, defs) {
  exact(p, ['version', 'caseId', 'seed', 'units', 'knobs']);
  check(p.version === 1, '配方版本不符');
  check(p.caseId === CASE_ID, '配方与本章不符');
  check(p.seed === SEED, '配方种子不符');
  exact(p.knobs, Object.keys(defs));
  exact(p.units, Object.keys(defs));
  for (const [k, d] of Object.entries(defs)) {
    const v = p.knobs[k];
    check(Number.isFinite(v), d.label + ' 必须为有限数值');
    check(v >= d.min - 1e-9 && v <= d.max + 1e-9, d.label + ' 超出范围');
    check(Math.abs((v - d.min) / d.step - Math.round((v - d.min) / d.step)) < 1e-6, d.label + ' 精度不符');
    check(p.units[k] === d.unit, d.label + ' 单位不符');
  }
  return {...p.knobs};
}

export {check, exact};
