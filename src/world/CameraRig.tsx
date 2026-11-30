/**
 * Fixed three-quarter orthographic camera (from the south-east, loggia upper left) with an
 * optional room zoom. When zoomed, the camera follows Wessel from room to room.
 */
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGame } from '../store/gameStore'
import { wessel } from '../store/runtime'
import { HOUSE, roomAt, roomBounds, type Rect, type RoomId } from './layout'

export const CAMERA = {
  /** Degrees east of south the camera looks from. */
  azimuthDeg: 25,
  elevationDeg: 52,
  distance: 30,
  overviewPadding: 0.92,
  roomPadding: 0.8,
  smoothing: 3.2,
}

const dirVec = new THREE.Vector3()
function cameraDir() {
  const az = THREE.MathUtils.degToRad(CAMERA.azimuthDeg)
  const el = THREE.MathUtils.degToRad(CAMERA.elevationDeg)
  return dirVec.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
}

/** Pixels-per-metre zoom that fits a rect (with some height) into the viewport. */
function fitZoom(cam: THREE.OrthographicCamera, rect: Rect, w: number, h: number, pad: number, height = 1.6) {
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0)
  const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const x of [rect[0], rect[2]]) for (const z of [rect[1], rect[3]]) for (const y of [0, height]) {
    const p = new THREE.Vector3(x, y, z)
    const px = p.dot(right), py = p.dot(up)
    minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py)
  }
  return Math.min((w * pad) / (maxX - minX), (h * pad) / (maxY - minY))
}

const HOUSE_RECT: Rect = [0, 0.1, HOUSE.width, HOUSE.depth]

export function CameraRig() {
  const { camera, size } = useThree()
  const cam = camera as THREE.OrthographicCamera
  const target = useMemo(() => new THREE.Vector3(HOUSE.center[0], 0, HOUSE.center[1]), [])
  const goal = useMemo(() => new THREE.Vector3(), [])
  const state = useMemo(() => ({ init: false }), [])

  useEffect(() => {
    const d = cameraDir()
    cam.position.copy(target).addScaledVector(d, CAMERA.distance)
    cam.lookAt(target)
    cam.near = 0.1; cam.far = 200
    cam.updateMatrixWorld()
  }, [cam, target])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const st = useGame.getState()
    let rect: Rect = HOUSE_RECT
    let pad = CAMERA.overviewPadding
    const panel = st.screen === 'playing' ? Math.min(300, size.width * 0.28) : 0
    let offsetPx = 0
    if (st.zoomRoom) {
      let room: RoomId = st.zoomRoom
      if (st.screen === 'playing') {
        // Follow Wessel to whatever room he is in.
        const here = wessel.visible ? roomAt(wessel.x, wessel.z) : null
        if (here && here !== 'outside') room = here
        if (here !== st.zoomRoom && here && here !== 'outside') useGame.setState({ zoomRoom: here })
      }
      rect = roomBounds(room)
      const grow = 0.6
      rect = [rect[0] - grow, rect[1] - grow, rect[2] + grow, rect[3] + grow]
      pad = CAMERA.roomPadding
    }
    if (st.screen === 'recap') offsetPx = size.width > 900 ? size.width * 0.19 : 0
    // Overview leaves room for the HUD panels on the left on wide screens.
    const usableW = size.width - (size.width > 900 ? panel : 0)
    const usableH = size.height - (size.width > 900 ? 40 : 230)
    const z = fitZoom(cam, rect, st.screen === 'recap' ? size.width * 0.5 : usableW, Math.max(200, usableH), pad)
    goal.set((rect[0] + rect[2]) / 2, 0.3, (rect[1] + rect[3]) / 2)
    // Shift so the scene centres in the usable area, not under the HUD.
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0)
    const shiftPx = size.width > 900 ? panel / 2 : 0
    goal.addScaledVector(right, -(shiftPx + offsetPx) / z)
    if (size.width <= 900) {
      const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1)
      goal.addScaledVector(up, -60 / z)
    }
    const k = state.init ? 1 - Math.exp(-dt * CAMERA.smoothing) : 1
    state.init = true
    target.lerp(goal, k)
    cam.zoom += (z - cam.zoom) * k
    cam.position.copy(target).addScaledVector(cameraDir(), CAMERA.distance)
    cam.lookAt(target)
    cam.updateProjectionMatrix()
  })
  return null
}
