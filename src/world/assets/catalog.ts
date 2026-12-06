import type { AssetDefinition } from './types'

export const ASSETS = {
  fridge: {
    id: 'fridge',
    label: 'Fridge',
    bounds: { size: [0.66, 1.85, 0.66], center: [0, 0.925, 0] },
    sockets: {
      front: { id: 'front', position: [0, 0, 0.48], yaw: Math.PI, kind: 'approach' },
      interact: { id: 'interact', position: [0.34, 1.05, 0.28], yaw: Math.PI, kind: 'interact' },
    },
  },
} satisfies Record<string, AssetDefinition>

export type AssetId = keyof typeof ASSETS
