/**
 * Mutable per-frame presentation state shared between the behaviour controller and the 3D scene.
 * Kept outside React/Zustand on purpose: it changes every frame and must not trigger renders.
 */
import { makeDriver } from '../world/Character'
import { OBJECTS } from '../world/layout'

export const wessel = makeDriver(OBJECTS.bed.spot[0], OBJECTS.bed.spot[1], -Math.PI / 2)
wessel.pose = 'sleep'
export const girlfriend = makeDriver(3.0, 12.2, Math.PI)
girlfriend.visible = false

export const fx = {
  doorOpen: 0,
  doorTarget: 0,
  vacuumOn: false,
  vacuumT: 0,
  laundryHung: 1,
  showerOn: false,
  bathOn: false,
  screenOn: false,
  pianoOn: false,
  stoveOn: false,
  tableLaptop: false,
  musicNotes: false,
  aroma: null as null | { t: number; to: [number, number] },
  fartT: -1,
  sparkleT: -1,
  phoneBuzzT: -1,
  /** Seconds remaining for a floating "+/-" bubble above Wessel; drawn by Effects. */
  speech: null as null | { text: string; t: number },
  thought: null as null | { icon: string; t: number },
  stampT: -1,
}
