import type { Vec3 } from '../geometry'

/** Stable Storage addresses created by the managed Three.js asset sync. */
export const PLAYER_MODEL_URL = '/assets/models/wessel_t-pose.fbx'
export const PLAYER_IDLE_URL = '/assets/models/Idle.fbx'
export const PLAYER_WALK_URL = '/assets/models/StandardWalk.fbx'
export const PLAYER_TEXTURE_URLS = {
  diffuse: '/assets/textures/rodin_wessel_diffuse.png',
  normal: '/assets/textures/rodin_wessel_normal.png',
  metalRough: '/assets/textures/rodin_wessel_metalrough.png',
} as const

/** World-space collision envelope used by navigation and interaction spacing. */
export const PLAYER_COLLISION_RADIUS = 0.32
export const PLAYER_COLLISION_HEIGHT = 1.1
/** The authored walk cycle travels about 1.29 m per 1.166 s before root-motion removal. */
export const PLAYER_WALK_CYCLE_DISTANCE = 1.29

export function isPlayerRootMotionTrack(trackName: string): boolean {
  return trackName === 'mixamorigHips.position'
}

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
  footOffset: 0,
  collisionRadius: PLAYER_COLLISION_RADIUS,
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
