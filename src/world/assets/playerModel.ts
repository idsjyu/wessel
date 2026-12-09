import type { Vec3 } from '../geometry'

/** Stable Storage addresses created by the managed Three.js asset sync. */
export const PLAYER_MODEL_URL = '/manus-storage/public/game/sha256/cf21a8761dea30a257e8af07d3bfc317abe74215aa5c1089543fa1dc7ab744e7.fbx'
export const PLAYER_IDLE_URL = '/manus-storage/public/game/sha256/4ad3748aa8aa45d964291bc451c49af98aa6d49da34cd54b0914ef868d4474e2.fbx'
export const PLAYER_WALK_URL = '/manus-storage/public/game/sha256/cb90b82921e4aab9a8166a8b186e47c9c2186e3ec0ce4eb27d8b63e71cb49096.fbx'

/**
 * The uploaded FBX is a Mixamo-style Y-up humanoid. Its geometry is authored in
 * centimetres, so the renderer applies one uniform conversion to the existing
 * picture-book character height. The mesh bottom is already at Y=0.
 */
export const PLAYER_MODEL_ASSET = {
  id: 'wessel-player-fbx',
  source: 'assets/models/wessel_t-pose.fbx',
  url: PLAYER_MODEL_URL,
  bounds: { size: [174.43, 146.32, 43.91] as Vec3, center: [0.03, 73.16, -0.02] as Vec3 },
  rotationY: 0,
  scale: 1.1 / 146.3163037420495,
  groundOffset: 0,
} as const

export const PLAYER_ANIMATION_ASSETS = {
  idle: {
    id: 'wessel-player-idle',
    source: 'assets/models/Idle.fbx',
    url: PLAYER_IDLE_URL,
    clip: 'mixamo.com',
  },
  walk: {
    id: 'wessel-player-walk',
    source: 'assets/models/StandardWalk.fbx',
    url: PLAYER_WALK_URL,
    clip: 'mixamo.com',
  },
} as const

export type PlayerAnimationId = keyof typeof PLAYER_ANIMATION_ASSETS

export function playerAnimationForPose(pose: string): PlayerAnimationId {
  return pose === 'walk' ? 'walk' : 'idle'
}

export function isPlayerModelAssetRegistered(lock: unknown): boolean {
  if (!lock || typeof lock !== 'object') return false
  const assets = (lock as { assets?: unknown }).assets
  if (!assets || typeof assets !== 'object') return false
  const entries = assets as Record<string, unknown>
  const required = [PLAYER_MODEL_ASSET.source, PLAYER_ANIMATION_ASSETS.idle.source, PLAYER_ANIMATION_ASSETS.walk.source]
  return required.every(source => {
    const entry = entries[source]
    return !!entry && typeof entry === 'object' && typeof (entry as { path?: unknown }).path === 'string'
  })
}
