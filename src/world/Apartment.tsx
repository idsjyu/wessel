/**
 * The apartment shell: floors per room, walls split around openings, door and window frames,
 * the dirty-floor overlay and camera-occlusion fading of walls in front of Wessel.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { VISUAL } from '../sim/config'
import { session } from '../store/gameStore'
import { fx, wessel } from '../store/runtime'
import { Box } from './Part'
import { INK, crayonTexture, floorTexture, grimeTexture, ink, inkUnique, toonRamp } from './materials'
import { HOUSE, ROOMS, WALLS, WALL_HEIGHTS, WALL_THICKNESS, northZ, type WallDef } from './layout'

export const wallSettings = { lowered: true }

const WALL_COLOR = '#efe3cc'
const CAP_COLOR = '#5a4a3e'

interface Seg { x0: number; x1: number; y0: number; y1: number }

/** Split a wall (along its own 0..len axis) into solid boxes around openings. */
function wallPieces(w: WallDef, h: number): Seg[] {
  const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])
  const ops = [...(w.openings ?? [])].sort((a, b) => a.at - b.at)
  const out: Seg[] = []
  let cur = 0
  for (const o of ops) {
    const s = Math.max(0, o.at - o.width / 2), e = Math.min(len, o.at + o.width / 2)
    if (o.kind === 'window' && h < 1.3) continue // low/mid walls simply stay solid under windows
    if (s > cur) out.push({ x0: cur, x1: s, y0: 0, y1: h })
    if (o.kind === 'window') {
      out.push({ x0: s, x1: e, y0: 0, y1: 0.85 })
      if (h > 2.05) out.push({ x0: s, x1: e, y0: 2.05, y1: h })
    } else if (o.kind === 'door' || o.kind === 'glassdoor') {
      // Doors are gaps at every wall height. Low and mid walls used to swallow them.
      if (h > 2.1) out.push({ x0: s, x1: e, y0: 2.08, y1: h })
    }
    cur = e
  }
  if (cur < len) out.push({ x0: cur, x1: len, y0: 0, y1: h })
  return out
}

function Wall({ w }: { w: WallDef }) {
  const group = useRef<THREE.Group>(null!)
  const h = WALL_HEIGHTS[w.h]
  const ang = Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0])
  const mat = useMemo(() => { const m = inkUnique(w.h === 'tall' ? '#f3e7d0' : WALL_COLOR, true); m.opacity = 1; return m }, [w.h])
  const capMat = useMemo(() => { const m = inkUnique(CAP_COLOR, true); m.opacity = 1; return m }, [])
  const pieces = useMemo(() => wallPieces(w, h), [w, h])
  const { camera } = useThree()
  const dir = useMemo(() => new THREE.Vector3(), [])
  const fade = useRef(1)

  useFrame((_, dt) => {
    // Occlusion: does the ray from Wessel's head toward the camera cross this wall below its top?
    camera.getWorldDirection(dir).multiplyScalar(-1)
    let target = 1
    if (wessel.visible && w.h !== 'low') {
      const hx = wessel.x, hz = wessel.z, hy = 1.3
      const dx = dir.x, dz = dir.z
      const ex = w.b[0] - w.a[0], ez = w.b[1] - w.a[1]
      const den = dx * ez - dz * ex
      if (Math.abs(den) > 1e-6) {
        const t = ((w.a[0] - hx) * ez - (w.a[1] - hz) * ex) / den
        const u = ((w.a[0] - hx) * dz - (w.a[1] - hz) * dx) / den
        if (t > 0.05 && u >= -0.05 && u <= 1.05) {
          const y = hy + dir.y * t
          if (y < h + 0.1) target = 0.22
        }
      }
    }
    fade.current += (target - fade.current) * Math.min(1, dt * 6)
    mat.opacity = fade.current
    capMat.opacity = fade.current
    mat.depthWrite = fade.current > 0.95
    const sy = wallSettings.lowered && w.h !== 'low' ? WALL_HEIGHTS.low / h : 1
    group.current.scale.y += (sy - group.current.scale.y) * Math.min(1, dt * 6)
  })

  return (
    <group ref={group} position={[w.a[0], 0, w.a[1]]} rotation={[0, -ang, 0]}>
      {pieces.map((p, i) => (
        <group key={i}>
          <mesh castShadow receiveShadow material={mat} position={[(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 0]}>
            <boxGeometry args={[p.x1 - p.x0 + (p.y0 === 0 ? WALL_THICKNESS : 0), p.y1 - p.y0, WALL_THICKNESS]} />
          </mesh>
          {p.y1 >= h - 0.01 && (
            <mesh material={capMat} position={[(p.x0 + p.x1) / 2, h + 0.008, 0]}>
              <boxGeometry args={[p.x1 - p.x0 + WALL_THICKNESS, 0.018, WALL_THICKNESS + 0.01]} />
            </mesh>
          )}
        </group>
      ))}
      {/* Window glass & frames on tall walls */}
      {(w.openings ?? []).filter(o => o.kind === 'window' && h > 1.3).map((o, i) => (
        <group key={`w${i}`} position={[o.at, 1.45, 0]}>
          <mesh material={ink('#cfe3f2', { transparent: true, opacity: 0.45 })}><boxGeometry args={[o.width, 1.2, 0.02]} /></mesh>
          <Box s={[o.width + 0.06, 0.05, 0.09]} p={[0, 0.6, 0]} c="#fbf8f1" />
          <Box s={[o.width + 0.06, 0.05, 0.14]} p={[0, -0.6, 0]} c="#fbf8f1" />
          <Box s={[0.05, 1.2, 0.09]} p={[0, 0, 0]} c="#fbf8f1" />
        </group>
      ))}
      {/* Low/mid wall window markings: a thin blue sill line */}
      {(w.openings ?? []).filter(o => o.kind === 'window' && h <= 1.3).map((o, i) => (
        <mesh key={`m${i}`} position={[o.at, h + 0.02, 0]} material={ink('#8fb6e0')}>
          <boxGeometry args={[o.width, 0.02, WALL_THICKNESS + 0.03]} />
        </mesh>
      ))}
      {/* Glass door (loggia) */}
      {(w.openings ?? []).filter(o => o.kind === 'glassdoor').map((o, i) => (
        <group key={`g${i}`} position={[o.at - o.width * 0.35, 1.0, 0.03]}>
          <mesh material={ink('#cfe3f2', { transparent: true, opacity: 0.4 })}><boxGeometry args={[o.width * 0.55, 2.0, 0.02]} /></mesh>
          <Box s={[o.width * 0.55, 0.04, 0.04]} p={[0, 1.0, 0]} c="#fbf8f1" />
        </group>
      ))}
    </group>
  )
}

function RoomFloor({ rect, kind }: { rect: [number, number, number, number]; kind: 'wood' | 'tile' | 'plain' | 'deck' | 'stair' }) {
  const [x0, z0, x1, z1] = rect
  const mat = useMemo(() => {
    const t = floorTexture(kind).clone()
    t.needsUpdate = true
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    const scale = kind === 'tile' ? 1.6 : 2.4
    t.repeat.set((x1 - x0) / scale, (z1 - z0) / scale)
    t.offset.set(x0 / scale, z0 / scale)
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonRamp() })
  }, [kind, x0, x1, z0, z1])
  return (
    <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, 0.001, (z0 + z1) / 2]} material={mat}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
    </mesh>
  )
}

function GrimeOverlay() {
  const mat = useMemo(() => {
    const t = grimeTexture().clone()
    t.needsUpdate = true
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 5)
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })
  }, [])
  useFrame((_, dt) => {
    const hc = session.sim.stats.homeClean
    const target = hc <= VISUAL.homeDirtyAtOrBelow ? 0.95 : hc <= VISUAL.homeDirtyAtOrBelow + 15 ? 0.35 * (1 - (hc - VISUAL.homeDirtyAtOrBelow) / 15) : 0
    mat.opacity += (target - mat.opacity) * Math.min(1, dt * 2)
  })
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[HOUSE.center[0], 0.006, 6.0]} material={mat}>
      <planeGeometry args={[7, 11.2]} />
    </mesh>
  )
}

/** Front door leaf hinged at the west side of the opening; driven by fx.doorOpen. */
function FrontDoor() {
  const leaf = useRef<THREE.Group>(null!)
  useFrame((_, dt) => {
    fx.doorOpen += (fx.doorTarget - fx.doorOpen) * Math.min(1, dt * 5)
    leaf.current.rotation.y = fx.doorOpen * 1.45
  })
  return (
    <group position={[3.0 - 0.42, 0, 11.2]}>
      <group ref={leaf}>
        <Box s={[0.84, 2.05, 0.05]} p={[0.42, 1.025, 0]} c={PALETTE_DOOR} />
        <Box s={[0.5, 0.6, 0.06]} p={[0.42, 1.45, 0]} c="#2a4c9c" outline={false} />
        <mesh position={[0.74, 1.0, 0.05]} material={ink('#e8c25a')}><sphereGeometry args={[0.035, 8, 6]} /></mesh>
      </group>
      {/* Doormat */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.42, 0.01, -0.45]} material={ink('#c0623e')}><planeGeometry args={[0.8, 0.5]} /></mesh>
    </group>
  )
}
const PALETTE_DOOR = '#2f57b8'

/** Simple open door leaves for interior doors (kept open, angled). */
function InteriorDoors() {
  const leaves: { p: [number, number, number]; r: number; w: number }[] = [
    { p: [2.6, 0, 7.8], r: Math.PI * 0.75, w: 0.68 }, // toilet
    { p: [1.8, 0, 8.98], r: -Math.PI * 0.25, w: 0.72 }, // utility
    { p: [1.8, 0, 10.23], r: -Math.PI * 0.2, w: 0.72 }, // bathroom
    { p: [4.0, 0, 7.75], r: Math.PI * 0.2, w: 0.78 }, // bedroom
    { p: [2.75, 0, 7.5], r: Math.PI * 0.6, w: 0.78 }, // hall
  ]
  return (
    <>
      {leaves.map((l, i) => (
        <group key={i} position={l.p} rotation={[0, l.r, 0]}>
          <Box s={[l.w, 1.15, 0.04]} p={[l.w / 2, 0.58, 0]} c="#fbf3e2" />
        </group>
      ))}
    </>
  )
}

export function Apartment() {
  const groundMat = useMemo(() => {
    const t = crayonTexture().clone()
    t.needsUpdate = true
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(10, 10)
    return new THREE.MeshToonMaterial({ color: '#efe2c6', map: t, gradientMap: toonRamp() })
  }, [])
  // House footprint slab with a slanted north edge, drawn as an inked base.
  const slab = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.06, northZ(0) - 0.06)
    s.lineTo(7.06, northZ(7) - 0.06)
    s.lineTo(7.06, 12.66)
    s.lineTo(-0.06, 12.66)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false })
    g.rotateX(Math.PI / 2)
    return g
  }, [])
  return (
    <group>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[HOUSE.center[0], -0.13, HOUSE.center[1]]} material={groundMat}>
        <planeGeometry args={[60, 60]} />
      </mesh>
      <mesh geometry={slab} position={[0, 0, 0]} material={ink('#8a7563')} />
      {ROOMS.map(r => r.rects.map((rect, i) => <RoomFloor key={`${r.id}${i}`} rect={rect} kind={r.floor} />))}
      {/* Loggia north edge: a railing on the slanted edge */}
      <group>
        <Box s={[2.2, 0.06, 0.06]} p={[1.1, 1.0, 0.56]} c="#fbf8f1" />
        {[0.1, 0.6, 1.1, 1.6, 2.1].map(x => <Box key={x} s={[0.04, 1.0, 0.04]} p={[x, 0.5, northZ(x) - 0.02]} c="#fbf8f1" outline={false} />)}
      </group>
      {/* Stairwell steps outside the front door */}
      {[0, 1, 2, 3].map(i => (
        <mesh key={i} receiveShadow position={[2.9, -0.04 - i * 0.04, 11.55 + i * 0.28]} material={ink(i % 2 ? '#c9c1b4' : '#d6cfc3')}>
          <boxGeometry args={[2.0, 0.08, 0.28]} />
        </mesh>
      ))}
      <GrimeOverlay />
      {WALLS.map(w => <Wall key={w.id} w={w} />)}
      <FrontDoor />
      <InteriorDoors />
      {/* Ink baseline under the house so the picture reads like a drawing */}
      <lineSegments position={[0, 0.01, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(7, 0.001, 12.6).translate(3.5, 0, 6.3)]} />
        <lineBasicMaterial color={INK} />
      </lineSegments>
    </group>
  )
}
