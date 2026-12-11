/**
 * Character renderers used by the Wessel world. The girlfriend remains a procedural,
 * jointed picture-book character, while Wessel uses the registered skinned FBX rig and
 * animation clips. Both are driven by the same mutable `CharDriver` contract.
 */
import { Outlines, useFBX } from '@react-three/drei'
import { useFrame, useLoader } from '@react-three/fiber'
import { Suspense, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { INK, PALETTE, ink, inkUnique } from './materials'
import { isPlayerRootMotionTrack, PLAYER_ANIMATION_ASSETS, PLAYER_IDLE_URL, PLAYER_MODEL_ASSET, PLAYER_MODEL_URL, PLAYER_TEXTURE_URLS, PLAYER_WALK_CYCLE_DISTANCE, PLAYER_WALK_URL, playerAnimationForPose } from './assets/playerModel'

export type PoseId =
  | 'stand' | 'walk' | 'sit' | 'sitType' | 'sitEat' | 'sitGame' | 'lounge' | 'sofaCall' | 'sleep'
  | 'bathe' | 'shower' | 'toiletSit' | 'piano' | 'guitar' | 'bass' | 'coffee' | 'roast' | 'supervise'
  | 'laundry' | 'refuse' | 'hesitate' | 'sniff' | 'fart' | 'windowLook' | 'phoneStand' | 'wave'
  | 'flex' | 'cheer' | 'talk' | 'cook' | 'washHair' | 'slump' | 'sitTalk' | 'stomachRub' | 'think'
  | 'hug' | 'pleased' | 'confused'

export type PropId = 'cup' | 'phone' | 'laptop' | 'guitar' | 'bass' | 'chips' | 'towel' | 'spatula' | null
export type Mood = 'neutral' | 'happy' | 'sad' | 'stressed' | 'grumpy' | 'surprised' | 'sleep' | 'blissful'

export interface CharDriver {
  x: number; z: number; y: number; yaw: number
  pose: PoseId; poseT: number; walkPhase: number
  prop: PropId
  visible: boolean
  talking: boolean
  look: { muscle: number; belly: number; dirt: number; red: number; mood: Mood }
}

export function makeDriver(x = 0, z = 0, yaw = 0): CharDriver {
  return { x, z, y: 0, yaw, pose: 'stand', poseT: 0, walkPhase: 0, prop: null, visible: true, talking: false,
    look: { muscle: 1, belly: 0, dirt: 0, red: 0, mood: 'neutral' } }
}

// ---------------------------------------------------------------------------------------------
// Pose targets
// ---------------------------------------------------------------------------------------------
export interface J {
  rootY: number; pitch: number; spine: number; spineRoll: number; neck: number; headYaw: number; headRoll: number
  sLx: number; sLz: number; sRx: number; sRz: number; eL: number; eR: number
  hLx: number; hLz: number; hRx: number; hRz: number; kL: number; kR: number
}
const ZERO: J = { rootY: 0, pitch: 0, spine: 0, spineRoll: 0, neck: 0, headYaw: 0, headRoll: 0, sLx: 0, sLz: 0.08, sRx: 0, sRz: -0.08, eL: -0.12, eR: -0.12, hLx: 0, hLz: 0, hRx: 0, hRz: 0, kL: 0, kR: 0 }

function sit(j: J, seat = 0.48) {
  j.rootY = seat + 0.05 - 0.92
  j.hLx = j.hRx = -1.5
  j.kL = j.kR = 1.5
  j.sLx = j.sRx = -0.5
  j.eL = j.eR = -0.6
}
function armsCrossed(j: J) {
  j.sLx = j.sRx = -0.75; j.sLz = -0.35; j.sRz = 0.35; j.eL = j.eR = -2.1
}

export function poseTargets(pose: PoseId, t: number, phase: number): J {
  const j: J = { ...ZERO }
  const s = Math.sin
  j.spine = 0.02 + s(t * 1.6) * 0.012
  switch (pose) {
    case 'walk': {
      const w = s(phase)
      j.hLx = -0.55 * w; j.hRx = 0.55 * w
      j.kL = 0.12 + 0.55 * Math.max(0, s(phase - 1.2))
      j.kR = 0.12 + 0.55 * Math.max(0, -s(phase - 1.2))
      j.sLx = 0.45 * w; j.sRx = -0.45 * w
      j.eL = j.eR = -0.35
      j.rootY = Math.abs(Math.cos(phase)) * 0.035 - 0.015
      j.spine = 0.06
      j.headRoll = s(phase) * 0.04
      break
    }
    case 'sit': sit(j); break
    case 'sitType': sit(j); j.sLx = j.sRx = -0.95; j.eL = -0.7 + s(t * 15) * 0.07; j.eR = -0.7 + s(t * 15 + 2) * 0.07; j.neck = 0.18; break
    case 'sitGame': sit(j); j.sLx = j.sRx = -1.0; j.eL = -0.65 + s(t * 22) * 0.06; j.eR = -0.65 + s(t * 19 + 1) * 0.08; j.neck = 0.05 + s(t * 3) * 0.05; j.spine = 0.18; break
    case 'sitEat': {
      sit(j)
      const c = (s(t * 3.2) + 1) / 2
      j.sLx = -0.85; j.eL = -0.55
      j.sRx = -0.55 - 0.95 * c; j.eR = -0.6 - 1.45 * c
      j.neck = 0.15 - 0.12 * c
      break
    }
    case 'sitTalk': sit(j); j.sRx = -0.8 + s(t * 3) * 0.25; j.eR = -1.0 + s(t * 4.4) * 0.3; j.headRoll = s(t * 1.7) * 0.08; break
    case 'think': sit(j); j.sRx = -1.25; j.eR = -2.25; j.sLx = -0.55; j.eL = -1.4; j.neck = 0.08; j.headRoll = 0.12 + s(t * 0.8) * 0.05; j.spine = 0.25; break
    case 'lounge': {
      j.rootY = 0.46 - 0.92
      j.spine = -0.62; j.hLx = j.hRx = -1.15; j.kL = 0.9; j.kR = 1.1; j.hLz = 0.1; j.hRz = -0.12
      j.sRx = -1.25; j.eR = -1.35 + s(t * 1.3) * 0.05; j.sLx = -0.3; j.sLz = 0.35; j.eL = -0.4
      j.neck = 0.45
      break
    }
    case 'slump': j.rootY = 0.42 - 0.92; j.spine = -0.85; j.hLx = j.hRx = -1.0; j.kL = j.kR = 0.6; j.sLz = 0.55; j.sRz = -0.55; j.neck = 0.5; j.headRoll = 0.25; break
    case 'sofaCall': sit(j, 0.46); j.spine = -0.12; j.sLx = j.sRx = -0.75; j.eL = j.eR = -0.95; j.headRoll = s(t * 1.4) * 0.06; if (t % 4 < 1) { j.sRx = -2.4; j.sRz = -0.3 + s(t * 10) * 0.25; j.eR = -0.5 } break
    case 'sleep': j.pitch = -Math.PI / 2; j.rootY = 0.7 - 0.92; j.spine = s(t * 1.2) * 0.02; j.sLz = 0.12; j.sRz = -0.12; break
    case 'bathe': j.pitch = -1.05; j.rootY = 0.3 - 0.92; j.hLx = j.hRx = -0.55; j.kL = j.kR = 0.45; j.sLz = 0.75; j.sRz = -0.75; j.eL = j.eR = -0.3; j.headRoll = s(t * 0.9) * 0.1; break
    case 'shower': {
      j.sLx = j.sRx = -2.6; j.sLz = 0.35; j.sRz = -0.35
      j.eL = -1.25 + s(t * 9) * 0.25; j.eR = -1.25 + s(t * 9 + 1.6) * 0.25
      j.headRoll = s(t * 4) * 0.08
      break
    }
    case 'toiletSit': sit(j, 0.43); j.spine = 0.38; j.sLx = j.sRx = -0.95; j.eL = -1.5; j.eR = -1.7; j.neck = 0.32; break
    case 'piano': sit(j, 0.5); j.hLx = j.hRx = -1.35; j.kL = j.kR = 1.35; j.sLx = -1.25 + s(t * 7) * 0.08; j.sRx = -1.25 + s(t * 7 + 1.5) * 0.08; j.eL = j.eR = -0.35; j.headRoll = s(t * 2) * 0.12; j.spine = 0.1; break
    case 'guitar': sit(j, 0.56); j.hLx = j.hRx = -1.3; j.kL = j.kR = 1.3; j.sLx = -0.95; j.sLz = 0.55; j.eL = -1.25; j.sRx = -0.5 + s(t * 9) * 0.12; j.eR = -1.3; j.neck = 0.28; j.headYaw = 0.35; break
    case 'bass': sit(j, 0.56); j.hLx = j.hRx = -1.3; j.kL = j.kR = 1.3; j.sLx = -0.9; j.sLz = 0.6; j.eL = -1.15; j.sRx = -0.45 + s(t * 5) * 0.1; j.eR = -1.25; j.neck = 0.2 + Math.abs(s(t * 4)) * 0.16; j.headYaw = 0.25; break
    case 'coffee': {
      if (t < 1.3) { j.sRx = -1.0; j.eR = -0.8; j.sLx = -0.9; j.eL = -0.6 + s(t * 14) * 0.1; j.neck = 0.3 }
      else { const c = (s((t - 1.3) * 2.6 - 1.5) + 1) / 2; j.sRx = -1.0 - 0.55 * c; j.eR = -1.75; j.neck = -0.12 * c; j.sLz = 0.15 }
      break
    }
    case 'roast': j.sLx = -0.9; j.eL = -0.6; j.sRx = -0.9 + s(t * 5) * 0.22; j.sRz = -0.1 + Math.cos(t * 5) * 0.15; j.eR = -0.7; j.neck = 0.35; break
    case 'supervise': armsCrossed(j); j.headYaw = s(t * 1.2) * 0.6; j.kR = s(t * 8) > 0 ? 0.18 : 0; break
    case 'laundry': { const c = (s(t * 2.5) + 1) / 2; j.sRx = -1.3 - 1.2 * c; j.eR = -0.4; j.sLx = -1.0 - 0.8 * (1 - c); j.eL = -0.5; j.neck = -0.2; break }
    case 'refuse': armsCrossed(j); j.headYaw = t < 1.2 ? s(t * 10) * 0.5 : 0.35; j.spine = -0.05; break
    case 'hesitate': j.sRx = -2.55; j.sRz = -0.55; j.eR = -2.1 + s(t * 12) * 0.15; j.headRoll = 0.22; j.sLz = 0.12; break
    case 'confused': j.sLx = j.sRx = -0.7; j.sLz = 0.6; j.sRz = -0.6; j.eL = j.eR = -1.2; j.headRoll = 0.25; break
    case 'sniff': j.spine = 0.18; j.neck = -0.4; j.rootY = 0.02 + Math.abs(s(t * 3)) * 0.02; j.headYaw = s(t * 2.4) * 0.25; break
    case 'fart': j.spine = 0.42; j.hLx = j.hRx = -0.3; j.kL = j.kR = 0.35; j.rootY = -0.05; j.sLz = 0.7; j.sRz = -0.7; j.eL = j.eR = -1.4; j.neck = -0.25; break
    case 'windowLook': j.sLx = j.sRx = 0.4; j.eL = j.eR = -0.45; j.headYaw = s(t * 0.6) * 0.25; break
    case 'phoneStand': j.sRx = -1.1; j.eR = -1.4; j.neck = 0.35; break
    case 'wave': j.sRx = -2.6; j.sRz = -0.3 + s(t * 8) * 0.3; j.eR = -0.4; break
    case 'flex': j.sLz = 1.45; j.sRz = -1.45; j.eL = j.eR = -1.7; j.sLx = j.sRx = -0.2; j.spine = -0.08; j.rootY = Math.abs(s(t * 2)) * 0.02; break
    case 'cheer': j.rootY = Math.abs(s(t * 6)) * 0.22; j.sLx = j.sRx = -2.8; j.sLz = 0.35; j.sRz = -0.35; j.kL = j.kR = Math.abs(s(t * 6)) * 0.4; break
    case 'talk': j.sRx = -0.7 + s(t * 3) * 0.25; j.eR = -1.0 + s(t * 4.4) * 0.3; j.sLx = -0.45; j.eL = -0.8; j.headRoll = s(t * 1.7) * 0.08; break
    case 'cook': j.sLx = -0.9; j.eL = -0.6; j.sRx = -0.95 + s(t * 4) * 0.15; j.sRz = -0.1 + Math.cos(t * 4) * 0.15; j.eR = -0.8; j.neck = 0.35; break
    case 'washHair': j.spine = 0.85; j.neck = 0.2; j.sLx = j.sRx = -2.1; j.sLz = 0.4; j.sRz = -0.4; j.eL = -1.5 + s(t * 8) * 0.2; j.eR = -1.5 + s(t * 8 + 2) * 0.2; break
    case 'stomachRub': j.sLx = j.sRx = -0.55; j.sLz = -0.15; j.sRz = 0.15; j.eL = -1.3 + s(t * 3) * 0.15; j.eR = -1.3 - s(t * 3) * 0.15; j.spine = -0.12; break
    case 'hug': j.sLx = j.sRx = -1.4; j.sLz = -0.45; j.sRz = 0.45; j.eL = j.eR = -0.9; break
    case 'pleased': j.sLz = 0.25; j.sRz = -0.25; j.headRoll = 0.1; j.rootY = Math.abs(s(t * 5)) * 0.03; break
    default: break
  }
  return j
}

// ---------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------
interface MeshProps { position?: [number, number, number]; rotation?: [number, number, number]; scale?: number | [number, number, number] }
function P({ color, outline = true, thick = 0.014, mat, children, ...rest }: MeshProps & { color?: string; outline?: boolean; thick?: number; mat?: THREE.Material; children: ReactNode }) {
  return (
    <mesh castShadow material={mat ?? ink(color ?? '#ffffff')} {...rest}>
      {children}
      {outline && <Outlines thickness={thick} color={INK} />}
    </mesh>
  )
}

const seg = { cap: 6, rad: 10 }

export interface CharacterLook {
  skin: string; top: string; shirt: string; legs: string; shoes: string; iris: string
  beard?: string; hair?: string; height: number
}
export const WESSEL_LOOK: CharacterLook = { skin: PALETTE.skin, top: PALETTE.hoodie, shirt: PALETTE.white, legs: PALETTE.khaki, shoes: PALETTE.shoe, iris: '#2f6fd6', beard: PALETTE.beard, height: 1 }
export const GIRLFRIEND_LOOK: CharacterLook = { skin: '#f4d2b4', top: PALETTE.orange, shirt: '#fbf3e2', legs: PALETTE.cobalt, shoes: '#ede4d3', iris: '#3b2618', hair: '#2a1d17', height: 0.9 }

// ---------------------------------------------------------------------------------------------
// Character
// ---------------------------------------------------------------------------------------------
function ProceduralCharacter({ driver, look, children }: { driver: CharDriver; look: CharacterLook; children?: ReactNode }) {
  const root = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  const spine = useRef<THREE.Group>(null!)
  const torso = useRef<THREE.Group>(null!)
  const neck = useRef<THREE.Group>(null!)
  const head = useRef<THREE.Group>(null!)
  const sL = useRef<THREE.Group>(null!), sR = useRef<THREE.Group>(null!)
  const eL = useRef<THREE.Group>(null!), eR = useRef<THREE.Group>(null!)
  const hL = useRef<THREE.Group>(null!), hR = useRef<THREE.Group>(null!)
  const kL = useRef<THREE.Group>(null!), kR = useRef<THREE.Group>(null!)
  const armL = useRef<THREE.Group>(null!), armR = useRef<THREE.Group>(null!)
  const eyes = useRef<THREE.Group>(null!)
  const belly = useRef<THREE.Mesh>(null!)
  const smile = useRef<THREE.Mesh>(null!)
  const frown = useRef<THREE.Mesh>(null!)
  const openMouth = useRef<THREE.Mesh>(null!)
  const browL = useRef<THREE.Mesh>(null!), browR = useRef<THREE.Mesh>(null!)
  const dirt = useRef<THREE.Group>(null!)
  const props = useRef<Record<string, THREE.Object3D | null>>({})
  const cur = useRef<J>({ ...ZERO })
  const blink = useRef({ next: 2, t: 0 })
  const skinMat = useMemo(() => inkUnique(look.skin), [look.skin])
  const skinColor = useMemo(() => new THREE.Color(look.skin), [look.skin])
  const redColor = useMemo(() => new THREE.Color('#ef6a55'), [])
  const isWessel = !!look.beard

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const d = driver
    root.current.visible = d.visible
    if (!d.visible) return
    root.current.position.set(d.x, d.y, d.z)
    // shortest-angle yaw smoothing
    const ry = root.current.rotation.y
    let diff = d.yaw - ry
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    root.current.rotation.y = ry + diff * Math.min(1, dt * 10)

    const tgt = poseTargets(d.pose, d.poseT, d.walkPhase)
    const c = cur.current
    const k = 1 - Math.exp(-dt * (d.pose === 'walk' ? 18 : 9))
    for (const key of Object.keys(tgt) as (keyof J)[]) c[key] += (tgt[key] - c[key]) * k

    body.current.position.y = 0.92 + c.rootY
    body.current.rotation.x = c.pitch
    spine.current.rotation.set(c.spine, 0, c.spineRoll)
    neck.current.rotation.set(c.neck, c.headYaw, c.headRoll)
    sL.current.rotation.set(c.sLx, 0, c.sLz)
    sR.current.rotation.set(c.sRx, 0, c.sRz)
    eL.current.rotation.x = c.eL
    eR.current.rotation.x = c.eR
    hL.current.rotation.set(c.hLx, 0, c.hLz)
    hR.current.rotation.set(c.hRx, 0, c.hRz)
    kL.current.rotation.x = c.kL
    kR.current.rotation.x = c.kR

    // Muscle: broader torso and thicker arms; belly from fullness.
    const m = d.look.muscle
    torso.current.scale.set(m, 1 + (m - 1) * 0.25, 0.9 + (m - 1) * 0.6)
    sL.current.position.x = 0.215 * (0.8 + m * 0.2)
    sR.current.position.x = -0.215 * (0.8 + m * 0.2)
    armL.current.scale.set(m, 1, m)
    armR.current.scale.set(m, 1, m)
    const b = d.look.belly
    belly.current.visible = b > 0.02
    belly.current.scale.set(1 + b * 0.5, 1 + b * 0.3, 0.4 + b * 1.1)

    // Face
    skinMat.color.copy(skinColor).lerp(redColor, d.look.red * 0.7)
    const mood: Mood = d.pose === 'sleep' ? 'sleep' : d.look.mood
    const bl = blink.current
    bl.t += dt
    let eyeOpen = 1
    if (bl.t > bl.next) { eyeOpen = 0.1; if (bl.t > bl.next + 0.12) { bl.t = 0; bl.next = 1.8 + Math.random() * 3 } }
    if (mood === 'sleep' || mood === 'blissful') eyeOpen = 0.08
    eyes.current.scale.y += (eyeOpen - eyes.current.scale.y) * Math.min(1, dt * 30)
    const talking = d.talking || d.pose === 'talk' || d.pose === 'sitTalk' || d.pose === 'sofaCall'
    const sing = d.pose === 'piano' || d.pose === 'shower' || d.pose === 'cheer'
    const happy = mood === 'happy' || mood === 'blissful'
    smile.current.visible = !talking && !sing && (happy || mood === 'neutral' || mood === 'sleep')
    smile.current.scale.set(happy ? 1.25 : 0.8, happy ? 1.2 : 0.55, 1)
    frown.current.visible = !talking && !sing && (mood === 'sad' || mood === 'stressed' || mood === 'grumpy')
    openMouth.current.visible = talking || sing || mood === 'surprised'
    const chew = d.pose === 'sitEat' ? Math.abs(Math.sin(d.poseT * 9)) : 0
    const mouthOpen = talking ? 0.4 + Math.abs(Math.sin(d.poseT * 11)) * 0.8 : sing ? 0.9 + Math.sin(d.poseT * 3) * 0.2 : 0.9
    openMouth.current.scale.set(1, mouthOpen + chew, 1)
    const browTilt = mood === 'sad' ? 0.35 : mood === 'stressed' || mood === 'grumpy' ? -0.35 : mood === 'surprised' ? 0 : 0.08
    browL.current.rotation.z = browTilt
    browR.current.rotation.z = -browTilt
    const browY = mood === 'surprised' ? 0.1 : 0.078
    browL.current.position.y = browY
    browR.current.position.y = browY

    // Dirt smudges
    const dirtLevel = d.look.dirt
    dirt.current.visible = dirtLevel > 0.05
    dirt.current.children.forEach((ch, i) => { ch.visible = i / dirt.current.children.length < dirtLevel })

    // Props
    for (const [id, obj] of Object.entries(props.current)) if (obj) obj.visible = d.prop === id
  })

  const L = look
  const reg = (id: string) => (o: THREE.Object3D | null) => { props.current[id] = o }

  return (
    <group ref={root} scale={L.height}>
      <group ref={body}>
        {/* Legs */}
        {([1, -1] as const).map(side => (
          <group key={side} ref={side === 1 ? hL : hR} position={[0.09 * side, 0, 0]}>
            <P color={L.legs} position={[0, -0.2, 0]}><capsuleGeometry args={[0.072, 0.3, seg.cap, seg.rad]} /></P>
            <group ref={side === 1 ? kL : kR} position={[0, -0.42, 0]}>
              <P color={L.legs} position={[0, -0.2, 0]}><capsuleGeometry args={[0.064, 0.3, seg.cap, seg.rad]} /></P>
              <P color={L.shoes} position={[0, -0.45, 0.045]}><boxGeometry args={[0.11, 0.075, 0.23]} /></P>
            </group>
          </group>
        ))}
        {/* Hips block in trouser colour */}
        <P color={L.legs} position={[0, 0.02, 0]} scale={[1, 0.6, 0.8]}><sphereGeometry args={[0.15, 14, 10]} /></P>
        <group ref={spine}>
          <group ref={torso}>
            <P color={L.top} position={[0, 0.27, 0]} scale={[1.22, 1, 0.78]}><capsuleGeometry args={[0.15, 0.3, 8, 14]} /></P>
            {/* Open hoodie showing the white T-shirt */}
            <P color={L.shirt} position={[0, 0.3, 0.112]} outline={false}><boxGeometry args={[0.11, 0.44, 0.02]} /></P>
            <P color={INK} position={[0.058, 0.28, 0.115]} outline={false}><boxGeometry args={[0.008, 0.44, 0.02]} /></P>
            <P color={INK} position={[-0.058, 0.28, 0.115]} outline={false}><boxGeometry args={[0.008, 0.44, 0.02]} /></P>
            {isWessel && (
              <>
                <P color="#3b3d42" position={[0.035, 0.42, 0.125]} outline={false}><cylinderGeometry args={[0.006, 0.006, 0.14, 5]} /></P>
                <P color="#3b3d42" position={[-0.035, 0.42, 0.125]} outline={false}><cylinderGeometry args={[0.006, 0.006, 0.14, 5]} /></P>
                {/* Hood behind the neck */}
                <P color={L.top} position={[0, 0.5, -0.07]} rotation={[1.25, 0, 0]}><torusGeometry args={[0.1, 0.05, 8, 14]} /></P>
              </>
            )}
            <mesh ref={belly} castShadow material={ink(L.top)} position={[0, 0.16, 0.06]}>
              <sphereGeometry args={[0.15, 14, 10]} />
              <Outlines thickness={0.012} color={INK} />
            </mesh>
            {/* Dirt smudges */}
            <group ref={dirt}>
              {[[0.08, 0.35, 0.12], [-0.09, 0.2, 0.12], [0.02, 0.1, 0.12], [-0.1, 0.42, 0.1], [0.11, 0.15, 0.1], [0.05, -0.15, 0.08], [-0.06, -0.35, 0.07]].map((p, i) => (
                <mesh key={i} position={p as [number, number, number]} scale={[1, 0.7, 0.3]} material={ink('#6b4f33')}>
                  <sphereGeometry args={[0.03 + (i % 3) * 0.008, 8, 6]} />
                </mesh>
              ))}
            </group>
          </group>
          {/* Arms */}
          {([1, -1] as const).map(side => (
            <group key={side} ref={side === 1 ? sL : sR} position={[0.215 * side, 0.47, 0]}>
              <group ref={side === 1 ? armL : armR}>
                <P color={L.top} position={[0, -0.14, 0]}><capsuleGeometry args={[0.056, 0.2, seg.cap, seg.rad]} /></P>
              </group>
              <group ref={side === 1 ? eL : eR} position={[0, -0.29, 0]}>
                <P color={L.top} position={[0, -0.12, 0]}><capsuleGeometry args={[0.05, 0.18, seg.cap, seg.rad]} /></P>
                <P mat={skinMat} position={[0, -0.27, 0]}><sphereGeometry args={[0.05, 10, 8]} /></P>
                {side === -1 && (
                  <group position={[0, -0.3, 0.03]}>
                    <group ref={reg('cup')}>
                      <P color={PALETTE.white} position={[0, 0.02, 0.05]}><cylinderGeometry args={[0.04, 0.034, 0.09, 12]} /></P>
                      <P color={PALETTE.coral} position={[0, 0.03, 0.05]} outline={false}><cylinderGeometry args={[0.041, 0.041, 0.025, 12]} /></P>
                    </group>
                    <group ref={reg('phone')}>
                      <P color="#2c2f36" position={[0, 0.02, 0.05]} rotation={[-0.4, 0, 0]}><boxGeometry args={[0.07, 0.13, 0.012]} /></P>
                      <mesh position={[0, 0.02, 0.058]} rotation={[-0.4, 0, 0]} material={ink('#9fd0ff', { emissive: '#3a6aa8' })}><planeGeometry args={[0.058, 0.11]} /></mesh>
                    </group>
                    <group ref={reg('spatula')}>
                      <P color={PALETTE.woodDark} position={[0, 0.08, 0.05]}><boxGeometry args={[0.02, 0.22, 0.02]} /></P>
                    </group>
                  </group>
                )}
                {side === 1 && (
                  <group position={[0, -0.3, 0.03]} ref={reg('chips')}>
                    <P color={PALETTE.orange} position={[0, 0.03, 0.06]}><boxGeometry args={[0.12, 0.16, 0.05]} /></P>
                  </group>
                )}
              </group>
            </group>
          ))}
          {/* Instruments & laptop attached to the torso */}
          <group ref={reg('guitar')} position={[0.02, 0.12, 0.2]} rotation={[0.1, 0, 1.15]}>
            <P color={PALETTE.wood} scale={[1, 1, 0.35]} position={[0, -0.08, 0]}><sphereGeometry args={[0.17, 16, 12]} /></P>
            <P color={PALETTE.wood} scale={[1, 1, 0.35]} position={[0, 0.12, 0]}><sphereGeometry args={[0.13, 16, 12]} /></P>
            <mesh position={[0, -0.02, 0.065]} material={ink(INK)}><circleGeometry args={[0.045, 14]} /></mesh>
            <P color={PALETTE.woodDark} position={[0, 0.45, 0]}><boxGeometry args={[0.05, 0.5, 0.03]} /></P>
          </group>
          <group ref={reg('bass')} position={[0.02, 0.1, 0.2]} rotation={[0.1, 0, 1.2]}>
            <P color={PALETTE.coral} scale={[1, 1.15, 0.3]} position={[0, -0.05, 0]}><sphereGeometry args={[0.16, 16, 12]} /></P>
            <P color={PALETTE.white} position={[0, -0.05, 0.05]} outline={false} scale={[1, 1.2, 0.2]}><sphereGeometry args={[0.07, 10, 8]} /></P>
            <P color={PALETTE.woodDark} position={[0, 0.5, 0]}><boxGeometry args={[0.045, 0.72, 0.03]} /></P>
          </group>
          <group ref={reg('towel')} position={[0, 0.5, 0]}>
            <P color="#ffffff" position={[0, 0.0, 0.02]} rotation={[0, 0, 0]} scale={[1.6, 0.35, 1]}><torusGeometry args={[0.14, 0.045, 6, 14]} /></P>
          </group>
          {/* Neck + head */}
          <group ref={neck} position={[0, 0.54, 0]}>
            <P mat={skinMat} position={[0, 0.03, 0]}><cylinderGeometry args={[0.05, 0.055, 0.1, 10]} /></P>
            <group ref={head} position={[0, 0.2, 0.01]}>
              <P mat={skinMat} scale={[0.95, 1.08, 1]} thick={0.012}><sphereGeometry args={[0.165, 22, 18]} /></P>
              {/* ears */}
              <P mat={skinMat} position={[0.158, 0, -0.005]} scale={[0.45, 1, 0.8]}><sphereGeometry args={[0.038, 10, 8]} /></P>
              <P mat={skinMat} position={[-0.158, 0, -0.005]} scale={[0.45, 1, 0.8]}><sphereGeometry args={[0.038, 10, 8]} /></P>
              {/* eyes */}
              <group ref={eyes} position={[0, 0.02, 0]}>
                {[1, -1].map(side => (
                  <group key={side} position={[0.058 * side, 0, 0.138]}>
                    <P color="#ffffff" scale={[1, 1.12, 0.55]} thick={0.008}><sphereGeometry args={[isWessel ? 0.044 : 0.036, 14, 12]} /></P>
                    <mesh position={[0, -0.002, 0.021]} material={ink(L.iris)}><sphereGeometry args={[isWessel ? 0.026 : 0.024, 12, 10]} /></mesh>
                    <mesh position={[0, -0.002, 0.04]} material={ink('#141414')}><sphereGeometry args={[0.012, 8, 6]} /></mesh>
                    <mesh position={[0.008, 0.01, 0.048]} material={ink('#ffffff', { emissive: '#ffffff' })}><sphereGeometry args={[0.005, 6, 5]} /></mesh>
                  </group>
                ))}
              </group>
              <mesh ref={browL} position={[0.06, 0.078, 0.15]} material={ink(isWessel ? '#a07d4c' : '#2a1d17')}><boxGeometry args={[0.055, 0.012, 0.012]} /></mesh>
              <mesh ref={browR} position={[-0.06, 0.078, 0.15]} material={ink(isWessel ? '#a07d4c' : '#2a1d17')}><boxGeometry args={[0.055, 0.012, 0.012]} /></mesh>
              {/* nose */}
              <P mat={skinMat} position={[0, -0.025, 0.163]} scale={[0.75, 1, 1.05]} thick={0.008}><sphereGeometry args={[0.024, 10, 8]} /></P>
              {/* beard (Wessel) */}
              {L.beard && (
                <>
                  <P color={L.beard} scale={[0.985, 1.09, 1.03]} thick={0.01}>
                    <sphereGeometry args={[0.168, 22, 14, Math.PI / 2 - 1.35, 2.7, Math.PI * 0.56, Math.PI * 0.44]} />
                  </P>
                  <P color={L.beard} position={[0, -0.058, 0.158]} scale={[1.6, 0.5, 0.6]} outline={false}><sphereGeometry args={[0.03, 10, 6]} /></P>
                </>
              )}
              {/* hair (girlfriend) */}
              {L.hair && (
                <>
                  <P color={L.hair} scale={[1.0, 1.1, 1.04]}><sphereGeometry args={[0.172, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52]} /></P>
                  <P color={L.hair} position={[0, -0.12, -0.08]}><boxGeometry args={[0.32, 0.34, 0.12]} /></P>
                  <P color={L.hair} position={[0, 0.09, 0.12]} rotation={[0.5, 0, 0]} scale={[1, 0.35, 0.5]}><sphereGeometry args={[0.13, 14, 8]} /></P>
                  <mesh position={[0.085, -0.05, 0.14]} material={ink('#f19a8a')}><sphereGeometry args={[0.02, 8, 6]} /></mesh>
                  <mesh position={[-0.085, -0.05, 0.14]} material={ink('#f19a8a')}><sphereGeometry args={[0.02, 8, 6]} /></mesh>
                </>
              )}
              {/* mouths */}
              <mesh ref={smile} position={[0, -0.075, 0.158]} rotation={[0, 0, Math.PI]} material={ink(isWessel ? '#5b2d22' : '#d4574a')}>
                <torusGeometry args={[0.026, 0.007, 6, 14, Math.PI]} />
              </mesh>
              <mesh ref={frown} position={[0, -0.095, 0.157]} material={ink('#5b2d22')}>
                <torusGeometry args={[0.022, 0.007, 6, 14, Math.PI]} />
              </mesh>
              <mesh ref={openMouth} position={[0, -0.08, 0.152]} scale={[1, 1, 1]} material={ink('#7a2a22')}>
                <sphereGeometry args={[0.024, 10, 8]} />
              </mesh>
            </group>
          </group>
        </group>
        {/* Laptop on the lap */}
        <group ref={reg('laptop')} position={[0, 0.08, 0.3]}>
          <P color="#c9ccd2" position={[0, 0, 0]}><boxGeometry args={[0.3, 0.018, 0.2]} /></P>
          <group position={[0, 0.01, -0.09]} rotation={[-0.35, 0, 0]}>
            <P color="#c9ccd2" position={[0, 0.1, 0]}><boxGeometry args={[0.3, 0.2, 0.014]} /></P>
            <mesh position={[0, 0.1, 0.009]} material={ink('#ffd9c9', { emissive: '#a65a48' })}><planeGeometry args={[0.26, 0.16]} /></mesh>
          </group>
        </group>
      </group>
      {children}
    </group>
  )
}


function preparePlayerScene(scene: THREE.Group, materialTemplate?: THREE.Material): THREE.Object3D {
  const model = cloneSkeleton(scene)
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = true
    object.receiveShadow = true
    if (materialTemplate) {
      const textured = materialTemplate.clone()
      if (textured instanceof THREE.MeshStandardMaterial) {
        if (textured.map) textured.map.colorSpace = THREE.SRGBColorSpace
        textured.roughness = Math.max(0.68, textured.roughness)
        textured.metalness = Math.min(0.12, textured.metalness)
      }
      object.material = textured
      return
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    object.material = materials.map(material => {
      const copy = material.clone()
      const standard = copy as THREE.MeshStandardMaterial
      if (standard.map) standard.map.colorSpace = THREE.SRGBColorSpace
      if (typeof standard.roughness === 'number') standard.roughness = Math.max(0.68, standard.roughness)
      if (typeof standard.metalness === 'number') standard.metalness = Math.min(0.12, standard.metalness)
      return copy
    })
    if (Array.isArray(object.material) && object.material.length === 1) object.material = object.material[0]
  })
  return model
}

/** Keep world travel in CharDriver; the FBX hips track otherwise moves the model a second time. */
function makeInPlaceClip(source: THREE.AnimationClip | undefined): THREE.AnimationClip | undefined {
  if (!source) return undefined
  const clip = source.clone()
  clip.tracks = clip.tracks.filter(track => !isPlayerRootMotionTrack(track.name))
  return clip
}

function ImportedWesselProps({ driver }: { driver: CharDriver }) {
  const refs = useRef<Record<string, THREE.Object3D | null>>({})
  const reg = (id: string) => (object: THREE.Object3D | null) => { refs.current[id] = object }
  useFrame(() => {
    for (const [id, object] of Object.entries(refs.current)) if (object) object.visible = driver.prop === id
  })
  return (
    <group position={[0, 0.85, 0.28]}>
      <group ref={reg('cup')} position={[-0.12, -0.05, 0.08]}>
        <P color={PALETTE.white} position={[0, 0.02, 0]}><cylinderGeometry args={[0.045, 0.038, 0.1, 12]} /></P>
        <P color={PALETTE.coral} outline={false} position={[0, 0.045, 0]}><cylinderGeometry args={[0.046, 0.046, 0.02, 12]} /></P>
      </group>
      <group ref={reg('phone')} position={[0.1, -0.04, 0.08]} rotation={[-0.35, 0, 0]}>
        <P color="#2c2f36" position={[0, 0, 0]}><boxGeometry args={[0.07, 0.13, 0.012]} /></P>
        <mesh position={[0, 0, 0.008]} material={ink('#9fd0ff', { emissive: '#3a6aa8' })}><planeGeometry args={[0.056, 0.108]} /></mesh>
      </group>
      <group ref={reg('laptop')} position={[0, -0.12, 0.06]}>
        <P color="#c9ccd2" outline={false}><boxGeometry args={[0.3, 0.018, 0.2]} /></P>
        <P color="#c9ccd2" outline={false} position={[0, 0.1, -0.09]} rotation={[-0.35, 0, 0]}><boxGeometry args={[0.3, 0.2, 0.014]} /></P>
      </group>
      <group ref={reg('chips')} position={[0.12, -0.08, 0.05]}>
        <P color={PALETTE.orange} position={[0, 0.04, 0]}><boxGeometry args={[0.12, 0.16, 0.05]} /></P>
      </group>
      <group ref={reg('towel')} position={[0, 0.02, 0]}>
        <P color="#ffffff" scale={[1.6, 0.35, 1]}><torusGeometry args={[0.14, 0.045, 6, 14]} /></P>
      </group>
      <group ref={reg('spatula')} position={[-0.14, -0.04, 0.06]}>
        <P color={PALETTE.woodDark} outline={false} position={[0, 0.08, 0]}><boxGeometry args={[0.02, 0.22, 0.02]} /></P>
      </group>
      <group ref={reg('guitar')} position={[0.03, -0.04, 0.05]} rotation={[0.1, 0, 1.15]}>
        <P color={PALETTE.wood} scale={[1, 1, 0.35]} position={[0, -0.08, 0]}><sphereGeometry args={[0.17, 16, 12]} /></P>
        <P color={PALETTE.woodDark} position={[0, 0.36, 0]}><boxGeometry args={[0.05, 0.5, 0.03]} /></P>
      </group>
      <group ref={reg('bass')} position={[0.03, -0.04, 0.05]} rotation={[0.1, 0, 1.2]}>
        <P color={PALETTE.coral} scale={[1, 1.15, 0.3]} position={[0, -0.05, 0]}><sphereGeometry args={[0.16, 16, 12]} /></P>
        <P color={PALETTE.woodDark} position={[0, 0.4, 0]}><boxGeometry args={[0.045, 0.72, 0.03]} /></P>
      </group>
    </group>
  )
}

function ImportedWesselCharacter({ driver, children }: { driver: CharDriver; children?: ReactNode }) {
  const source = useFBX(PLAYER_MODEL_URL)
  const idleSource = useFBX(PLAYER_IDLE_URL)
  const walkSource = useFBX(PLAYER_WALK_URL)
  const [diffuse, normal, metalRough] = useLoader(THREE.TextureLoader, [PLAYER_TEXTURE_URLS.diffuse, PLAYER_TEXTURE_URLS.normal, PLAYER_TEXTURE_URLS.metalRough])
  const root = useRef<THREE.Group>(null!)
  const mixer = useRef<THREE.AnimationMixer | null>(null)
  const activeAnimation = useRef<'idle' | 'walk' | null>(null)
  const materialTemplate = useMemo(() => {
    diffuse.colorSpace = THREE.SRGBColorSpace
    normal.colorSpace = THREE.NoColorSpace
    metalRough.colorSpace = THREE.NoColorSpace
    return new THREE.MeshStandardMaterial({ map: diffuse, normalMap: normal, roughnessMap: metalRough, metalnessMap: metalRough, roughness: 0.78, metalness: 0.08 })
  }, [diffuse, normal, metalRough])
  const imported = useMemo(() => preparePlayerScene(source, materialTemplate), [source, materialTemplate])
  const animations = useMemo(() => ({
    idle: makeInPlaceClip(idleSource.animations.find(clip => clip.name === PLAYER_ANIMATION_ASSETS.idle.clip) ?? idleSource.animations[0]),
    walk: makeInPlaceClip(walkSource.animations.find(clip => clip.name === PLAYER_ANIMATION_ASSETS.walk.clip) ?? walkSource.animations[0]),
  }), [idleSource.animations, walkSource.animations])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    root.current.visible = driver.visible
    if (!driver.visible) { mixer.current?.stopAllAction(); return }
    root.current.position.set(driver.x, driver.y, driver.z)
    const ry = root.current.rotation.y
    let diff = driver.yaw - ry
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    root.current.rotation.y = ry + diff * Math.min(1, dt * 10)

    const animation = playerAnimationForPose(driver.pose)
    if (!mixer.current) mixer.current = new THREE.AnimationMixer(imported)
    if (activeAnimation.current !== animation) {
      const clip = animations[animation]
      if (clip) {
        const next = mixer.current.clipAction(clip)
        next.reset().setLoop(THREE.LoopRepeat, Infinity)
        next.timeScale = animation === 'walk' ? 2.4 / PLAYER_WALK_CYCLE_DISTANCE : 1
        next.fadeIn(0.18).play()
        const previous = activeAnimation.current ? animations[activeAnimation.current] : undefined
        if (previous) mixer.current.existingAction(previous)?.fadeOut(0.18)
        activeAnimation.current = animation
      }
    }
    mixer.current.update(dt)
  })

  return (
    <group ref={root} scale={1}>
      <group position={[0, PLAYER_MODEL_ASSET.groundOffset + PLAYER_MODEL_ASSET.footOffset, 0]} rotation={[0, PLAYER_MODEL_ASSET.rotationY, 0]} scale={PLAYER_MODEL_ASSET.scale}>
        <primitive object={imported} />
      </group>
      <ImportedWesselProps driver={driver} />
      {children}
    </group>
  )
}

useFBX.preload(PLAYER_MODEL_URL)
useFBX.preload(PLAYER_IDLE_URL)
useFBX.preload(PLAYER_WALK_URL)

/** Wessel uses the supplied GLB; the girlfriend keeps the established procedural look. */
export function Character({ driver, look, children }: { driver: CharDriver; look: CharacterLook; children?: ReactNode }) {
  if (!look.beard) return <ProceduralCharacter driver={driver} look={look}>{children}</ProceduralCharacter>
  return (
    <Suspense fallback={<ProceduralCharacter driver={driver} look={look}>{children}</ProceduralCharacter>}>
      <ImportedWesselCharacter driver={driver}>{children}</ImportedWesselCharacter>
    </Suspense>
  )
}
