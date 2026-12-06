import { OBJECTS, ROOMS, type ObjectId } from './layout'
import { finiteVec } from './geometry'
import { ASSETS, type AssetId } from './assets/catalog'

export interface WorldDiagnostic {
  severity: 'error' | 'warning'
  code: string
  message: string
}

export interface FurnitureEntityDefinition {
  id: ObjectId
  asset: AssetId
  room: string
  anchor: { position: readonly [number, number]; yaw: number }
}

export const FURNITURE_ENTITIES: FurnitureEntityDefinition[] = [
  { id: 'fridge', asset: 'fridge', room: 'kitchen', anchor: { position: [0.36, 3.8], yaw: 0 } },
]

export function validateWorld(): WorldDiagnostic[] {
  const diagnostics: WorldDiagnostic[] = []
  const roomIds = new Set(ROOMS.map(room => room.id))
  const objectIds = new Set(Object.keys(OBJECTS))
  for (const entity of FURNITURE_ENTITIES) {
    if (!objectIds.has(entity.id)) diagnostics.push({ severity: 'error', code: 'unknown-entity', message: `Furniture entity '${entity.id}' is not present in OBJECTS.` })
    if (!roomIds.has(entity.room as typeof ROOMS[number]['id'])) diagnostics.push({ severity: 'error', code: 'unknown-room', message: `Furniture entity '${entity.id}' references unknown room '${entity.room}'.` })
    if (!ASSETS[entity.asset]) diagnostics.push({ severity: 'error', code: 'unknown-asset', message: `Furniture entity '${entity.id}' references unknown asset '${entity.asset}'.` })
    if (!finiteVec(entity.anchor.position) || !Number.isFinite(entity.anchor.yaw)) diagnostics.push({ severity: 'error', code: 'invalid-anchor', message: `Furniture entity '${entity.id}' has a non-finite anchor.` })
  }
  for (const asset of Object.values(ASSETS)) {
    if (!finiteVec(asset.bounds.size) || asset.bounds.size.some(v => v <= 0)) diagnostics.push({ severity: 'error', code: 'invalid-bounds', message: `Asset '${asset.id}' has invalid bounds.` })
    for (const socket of Object.values(asset.sockets)) {
      if (!finiteVec(socket.position) || (socket.yaw !== undefined && !Number.isFinite(socket.yaw))) diagnostics.push({ severity: 'error', code: 'invalid-socket', message: `Asset '${asset.id}' has an invalid '${socket.id}' socket.` })
    }
  }
  return diagnostics
}

export function assertValidWorld(): void {
  const errors = validateWorld().filter(d => d.severity === 'error')
  if (errors.length) throw new Error(errors.map(d => `${d.code}: ${d.message}`).join('\n'))
}
