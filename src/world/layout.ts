/**
 * Apartment layout derived from the Johan Jongkindstraat floor plan.
 *
 * Coordinates are in metres in PLAN SPACE: +x runs west → east (left → right on the plan),
 * +z runs north → south (top → bottom on the plan), y is up. The camera looks from the south-east
 * so the loggia stays at the upper left of the screen, as on the plan.
 *
 * All furniture anchors live here so placements are easy to adjust later.
 */

export type RoomId = 'loggia' | 'office' | 'kitchen' | 'living' | 'toilet' | 'hall' | 'utility' | 'bathroom' | 'bedroom' | 'outside'
export type Rect = [x0: number, z0: number, x1: number, z1: number]

export interface RoomDef { id: RoomId; label: string; rects: Rect[]; floor: 'wood' | 'tile' | 'plain' | 'deck' | 'stair' }

export const HOUSE = { width: 7, depth: 12.6, center: [3.5, 6.3] as [number, number] }

export const ROOMS: RoomDef[] = [
  { id: 'loggia', label: 'Loggia', rects: [[0, 0.55, 2.2, 3.35]], floor: 'deck' },
  { id: 'office', label: 'Office', rects: [[2.2, 0.15, 7, 3.35]], floor: 'wood' },
  { id: 'kitchen', label: 'Kitchen', rects: [[0, 3.35, 2.6, 7.5]], floor: 'wood' },
  { id: 'living', label: 'Living room', rects: [[2.6, 3.35, 7, 7.5]], floor: 'wood' },
  { id: 'toilet', label: 'Toilet', rects: [[1.8, 7.5, 2.6, 8.7]], floor: 'tile' },
  { id: 'hall', label: 'Hall', rects: [[2.6, 7.5, 4, 8.7], [1.8, 8.7, 4, 11.2]], floor: 'plain' },
  { id: 'utility', label: 'Laundry & utility', rects: [[0, 7.5, 1.8, 10.05]], floor: 'tile' },
  { id: 'bathroom', label: 'Bathroom', rects: [[0, 10.05, 1.8, 12.6]], floor: 'tile' },
  { id: 'bedroom', label: 'Bedroom', rects: [[4, 7.5, 7, 12.6]], floor: 'wood' },
  { id: 'outside', label: 'Stairwell', rects: [[1.8, 11.2, 4, 12.6]], floor: 'stair' },
]

/** North exterior wall is slightly slanted, like on the plan. */
export const northZ = (x: number) => 0.62 - 0.5 * (x / 7)

export function roomAt(x: number, z: number): RoomId | null {
  for (const r of ROOMS) for (const [x0, z0, x1, z1] of r.rects) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return r.id
  return null
}

export function roomBounds(id: RoomId): Rect {
  const r = ROOMS.find(room => room.id === id)!
  return r.rects.reduce<Rect>((b, [x0, z0, x1, z1]) => [Math.min(b[0], x0), Math.min(b[1], z0), Math.max(b[2], x1), Math.max(b[3], z1)], [99, 99, -99, -99])
}

// ---------------------------------------------------------------------------------------------
// Walls. `h` picks a height class: tall exterior back walls, medium N–S interior walls, and low
// cut-away walls on the camera side so rooms stay readable.
// ---------------------------------------------------------------------------------------------
export type WallHeight = 'tall' | 'mid' | 'low'
export interface Opening { at: number; width: number; kind: 'door' | 'window' | 'open' | 'glassdoor' }
export interface WallDef { id: string; a: [number, number]; b: [number, number]; h: WallHeight; openings?: Opening[] }

export const WALL_HEIGHTS: Record<WallHeight, number> = { tall: 2.35, mid: 1.25, low: 0.42 }
export const WALL_THICKNESS = 0.12

export const WALLS: WallDef[] = [
  // Exterior
  { id: 'north-office', a: [2.2, northZ(2.2)], b: [7, northZ(7)], h: 'tall', openings: [{ at: 1.6, width: 1.3, kind: 'window' }, { at: 3.7, width: 1.2, kind: 'window' }] },
  { id: 'west', a: [0, 0.6], b: [0, 12.6], h: 'tall', openings: [{ at: 5.6, width: 0.9, kind: 'window' }] },
  { id: 'east', a: [7, 0.12], b: [7, 12.6], h: 'low', openings: [{ at: 1.8, width: 1.2, kind: 'window' }, { at: 5.2, width: 2.2, kind: 'window' }, { at: 10.4, width: 1.6, kind: 'window' }] },
  { id: 'south-bath', a: [0, 12.6], b: [1.8, 12.6], h: 'low' },
  { id: 'south-bed', a: [4, 12.6], b: [7, 12.6], h: 'low' },
  { id: 'notch-west', a: [1.8, 11.2], b: [1.8, 12.6], h: 'mid' },
  { id: 'notch-east', a: [4, 11.2], b: [4, 12.6], h: 'mid' },
  { id: 'hall-south', a: [1.8, 11.2], b: [4, 11.2], h: 'low', openings: [{ at: 1.2, width: 0.85, kind: 'door' }] },
  // Loggia
  { id: 'loggia-east', a: [2.2, northZ(2.2)], b: [2.2, 3.35], h: 'mid', openings: [{ at: 2.3, width: 0.75, kind: 'glassdoor' }] },
  { id: 'loggia-south', a: [0, 3.35], b: [2.2, 3.35], h: 'low', openings: [{ at: 1.1, width: 1.7, kind: 'window' }] },
  // Office ↔ living stubs (wide opening in between)
  { id: 'office-south-w', a: [2.2, 3.35], b: [3.6, 3.35], h: 'low' },
  { id: 'office-south-e', a: [6.2, 3.35], b: [7, 3.35], h: 'low' },
  // Middle / lower band
  { id: 'kitchen-south', a: [0, 7.5], b: [1.8, 7.5], h: 'low' },
  { id: 'toilet-north', a: [1.8, 7.5], b: [2.6, 7.5], h: 'low' },
  { id: 'hall-north', a: [2.6, 7.5], b: [4, 7.5], h: 'low', openings: [{ at: 0.55, width: 0.8, kind: 'door' }] },
  { id: 'bed-north', a: [4, 7.5], b: [7, 7.5], h: 'low' },
  { id: 'toilet-east', a: [2.6, 7.5], b: [2.6, 8.7], h: 'mid', openings: [{ at: 0.65, width: 0.7, kind: 'door' }] },
  { id: 'toilet-south', a: [1.8, 8.7], b: [2.6, 8.7], h: 'low' },
  { id: 'utility-east', a: [1.8, 7.5], b: [1.8, 10.05], h: 'mid', openings: [{ at: 1.85, width: 0.75, kind: 'door' }] },
  { id: 'utility-south', a: [0, 10.05], b: [1.8, 10.05], h: 'low' },
  { id: 'bath-east', a: [1.8, 10.05], b: [1.8, 11.2], h: 'mid', openings: [{ at: 0.55, width: 0.75, kind: 'door' }] },
  { id: 'hall-east', a: [4, 7.5], b: [4, 11.2], h: 'mid', openings: [{ at: 0.65, width: 0.8, kind: 'door' }] },
]

// ---------------------------------------------------------------------------------------------
// Navigation graph (hand-placed nodes in open floor + door nodes).
// ---------------------------------------------------------------------------------------------
import { PLAYER_COLLISION_RADIUS } from './assets/playerModel'

export interface NavNode { id: string; x: number; z: number }

/** Static walk blockers are kept separate from furniture rendering and expanded by the player envelope. */
export const NAVIGATION_BLOCKERS: Rect[] = [
  [2.75, 4.35, 4.25, 5.65], // dining table and chairs
  [5.95, 4.25, 7.0, 6.55], // sofa body
  [5.0, 9.45, 7.0, 11.25], // bed
]

function segmentHasClearance(from: [number, number], to: [number, number]): boolean {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const samples = Math.max(2, Math.ceil(length / 0.12))
  for (let i = 1; i < samples; i++) {
    const t = i / samples
    const x = from[0] + (to[0] - from[0]) * t
    const z = from[1] + (to[1] - from[1]) * t
    if (NAVIGATION_BLOCKERS.some(([x0, z0, x1, z1]) => x >= x0 - PLAYER_COLLISION_RADIUS && x <= x1 + PLAYER_COLLISION_RADIUS && z >= z0 - PLAYER_COLLISION_RADIUS && z <= z1 + PLAYER_COLLISION_RADIUS)) return false
  }
  return true
}

export const NAV_NODES: NavNode[] = [
  { id: 'LG', x: 1.1, z: 2.3 }, { id: 'LGd', x: 2.2, z: 2.75 },
  { id: 'OF1', x: 3.2, z: 2.45 }, { id: 'OF2', x: 4.75, z: 2.6 }, { id: 'OF3', x: 6.0, z: 2.55 }, { id: 'OP', x: 4.9, z: 3.35 },
  { id: 'LV1', x: 4.9, z: 3.85 }, { id: 'LV2', x: 5.05, z: 6.2 }, { id: 'LV3', x: 3.2, z: 6.25 },
  { id: 'KT1', x: 1.5, z: 5.8 }, { id: 'KT2', x: 1.6, z: 3.9 },
  { id: 'HT', x: 3.15, z: 7.5 }, { id: 'HL1', x: 3.2, z: 8.15 }, { id: 'HL2', x: 2.8, z: 9.35 }, { id: 'HL3', x: 2.75, z: 10.6 }, { id: 'HL4', x: 3.0, z: 10.75 },
  { id: 'TD', x: 2.6, z: 8.15 }, { id: 'TT', x: 2.2, z: 8.25 },
  { id: 'UD', x: 1.8, z: 9.35 }, { id: 'UT', x: 1.1, z: 9.25 },
  { id: 'BD', x: 1.8, z: 10.6 }, { id: 'BT', x: 1.3, z: 10.95 },
  { id: 'RD', x: 4.0, z: 8.15 }, { id: 'BR1', x: 4.6, z: 8.2 }, { id: 'BR2', x: 4.55, z: 10.3 }, { id: 'BR3', x: 5.4, z: 12.0 },
  { id: 'FD', x: 3.0, z: 11.2 }, { id: 'OUT', x: 3.0, z: 12.15 },
]
const EDGES: [string, string][] = [
  ['LG', 'LGd'], ['LGd', 'OF1'], ['OF1', 'OF2'], ['OF2', 'OF3'], ['OF2', 'OP'], ['OF1', 'OP'], ['OF3', 'OP'],
  ['OP', 'LV1'], ['LV1', 'LV2'], ['LV2', 'LV3'], ['LV1', 'KT2'], ['KT2', 'KT1'], ['KT1', 'LV3'],
  ['LV3', 'HT'], ['HT', 'HL1'], ['HL1', 'TD'], ['TD', 'TT'], ['HL1', 'HL2'], ['HL2', 'UD'], ['UD', 'UT'],
  ['HL2', 'HL3'], ['HL3', 'BD'], ['BD', 'BT'], ['HL3', 'HL4'], ['HL2', 'HL4'], ['HL4', 'FD'], ['FD', 'OUT'],
  ['HL1', 'RD'], ['RD', 'BR1'], ['BR1', 'BR2'], ['BR2', 'BR3'],
]
const nodeById = new Map(NAV_NODES.map(n => [n.id, n]))
const adjacency = new Map<string, string[]>()
for (const [a, b] of EDGES) {
  adjacency.set(a, [...(adjacency.get(a) ?? []), b])
  adjacency.set(b, [...(adjacency.get(b) ?? []), a])
}

/** Rooms each node may be "entered" from (door nodes belong to both sides). */
function nodeRooms(n: NavNode): RoomId[] {
  const found = new Set<RoomId>()
  for (const [dx, dz] of [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) {
    const r = roomAt(n.x + dx, n.z + dz)
    if (r) found.add(r)
  }
  return [...found]
}
const ROOM_OF_NODE = new Map(NAV_NODES.map(n => [n.id, nodeRooms(n)]))
const OPEN_PLAN: RoomId[][] = [['kitchen', 'living']]
const sameSpace = (a: RoomId, b: RoomId) => a === b || OPEN_PLAN.some(g => g.includes(a) && g.includes(b))

function nearestNode(x: number, z: number): NavNode {
  const room = roomAt(x, z)
  let best: NavNode | null = null
  let bestD = Infinity
  for (const n of NAV_NODES) {
    const rooms = ROOM_OF_NODE.get(n.id)!
    if (room && !rooms.some(r => sameSpace(r, room))) continue
    const d = (n.x - x) ** 2 + (n.z - z) ** 2
    if (d < bestD) { bestD = d; best = n }
  }
  if (best) return best
  return NAV_NODES.reduce((a, n) => ((n.x - x) ** 2 + (n.z - z) ** 2 < (a.x - x) ** 2 + (a.z - z) ** 2 ? n : a))
}

/** Dijkstra over the small nav graph. Returns world waypoints including the final target. */
export function findPath(from: [number, number], to: [number, number]): [number, number][] {
  const fromRoom = roomAt(from[0], from[1])
  const toRoom = roomAt(to[0], to[1])
  // Same room and close: walk straight.
  if (fromRoom && toRoom && sameSpace(fromRoom, toRoom) && Math.hypot(from[0] - to[0], from[1] - to[1]) < 1.6 && segmentHasClearance(from, to)) return [to]
  const start = nearestNode(from[0], from[1])
  const goal = nearestNode(to[0], to[1])
  const dist = new Map<string, number>([[start.id, 0]])
  const prev = new Map<string, string>()
  const open = new Set<string>([start.id])
  while (open.size) {
    let cur = ''
    let curD = Infinity
    for (const id of open) if ((dist.get(id) ?? Infinity) < curD) { cur = id; curD = dist.get(id)! }
    open.delete(cur)
    if (cur === goal.id) break
    const c = nodeById.get(cur)!
    for (const nb of adjacency.get(cur) ?? []) {
      const n = nodeById.get(nb)!
      const nd = curD + Math.hypot(n.x - c.x, n.z - c.z)
      if (nd < (dist.get(nb) ?? Infinity)) { dist.set(nb, nd); prev.set(nb, cur); open.add(nb) }
    }
  }
  const ids: string[] = [goal.id]
  while (ids[0] !== start.id && prev.has(ids[0])) ids.unshift(prev.get(ids[0])!)
  const pts = ids.map(id => [nodeById.get(id)!.x, nodeById.get(id)!.z] as [number, number])
  // Skip the first node when we are already past it toward the second.
  if (pts.length > 1) {
    const [a, b] = pts
    const toB = Math.hypot(b[0] - from[0], b[1] - from[1])
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (toB < ab && fromRoom && sameSpace(fromRoom, roomAt(b[0], b[1]) ?? fromRoom)) pts.shift()
  }
  pts.push(to)
  return pts
}

// ---------------------------------------------------------------------------------------------
// Interactive objects and spots. `spot` is where Wessel stands/sits; `approach` is the open-floor
// point he walks to first; `yaw` is the direction he faces (0 = +z / toward the camera side).
// ---------------------------------------------------------------------------------------------
export type ObjectId =
  | 'coffeeStation' | 'roaster' | 'fridge' | 'table' | 'piano' | 'acousticGuitar' | 'bassGuitar' | 'computer'
  | 'vacuum' | 'laundryRack' | 'toilet' | 'bathtub' | 'shower' | 'sofa' | 'bed' | 'frontDoor'

export interface ObjectDef {
  id: ObjectId
  label: string
  room: RoomId
  /** Object anchor (used for the menu and the hover label). */
  pos: [number, number, number]
  approach: [number, number]
  spot: [number, number]
  yaw: number
}

const PI = Math.PI
export const OBJECTS: Record<ObjectId, ObjectDef> = {
  fridge: { id: 'fridge', label: 'Fridge', room: 'kitchen', pos: [0.35, 1.9, 3.8], approach: [1.05, 3.8], spot: [1.0, 3.8], yaw: -PI / 2 },
  coffeeStation: { id: 'coffeeStation', label: 'Coffee station', room: 'kitchen', pos: [1.45, 1.35, 7.2], approach: [1.45, 6.45], spot: [1.45, 6.5], yaw: 0 },
  roaster: { id: 'roaster', label: 'Coffee roaster', room: 'kitchen', pos: [2.15, 1.3, 7.2], approach: [2.15, 6.45], spot: [2.15, 6.5], yaw: 0 },
  table: { id: 'table', label: 'Dining table', room: 'living', pos: [3.5, 1.1, 5.0], approach: [3.5, 3.8], spot: [3.5, 4.3], yaw: 0 },
  piano: { id: 'piano', label: 'Piano', room: 'office', pos: [3.4, 1.55, 0.7], approach: [3.4, 1.9], spot: [3.4, 1.3], yaw: PI },
  acousticGuitar: { id: 'acousticGuitar', label: 'Acoustic guitar', room: 'office', pos: [4.5, 1.35, 0.85], approach: [4.85, 2.2], spot: [4.85, 1.75], yaw: 0 },
  bassGuitar: { id: 'bassGuitar', label: 'Bass guitar', room: 'office', pos: [5.2, 1.45, 0.8], approach: [4.85, 2.2], spot: [4.85, 1.75], yaw: 0 },
  computer: { id: 'computer', label: 'Office computer', room: 'office', pos: [6.7, 1.4, 1.6], approach: [6.0, 2.4], spot: [6.05, 1.6], yaw: PI / 2 },
  vacuum: { id: 'vacuum', label: 'Robot vacuum', room: 'living', pos: [6.55, 0.4, 7.15], approach: [6.0, 6.75], spot: [6.0, 6.75], yaw: 0 },
  laundryRack: { id: 'laundryRack', label: 'Laundry rack', room: 'living', pos: [4.6, 1.3, 6.95], approach: [4.6, 6.35], spot: [4.6, 6.4], yaw: 0 },
  toilet: { id: 'toilet', label: 'Toilet', room: 'toilet', pos: [2.2, 1.0, 7.75], approach: [2.2, 8.25], spot: [2.2, 7.9], yaw: 0 },
  bathtub: { id: 'bathtub', label: 'Bathtub', room: 'bathroom', pos: [0.45, 0.9, 11.1], approach: [1.25, 11.1], spot: [0.45, 11.15], yaw: 0 },
  shower: { id: 'shower', label: 'Shower', room: 'bathroom', pos: [1.38, 2.0, 12.2], approach: [1.3, 11.45], spot: [1.38, 12.15], yaw: 0 },
  sofa: { id: 'sofa', label: 'Sofa', room: 'living', pos: [6.45, 1.15, 5.4], approach: [5.6, 5.4], spot: [6.4, 5.4], yaw: -PI / 2 },
  bed: { id: 'bed', label: 'Bed', room: 'bedroom', pos: [6.0, 1.0, 10.35], approach: [4.7, 10.35], spot: [6.05, 10.35], yaw: -PI / 2 },
  frontDoor: { id: 'frontDoor', label: 'Front door', room: 'hall', pos: [3.0, 2.2, 11.2], approach: [3.0, 10.7], spot: [3.0, 10.75], yaw: 0 },
}

/** Places used by the autonomous routine. */
export const SPOTS = {
  outside: [3.0, 12.2] as [number, number],
  doorInside: [3.0, 10.7] as [number, number],
  officeFart: [4.6, 2.3] as [number, number],
  window: { pos: [1.1, 1.35] as [number, number], yaw: PI },
  wander: [[1.1, 2.3], [4.75, 2.6], [5.05, 6.2], [3.2, 6.25], [1.5, 5.8], [3.2, 8.4], [4.6, 10.3], [2.8, 9.6], [5.4, 11.8]] as [number, number][],
  tableSeat: [3.5, 4.3] as [number, number],
  tableApproach: [3.5, 3.8] as [number, number],
  bedSpot: [6.05, 10.35] as [number, number],
  stove: [0.85, 5.5] as [number, number],
  bathSink: [1.35, 10.6] as [number, number],
}
