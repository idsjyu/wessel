/**
 * Furniture and interactive objects. Every interactive object is wrapped in <Interactive>, which
 * provides hover feedback (floor ring + hand-lettered label) and opens the action menu on click.
 * Placements come from `layout.ts` (OBJECTS) so they are easy to adjust.
 */
import { busyReason } from '../store/brain'
import { Html } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { BEANS, MEAL } from '../sim/config'
import { session, useGame } from '../store/gameStore'
import { fx } from '../store/runtime'
import { Box, Cyl, Part } from './Part'
import { PALETTE, ink } from './materials'
import { OBJECTS, type ObjectId } from './layout'
import { useLiveFlag } from './liveFlag'
import { ASSETS } from './assets/catalog'
import { FURNITURE_ENTITIES } from './validation'
import { HTML_PORTAL } from './htmlPortal'

function Interactive({ id, children, ring = 0.55, ringAt }: { id: ObjectId; children: ReactNode; ring?: number; ringAt?: [number, number] }) {
  const hovered = useGame(s => s.hovered === id)
  const menuOpen = useGame(s => s.menu?.id === id)
  const def = OBJECTS[id]
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    if (useGame.getState().screen !== 'playing') return
    useGame.getState().set({ hovered: id })
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (useGame.getState().hovered === id) useGame.getState().set({ hovered: null })
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const st = useGame.getState()
    if (st.screen !== 'playing' || st.modal || st.card?.kind === 'night') return
    const busy = busyReason()
    if (busy) { st.set({ toast: `${busy}. Wait until he is done.`, menu: null }); return }
    if (id === 'table') { st.set({ toast: 'Choose dishes at the fridge, then press Serve on the table.', menu: null }); return }
    st.set({ menu: { id, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }, settingsOpen: false })
  }
  const at = ringAt ?? [def.pos[0], def.pos[2]]
  const labelVisible = hovered && !menuOpen
  return (
    <group onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} name={`obj-${id}`}>
      {children}
      <>
        {labelVisible && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[at[0], 0.02, at[1]]} material={ink(PALETTE.coral, { transparent: true, opacity: 0.55 })}>
            <ringGeometry args={[ring * 0.86, ring, 40]} />
          </mesh>
        )}
        <Html portal={HTML_PORTAL} position={def.pos} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={labelVisible ? 'obj-label' : 'obj-label r3f-html-hidden'}>{def.label}</div>
        </Html>
      </>
    </group>
  )
}

// ---------------------------------------------------------------------------------------------
// Kitchen
// ---------------------------------------------------------------------------------------------
function Kitchen() {
  return (
    <group>
      {/* West counter with stove */}
      <Box s={[0.6, 0.88, 2.7]} p={[0.3, 0.44, 5.55]} c="#fbf3e2" />
      <Box s={[0.64, 0.05, 2.72]} p={[0.32, 0.905, 5.55]} c={PALETTE.woodDark} />
      {[4.55, 5.25, 5.95, 6.6].map(z => <Box key={z} s={[0.02, 0.6, 0.6]} p={[0.61, 0.45, z]} c="#e9dcc3" outline={false} />)}
      <group position={[0.32, 0.94, 5.5]}>
        <Box s={[0.52, 0.03, 0.6]} p={[0, 0, 0]} c="#3a3a40" />
        {[[-0.12, -0.14], [0.12, -0.14], [-0.12, 0.14], [0.12, 0.14]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]} material={ink('#d14b2a')}><ringGeometry args={[0.05, 0.075, 18]} /></mesh>
        ))}
        <Cyl rt={0.11} rb={0.1} h={0.1} p={[0.12, 0.07, 0.14]} c={PALETTE.coral} />
      </group>
      {/* Upper cabinets */}
      <Box s={[0.35, 0.6, 2.7]} p={[0.18, 1.75, 5.55]} c="#fbf3e2" />
      {/* South counter: sink, coffee station, roaster */}
      <Box s={[2.55, 0.88, 0.6]} p={[1.3, 0.44, 7.18]} c="#fbf3e2" />
      <Box s={[2.57, 0.05, 0.64]} p={[1.3, 0.905, 7.17]} c={PALETTE.woodDark} />
      {[0.35, 1.0, 1.65, 2.3].map(x => <Box key={x} s={[0.6, 0.6, 0.02]} p={[x, 0.45, 6.87]} c="#e9dcc3" outline={false} />)}
      <Box s={[0.5, 0.06, 0.38]} p={[0.6, 0.91, 7.2]} c="#9fb3c4" />
      <Cyl rt={0.015} rb={0.015} h={0.3} p={[0.6, 1.08, 7.38]} c="#b9c2cc" />
      <Box s={[0.04, 0.03, 0.18]} p={[0.6, 1.22, 7.3]} c="#b9c2cc" outline={false} />
      {/* Little window plant */}
      <Cyl rt={0.07} rb={0.05} h={0.12} p={[0.12, 0.99, 6.95]} c={PALETTE.orange} />
      <Part color={PALETTE.sage} position={[0.12, 1.12, 6.95]}><icosahedronGeometry args={[0.1, 0]} /></Part>
    </group>
  )
}

function FridgeAsset() {
  const size: [number, number, number] = [...ASSETS.fridge.bounds.size]
  return (
    <group>
        <Box s={size} p={[0, size[1] / 2, 0]} c="#f7f4ee" />
        <Box s={[0.02, 0.02, 0.6]} p={[0.335, 1.2, 0]} c="#d8d2c6" outline={false} />
        <Box s={[0.03, 0.4, 0.04]} p={[0.35, 1.5, 0.22]} c="#b9c2cc" />
        <Box s={[0.03, 0.3, 0.04]} p={[0.35, 0.9, 0.22]} c="#b9c2cc" />
        {/* Magnets & a drawing on the door */}
        <mesh position={[0.336, 1.55, -0.08]} rotation={[0, Math.PI / 2, 0]} material={ink('#fff7e0')}><planeGeometry args={[0.22, 0.28]} /></mesh>
        <mesh position={[0.338, 1.58, -0.08]} rotation={[0, Math.PI / 2, 0]} material={ink(PALETTE.coral)}><circleGeometry args={[0.05, 12]} /></mesh>
        <mesh position={[0.338, 1.68, 0.05]} rotation={[0, Math.PI / 2, 0]} material={ink(PALETTE.cobalt)}><circleGeometry args={[0.025, 10]} /></mesh>
    </group>
  )
}

function Fridge() {
  const entity = FURNITURE_ENTITIES.find(item => item.id === 'fridge')!
  return (
    <Interactive id="fridge" ringAt={[1.0, 3.8]}>
      <group position={[entity.anchor.position[0], 0, entity.anchor.position[1]]} rotation-y={entity.anchor.yaw}>
        <FridgeAsset />
      </group>
    </Interactive>
  )
}

function CoffeeStation() {
  const jar = useRef<THREE.Mesh>(null!)
  const warn = useRef<THREE.Group>(null!)
  const empty = useLiveFlag(() => session.sim.beans < BEANS.perCup)
  useFrame(({ clock }) => {
    const level = Math.min(1, session.sim.beans / BEANS.max * 1.6)
    jar.current.scale.y = Math.max(0.02, level)
    jar.current.position.y = 0.95 + 0.11 * jar.current.scale.y
    warn.current.visible = session.sim.beans < BEANS.perCup
    warn.current.position.y = 1.55 + Math.sin(clock.elapsedTime * 4) * 0.04
  })
  return (
    <Interactive id="coffeeStation" ring={0.45} ringAt={[1.45, 6.6]}>
      <group position={[1.4, 0, 7.22]}>
        {/* Espresso machine */}
        <Box s={[0.36, 0.38, 0.34]} p={[0, 1.12, 0]} c="#c9ccd2" />
        <Box s={[0.36, 0.06, 0.3]} p={[0, 0.96, -0.02]} c="#6a6e76" />
        <Box s={[0.08, 0.06, 0.08]} p={[0, 1.02, 0.12]} c="#3a3a40" />
        <mesh position={[-0.1, 1.2, 0.172]} material={ink(PALETTE.orange)}><circleGeometry args={[0.025, 10]} /></mesh>
        <mesh position={[0.1, 1.2, 0.172]} material={ink(PALETTE.cobalt)}><circleGeometry args={[0.025, 10]} /></mesh>
        {/* Grinder */}
        <Box s={[0.14, 0.24, 0.16]} p={[0.3, 1.05, 0]} c="#3a3a40" />
        <Cyl rt={0.08} rb={0.05} h={0.12} p={[0.3, 1.24, 0]} c="#e7dfcf" />
        {/* Bean jar with visible level */}
        <group position={[-0.32, 0, 0.02]}>
          <mesh position={[0, 1.07, 0]} material={ink('#dfeef5', { transparent: true, opacity: 0.4 })}><cylinderGeometry args={[0.075, 0.075, 0.24, 14]} /></mesh>
          <mesh ref={jar} position={[0, 1.0, 0]} material={ink('#6b3f22')}><cylinderGeometry args={[0.066, 0.066, 0.22, 14]} /></mesh>
          <Cyl rt={0.08} rb={0.08} h={0.03} p={[0, 1.205, 0]} c={PALETTE.woodDark} />
        </group>
        <group ref={warn} position={[-0.32, 1.55, 0.02]}>
          <mesh material={ink('#e5452f')}><circleGeometry args={[0.11, 18]} /></mesh>
          <Html portal={HTML_PORTAL} center position={[0, 0, 0.01]} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
            <div className={empty ? 'warn-bang' : 'warn-bang r3f-html-hidden'}>!</div>
          </Html>
        </group>
      </group>
    </Interactive>
  )
}

function Roaster() {
  const drum = useRef<THREE.Group>(null!)
  useFrame((_, dt) => { if (fx.stoveOn) drum.current.rotation.x += dt * 6 })
  return (
    <Interactive id="roaster" ring={0.42} ringAt={[2.15, 6.6]}>
      <group position={[2.15, 0, 7.22]}>
        <Box s={[0.36, 0.08, 0.3]} p={[0, 0.97, 0]} c="#3a3a40" />
        <group ref={drum} position={[0, 1.13, 0]}>
          <Part color="#b9c2cc" rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.11, 0.11, 0.3, 14]} /></Part>
          <Box s={[0.31, 0.02, 0.02]} p={[0, 0.11, 0]} c="#6a6e76" outline={false} />
        </group>
        <Cyl rt={0.09} rb={0.03} h={0.14} p={[0, 1.33, 0]} c="#c9ccd2" />
        <Cyl rt={0.02} rb={0.02} h={0.24} p={[0.18, 1.2, -0.08]} c={PALETTE.woodDark} r={[0, 0, 0.5]} />
      </group>
    </Interactive>
  )
}

// ---------------------------------------------------------------------------------------------
// Living room
// ---------------------------------------------------------------------------------------------
function Chair({ p, yaw = 0, c = PALETTE.wood }: { p: [number, number]; yaw?: number; c?: string }) {
  return (
    <group position={[p[0], 0, p[1]]} rotation={[0, yaw, 0]}>
      <Box s={[0.42, 0.05, 0.42]} p={[0, 0.46, 0]} c={c} />
      {[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, z], i) => <Box key={i} s={[0.04, 0.46, 0.04]} p={[x, 0.23, z]} c={PALETTE.woodDark} outline={false} />)}
      <Box s={[0.42, 0.42, 0.04]} p={[0, 0.7, -0.2]} c={c} />
    </group>
  )
}

function Plate({ p, color }: { p: [number, number, number]; color: string }) {
  return (
    <group position={p}>
      <Cyl rt={0.13} rb={0.1} h={0.025} p={[0, 0, 0]} c="#fbf8f1" />
      <Part color={color} position={[0, 0.04, 0]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.085, 12, 8]} /></Part>
    </group>
  )
}

function TableLaptop() {
  const g = useRef<THREE.Group>(null!)
  useFrame(() => { g.current.visible = fx.tableLaptop })
  return (
    <group ref={g} position={[3.5, 0.79, 4.78]}>
      <Box s={[0.32, 0.015, 0.22]} p={[0, 0, 0]} c="#c9ccd2" />
      <group position={[0, 0.01, 0.1]} rotation={[0.35, 0, 0]}>
        <Box s={[0.32, 0.21, 0.012]} p={[0, 0.105, 0]} c="#c9ccd2" />
        <mesh position={[0, 0.105, -0.008]} rotation={[0, Math.PI, 0]} material={ink('#ffd9c9', { emissive: '#a65a48' })}><planeGeometry args={[0.28, 0.17]} /></mesh>
      </group>
    </group>
  )
}

function Table() {
  const placed = useGame(s => s.placedMeal)
  return (
    <Interactive id="table" ring={0.95}>
      <group position={[3.5, 0, 5.0]}>
        <Box s={[1.4, 0.05, 0.8]} p={[0, 0.75, 0]} c={PALETTE.wood} />
        {[[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]].map(([x, z], i) => <Box key={i} s={[0.05, 0.73, 0.05]} p={[x, 0.365, z]} c={PALETTE.woodDark} />)}
        {/* runner + candle */}
        <mesh position={[0, 0.777, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ink(PALETTE.cobalt)}><planeGeometry args={[0.3, 0.78]} /></mesh>
        <Cyl rt={0.025} rb={0.03} h={0.14} p={[0.45, 0.85, 0.15]} c="#fbf8f1" />
        {(placed ?? []).map((fid, i) => {
          const food = MEAL.foods.find(f => f.id === fid)
          return <Plate key={fid + i} p={[(i - (placed!.length - 1) / 2) * 0.32, 0.79, -0.18]} color={food?.color ?? '#ccc'} />
        })}
      </group>
      <TableLaptop />
      <Chair p={[3.5, 4.32]} yaw={Math.PI} />
      <Chair p={[3.5, 5.68]} yaw={0} c={PALETTE.coral} />
      <Chair p={[4.5, 5.0]} yaw={-Math.PI / 2} />
    </Interactive>
  )
}

function Sofa() {
  return (
    <Interactive id="sofa" ring={0.9}>
      <group position={[6.48, 0, 5.4]}>
        <Box s={[0.9, 0.4, 2.0]} p={[0, 0.2, 0]} c={PALETTE.orange} />
        <Box s={[0.82, 0.12, 0.9]} p={[-0.02, 0.45, -0.47]} c="#f0a052" />
        <Box s={[0.82, 0.12, 0.9]} p={[-0.02, 0.45, 0.47]} c="#f0a052" />
        <Box s={[0.25, 0.75, 2.0]} p={[0.33, 0.6, 0]} c={PALETTE.orange} />
        <Box s={[0.9, 0.62, 0.2]} p={[0, 0.48, -1.0]} c={PALETTE.orange} />
        <Box s={[0.9, 0.62, 0.2]} p={[0, 0.48, 1.0]} c={PALETTE.orange} />
        <Part color={PALETTE.cobalt} position={[0.12, 0.72, 0.65]} rotation={[0.2, 0.4, 0.1]}><boxGeometry args={[0.14, 0.34, 0.34]} /></Part>
        <Part color={PALETTE.cream} position={[0.12, 0.72, -0.7]} rotation={[-0.15, -0.3, 0]}><boxGeometry args={[0.14, 0.32, 0.32]} /></Part>
      </group>
      {/* Rug and coffee table in front */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5.35, 0.004, 5.4]} material={ink('#e9b9a4')}><planeGeometry args={[1.5, 2.1]} /></mesh>
      <Box s={[0.5, 0.04, 0.9]} p={[5.35, 0.38, 5.4]} c={PALETTE.woodDark} />
      <Box s={[0.44, 0.36, 0.84]} p={[5.35, 0.18, 5.4]} c="#e7dfcf" outline={false} />
    </Interactive>
  )
}

function LivingDecor() {
  return (
    <group>
      {/* Side table + lamp */}
      <Cyl rt={0.22} rb={0.22} h={0.04} p={[6.5, 0.55, 3.9]} c={PALETTE.wood} />
      <Cyl rt={0.03} rb={0.03} h={0.55} p={[6.5, 0.27, 3.9]} c={PALETTE.woodDark} />
      <Cyl rt={0.03} rb={0.03} h={0.45} p={[6.5, 0.8, 3.9]} c="#3a3a40" />
      <Cyl rt={0.08} rb={0.18} h={0.22} p={[6.5, 1.1, 3.9]} c="#f6d58a" />
      {/* Big plant */}
      <Cyl rt={0.18} rb={0.13} h={0.3} p={[2.95, 0.15, 7.1]} c={PALETTE.coral} />
      {[[0, 0.55, 0, 0.22], [0.1, 0.8, 0.05, 0.16], [-0.1, 0.75, -0.04, 0.17]].map(([x, y, z, r], i) => (
        <Part key={i} color={i ? '#7fae57' : PALETTE.sage} position={[2.95 + x, y, 7.1 + z]}><icosahedronGeometry args={[r, 0]} /></Part>
      ))}
      {/* Book shelf low along the office opening */}
      <Box s={[0.9, 0.5, 0.3]} p={[6.55, 0.25, 7.25]} c="#fbf3e2" />
      {[0, 1, 2, 3, 4].map(i => <Box key={i} s={[0.06, 0.2 + (i % 2) * 0.05, 0.18]} p={[6.2 + i * 0.09, 0.62, 7.25]} c={[PALETTE.cobalt, PALETTE.orange, PALETTE.coral, PALETTE.sage, '#f2d35b'][i]} outline={false} />)}
    </group>
  )
}

function LaundryRack() {
  const clothes = useRef<THREE.Group>(null!)
  useFrame((_, dt) => {
    const t = fx.laundryHung
    clothes.current.scale.y += (t - clothes.current.scale.y) * Math.min(1, dt * 4)
  })
  return (
    <Interactive id="laundryRack" ring={0.6}>
      <group position={[4.6, 0, 6.95]}>
        {[-0.45, 0.45].map(x => (
          <group key={x}>
            <Box s={[0.03, 1.0, 0.03]} p={[x, 0.5, -0.15]} r={[0.25, 0, 0]} c="#d8d2c6" outline={false} />
            <Box s={[0.03, 1.0, 0.03]} p={[x, 0.5, 0.15]} r={[-0.25, 0, 0]} c="#d8d2c6" outline={false} />
          </group>
        ))}
        {[0.85, 0.95].map(y => <Box key={y} s={[0.95, 0.02, 0.02]} p={[0, y, y === 0.85 ? -0.08 : 0.04]} c="#b9c2cc" outline={false} />)}
        <group ref={clothes} position={[0, 0.95, 0]}>
          <Box s={[0.28, 0.4, 0.02]} p={[-0.25, -0.2, 0.04]} c={PALETTE.white} />
          <Box s={[0.12, 0.3, 0.02]} p={[0.05, -0.15, 0.04]} c={PALETTE.cobalt} />
          <Box s={[0.12, 0.3, 0.02]} p={[0.22, -0.15, 0.04]} c={PALETTE.coral} />
          <Box s={[0.3, 0.35, 0.02]} p={[0.0, -0.18, -0.08]} c={PALETTE.hoodie} />
        </group>
      </group>
    </Interactive>
  )
}

function RobotVacuum() {
  const bot = useRef<THREE.Group>(null!)
  const light = useRef<THREE.Mesh>(null!)
  const home = new THREE.Vector3(6.55, 0, 7.15)
  useFrame((_, dt) => {
    const b = bot.current
    if (fx.vacuumOn) {
      fx.vacuumT += dt
      const t = fx.vacuumT * 0.55
      // Lissajous sweep over the living room floor
      const x = 4.9 + Math.sin(t * 1.3) * 1.15
      const z = 6.35 + Math.sin(t * 0.9 + 1) * 0.7
      const dx = x - b.position.x, dz = z - b.position.z
      b.position.x += dx * Math.min(1, dt * 3)
      b.position.z += dz * Math.min(1, dt * 3)
      if (Math.abs(dx) + Math.abs(dz) > 1e-3) b.rotation.y = Math.atan2(dx, dz)
    } else {
      b.position.lerp(home, Math.min(1, dt * 2))
    }
    ;(light.current.material as THREE.MeshToonMaterial).color.set(fx.vacuumOn ? '#5fd17a' : '#2f57b8')
  })
  return (
    <Interactive id="vacuum" ring={0.4}>
      {/* Dock */}
      <Box s={[0.32, 0.2, 0.12]} p={[6.55, 0.1, 7.4]} c="#3a3a40" />
      <group ref={bot} position={[6.55, 0, 7.15]}>
        <Cyl rt={0.17} rb={0.17} h={0.08} p={[0, 0.05, 0]} c="#ece7de" seg={22} />
        <Cyl rt={0.08} rb={0.08} h={0.02} p={[0, 0.1, 0]} c="#c9ccd2" />
        <mesh ref={light} position={[0, 0.112, 0.08]} material={ink('#2f57b8').clone()}><sphereGeometry args={[0.02, 8, 6]} /></mesh>
      </group>
    </Interactive>
  )
}

// ---------------------------------------------------------------------------------------------
// Office
// ---------------------------------------------------------------------------------------------
function Piano() {
  return (
    <Interactive id="piano" ring={0.7} ringAt={[3.4, 1.1]}>
      <group position={[3.4, 0, 0.72]}>
        <Box s={[1.1, 1.15, 0.42]} p={[0, 0.575, -0.05]} c="#3a2c26" />
        <Box s={[1.06, 0.06, 0.2]} p={[0, 0.76, 0.24]} c="#fbf8f1" />
        {Array.from({ length: 10 }).map((_, i) => <Box key={i} s={[0.035, 0.03, 0.1]} p={[-0.45 + i * 0.1, 0.8, 0.2]} c="#1e1a18" outline={false} />)}
        <Box s={[1.1, 0.36, 0.2]} p={[0, 0.55, 0.2]} c="#3a2c26" outline={false} />
        <Box s={[0.3, 0.22, 0.02]} p={[0, 1.0, 0.17]} c="#fbf3e2" r={[-0.2, 0, 0]} />
        <Cyl rt={0.04} rb={0.06} h={0.12} p={[0.42, 1.21, -0.05]} c={PALETTE.orange} />
      </group>
      <Box s={[0.7, 0.06, 0.32]} p={[3.4, 0.5, 1.3]} c="#3a2c26" />
      {[[-0.3, -0.12], [0.3, -0.12], [-0.3, 0.12], [0.3, 0.12]].map(([x, z], i) => <Box key={i} s={[0.04, 0.48, 0.04]} p={[3.4 + x, 0.24, 1.3 + z]} c="#3a2c26" outline={false} />)}
    </Interactive>
  )
}

function GuitarOnStand({ id, p, color, bass }: { id: ObjectId; p: [number, number]; color: string; bass?: boolean }) {
  const g = useRef<THREE.Group>(null!)
  useFrame(() => {
    // The instrument leaves its stand while Wessel is holding it.
    g.current.visible = fxHeld.current !== (bass ? 'bass' : 'guitar')
  })
  return (
    <Interactive id={id} ring={0.35} ringAt={p}>
      <group position={[p[0], 0, p[1]]}>
        <Box s={[0.3, 0.03, 0.2]} p={[0, 0.02, 0]} c="#3a3a40" />
        <Box s={[0.03, 0.45, 0.03]} p={[0, 0.24, -0.06]} c="#3a3a40" outline={false} />
        <group ref={g} position={[0, 0.0, 0]} rotation={[-0.15, 0, 0]}>
          <Part color={color} scale={[1, bass ? 1.2 : 1, 0.35]} position={[0, 0.32, 0]}><sphereGeometry args={[bass ? 0.16 : 0.18, 16, 12]} /></Part>
          <Part color={color} scale={[1, 1, 0.35]} position={[0, 0.55, 0]}><sphereGeometry args={[bass ? 0.11 : 0.13, 16, 12]} /></Part>
          {!bass && <mesh position={[0, 0.4, 0.07]} material={ink('#2a2420')}><circleGeometry args={[0.045, 14]} /></mesh>}
          <Box s={[0.05, bass ? 0.75 : 0.5, 0.03]} p={[0, bass ? 1.0 : 0.88, 0]} c={PALETTE.woodDark} />
          <Box s={[0.08, 0.12, 0.03]} p={[0, bass ? 1.42 : 1.17, 0]} c="#3a2c26" />
        </group>
      </group>
    </Interactive>
  )
}
/** Which instrument is currently in Wessel's hands (set by the behaviour controller). */
export const fxHeld = { current: null as null | 'guitar' | 'bass' }

function Computer() {
  const screen = useRef<THREE.Mesh>(null!)
  useFrame(({ clock }) => {
    const m = screen.current.material as THREE.MeshToonMaterial
    if (fx.screenOn) m.emissive.setHSL((clock.elapsedTime * 0.5) % 1, 0.6, 0.35)
    else m.emissive.set('#10161f')
  })
  return (
    <Interactive id="computer" ring={0.7} ringAt={[6.3, 1.6]}>
      <group position={[6.68, 0, 1.6]}>
        <Box s={[0.55, 0.05, 1.2]} p={[0, 0.74, 0]} c={PALETTE.wood} />
        <Box s={[0.5, 0.72, 0.05]} p={[0, 0.36, -0.55]} c={PALETTE.woodDark} outline={false} />
        <Box s={[0.5, 0.72, 0.05]} p={[0, 0.36, 0.55]} c={PALETTE.woodDark} outline={false} />
        <Box s={[0.05, 0.38, 0.62]} p={[0.15, 1.05, 0]} c="#2c2f36" />
        <mesh ref={screen} position={[0.12, 1.05, 0]} rotation={[0, -Math.PI / 2, 0]} material={ink('#1d2633').clone()}><planeGeometry args={[0.56, 0.32]} /></mesh>
        <Box s={[0.08, 0.18, 0.08]} p={[0.17, 0.85, 0]} c="#2c2f36" outline={false} />
        <Box s={[0.18, 0.02, 0.45]} p={[-0.1, 0.775, 0]} c="#3a3a40" />
        <Box s={[0.2, 0.45, 0.2]} p={[0.05, 0.95, 0.45]} c="#3a3a40" />
        <mesh position={[-0.051, 1.0, 0.45]} rotation={[0, -Math.PI / 2, 0]} material={ink('#e5452f', { emissive: '#a02010' })}><circleGeometry args={[0.02, 8]} /></mesh>
      </group>
      {/* Office chair */}
      <group position={[6.05, 0, 1.6]}>
        <Cyl rt={0.22} rb={0.22} h={0.08} p={[0, 0.48, 0]} c="#3a3a40" />
        <Cyl rt={0.03} rb={0.03} h={0.42} p={[0, 0.25, 0]} c="#6a6e76" />
        <Box s={[0.08, 0.5, 0.4]} p={[-0.2, 0.78, 0]} c="#3a3a40" />
      </group>
    </Interactive>
  )
}

function OfficeDecor() {
  return (
    <group>
      {/* Stool for guitar practice */}
      <Cyl rt={0.17} rb={0.17} h={0.05} p={[4.85, 0.55, 1.75]} c={PALETTE.coral} />
      {[[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]].map(([x, z], i) => <Box key={i} s={[0.03, 0.54, 0.03]} p={[4.85 + x, 0.27, 1.75 + z]} c={PALETTE.woodDark} outline={false} />)}
      {/* Amp */}
      <Box s={[0.4, 0.4, 0.28]} p={[5.8, 0.2, 0.75]} c="#2c2f36" />
      <mesh position={[5.8, 0.2, 0.892]} material={ink('#5a5d63')}><circleGeometry args={[0.12, 16]} /></mesh>
      {/* Bookshelf against office west */}
      <Box s={[0.3, 1.5, 0.9]} p={[2.42, 0.75, 1.9]} c="#fbf3e2" />
      {[0.4, 0.8, 1.2].map(y => <Box key={y} s={[0.28, 0.03, 0.86]} p={[2.44, y, 1.9]} c={PALETTE.woodDark} outline={false} />)}
      {[0, 1, 2, 3, 4, 5].map(i => <Box key={i} s={[0.18, 0.28, 0.08]} p={[2.45, 0.56 + Math.floor(i / 3) * 0.4, 1.6 + (i % 3) * 0.22]} c={[PALETTE.cobalt, PALETTE.orange, PALETTE.coral][i % 3]} outline={false} />)}
      {/* Climbing poster */}
      <mesh position={[4.7, 1.7, northZ_office(4.7) + 0.08]} material={ink('#fff7e0')}><planeGeometry args={[0.55, 0.7]} /></mesh>
      <mesh position={[4.7, 1.62, northZ_office(4.7) + 0.085]} material={ink(PALETTE.cobalt)}><circleGeometry args={[0.18, 3]} /></mesh>
      {/* Rug */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.85, 0.004, 1.9]} material={ink('#bcd0ea')}><circleGeometry args={[0.75, 28]} /></mesh>
    </group>
  )
}
const northZ_office = (x: number) => 0.62 - 0.5 * (x / 7)

// ---------------------------------------------------------------------------------------------
// Wet rooms
// ---------------------------------------------------------------------------------------------
function Toilet() {
  return (
    <Interactive id="toilet" ring={0.38} ringAt={[2.2, 8.0]}>
      <group position={[2.2, 0, 7.72]}>
        <Box s={[0.36, 0.42, 0.16]} p={[0, 0.75, -0.12]} c="#fbf8f1" />
        <Cyl rt={0.17} rb={0.13} h={0.4} p={[0, 0.2, 0.08]} c="#fbf8f1" />
        <Cyl rt={0.18} rb={0.18} h={0.03} p={[0, 0.42, 0.08]} c="#e7e4dd" />
        <Box s={[0.08, 0.03, 0.04]} p={[0.12, 0.98, -0.12]} c="#b9c2cc" outline={false} />
      </group>
      {/* Toilet paper and a tiny book stack */}
      <Cyl rt={0.05} rb={0.05} h={0.1} p={[2.5, 0.75, 7.95]} c="#ffffff" r={[0, 0, Math.PI / 2]} />
      <Box s={[0.16, 0.06, 0.22]} p={[1.98, 0.03, 8.2]} c={PALETTE.cobalt} />
    </Interactive>
  )
}

function Bathtub() {
  const water = useRef<THREE.Mesh>(null!)
  const bubbles = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    water.current.visible = fx.bathOn
    bubbles.current.visible = fx.bathOn
    bubbles.current.children.forEach((b, i) => { b.position.y = 0.5 + Math.sin(clock.elapsedTime * 2 + i) * 0.03 })
  })
  return (
    <Interactive id="bathtub" ring={0.7}>
      <group position={[0.45, 0, 11.1]}>
        <Box s={[0.74, 0.5, 1.7]} p={[0, 0.25, 0]} c="#fbf8f1" />
        <Box s={[0.6, 0.02, 1.56]} p={[0, 0.5, 0]} c="#bcd7e6" outline={false} />
        <mesh ref={water} position={[0, 0.47, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ink('#9cc8e8', { transparent: true, opacity: 0.75 })}><planeGeometry args={[0.6, 1.56]} /></mesh>
        <group ref={bubbles}>
          {[[-0.15, -0.5], [0.12, -0.2], [-0.1, 0.3], [0.18, 0.55], [0, 0.0]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.5, z]} material={ink('#ffffff')}><sphereGeometry args={[0.06 + (i % 2) * 0.03, 10, 8]} /></mesh>
          ))}
        </group>
        <Cyl rt={0.02} rb={0.02} h={0.18} p={[0, 0.6, -0.8]} c="#b9c2cc" />
        <Part color="#f2d35b" position={[0.25, 0.55, 0.7]}><sphereGeometry args={[0.045, 10, 8]} /></Part>
      </group>
    </Interactive>
  )
}

function Shower() {
  const streams = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    streams.current.visible = fx.showerOn
    streams.current.children.forEach((s, i) => { s.position.y = 1.2 - ((clock.elapsedTime * 2.5 + i * 0.37) % 1) * 0.6 })
  })
  return (
    <Interactive id="shower" ring={0.45} ringAt={[1.38, 12.2]}>
      <group position={[1.38, 0, 12.2]}>
        <Box s={[0.75, 0.05, 0.7]} p={[0, 0.025, 0]} c="#e4ecef" />
        <mesh position={[0, 1.0, -0.35]} material={ink('#cfe3f2', { transparent: true, opacity: 0.35 })}><boxGeometry args={[0.75, 2.0, 0.02]} /></mesh>
        <mesh position={[-0.37, 1.0, 0]} material={ink('#cfe3f2', { transparent: true, opacity: 0.35 })}><boxGeometry args={[0.02, 2.0, 0.7]} /></mesh>
        <Box s={[0.75, 0.03, 0.03]} p={[0, 2.0, -0.35]} c="#b9c2cc" outline={false} />
        <Cyl rt={0.015} rb={0.015} h={1.0} p={[0.3, 1.5, 0.3]} c="#b9c2cc" />
        <Cyl rt={0.09} rb={0.05} h={0.04} p={[0.2, 2.02, 0.2]} c="#b9c2cc" r={[0, 0, 0.3]} />
        <group ref={streams}>
          {Array.from({ length: 9 }).map((_, i) => (
            <mesh key={i} position={[0.05 + (i % 3) * 0.06 - 0.06, 1.2, 0.08 + Math.floor(i / 3) * 0.06]} material={ink('#8fc3ea', { transparent: true, opacity: 0.8 })}>
              <boxGeometry args={[0.012, 0.25, 0.012]} />
            </mesh>
          ))}
        </group>
      </group>
    </Interactive>
  )
}

function BathroomDecor() {
  return (
    <group>
      {/* Sink + mirror on the utility/bath partition */}
      <Box s={[0.5, 0.12, 0.38]} p={[1.3, 0.85, 10.28]} c="#fbf8f1" />
      <Cyl rt={0.04} rb={0.06} h={0.8} p={[1.3, 0.4, 10.3]} c="#fbf8f1" />
      <mesh position={[1.3, 1.45, 10.12]} material={ink('#dfeef5')}><planeGeometry args={[0.45, 0.55]} /></mesh>
      <Box s={[0.12, 0.6, 0.02]} p={[0.95, 1.3, 10.13]} c={PALETTE.coral} outline={false} />
      {/* Utility: washing machine + dryer + boiler */}
      <Box s={[0.6, 0.85, 0.6]} p={[0.35, 0.425, 7.9]} c="#fbf8f1" />
      <mesh position={[0.66, 0.5, 7.9]} rotation={[0, Math.PI / 2, 0]} material={ink('#9fb3c4')}><circleGeometry args={[0.18, 20]} /></mesh>
      <Box s={[0.6, 0.75, 0.6]} p={[0.35, 1.25, 7.9]} c="#f3efe6" />
      <mesh position={[0.66, 1.25, 7.9]} rotation={[0, Math.PI / 2, 0]} material={ink('#c9ccd2')}><circleGeometry args={[0.15, 20]} /></mesh>
      <Box s={[0.4, 0.7, 0.35]} p={[0.25, 1.5, 9.4]} c="#fbf8f1" />
      <Box s={[0.5, 0.5, 0.4]} p={[0.3, 0.25, 9.4]} c={PALETTE.cobalt} />
      <Cyl rt={0.03} rb={0.03} h={0.9} p={[1.5, 0.45, 9.8]} c={PALETTE.woodDark} r={[0.15, 0, 0]} />
    </group>
  )
}

// ---------------------------------------------------------------------------------------------
// Bedroom & hall
// ---------------------------------------------------------------------------------------------
function Bed() {
  return (
    <Interactive id="bed" ring={1.0}>
      <group position={[5.98, 0, 10.35]}>
        <Box s={[1.95, 0.3, 1.6]} p={[0, 0.15, 0]} c={PALETTE.woodDark} />
        <Box s={[1.88, 0.2, 1.52]} p={[0, 0.4, 0]} c="#fbf8f1" />
        <Box s={[0.08, 0.85, 1.6]} p={[0.97, 0.42, 0]} c={PALETTE.woodDark} />
        <Part color="#ffffff" position={[0.68, 0.56, -0.38]} scale={[1, 0.35, 1]}><boxGeometry args={[0.36, 0.3, 0.6]} /></Part>
        <Part color="#ffffff" position={[0.68, 0.56, 0.38]} scale={[1, 0.35, 1]}><boxGeometry args={[0.36, 0.3, 0.6]} /></Part>
        <Box s={[1.3, 0.06, 1.56]} p={[-0.3, 0.52, 0]} c={PALETTE.cobalt} />
        <Box s={[0.25, 0.065, 1.56]} p={[-0.5, 0.525, 0]} c="#fbf3e2" outline={false} />
      </group>
      {/* Night stands */}
      <Box s={[0.4, 0.5, 0.4]} p={[6.7, 0.25, 9.25]} c={PALETTE.wood} />
      <Cyl rt={0.06} rb={0.1} h={0.2} p={[6.7, 0.6, 9.25]} c="#f6d58a" />
      <Box s={[0.4, 0.5, 0.4]} p={[6.7, 0.25, 11.45]} c={PALETTE.wood} />
    </Interactive>
  )
}

function BedroomDecor() {
  return (
    <group>
      <Box s={[1.5, 2.0, 0.55]} p={[6.15, 1.0, 7.88]} c="#fbf3e2" />
      <Box s={[0.02, 1.9, 0.02]} p={[6.15, 1.0, 8.16]} c="#d8d2c6" outline={false} />
      <Box s={[0.04, 0.2, 0.04]} p={[6.05, 1.0, 8.17]} c={PALETTE.woodDark} outline={false} />
      <Box s={[0.04, 0.2, 0.04]} p={[6.25, 1.0, 8.17]} c={PALETTE.woodDark} outline={false} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.75, 0.004, 10.35]} material={ink('#f2c9a8')}><planeGeometry args={[0.9, 1.6]} /></mesh>
      {/* Climbing shoes + chalk bag by the hall wall */}
      <Box s={[0.1, 0.07, 0.22]} p={[3.75, 0.035, 10.4]} c={PALETTE.coral} />
      <Box s={[0.1, 0.07, 0.22]} p={[3.62, 0.035, 10.45]} c={PALETTE.coral} />
      <Cyl rt={0.07} rb={0.07} h={0.13} p={[3.7, 0.07, 10.15]} c={PALETTE.cobalt} />
      {/* Coat hooks in the hall */}
      <Box s={[0.04, 0.6, 0.65]} p={[1.88, 1.2, 9.3]} c={PALETTE.hoodie} />
      <Box s={[0.04, 0.5, 0.4]} p={[1.88, 1.25, 8.9]} c={PALETTE.orange} />
    </group>
  )
}

const HIT_MAT = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })

export function Furniture() {
  return (
    <group>
      <Kitchen />
      <Fridge />
      <CoffeeStation />
      <Roaster />
      <Table />
      <Sofa />
      <LivingDecor />
      <LaundryRack />
      <RobotVacuum />
      <Piano />
      <GuitarOnStand id="acousticGuitar" p={[4.5, 0.85]} color={PALETTE.wood} />
      <GuitarOnStand id="bassGuitar" p={[5.2, 0.8]} color={PALETTE.coral} bass />
      <Computer />
      <OfficeDecor />
      <Toilet />
      <Bathtub />
      <Shower />
      <BathroomDecor />
      <Bed />
      <BedroomDecor />
      <Interactive id="frontDoor" ring={0.5} ringAt={[3.0, 10.75]}>
        {/* Invisible click target over the door leaf */}
        <mesh position={[3.0, 1.05, 11.2]} material={HIT_MAT}><boxGeometry args={[0.9, 2.1, 0.3]} /></mesh>
      </Interactive>
    </group>
  )
}
