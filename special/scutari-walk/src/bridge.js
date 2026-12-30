// Only use a host contract when the host exports all of the names needed by this branch.
import * as input from '../runtime/shared/ext/input-resilience.js'
import * as device from '../runtime/shared/ext/device-tier.js'
import * as demo from '../runtime/shared/ext/watch-takeover.js'
async function contract(name, local) {
  if (new URLSearchParams(location.search).get('base') !== 'project') return local
  try {
    const host = await import('../../../shared/ext/' + name + '.js')
    if (Object.keys(local).every((k) => typeof host[k] === typeof local[k])) return host
  } catch (error) {
    console.warn(name, error.message)
  }
  return local
}
export const { pad, bind } = await contract('input-resilience', input)
export const { tierOf, scales, sampler } = await contract('device-tier', device)
export const { director } = await contract('watch-takeover', demo)
