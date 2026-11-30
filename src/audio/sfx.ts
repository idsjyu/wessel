/**
 * Tiny WebAudio synth for sound effects and the original piano phrase. No audio files.
 * The piano phrase is an original melody written for this game.
 */
let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = false

function ac(): AudioContext | null {
  if (muted) return null
  try {
    if (!ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      ctx = new C()
      master = ctx.createGain()
      master.gain.value = 0.35
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch { return null }
}

export function setMuted(m: boolean) { muted = m; if (master) master.gain.value = m ? 0 : 0.35 }
export function unlockAudio() { ac() }

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, attack = 0.01) {
  const c = ac(); if (!c || !master) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  const t0 = c.currentTime + start
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur)
  o.connect(g).connect(master)
  o.start(t0)
  o.stop(t0 + dur + 0.05)
}

function noise(start: number, dur: number, vol = 0.2, freq = 800, q = 1) {
  const c = ac(); if (!c || !master) return
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
  const g = c.createGain()
  g.gain.value = vol
  src.connect(f).connect(g).connect(master)
  src.start(c.currentTime + start)
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

/** Original 8-bar piano phrase ("Canal Morning"), played softly. */
const PIANO_PHRASE: [number, number][] = [
  [67, 0.5], [72, 0.5], [74, 0.5], [76, 1], [74, 0.5], [72, 0.5], [69, 1],
  [71, 0.5], [72, 0.5], [74, 1], [67, 0.5], [64, 0.5], [65, 1], [67, 1.5],
]
export function playPiano() {
  let t = 0
  for (const [n, len] of PIANO_PHRASE) {
    tone(midi(n), t * 0.42, len * 0.42 + 0.5, 'triangle', 0.22, 0.005)
    tone(midi(n - 12), t * 0.42, len * 0.42 + 0.3, 'sine', 0.08, 0.005)
    t += len
  }
  for (const [i, n] of [48, 53, 55, 48].entries()) tone(midi(n), i * 1.68, 1.6, 'sine', 0.1)
}

export function playStrum(bass = false) {
  const chord = bass ? [40, 40, 47, 45, 43, 40] : [55, 59, 62, 67, 60, 64, 67, 72, 62, 66, 69, 74]
  if (bass) chord.forEach((n, i) => tone(midi(n), i * 0.36, 0.5, 'sawtooth', 0.12, 0.004))
  else for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++) tone(midi(chord[c * 4 + i]), c * 0.75 + i * 0.025, 1.1, 'triangle', 0.1, 0.003)
}

export const sfx = {
  click: () => tone(880, 0, 0.08, 'triangle', 0.12),
  open: () => { tone(660, 0, 0.1, 'triangle', 0.12); tone(990, 0.06, 0.12, 'triangle', 0.1) },
  plus: () => { tone(784, 0, 0.15, 'sine', 0.18); tone(1175, 0.08, 0.22, 'sine', 0.15) },
  minus: () => { tone(330, 0, 0.18, 'triangle', 0.15); tone(262, 0.1, 0.25, 'triangle', 0.13) },
  stamp: () => { noise(0, 0.12, 0.5, 300, 0.8); tone(523, 0.05, 0.3, 'triangle', 0.2); tone(784, 0.15, 0.4, 'triangle', 0.18) },
  door: () => { noise(0, 0.25, 0.25, 220, 0.7); tone(110, 0.15, 0.2, 'sine', 0.2) },
  phone: () => { for (let i = 0; i < 3; i++) { tone(1318, i * 0.22, 0.1, 'square', 0.06); tone(1568, i * 0.22 + 0.08, 0.1, 'square', 0.06) } },
  fart: () => {
    const c = ac(); if (!c || !master) return
    const o = c.createOscillator(); const g = c.createGain()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(95, c.currentTime)
    o.frequency.exponentialRampToValueAtTime(55, c.currentTime + 0.6)
    g.gain.setValueAtTime(0.18, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.7)
    o.connect(g).connect(master); o.start(); o.stop(c.currentTime + 0.75)
  },
  coffee: () => { noise(0, 1.0, 0.18, 1800, 0.6); noise(1.2, 0.8, 0.12, 3000, 2) },
  water: () => noise(0, 2.4, 0.12, 2500, 0.4),
  vacuum: () => { tone(180, 0, 2.5, 'sawtooth', 0.04, 0.3); noise(0, 2.5, 0.06, 900, 0.5) },
  refuse: () => { tone(220, 0, 0.15, 'square', 0.08); tone(196, 0.15, 0.25, 'square', 0.08) },
  hesitate: () => { tone(392, 0, 0.2, 'triangle', 0.1); tone(370, 0.25, 0.3, 'triangle', 0.1) },
  event: () => { tone(659, 0, 0.18, 'triangle', 0.14); tone(880, 0.12, 0.18, 'triangle', 0.14); tone(1319, 0.24, 0.3, 'triangle', 0.12) },
  sad: () => { tone(392, 0, 0.35, 'sine', 0.13); tone(311, 0.3, 0.5, 'sine', 0.13) },
  chime: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.6, 'sine', 0.13)),
  sizzle: () => noise(0, 1.6, 0.1, 4000, 0.5),
}
