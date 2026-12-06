export type Vec2 = readonly [x: number, z: number]
export type Vec3 = readonly [x: number, y: number, z: number]
export type Euler = readonly [x: number, y: number, z: number]

export interface Transform {
  position: Vec3
  rotation?: Euler
  scale?: Vec3
}

export interface Anchor2D {
  position: Vec2
  yaw: number
}

export const ZERO_EULER: Euler = [0, 0, 0]
export const UNIT_SCALE: Vec3 = [1, 1, 1]

export function addVec2(a: Vec2, b: Vec2): Vec2 {
  return [a[0] + b[0], a[1] + b[1]]
}

export function rotateVec2(v: Vec2, yaw: number): Vec2 {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]
}

/** Resolve a local X/Z offset around a floor anchor into plan-space coordinates. */
export function resolveAnchor(anchor: Anchor2D, local: Vec2 = [0, 0]): Vec2 {
  const rotated = rotateVec2(local, anchor.yaw)
  return addVec2(anchor.position, rotated)
}

export function finiteVec(values: readonly number[]): boolean {
  return values.every(Number.isFinite)
}
