/**
 * Ten illustrated ending compositions, drawn procedurally on a 2D canvas in a crayon /
 * picture-book style: the girlfriend opens the door and finds Wessel in a different state.
 */
import type { EndingId } from '../sim/config'

const INK = '#2a2420'
const C = {
  paper: '#fbf5e8', cream: '#f6eedc', orange: '#e8893a', cobalt: '#2f57b8', coral: '#ee7b67', skin: '#f1c7a4',
  beard: '#c9a26a', hoodie: '#5b5e64', khaki: '#b19a5e', white: '#fbf8f1', wood: '#d9a86c', woodDark: '#a87445',
  hair: '#2a1d17', gfSkin: '#f4d2b4', sage: '#9fbf9a', yellow: '#f2d35b', red: '#e5452f',
}

let seed = 1
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const jit = (n = 1.6) => (rnd() - 0.5) * n

type Ctx = CanvasRenderingContext2D

/** Fill a path with colour, crayon hatching and a slightly wobbly ink outline. */
function crayon(ctx: Ctx, path: (c: Ctx) => void, fill: string | null, opts: { line?: number; hatch?: number } = {}) {
  if (fill) {
    ctx.save()
    ctx.beginPath(); path(ctx); ctx.fillStyle = fill; ctx.fill()
    ctx.clip()
    ctx.globalAlpha = 0.18
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 1.4
    const b = 600
    for (let i = 0; i < (opts.hatch ?? 70); i++) {
      const x = rnd() * b * 2 - b / 2, y = rnd() * b
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14 + rnd() * 18, y - 10 - rnd() * 10); ctx.stroke()
    }
    ctx.globalAlpha = 0.12
    ctx.strokeStyle = INK
    for (let i = 0; i < (opts.hatch ?? 70) / 2; i++) {
      const x = rnd() * b * 2 - b / 2, y = rnd() * b
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10 + rnd() * 14, y - 8 - rnd() * 8); ctx.stroke()
    }
    ctx.restore()
  }
  if (opts.line !== 0) {
    ctx.save()
    ctx.strokeStyle = INK; ctx.lineWidth = opts.line ?? 2.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.translate(jit(1.2), jit(1.2))
    ctx.beginPath(); path(ctx); ctx.stroke()
    ctx.restore()
  }
}
const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0) => (c: Ctx) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
const rect = (x: number, y: number, w: number, h: number, r = 6) => (c: Ctx) => c.roundRect(x, y, w, h, r)

function line(ctx: Ctx, pts: [number, number][], w = 2.6, color = INK) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + jit(), y + jit()) : ctx.moveTo(x, y))); ctx.stroke(); ctx.restore()
}

function heart(ctx: Ctx, x: number, y: number, s: number, color = C.coral) {
  crayon(ctx, c => {
    c.moveTo(x, y + s * 0.35)
    c.bezierCurveTo(x - s, y - s * 0.3, x - s * 0.45, y - s, x, y - s * 0.45)
    c.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.3, x, y + s * 0.35)
  }, color, { line: 2, hatch: 10 })
}
function star(ctx: Ctx, x: number, y: number, s: number, color = C.yellow) {
  crayon(ctx, c => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const r = i % 2 ? s * 0.4 : s; i ? c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : c.moveTo(x + r, y) } c.closePath() }, color, { line: 1.6, hatch: 6 })
}
function note(ctx: Ctx, x: number, y: number, color = C.cobalt) {
  crayon(ctx, ellipse(x, y, 7, 5.5, -0.4), color, { line: 1.6, hatch: 4 })
  line(ctx, [[x + 6, y - 2], [x + 6, y - 26], [x + 16, y - 20]], 2.4, color)
}
function fly(ctx: Ctx, x: number, y: number) {
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = INK; ctx.lineWidth = 1
  ctx.beginPath(); ctx.ellipse(x - 4, y - 4, 4, 2.4, 0.6, 0, Math.PI * 2); ctx.ellipse(x + 4, y - 4, 4, 2.4, -0.6, 0, Math.PI * 2); ctx.stroke()
  line(ctx, [[x - 14, y + 6], [x - 8, y + 2], [x - 12, y - 2]], 1, '#55504a')
}
function cloud(ctx: Ctx, x: number, y: number, s: number, fill = C.white) {
  crayon(ctx, c => { c.moveTo(x - s, y); c.arc(x - s * 0.5, y - s * 0.2, s * 0.55, Math.PI, Math.PI * 1.8); c.arc(x + s * 0.2, y - s * 0.45, s * 0.6, Math.PI * 1.1, Math.PI * 1.95); c.arc(x + s * 0.8, y - s * 0.05, s * 0.45, Math.PI * 1.4, Math.PI * 0.5); c.closePath() }, fill, { line: 2, hatch: 12 })
}

interface WOpts { arms?: 'down' | 'flex' | 'up' | 'guitar' | 'hug' | 'nose'; muscle?: number; belly?: number; dirty?: boolean; mood?: 'smile' | 'big' | 'worried' | 'blank'; red?: boolean; sit?: boolean }

/** Wessel: tall, slim, bald, big blue eyes, short beige beard, grey hoodie over a white tee, khaki trousers. */
function drawWessel(ctx: Ctx, x: number, y: number, s: number, o: WOpts = {}) {
  const m = o.muscle ?? 1
  const b = o.belly ?? 0
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s)
  if (!o.sit) {
    crayon(ctx, rect(-24, 40, 20, 92, 8), C.khaki)
    crayon(ctx, rect(4, 40, 20, 92, 8), C.khaki)
    crayon(ctx, ellipse(-16, 134, 15, 7), '#4c3b2c', { hatch: 6 })
    crayon(ctx, ellipse(16, 134, 15, 7), '#4c3b2c', { hatch: 6 })
  } else {
    crayon(ctx, rect(-26, 36, 62, 20, 8), C.khaki)
    crayon(ctx, rect(18, 36, 18, 60, 8), C.khaki)
  }
  // torso
  const tw = 34 * m
  crayon(ctx, c => { c.moveTo(-tw, -40); c.quadraticCurveTo(-tw - 6, 10, -26 - b * 10, 44); c.lineTo(26 + b * 10, 44); c.quadraticCurveTo(tw + 6, 10, tw, -40); c.quadraticCurveTo(0, -52, -tw, -40) }, C.hoodie)
  if (b > 0) crayon(ctx, ellipse(0, 20, 30 + b * 20, 22 + b * 10), C.hoodie, { hatch: 20 })
  crayon(ctx, rect(-9, -40, 18, 70, 4), C.white, { hatch: 10 })
  if (o.dirty) for (const [dx, dy, r] of [[-18, -10, 6], [14, 8, 5], [-6, 30, 7], [20, -24, 4]]) crayon(ctx, ellipse(dx, dy, r, r * 0.7), '#7a5a3a', { line: 0, hatch: 0 })
  // arms
  const arm = (side: 1 | -1, pose: WOpts['arms']) => {
    const sx = side * (tw + 2)
    const w = 9 * m
    let pts: [number, number][]
    if (pose === 'flex') pts = [[sx, -34], [sx + side * 36 * m, -30], [sx + side * 34 * m, -70]]
    else if (pose === 'up') pts = [[sx, -34], [sx + side * 22, -72], [sx + side * 28, -108]]
    else if (pose === 'hug') pts = [[sx, -34], [sx + side * 30, -10], [sx + side * 52, -18]]
    else if (pose === 'guitar') pts = side === 1 ? [[sx, -34], [sx + 20, 0], [sx - 10, 14]] : [[sx, -34], [sx - 30, -6], [sx - 56, -22]]
    else if (pose === 'nose') pts = side === 1 ? [[sx, -34], [sx + 14, -10], [sx - 20, -64]] : [[sx, -34], [sx - 6, 10], [sx - 2, 50]]
    else pts = [[sx, -34], [sx + side * 6, 10], [sx + side * 4, 50]]
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = w * 2 + 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke()
    ctx.strokeStyle = C.hoodie; ctx.lineWidth = w * 2
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); ctx.restore()
    if (pose === 'flex') crayon(ctx, ellipse(sx + side * 26 * m, -44, 12 * m, 10 * m), C.hoodie, { hatch: 6 })
    const [hx, hy] = pts[pts.length - 1]
    crayon(ctx, ellipse(hx, hy, 8, 8), C.skin, { hatch: 4 })
  }
  arm(1, o.arms ?? 'down'); arm(-1, o.arms ?? 'down')
  // head
  crayon(ctx, rect(-8, -58, 16, 16, 4), C.skin, { hatch: 4 })
  crayon(ctx, ellipse(0, -92, 34, 38), o.red ? '#f19a80' : C.skin, { hatch: 30 })
  crayon(ctx, ellipse(-34, -90, 6, 9), C.skin, { hatch: 3 })
  crayon(ctx, ellipse(34, -90, 6, 9), C.skin, { hatch: 3 })
  crayon(ctx, c => { c.moveTo(-31, -86); c.quadraticCurveTo(-30, -48, 0, -52); c.quadraticCurveTo(30, -48, 31, -86); c.quadraticCurveTo(18, -66, 0, -70); c.quadraticCurveTo(-18, -66, -31, -86) }, C.beard, { hatch: 18 })
  // eyes
  for (const ex of [-13, 13]) {
    crayon(ctx, ellipse(ex, -98, 10, 12), C.white, { line: 2, hatch: 2 })
    crayon(ctx, ellipse(ex, -96, 6, 7.5), '#2f6fd6', { line: 0, hatch: 2 })
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex, -96, 3, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 2.5, -99, 1.6, 0, Math.PI * 2); ctx.fill()
  }
  const mood = o.mood ?? 'smile'
  if (mood === 'worried') { line(ctx, [[-22, -116], [-6, -112]], 2.2); line(ctx, [[22, -116], [6, -112]], 2.2); line(ctx, [[-8, -68], [0, -72], [8, -68]], 2.4, '#5b2d22') }
  else if (mood === 'blank') line(ctx, [[-7, -70], [7, -70]], 2.4, '#5b2d22')
  else if (mood === 'big') crayon(ctx, c => { c.moveTo(-12, -74); c.quadraticCurveTo(0, -56, 12, -74); c.closePath() }, '#7a2a22', { line: 2, hatch: 2 })
  else line(ctx, [[-9, -72], [0, -66], [9, -72]], 2.4, '#5b2d22')
  if (o.dirty) { crayon(ctx, ellipse(16, -110, 6, 4), '#7a5a3a', { line: 0, hatch: 0 }); crayon(ctx, ellipse(-20, -80, 5, 3), '#7a5a3a', { line: 0, hatch: 0 }) }
  ctx.restore()
}

/** Girlfriend: shorter, dark bob, orange top, cobalt trousers. */
function drawGirlfriend(ctx: Ctx, x: number, y: number, s: number, arms: 'wave' | 'down' | 'nose' | 'open' | 'shrug' = 'wave') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s)
  crayon(ctx, rect(-20, 30, 17, 80, 8), C.cobalt)
  crayon(ctx, rect(3, 30, 17, 80, 8), C.cobalt)
  crayon(ctx, ellipse(-12, 112, 12, 6), '#ede4d3', { hatch: 4 })
  crayon(ctx, ellipse(12, 112, 12, 6), '#ede4d3', { hatch: 4 })
  crayon(ctx, c => { c.moveTo(-26, -34); c.quadraticCurveTo(-32, 10, -24, 36); c.lineTo(24, 36); c.quadraticCurveTo(32, 10, 26, -34); c.quadraticCurveTo(0, -44, -26, -34) }, C.orange)
  const armPts: Record<string, [[number, number][], [number, number][]]> = {
    wave: [[[26, -28], [48, -50], [52, -84]], [[-26, -28], [-32, 4], [-30, 36]]],
    down: [[[26, -28], [32, 4], [30, 36]], [[-26, -28], [-32, 4], [-30, 36]]],
    nose: [[[26, -28], [30, -20], [6, -60]], [[-26, -28], [-32, 4], [-30, 36]]],
    open: [[[26, -28], [52, -30], [64, -50]], [[-26, -28], [-52, -30], [-64, -50]]],
    shrug: [[[26, -28], [46, -10], [58, -30]], [[-26, -28], [-46, -10], [-58, -30]]],
  }
  for (const pts of armPts[arms]) {
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 19; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke()
    ctx.strokeStyle = C.orange; ctx.lineWidth = 14
    ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); ctx.restore()
    const [hx, hy] = pts[2]
    crayon(ctx, ellipse(hx, hy, 7, 7), C.gfSkin, { hatch: 3 })
  }
  crayon(ctx, rect(-28, -96, 56, 62, 18), C.hair, { hatch: 20 })
  crayon(ctx, ellipse(0, -76, 28, 31), C.gfSkin, { hatch: 20 })
  crayon(ctx, c => { c.moveTo(-30, -78); c.quadraticCurveTo(-20, -116, 18, -106); c.quadraticCurveTo(30, -98, 30, -78); c.quadraticCurveTo(4, -96, -30, -78) }, C.hair, { hatch: 10 })
  for (const ex of [-10, 10]) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex, -76, 3.4, 0, Math.PI * 2); ctx.fill() }
  crayon(ctx, ellipse(-17, -66, 5, 3), '#f19a8a', { line: 0, hatch: 0 })
  crayon(ctx, ellipse(17, -66, 5, 3), '#f19a8a', { line: 0, hatch: 0 })
  line(ctx, [[-7, -62], [0, -57], [7, -62]], 2.2, '#b84a3c')
  ctx.restore()
}

function room(ctx: Ctx, w: number, h: number) {
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, w, h)
  crayon(ctx, rect(-10, -10, w + 20, h * 0.72, 0), '#f3e3c6', { line: 0, hatch: 160 })
  crayon(ctx, rect(-10, h * 0.7, w + 20, h * 0.4, 0), '#e9c48f', { line: 0, hatch: 160 })
  line(ctx, [[0, h * 0.7], [w, h * 0.7]], 2.4)
  for (let i = 1; i < 6; i++) line(ctx, [[(w / 6) * i - 40, h * 0.7], [(w / 6) * i - 90, h]], 1.4, 'rgba(110,70,35,0.5)')
  // door on the right, open
  crayon(ctx, rect(w * 0.7, h * 0.12, w * 0.2, h * 0.6, 2), '#fff8e8', { hatch: 30 })
  crayon(ctx, c => { c.moveTo(w * 0.9, h * 0.12); c.lineTo(w * 0.97, h * 0.06); c.lineTo(w * 0.97, h * 0.78); c.lineTo(w * 0.9, h * 0.72); c.closePath() }, C.cobalt)
  // a window with the canal outside
  crayon(ctx, rect(w * 0.08, h * 0.12, w * 0.2, h * 0.24, 4), '#cfe3f2', { hatch: 30 })
  line(ctx, [[w * 0.18, h * 0.12], [w * 0.18, h * 0.36]], 2)
  line(ctx, [[w * 0.08, h * 0.24], [w * 0.28, h * 0.24]], 2)
}

function sofa(ctx: Ctx, x: number, y: number, s: number) {
  crayon(ctx, rect(x - 120 * s, y - 70 * s, 240 * s, 60 * s, 18), C.orange)
  crayon(ctx, rect(x - 140 * s, y - 20 * s, 280 * s, 60 * s, 14), C.orange)
  crayon(ctx, rect(x - 150 * s, y - 50 * s, 34 * s, 90 * s, 12), '#f0a052')
  crayon(ctx, rect(x + 116 * s, y - 50 * s, 34 * s, 90 * s, 12), '#f0a052')
}

/** Draw the ending vignette for `id` into the canvas. */
export function drawEnding(canvas: HTMLCanvasElement, id: EndingId) {
  const ctx = canvas.getContext('2d')!
  const w = canvas.width, h = canvas.height
  seed = 1 + id.length * 977
  room(ctx, w, h)
  const gx = w * 0.8, gy = h * 0.5
  const wx = w * 0.42, wy = h * 0.5
  const s = h / 420
  switch (id) {
    case 'couchPotato': {
      sofa(ctx, wx, h * 0.68, s)
      drawWessel(ctx, wx, h * 0.5, s * 0.95, { sit: true, belly: 0.6, mood: 'blank', muscle: 0.85 })
      crayon(ctx, rect(wx + 40 * s, h * 0.5, 36 * s, 46 * s, 6), C.orange)
      for (let i = 0; i < 6; i++) crayon(ctx, ellipse(wx - 120 * s + i * 50 * s, h * 0.86 + jit(10), 9 * s, 5 * s), C.yellow, { hatch: 2 })
      drawGirlfriend(ctx, gx, gy, s, 'shrug')
      break
    }
    case 'muscular': {
      drawWessel(ctx, wx, wy, s * 1.05, { arms: 'up', muscle: 1.6, mood: 'big' })
      crayon(ctx, rect(wx - 60 * s, wy - 175 * s, 120 * s, 60 * s, 10), C.coral)
      crayon(ctx, rect(wx - 16 * s, wy - 190 * s, 32 * s, 16 * s, 6), INK, { line: 0, hatch: 0 })
      for (const [dx, dy] of [[-110, -40], [110, -60], [-90, 40]]) star(ctx, wx + dx * s, wy + dy * s, 12 * s)
      drawGirlfriend(ctx, gx, gy, s, 'open')
      break
    }
    case 'wellFed': {
      crayon(ctx, rect(wx - 150 * s, h * 0.66, 120 * s, 18 * s, 6), C.wood)
      for (let i = 0; i < 5; i++) crayon(ctx, ellipse(wx - 90 * s, h * 0.65 - i * 9 * s, 46 * s, 9 * s), i % 2 ? C.white : '#efe6cf', { hatch: 4 })
      drawWessel(ctx, wx, wy, s, { belly: 1, mood: 'big', arms: 'hug' })
      drawGirlfriend(ctx, gx, gy, s, 'wave')
      break
    }
    case 'musician': {
      crayon(ctx, rect(w * 0.04, h * 0.42, 150 * s, 130 * s, 6), '#3a2c26')
      crayon(ctx, rect(w * 0.04, h * 0.42 + 56 * s, 150 * s, 14 * s, 2), C.white, { hatch: 4 })
      crayon(ctx, c => { c.ellipse(wx + 90 * s, h * 0.64, 22 * s, 34 * s, 0.1, 0, Math.PI * 2) }, C.coral)
      line(ctx, [[wx + 90 * s, h * 0.6], [wx + 100 * s, h * 0.3]], 6 * s, C.woodDark)
      drawWessel(ctx, wx, wy, s, { arms: 'guitar', mood: 'big' })
      crayon(ctx, ellipse(wx - 6 * s, wy + 6 * s, 30 * s, 26 * s, 0.4), C.wood)
      line(ctx, [[wx - 20 * s, wy - 10 * s], [wx - 80 * s, wy - 50 * s]], 7 * s, C.woodDark)
      for (const [dx, dy] of [[-120, -120], [-60, -170], [60, -150], [120, -110]]) note(ctx, wx + dx * s, wy + dy * s, dx > 0 ? C.orange : C.cobalt)
      drawGirlfriend(ctx, gx, gy, s, 'open')
      break
    }
    case 'happy':
    case 'veryHappy':
    case 'extremelyHappy': {
      const n = id === 'happy' ? 3 : id === 'veryHappy' ? 7 : 12
      if (id === 'extremelyHappy') {
        for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; line(ctx, [[wx + Math.cos(a) * 120 * s, wy - 60 * s + Math.sin(a) * 120 * s], [wx + Math.cos(a) * 170 * s, wy - 60 * s + Math.sin(a) * 170 * s]], 5 * s, C.yellow) }
      }
      drawWessel(ctx, wx, wy, s, { arms: id === 'happy' ? 'hug' : 'up', mood: 'big' })
      for (let i = 0; i < n; i++) heart(ctx, wx + Math.cos(i * 2.4) * (80 + (i % 3) * 30) * s, wy - 120 * s + Math.sin(i * 2.4) * 70 * s, (10 + (i % 3) * 4) * s, i % 2 ? C.coral : C.red)
      if (id !== 'happy') {
        const k = id === 'veryHappy' ? 5 : 10
        for (let i = 0; i < k; i++) {
          const sx = w * 0.06 + i * 30 * s, sy = h * 0.9
          crayon(ctx, ellipse(sx, sy, 12 * s, 12 * s), 'rgba(229,69,47,0.85)', { line: 1.6, hatch: 3 })
        }
      }
      drawGirlfriend(ctx, gx, gy, s, 'open')
      break
    }
    case 'overthinker': {
      drawWessel(ctx, wx, wy, s, { mood: 'worried', red: true, arms: 'down' })
      for (const [dx, dy, r] of [[-90, -190, 36], [40, -220, 44], [130, -170, 30]]) {
        cloud(ctx, wx + dx * s, wy + dy * s, r * s)
        ctx.fillStyle = INK; ctx.font = `${26 * s}px "Patrick Hand", sans-serif`; ctx.textAlign = 'center'
        ctx.fillText('?', wx + dx * s, wy + (dy - 6) * s)
      }
      for (let i = 0; i < 4; i++) cloud(ctx, wx + (i % 2 ? 40 : -40) * s, wy - (150 + i * 8) * s, 10 * s, '#ffffff')
      drawGirlfriend(ctx, gx - 40 * s, gy, s, 'open')
      break
    }
    case 'dirty': {
      drawWessel(ctx, wx, wy, s, { dirty: true, mood: 'smile', arms: 'hug' })
      for (let i = 0; i < 3; i++) line(ctx, [[wx - 50 * s + i * 50 * s, wy - 150 * s], [wx - 40 * s + i * 50 * s, wy - 170 * s], [wx - 55 * s + i * 50 * s, wy - 190 * s]], 2.4, '#8a9a3a')
      for (let i = 0; i < 9; i++) fly(ctx, wx + Math.cos(i * 1.9) * 90 * s, wy - 60 * s + Math.sin(i * 2.3) * 110 * s)
      for (let i = 0; i < 7; i++) crayon(ctx, ellipse(w * 0.1 + i * 70 * s, h * 0.85 + jit(16), 14 * s, 6 * s), '#8a6a44', { line: 0, hatch: 0 })
      drawGirlfriend(ctx, gx, gy, s, 'nose')
      break
    }
    case 'clean': {
      for (let i = 0; i < 9; i++) crayon(ctx, ellipse(wx + Math.cos(i * 2.1) * 110 * s, wy - 40 * s + Math.sin(i * 1.7) * 120 * s, (8 + (i % 3) * 5) * s, (8 + (i % 3) * 5) * s), 'rgba(207,227,242,0.8)', { line: 1.6, hatch: 2 })
      drawWessel(ctx, wx, wy, s, { mood: 'big', arms: 'hug' })
      for (const [dx, dy] of [[-70, -150], [70, -130], [-100, -20], [100, 10], [0, -190]]) star(ctx, wx + dx * s, wy + dy * s, 12 * s, '#ffffff')
      drawGirlfriend(ctx, gx, gy, s, 'wave')
      break
    }
  }
  // paper vignette
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.9)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(120,90,50,0.18)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h)
}
