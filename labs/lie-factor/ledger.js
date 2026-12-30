import { inspect, corrupt, HASH } from './math.js'
import { sha256 } from '../../special/scutari-walk/runtime/vendor/sha256/sha256.js'
const local = new URL('nightingale-1858.json', import.meta.url)
async function read(url) {
  const r = await fetch(url, { cache: 'no-store' })
  if (!r.ok) throw Error('无法读档 ' + r.status)
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await r.arrayBuffer())
}
export async function openLedger(onchange) {
  const project = new URLSearchParams(location.search).get('base') === 'project'
  let hash = sha256
  if (project) {
    const api = await import('../../vendor/sha256/sha256.js')
    hash = api.sha256 || api.default || globalThis.sha256
    if (typeof hash !== 'function') throw Error('请核对项目指纹模块的导出接口')
  }
  const selected = project ? new URL('../../works/M-03/src/nightingale-1858.json', import.meta.url) : local
  const inspectFile = async () => {
    try {
      return await inspect(await read(selected), !project, hash)
    } catch {
      return { ok: false, status: 'blocked', fingerprint: null }
    }
  }
  let result = await inspectFile(),
    epoch = 0
  const pristine = result.ok
    ? result
    : await inspect(await read(new URL('recovery.dat', import.meta.url)), true, hash)
  if (!pristine.ok) throw Error('原档与校验副本均受损，已停用展项')
  const rows = pristine.rows
  function state() {
    return {
      ok: result.ok,
      status: result.status,
      hash: result.fingerprint,
      raw: result.raw,
      expected: HASH,
      project,
    }
  }
  async function apply(action) {
    const n = ++epoch
    result = { ok: false, status: 'checking', fingerprint: null }
    onchange(state())
    const next = await action()
    if (n === epoch) {
      result = next
      onchange(state())
    }
    return state()
  }
  return {
    rows,
    state,
    get ok() {
      return result.ok
    },
    tamper: () => apply(() => inspect(corrupt(rows), true, hash)),
    restore: () => apply(() => inspect(rows, true, hash)),
    reload: () => apply(inspectFile),
  }
}
