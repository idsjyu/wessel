/**
 * The 3D canvas: lights, apartment, furniture, actors, camera and the per-frame simulation
 * driver. Also registers the snapshot capture used for the month-end recap.
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { SNAPSHOTS } from '../sim/config'
import { registerCapture, tick } from '../store/brain'
import { useGame } from '../store/gameStore'
import { Apartment } from './Apartment'
import { CameraRig } from './CameraRig'
import { GirlfriendActor, WesselActor } from './Effects'
import { Furniture } from './Furniture'

function SimDriver() {
  useFrame((_, dt) => tick(dt), -1)
  return null
}

function Capture() {
  const { gl, camera, size } = useThree()
  useEffect(() => {
    const out = document.createElement('canvas')
    out.width = SNAPSHOTS.width
    out.height = SNAPSHOTS.height
    const ctx = out.getContext('2d')!
    registerCapture((x, z) => {
      try {
        const src = gl.domElement
        const p = new THREE.Vector3(x, 1.0, z).project(camera)
        const sx = (p.x * 0.5 + 0.5) * src.width
        const sy = (-p.y * 0.5 + 0.5) * src.height
        const ratio = src.width / size.width
        // A crop around Wessel ~4 m wide in world space, clamped to the canvas.
        const zoom = (camera as THREE.OrthographicCamera).zoom
        let w = Math.min(src.width, Math.max(320 * ratio, 4.2 * zoom * ratio))
        let h = w * (SNAPSHOTS.height / SNAPSHOTS.width)
        if (h > src.height) { h = src.height; w = h * (SNAPSHOTS.width / SNAPSHOTS.height) }
        const x0 = Math.min(Math.max(0, sx - w / 2), src.width - w)
        const y0 = Math.min(Math.max(0, sy - h * 0.55), src.height - h)
        ctx.fillStyle = '#f6eedc'
        ctx.fillRect(0, 0, out.width, out.height)
        ctx.drawImage(src, x0, y0, w, h, 0, 0, out.width, out.height)
        return out.toDataURL('image/jpeg', SNAPSHOTS.jpegQuality)
      } catch { return null }
    })
    return () => registerCapture(null)
  }, [gl, camera, size])
  return null
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff6e6', '#d9c7a8', 1.25]} />
      <directionalLight
        position={[9, 16, 12]} intensity={1.9} color="#fff1db" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9}
        shadow-camera-near={1} shadow-camera-far={50}
      />
      <ambientLight intensity={0.35} />
    </>
  )
}

function DirLightTarget() {
  const { scene } = useThree()
  useEffect(() => {
    scene.traverse(o => {
      if ((o as THREE.DirectionalLight).isDirectionalLight) {
        const l = o as THREE.DirectionalLight
        l.target.position.set(3.5, 0, 6.3)
        scene.add(l.target)
      }
    })
  }, [scene])
  return null
}

export function Scene() {
  const zoomToggle = () => {
    const st = useGame.getState()
    if (st.screen !== 'playing') return
    st.set({ zoomRoom: st.zoomRoom ? null : 'living' })
  }
  return (
    <Canvas
      orthographic
      shadows
      dpr={[1, 2]}
      gl={{ preserveDrawingBuffer: true, antialias: true, toneMapping: THREE.NoToneMapping }}
      camera={{ position: [20, 20, 30], zoom: 50, near: 0.1, far: 200 }}
      onDoubleClick={zoomToggle}
      onPointerMissed={() => { const st = useGame.getState(); if (st.menu) st.set({ menu: null }) }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <color attach="background" args={['#f3e8d2']} />
      <Lights />
      <DirLightTarget />
      <Apartment />
      <Furniture />
      <WesselActor />
      <GirlfriendActor />
      <CameraRig />
      <SimDriver />
      <Capture />
    </Canvas>
  )
}
