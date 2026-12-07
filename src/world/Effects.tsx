/**
 * Wessel, his girlfriend and all exaggerated picture-book FX: hearts, steam, red face, flies,
 * aroma trail, fart cloud, music notes, sparkles, Zzz, speech and thought bubbles.
 * Driven by the mutable runtime state and the simulation stats; no React re-renders per frame.
 */
import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { STATS, VISUAL } from '../sim/config'
import { session, useGame } from '../store/gameStore'
import { fx, girlfriend, wessel } from '../store/runtime'
import { Character, GIRLFRIEND_LOOK, WESSEL_LOOK, type Mood } from './Character'
import { PALETTE, ink } from './materials'
import { HINT_ICONS } from '../ui/icons'
import { useLiveFlag } from './liveFlag'
import { HTML_PORTAL } from './htmlPortal'

/** Translate stats into Wessel's look every frame. */
function updateLook() {
  const s = session.sim.stats
  const L = wessel.look
  const m = THREE.MathUtils.clamp(1 + (s.muscle - 50) * VISUAL.musclePerPointScale, VISUAL.muscleScaleMin, VISUAL.muscleScaleMax)
  L.muscle += (m - L.muscle) * 0.05
  const belly = THREE.MathUtils.clamp((s.fullness - 70) / 30, 0, 1)
  L.belly += (belly - L.belly) * 0.05
  const dirt = s.wesselClean <= VISUAL.wesselDirtyAtOrBelow ? 1 : s.wesselClean <= VISUAL.wesselSmudgeAtOrBelow ? 0.45 * (1 - (s.wesselClean - VISUAL.wesselDirtyAtOrBelow) / (VISUAL.wesselSmudgeAtOrBelow - VISUAL.wesselDirtyAtOrBelow)) + 0.1 : 0
  L.dirt += (dirt - L.dirt) * 0.08
  const red = s.stress >= VISUAL.redFaceAtOrAbove ? 1 : 0
  L.red += (red - L.red) * 0.05
  if (!moodOverride.until || performance.now() > moodOverride.until) {
    let mood: Mood = 'neutral'
    if (s.stress >= VISUAL.redFaceAtOrAbove) mood = 'stressed'
    else if (s.happiness >= VISUAL.heartsAtOrAbove) mood = 'blissful'
    else if (s.happiness >= 60) mood = 'happy'
    else if (s.stress >= VISUAL.steamAtOrAbove) mood = 'grumpy'
    else if (s.happiness < 30 || s.fullness <= 20) mood = 'sad'
    L.mood = mood
  } else L.mood = moodOverride.mood
}
/** Short-lived expression set by the behaviour controller (e.g. surprised at an empty jar). */
export const moodOverride: { mood: Mood; until: number } = { mood: 'neutral', until: 0 }

// ---------------------------------------------------------------------------------------------
// Small sprite helpers
// ---------------------------------------------------------------------------------------------
function heartShape() {
  const s = new THREE.Shape()
  s.moveTo(0, -0.06)
  s.bezierCurveTo(-0.11, 0.02, -0.07, 0.11, 0, 0.05)
  s.bezierCurveTo(0.07, 0.11, 0.11, 0.02, 0, -0.06)
  return new THREE.ShapeGeometry(s)
}
const HEART_GEO = heartShape()
const PUFF_GEO = new THREE.IcosahedronGeometry(0.08, 0)
const FLY_GEO = new THREE.SphereGeometry(0.018, 6, 4)

function Billboard({ children, ...rest }: { children: React.ReactNode; position?: [number, number, number] }) {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ camera }) => { g.current.quaternion.copy(camera.quaternion) })
  return <group ref={g} {...rest}>{children}</group>
}

function Hearts() {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    const on = session.sim.stats.happiness >= VISUAL.heartsAtOrAbove && wessel.visible
    g.current.visible = on
    if (!on) return
    const t = clock.elapsedTime
    g.current.children.forEach((h, i) => {
      const p = (t * 0.45 + i / 4) % 1
      h.position.set(Math.sin(i * 2.1 + t) * 0.28, 1.75 + p * 0.7, Math.cos(i * 1.7) * 0.12)
      h.scale.setScalar(0.8 + Math.sin(p * Math.PI) * 0.7)
    })
  })
  return (
    <group ref={g}>
      {[0, 1, 2, 3].map(i => <Billboard key={i}><mesh geometry={HEART_GEO} material={ink(i % 2 ? PALETTE.coral : '#e5452f')} /></Billboard>)}
    </group>
  )
}

function Steam() {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    const st = session.sim.stats.stress
    const on = st >= VISUAL.steamAtOrAbove && wessel.visible
    g.current.visible = on
    if (!on) return
    const t = clock.elapsedTime * (st >= VISUAL.redFaceAtOrAbove ? 1.8 : 1)
    g.current.children.forEach((p, i) => {
      const k = (t * 0.8 + i / 6) % 1
      const side = i % 2 ? 1 : -1
      p.position.set(side * (0.16 + k * 0.25), 1.65 + k * 0.55, 0)
      p.scale.setScalar(0.5 + k * 1.3)
    })
  })
  return (
    <group ref={g}>
      {[0, 1, 2, 3, 4, 5].map(i => <mesh key={i} geometry={PUFF_GEO} material={ink('#ffffff', { transparent: true, opacity: 0.85 })} />)}
    </group>
  )
}

function Flies({ count, center, radius, height, test }: { count: number; center: () => [number, number, number]; radius: number; height: number; test: () => boolean }) {
  const g = useRef<THREE.Group>(null!)
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => [Math.random() * 10, 0.6 + Math.random(), i]), [count])
  useFrame(({ clock }) => {
    const on = test()
    g.current.visible = on
    if (!on) return
    const [cx, cy, cz] = center()
    const t = clock.elapsedTime
    g.current.children.forEach((f, i) => {
      const [s, sp] = seeds[i]
      f.position.set(cx + Math.sin(t * 3 * sp + s) * radius, cy + Math.sin(t * 5 * sp + s * 2) * height, cz + Math.cos(t * 2.6 * sp + s) * radius)
    })
  })
  return (
    <group ref={g}>
      {seeds.map((_, i) => <mesh key={i} geometry={FLY_GEO} material={ink('#1b1714')} />)}
    </group>
  )
}

function Notes() {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    g.current.visible = fx.musicNotes && wessel.visible
    if (!g.current.visible) return
    const t = clock.elapsedTime
    g.current.position.set(wessel.x, 0, wessel.z)
    g.current.children.forEach((n, i) => {
      const k = (t * 0.5 + i / 5) % 1
      n.position.set(Math.sin(i * 2.4 + k * 4) * 0.5, 1.2 + k * 1.1, Math.cos(i * 1.3) * 0.3)
      n.scale.setScalar(Math.sin(k * Math.PI) * 1.2)
    })
  })
  return (
    <group ref={g}>
      {[0, 1, 2, 3, 4].map(i => (
        <Billboard key={i}>
          <mesh position={[0, 0, 0]} material={ink(i % 2 ? PALETTE.cobalt : PALETTE.orange)}><circleGeometry args={[0.045, 12]} /></mesh>
          <mesh position={[0.04, 0.08, 0]} material={ink(i % 2 ? PALETTE.cobalt : PALETTE.orange)}><planeGeometry args={[0.012, 0.17]} /></mesh>
          <mesh position={[0.07, 0.15, 0]} rotation={[0, 0, -0.5]} material={ink(i % 2 ? PALETTE.cobalt : PALETTE.orange)}><planeGeometry args={[0.06, 0.02]} /></mesh>
        </Billboard>
      ))}
    </group>
  )
}

function FartCloud() {
  const g = useRef<THREE.Group>(null!)
  const origin = useRef<[number, number]>([0, 0])
  useFrame((_, dt) => {
    if (fx.fartT >= 0) {
      if (fx.fartT === 0) origin.current = [wessel.x - Math.sin(wessel.yaw) * 0.25, wessel.z - Math.cos(wessel.yaw) * 0.25]
      fx.fartT += dt
      if (fx.fartT > 2.6) fx.fartT = -1
    }
    const on = fx.fartT >= 0
    g.current.visible = on
    if (!on) return
    const k = fx.fartT / 2.6
    g.current.position.set(origin.current[0], 0.55 + k * 0.4, origin.current[1])
    g.current.children.forEach((p, i) => {
      p.position.set(Math.sin(i * 2.1) * (0.12 + k * 0.4), Math.cos(i * 1.4) * 0.1, Math.cos(i * 2.1) * (0.12 + k * 0.4))
      p.scale.setScalar((0.8 + k * 2) * (1 - k * 0.6))
    })
  })
  return (
    <group ref={g}>
      {[0, 1, 2, 3, 4, 5, 6].map(i => <mesh key={i} geometry={PUFF_GEO} material={ink(i % 2 ? '#b9c46a' : '#d3d98a', { transparent: true, opacity: 0.8 })} />)}
    </group>
  )
}

function Sparkles() {
  const g = useRef<THREE.Group>(null!)
  useFrame((_, dt) => {
    if (fx.sparkleT >= 0) { fx.sparkleT += dt; if (fx.sparkleT > 2.2) fx.sparkleT = -1 }
    const on = fx.sparkleT >= 0 && wessel.visible
    g.current.visible = on
    if (!on) return
    g.current.position.set(wessel.x, 0, wessel.z)
    g.current.children.forEach((s, i) => {
      const k = (fx.sparkleT * 0.8 + i / 7) % 1
      s.position.set(Math.sin(i * 2.6) * 0.45, 0.4 + i * 0.2 + k * 0.2, Math.cos(i * 2.6) * 0.3)
      s.scale.setScalar(Math.sin(k * Math.PI) * 1.3)
      s.rotation.z = k * 3
    })
  })
  return (
    <group ref={g}>
      {[0, 1, 2, 3, 4, 5, 6].map(i => (
        <Billboard key={i}>
          <mesh material={ink(i % 2 ? '#f2d35b' : '#ffffff')}><circleGeometry args={[0.06, 4]} /></mesh>
        </Billboard>
      ))}
    </group>
  )
}

/** Wavy aroma ribbon from the table to Wessel's nose. */
function Aroma() {
  const g = useRef<THREE.Group>(null!)
  useFrame((_, dt) => {
    const a = fx.aroma
    g.current.visible = !!a
    if (!a) return
    a.t += dt
    const from = new THREE.Vector3(a.to[0], 0.95, a.to[1])
    const to = new THREE.Vector3(wessel.x, 1.55, wessel.z)
    g.current.children.forEach((p, i) => {
      const k = ((a.t * 0.55 + i / 14) % 1)
      const pos = from.clone().lerp(to, k)
      pos.y += Math.sin(k * Math.PI) * 0.6 + Math.sin(k * 12 + a.t * 3) * 0.08
      pos.x += Math.sin(k * 9 + a.t * 2) * 0.12
      p.position.copy(pos)
      p.scale.setScalar(0.55 + Math.sin(k * Math.PI) * 0.6)
    })
  })
  return (
    <group ref={g}>
      {Array.from({ length: 14 }).map((_, i) => <mesh key={i} geometry={PUFF_GEO} material={ink(i % 3 ? '#f3b26a' : '#f7d6a0', { transparent: true, opacity: 0.7 })} />)}
    </group>
  )
}

function Zzz() {
  const g = useRef<THREE.Group>(null!)
  const asleep = useLiveFlag(() => wessel.visible && wessel.pose === 'sleep')
  useFrame(({ clock }) => {
    const on = wessel.visible && wessel.pose === 'sleep'
    g.current.visible = on
    if (!on) return
    g.current.position.set(wessel.x + 0.5, 0, wessel.z)
    g.current.children.forEach((z, i) => {
      const k = (clock.elapsedTime * 0.4 + i / 3) % 1
      z.position.set(k * 0.3, 1.0 + k * 0.8, 0)
      z.scale.setScalar(0.5 + k)
    })
  })
  return (
    <group ref={g}>
      {[0, 1, 2].map(i => (
        <Billboard key={i}>
          <Html portal={HTML_PORTAL} center style={{ pointerEvents: 'none' }} zIndexRange={[5, 0]}>
            <div className={asleep ? 'zzz' : 'zzz r3f-html-hidden'}>z</div>
          </Html>
        </Billboard>
      ))}
    </group>
  )
}

/** Speech and thought bubbles (DOM) that follow Wessel. */
function Bubbles() {
  const g = useRef<THREE.Group>(null!)
  const bubble = useGame(s => s.bubble)
  const thought = useGame(s => s.thought)
  const screen = useGame(s => s.screen)
  const shown = useLiveFlag(() => wessel.visible)
  // Anchor the bubble at Wessel's crown. The CSS bubble supplies its own
  // centering, so Html must not apply a second `center` transform.
  useFrame(() => { g.current.position.set(wessel.x, wessel.y + 2.15, wessel.z); g.current.visible = wessel.visible })
  const showBubble = shown && screen === 'playing' && !!bubble
  const showThought = shown && screen === 'playing' && !bubble && !!thought
  return (
    <group ref={g}>
      <Html portal={HTML_PORTAL} position={[0, 0, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[30, 0]}>
        <div className={showBubble ? 'speech' : 'speech r3f-html-hidden'}>{bubble?.text ?? ''}</div>
      </Html>
      <Html portal={HTML_PORTAL} position={[0.55, 0, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[30, 0]}>
        <div className={showThought ? 'thought' : 'thought r3f-html-hidden'}><span className="thought-icon">{thought ? HINT_ICONS[thought] : null}</span></div>
      </Html>
    </group>
  )
}

export function WesselActor() {
  const fxGroup = useRef<THREE.Group>(null!)
  useFrame(() => {
    updateLook()
    fxGroup.current.position.set(wessel.x, wessel.y, wessel.z)
    fxGroup.current.visible = wessel.visible
  })
  return (
    <>
      <Character driver={wessel} look={WESSEL_LOOK} />
      <group ref={fxGroup}>
        <Hearts />
        <Steam />
      </group>
      <Flies count={7} radius={0.38} height={0.35} center={() => [wessel.x, 1.3, wessel.z]} test={() => wessel.visible && session.sim.stats.wesselClean <= VISUAL.wesselDirtyAtOrBelow} />
      <Flies count={10} radius={1.3} height={0.15} center={() => [4.6, 0.35, 5.6]} test={() => session.sim.stats.homeClean <= VISUAL.homeDirtyAtOrBelow} />
      <Flies count={6} radius={0.8} height={0.15} center={() => [1.3, 0.4, 5.6]} test={() => session.sim.stats.homeClean <= VISUAL.homeDirtyAtOrBelow} />
      <Notes />
      <FartCloud />
      <Sparkles />
      <Aroma />
      <Zzz />
      <Bubbles />
    </>
  )
}

export function GirlfriendActor() {
  return <Character driver={girlfriend} look={GIRLFRIEND_LOOK} />
}

export const MUSCLE_VISUAL_MAX = STATS.muscleVisualMax
