import type { Vec3 } from '../geometry'

export interface Bounds3 {
  size: Vec3
  /** Floor-relative local-space center. */
  center?: Vec3
}

export interface AssetSocket {
  id: string
  /** Position in the asset's local coordinate system. */
  position: Vec3
  /** Direction the character faces when using this socket. */
  yaw?: number
  kind?: 'approach' | 'interact' | 'seat' | 'visual'
}

export interface AssetDefinition {
  id: string
  label: string
  bounds: Bounds3
  sockets: Record<string, AssetSocket>
}
