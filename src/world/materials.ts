/**
 * Picture-book material system: every surface is a toon material multiplied by a procedurally
 * painted "crayon" texture, and most meshes get an inverted-hull ink outline (Drei <Outlines>).
 * All textures are drawn at runtime on canvases — no external image assets.
 */
import * as THREE from 'three'

export const INK = '#2a2420'
export const PALETTE = {
  cream: '#f6eedc',
  paper: '#fbf5e8',
  ink: INK,
  orange: '#e8893a',
  cobalt: '#2f57b8',
  coral: '#ee7b67',
  charcoal: '#55585e',
  hoodie: '#5b5e64',
  khaki: '#b19a5e',
  skin: '#f1c7a4',
  beard: '#c9a26a',
  wood: '#d9a86c',
  woodDark: '#a87445',
  sage: '#9fbf9a',
  mint: '#bfdcc9',
  white: '#fbf8f1',
  shoe: '#4c3b2c',
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')!] as const
}

function toTexture(c: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Short diagonal crayon strokes over near-white; multiplies with material colours. */
function strokes(ctx: CanvasRenderingContext2D, size: number, r: () => number, count: number, alpha: number, dark: string, light: string) {
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = r() * size, y = r() * size
    const len = 6 + r() * 22
    const a = -0.9 + (r() - 0.5) * 0.5
    ctx.strokeStyle = r() < 0.62 ? dark : light
    ctx.globalAlpha = alpha * (0.4 + r() * 0.6)
    ctx.lineWidth = 0.8 + r() * 1.8
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

let crayonCache: THREE.CanvasTexture | null = null
export function crayonTexture(): THREE.CanvasTexture {
  if (crayonCache) return crayonCache
  const size = 256
  const [c, ctx] = canvas(size)
  ctx.fillStyle = '#f4f1ea'
  ctx.fillRect(0, 0, size, size)
  const r = rng(7)
  strokes(ctx, size, r, 900, 0.22, '#b9b2a4', '#ffffff')
  // paper speckle
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(120,110,95,0.10)' : 'rgba(255,255,255,0.35)'
    ctx.fillRect(r() * size, r() * size, 1.2, 1.2)
  }
  crayonCache = toTexture(c, 1)
  return crayonCache
}

function wobblyLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, r: () => number, wob = 1.4) {
  const steps = 12
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    ctx.lineTo(x0 + (x1 - x0) * t + (r() - 0.5) * wob, y0 + (y1 - y0) * t + (r() - 0.5) * wob)
  }
  ctx.stroke()
}

const floorCache = new Map<string, THREE.CanvasTexture>()
/** Floors are painted in full colour (material colour stays white). */
export function floorTexture(kind: 'wood' | 'tile' | 'plain' | 'deck' | 'stair'): THREE.CanvasTexture {
  const hit = floorCache.get(kind)
  if (hit) return hit
  const size = 512
  const [c, ctx] = canvas(size)
  const r = rng(kind.length * 31 + 5)
  if (kind === 'wood') {
    ctx.fillStyle = '#e9c48f'
    ctx.fillRect(0, 0, size, size)
    strokes(ctx, size, r, 1600, 0.25, '#c99a5e', '#f7dcb0')
    ctx.strokeStyle = 'rgba(110,70,35,0.55)'
    ctx.lineWidth = 2
    const plank = size / 6
    for (let i = 0; i <= 6; i++) wobblyLine(ctx, 0, i * plank, size, i * plank, r)
    for (let i = 0; i < 6; i++) {
      const off = r() * size
      wobblyLine(ctx, off, i * plank, off + (r() - 0.5) * 3, (i + 1) * plank, r)
    }
    ctx.strokeStyle = 'rgba(150,100,55,0.25)'
    ctx.lineWidth = 1
    for (let i = 0; i < 40; i++) { const y = r() * size; const x = r() * size; wobblyLine(ctx, x, y, x + 40 + r() * 60, y + (r() - 0.5) * 4, r, 1) }
  } else if (kind === 'tile') {
    ctx.fillStyle = '#e4ecef'
    ctx.fillRect(0, 0, size, size)
    strokes(ctx, size, r, 1200, 0.2, '#b8c7d6', '#ffffff')
    ctx.strokeStyle = 'rgba(47,87,184,0.45)'
    ctx.lineWidth = 2
    const t = size / 8
    for (let i = 0; i <= 8; i++) { wobblyLine(ctx, 0, i * t, size, i * t, r); wobblyLine(ctx, i * t, 0, i * t, size, r) }
  } else if (kind === 'deck') {
    ctx.fillStyle = '#c9b9a0'
    ctx.fillRect(0, 0, size, size)
    strokes(ctx, size, r, 1400, 0.25, '#9f8d74', '#eadfcb')
    ctx.strokeStyle = 'rgba(80,65,50,0.5)'
    ctx.lineWidth = 2
    for (let i = 0; i <= 10; i++) wobblyLine(ctx, i * size / 10, 0, i * size / 10, size, r)
  } else if (kind === 'stair') {
    ctx.fillStyle = '#cfc8bd'
    ctx.fillRect(0, 0, size, size)
    strokes(ctx, size, r, 1400, 0.22, '#a39b8e', '#efe9df')
  } else {
    ctx.fillStyle = '#efe3cb'
    ctx.fillRect(0, 0, size, size)
    strokes(ctx, size, r, 1500, 0.22, '#cdb894', '#fff8ea')
  }
  const tex = toTexture(c, 1)
  floorCache.set(kind, tex)
  return tex
}

/** Grime overlay for a dirty floor (transparent canvas with crumbs and smears). */
let grimeCache: THREE.CanvasTexture | null = null
export function grimeTexture(): THREE.CanvasTexture {
  if (grimeCache) return grimeCache
  const size = 512
  const [c, ctx] = canvas(size)
  const r = rng(99)
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(${90 + r() * 40},${70 + r() * 30},${40 + r() * 20},${0.18 + r() * 0.25})`
    ctx.beginPath()
    ctx.ellipse(r() * size, r() * size, 6 + r() * 26, 4 + r() * 14, r() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(60,45,30,${0.3 + r() * 0.4})`
    ctx.fillRect(r() * size, r() * size, 2 + r() * 3, 2 + r() * 3)
  }
  ctx.strokeStyle = 'rgba(70,55,35,0.35)'
  ctx.lineWidth = 3
  for (let i = 0; i < 18; i++) { const x = r() * size, y = r() * size; wobblyLine(ctx, x, y, x + 30 + r() * 50, y + (r() - 0.5) * 30, r, 4) }
  grimeCache = toTexture(c, 1)
  return grimeCache
}

let toonCache: THREE.DataTexture | null = null
export function toonRamp(): THREE.DataTexture {
  if (toonCache) return toonCache
  const data = new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 245, 245, 245, 255, 255, 255, 255, 255])
  const t = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  toonCache = t
  return t
}

const matCache = new Map<string, THREE.MeshToonMaterial>()
/** Shared crayon toon material for a colour. */
export function ink(color: string, opts: { transparent?: boolean; opacity?: number; emissive?: string } = {}): THREE.MeshToonMaterial {
  const key = `${color}|${opts.transparent ? 1 : 0}|${opts.opacity ?? 1}|${opts.emissive ?? ''}`
  const hit = matCache.get(key)
  if (hit) return hit
  const m = new THREE.MeshToonMaterial({ color, map: crayonTexture(), gradientMap: toonRamp() })
  if (opts.transparent) { m.transparent = true; m.opacity = opts.opacity ?? 0.5; m.depthWrite = false }
  if (opts.emissive) m.emissive = new THREE.Color(opts.emissive)
  matCache.set(key, m)
  return m
}

/** A unique (non-shared) material, for things that animate their colour or opacity. */
export function inkUnique(color: string, transparent = false): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({ color, map: crayonTexture(), gradientMap: toonRamp(), transparent })
  return m
}

/** Label/sign texture with hand-lettered text. */
export function labelTexture(text: string, opts: { bg?: string; fg?: string; w?: number; h?: number; font?: number } = {}): THREE.CanvasTexture {
  const w = opts.w ?? 256, h = opts.h ?? 128
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = opts.bg ?? '#fbf5e8'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = opts.fg ?? INK
  ctx.font = `${opts.font ?? 44}px "Patrick Hand", "Comic Sans MS", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, w / 2, h / 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
