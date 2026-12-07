import type { Vec3 } from '../geometry'

/** Stable Storage address created by the managed Three.js asset sync. */
export const PLAYER_MODEL_URL = '/manus-storage/public/game/sha256/7a045b8b7583fb960a709bff2e2209f797f5a6dc6cafce90db926164aef000cf.glb'

/**
 * The supplied GLB is a centered, Y-up, unrigged mesh. Its original Z axis is the
 * character's lateral arm span and its original X axis is the shallow front/back axis.
 * The visible model is calibrated under a parent transform; the driver root itself is
 * intentionally left at the same floor-relative coordinates as the procedural character.
 */
export const PLAYER_MODEL_ASSET = {
  id: 'wessel-player-glb',
  source: 'assets/models/t_pose_character_v3_slim_neck_round_head.glb',
  url: PLAYER_MODEL_URL,
  bounds: { size: [0.55, 1.72, 0.46] as Vec3, center: [0, 0.86, 0] as Vec3 },
  rotationY: -Math.PI / 2,
  scale: [1.85, 1.85, 0.55] as Vec3,
  groundOffset: 0.4658203125 * 1.85,
} as const

export interface PlayerModelPose {
  sLx: number; sLz: number; sRx: number; sRz: number
  eL: number; eR: number
  hLx: number; hRx: number
  walkPhase: number
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value))
const smooth = (value: number) => {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

/**
 * Deforms the centered, unrigged source mesh in its authored coordinates.
 *
 * The asset has no skin and no animation clips, so this is deliberately a small,
 * conservative pose layer rather than an invented full rig. It rotates vertices in
 * the arm bands around the two shoulder regions, which turns the authored T pose into
 * a relaxed rest pose and keeps existing shoulder/elbow targets meaningful. Lower-body
 * movement is kept subtle because the same mesh has no separable leg joints.
 */
export function deformPlayerModelVertices(source: Float32Array, target: Float32Array, pose: PlayerModelPose): void {
  for (let i = 0; i < source.length; i += 3) {
    let x = source[i]
    let y = source[i + 1]
    let z = source[i + 2]
    const lateral = Math.abs(z)

    // In the source GLB the arms occupy the broad lateral band around shoulder height.
    // Keep the torso, neck, head, and legs untouched by requiring both lateral reach and
    // the authored upper-body Y range.
    if (lateral > 0.108 && y > -0.08 && y < 0.335) {
      const side = z >= 0 ? 1 : -1
      const shoulderPitch = side > 0 ? pose.sLx : pose.sRx
      const shoulderRoll = side > 0 ? pose.sLz : pose.sRz
      const elbow = side > 0 ? pose.eL : pose.eR
      const reach = lateral - 0.108
      const armT = smooth(reach / 0.39)

      // 0.58 rad is a relaxed downward angle. The existing shoulder pitch raises the
      // arms for shower/cheer/flex and lowers them for seated, eating, and cooking poses.
      const angle = 0.58 + shoulderPitch * 0.74 + elbow * 0.18 * armT
      z = side * (0.108 + Math.cos(angle) * reach)
      y = 0.22 - Math.sin(angle) * reach
      x += Math.sin(shoulderRoll) * reach * 0.16
    }

    // A restrained alternating leg offset gives walkPhase a visible result without
    // tearing the single mesh apart at a guessed knee seam.
    if (y < 0.02 && lateral < 0.17) {
      const side = z >= 0 ? 1 : -1
      const hip = side > 0 ? pose.hLx : pose.hRx
      z += Math.sin(hip) * 0.018 + Math.sin(pose.walkPhase + side * Math.PI) * 0.008
    }

    target[i] = x
    target[i + 1] = y
    target[i + 2] = z
  }
}

export function isPlayerModelAssetRegistered(lock: unknown): boolean {
  if (!lock || typeof lock !== 'object') return false
  const assets = (lock as { assets?: unknown }).assets
  if (!assets || typeof assets !== 'object') return false
  const entry = (assets as Record<string, unknown>)[PLAYER_MODEL_ASSET.source]
  return !!entry && typeof entry === 'object' && (entry as { path?: unknown }).path === PLAYER_MODEL_URL
}
