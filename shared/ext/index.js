// shared/ext/index.js
// Gewu Studio v3.2 frontier extension layer (opt-in, zero impact on Pack-00 / 17 core works).

export const EXT_VERSION = '3.2.0';
export const EXT_STAGE_READY = Object.freeze([
  'input-resilience',
  'device-tier',
  'watch-takeover'
]);
export const EXT_PLANNED = Object.freeze([
  'camera-optics',
  'ir-reverb',
  'patina-codex'
]);

export { createInputResilience } from './input-resilience.js';
export {
  TIER_PROFILES,
  normalizeTier,
  parseTierFromSearch,
  detectInitialTier,
  createDeviceTier
} from './device-tier.js';
export { createWatchTakeover } from './watch-takeover.js';
