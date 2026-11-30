/**
 * Behaviour controller. Turns player commands, the clock and the autonomous routine into
 * "jobs": short scripts of steps (walk, pose with fast-forward, say, call, away) that animate
 * Wessel and resolve the simulation exactly once at the end of each action.
 *
 * Rules live in `sim/engine.ts`; numbers in `sim/config.ts`. This module only sequences them.
 */
import { playPiano, playStrum, sfx } from '../audio/sfx'
import {
  ACTIONS, CLOCK, EVENTS, IDLE, MEAL, MOTION, HINTS, SNAPSHOTS, type ActionId, type GameDuration, type IdleKind,
} from '../sim/config'
import {
  advanceAwake, applyHowAreYou, checkBeans, completeAction, createState, describeDelta, endDay, formatClock,
  markMissedWork, monthSummary, outingBlockedReason, outingConflictsWithWork, outingDuration,
  rollAmbient, rollShowerRefusal, workStatus, type Delta, type SimEvent,
} from '../sim/engine'
import { clearSave, loadGame, offerSnap, recordRun, resetSnaps, saveGame } from '../persist/storage'
import type { CharDriver, PoseId, PropId } from '../world/Character'
import { moodOverride } from '../world/Effects'
import { fxHeld } from '../world/Furniture'
import { OBJECTS, SPOTS, findPath, roomAt, type ObjectId } from '../world/layout'
import { session, timeFrozen, useGame } from './gameStore'
import { fx, girlfriend, wessel } from './runtime'

// ---------------------------------------------------------------------------------------------
// Steps and jobs
// ---------------------------------------------------------------------------------------------
type Step =
  | { k: 'walk'; to: [number, number]; yaw?: number; status?: string }
  | {
      k: 'pose'; pose: PoseId; seconds: number
      /** undefined: the clock runs normally; number: fast-forward exactly this many minutes over the step. */
      minutes?: number
      prop?: PropId; yaw?: number; at?: [number, number]; y?: number; status?: string
    }
  | { k: 'call'; fn: () => Step[] | void }
  | { k: 'away'; minutes: number; seconds: number }

type JobKind = 'player' | 'idle' | 'auto' | 'night' | 'scene'
interface Job { kind: JobKind; label: string; steps: Step[]; idx: number; t: number; path: [number, number][] | null; ffDone: number; idleKind?: IdleKind }

interface Actor { d: CharDriver; job: Job | null }
const actorW: Actor = { d: wessel, job: null }
const actorG: Actor = { d: girlfriend, job: null }

let pauseLeft = 0
let lastIdle: IdleKind | null = null
let hudTimer = 0
let hintTimer = 0
let hintIdx = 0
let bubbleLeft = 0
let pendingSave = false
let recapTimer = 0
let recapScene = -1

const store = () => useGame.getState()
const sim = () => session.sim

/** Capture function registered by the scene (returns a JPEG data URL around a world point). */
let captureFn: ((x: number, z: number) => string | null) | null = null
export function registerCapture(fn: typeof captureFn) { captureFn = fn }

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------
function job(kind: JobKind, label: string, steps: Step[], idleKind?: IdleKind): Job {
  return { kind, label, steps, idx: 0, t: 0, path: null, ffDone: 0, idleKind }
}
const walkTo = (approach: [number, number], spot?: [number, number], yaw?: number, status?: string): Step[] =>
  spot ? [{ k: 'walk', to: approach, status }, { k: 'walk', to: spot, yaw, status }] : [{ k: 'walk', to: approach, yaw, status }]
const call = (fn: () => Step[] | void): Step => ({ k: 'call', fn })

export function bubble(text: string, seconds = 3.2) {
  store().set({ bubble: { id: Date.now() + Math.random(), text }, thought: null })
  bubbleLeft = seconds
}

function resetFx() {
  fx.showerOn = false; fx.bathOn = false; fx.screenOn = false; fx.musicNotes = false; fx.stoveOn = false
  fx.vacuumOn = false; fx.aroma = null; fx.tableLaptop = false
  fxHeld.current = null
  wessel.prop = null
  wessel.y = 0
}

function deltaSummary(ds: Delta[]) { return ds.filter(d => Math.abs(d.delta) >= 0.5).map(describeDelta).join(', ') }

function snapshot(kind: string, caption: string, statChanging: boolean) {
  if (!captureFn) return
  const s = sim()
  const commit = offerSnap(s.seed, kind, statChanging, Math.random)
  if (!commit) return
  const img = captureFn(wessel.x, wessel.z)
  if (img) commit({ img, caption, day: s.day, minute: Math.floor(s.minute), kind })
}

/** Report the result of a resolved action: flashes, message log, bubble, event cards, snapshot. */
function report(label: string, deltas: Delta[], lines: string[], events: SimEvent[], snapKind: string) {
  const st = store()
  st.flash(deltas)
  const sum = deltas.reduce((n, d) => n + (d.stat === 'stress' ? -d.delta : d.delta), 0)
  if (deltas.length) (sum >= 0 ? sfx.plus : sfx.minus)()
  const own = deltas.filter(d => !events.some(e => e.deltas.includes(d)))
  st.say('Wessel', lines[lines.length - 1] ?? label, own)
  for (const l of lines.slice(0, -1)) st.say('Wessel', l)
  bubble(lines[0] ?? '')
  if (events.length) {
    const e = events[events.length - 1]
    for (const ev of events) st.say('Event', `${ev.title}: ${ev.text}`, ev.deltas)
    const bad = e.deltas.some(d => d.stat === 'happiness' && d.delta < 0)
    st.set({ card: { kind: 'event', title: e.title, text: e.text, deltas: e.deltas, icon: e.id, tone: bad ? 'bad' : 'good' } })
    ;(bad ? sfx.sad : sfx.event)()
    if (bad) { moodOverride.mood = 'sad'; moodOverride.until = performance.now() + 6000 }
  }
  const s = sim()
  snapshot(snapKind, `Day ${s.day}, ${formatClock(s.minute)} · ${label}${deltas.length ? ` (${deltaSummary(deltas)})` : ''}`, deltas.length > 0)
  st.refreshHud()
}

function resolve(id: ActionId, payload: Parameters<typeof completeAction>[2] = {}) {
  const s = sim()
  const socialBefore = s.week.social, climbsBefore = s.week.climbs
  const r = completeAction(s, id, payload)
  report(ACTIONS[id].label, r.deltas, r.lines, r.events, id)
  if (s.week.climbs > climbsBefore) store().flashCount('climbs', s.week.climbs - climbsBefore, ACTIONS[id].label)
  if (s.week.social > socialBefore) store().flashCount('social', s.week.social - socialBefore, ACTIONS[id].label)
}

function status(text: string) { if (store().status !== text) store().set({ status: text }) }

// ---------------------------------------------------------------------------------------------
// Action scripts
// ---------------------------------------------------------------------------------------------
function at(id: ObjectId, status: string): Step[] {
  const o = OBJECTS[id]
  return walkTo(o.approach, o.spot, o.yaw, status)
}

function useStep(id: ActionId, pose: PoseId, extra: Partial<Extract<Step, { k: 'pose' }>> = {}): Step {
  const a = ACTIONS[id]
  return { k: 'pose', pose, seconds: a.animSeconds, minutes: a.minutes, status: `${a.label} (${a.minutes} min)`, ...extra }
}

function resultPose(pose: PoseId = 'pleased'): Step {
  return { k: 'pose', pose, seconds: MOTION.resultSeconds, status: 'Result' }
}

function actionSteps(id: ActionId, payload: { foods?: string[] }): Step[] {
  const a = ACTIONS[id]
  const s = sim()
  const start = call(() => { bubble(a.startLine) })
  switch (id) {
    case 'coffee':
      return [
        ...at('coffeeStation', 'Walking to the coffee station'),
        call(() => {
          const chk = checkBeans(s)
          if (!chk.ok) {
            sfx.sad()
            moodOverride.mood = 'surprised'; moodOverride.until = performance.now() + 2500
            store().flash(chk.deltas)
            store().say('Wessel', chk.message ?? 'No beans.', chk.deltas)
            bubble('No beans?!')
            snapshot('noBeans', `Day ${s.day}, ${formatClock(s.minute)} · No coffee beans (${deltaSummary(chk.deltas)})`, true)
            store().refreshHud()
            return [{ k: 'pose', pose: 'confused', seconds: MOTION.refuseSeconds, status: 'The bean jar is empty' }]
          }
          bubble(a.startLine); sfx.coffee()
          return [useStep('coffee', 'coffee', { prop: 'cup' }), call(() => resolve('coffee')), resultPose()]
        }),
      ]
    case 'roast':
      return [...at('roaster', 'Walking to the roaster'), start, call(() => { fx.stoveOn = true; sfx.sizzle() }), useStep('roast', 'roast'),
        call(() => { fx.stoveOn = false; resolve('roast') }), resultPose()]
    case 'meal': {
      const foods = (payload.foods ?? []).slice(0, MEAL.maxItemsPerMeal)
      return [
        call(() => { store().set({ placedMeal: foods }); fx.aroma = { t: 0, to: [3.5, 4.82] }; bubble(a.startLine); sfx.sizzle() }),
        { k: 'pose', pose: 'sniff', seconds: MEAL.aromaLeadSeconds, status: 'Following the smell' },
        { k: 'walk', to: SPOTS.tableApproach, status: 'Following the smell to the table' },
        { k: 'walk', to: SPOTS.tableSeat, yaw: 0, status: 'Sitting down to eat' },
        call(() => { fx.aroma = null }),
        useStep('meal', 'sitEat', { status: `Eating (${a.minutes} min)` }),
        call(() => { resolve('meal', { foods }); store().set({ placedMeal: null }) }),
        { k: 'pose', pose: 'stomachRub', seconds: MOTION.resultSeconds, status: 'Result' },
      ]
    }
    case 'bath':
      return [...walkTo(OBJECTS.bathtub.approach, undefined, undefined, 'Walking to the bathtub'), start,
        { k: 'walk', to: OBJECTS.bathtub.spot, yaw: 0, status: 'Getting in the bath' },
        call(() => { fx.bathOn = true; sfx.water() }), useStep('bath', 'bathe'),
        call(() => { fx.bathOn = false; resolve('bath') }), { k: 'walk', to: OBJECTS.bathtub.approach }, resultPose()]
    case 'shower': {
      const hungryBefore = s.stats.fullness <= EVENTS.showerThought.hungryAtOrBelow
      return [
        ...walkTo(OBJECTS.shower.approach, undefined, 0, 'Walking to the shower'),
        call(() => {
          const refusal = rollShowerRefusal(s)
          if (refusal) {
            sfx.refuse()
            bubble(refusal)
            store().say('Wessel', `Refused the shower: "${refusal}"`)
            moodOverride.mood = 'grumpy'; moodOverride.until = performance.now() + 2500
            snapshot('refuse', `Day ${s.day}, ${formatClock(s.minute)} · Refused to shower`, false)
            return [{ k: 'pose', pose: 'refuse', seconds: MOTION.refuseSeconds, status: 'He refuses to shower' }]
          }
          bubble(a.startLine)
          return [
            { k: 'walk', to: OBJECTS.shower.spot, yaw: 0, status: 'Stepping into the shower' },
            call(() => { fx.showerOn = true; sfx.water() }),
            useStep('shower', 'shower'),
            call(() => { fx.showerOn = false; fx.sparkleT = 0; resolve('shower', { hungryBefore }) }),
            { k: 'walk', to: OBJECTS.shower.approach },
            resultPose(),
          ]
        }),
      ]
    }
    case 'game':
      return [...at('computer', 'Walking to the computer'), start, call(() => { fx.screenOn = true }), useStep('game', 'sitGame'),
        call(() => { fx.screenOn = false; resolve('game') }), resultPose('cheer')]
    case 'piano':
      return [...at('piano', 'Walking to the piano'), start, call(() => { fx.musicNotes = true; playPiano() }), useStep('piano', 'piano'),
        call(() => { fx.musicNotes = false; resolve('piano') }), resultPose()]
    case 'acoustic':
    case 'bass': {
      const held = id === 'bass' ? 'bass' : 'guitar'
      return [...at(id === 'bass' ? 'bassGuitar' : 'acousticGuitar', `Walking to the ${id === 'bass' ? 'bass' : 'guitar'}`), start,
        call(() => { fxHeld.current = held; fx.musicNotes = true; playStrum(id === 'bass') }),
        useStep(id, id === 'bass' ? 'bass' : 'guitar', { prop: held }),
        call(() => { fxHeld.current = null; fx.musicNotes = false; resolve(id) }), resultPose()]
    }
    case 'vacuum':
      return [...walkTo(OBJECTS.vacuum.approach, undefined, Math.PI / 2, 'Walking to the robot vacuum'), start,
        call(() => { fx.vacuumOn = true; fx.vacuumT = 0; sfx.vacuum() }), useStep('vacuum', 'supervise'),
        call(() => { fx.vacuumOn = false; resolve('vacuum') }), resultPose('stand')]
    case 'laundry':
      return [...at('laundryRack', 'Walking to the laundry rack'), start, call(() => { fx.laundryHung = 0.15 }), useStep('laundry', 'laundry'),
        call(() => { fx.laundryHung = 1; resolve('laundry') }), resultPose('stand')]
    case 'toilet':
      return [...at('toilet', 'Walking to the toilet'), start, useStep('toilet', 'toiletSit'), call(() => resolve('toilet')),
        { k: 'walk', to: OBJECTS.toilet.approach }, resultPose()]
    case 'videoCall':
      return [...at('sofa', 'Walking to the sofa'), start, call(() => sfx.phone()), useStep('videoCall', 'sofaCall', { prop: 'phone' }),
        call(() => resolve('videoCall')), resultPose('pleased')]
    case 'laptop':
      return [...at('sofa', 'Walking to the sofa'), start, useStep('laptop', 'lounge', { prop: 'laptop' }), call(() => resolve('laptop'))]
    case 'nap':
      return [...at('bed', 'Walking to bed'), start, useStep('nap', 'sleep'), call(() => resolve('nap')), resultPose('stand')]
    default:
      return outingSteps(id)
  }
}

function outingSteps(id: ActionId): Step[] {
  const a = ACTIONS[id]
  const s = sim()
  const icon = id
  return [
    ...walkTo(OBJECTS.frontDoor.approach, undefined, 0, 'Walking to the front door'),
    call(() => {
      const out: Step[] = []
      if (outingConflictsWithWork(s, id)) {
        sfx.hesitate()
        bubble('Hmm... I should be at work at 09:00...')
        out.push({ k: 'pose', pose: 'hesitate', seconds: MOTION.hesitateSeconds, status: 'Hesitating: this means skipping work' })
        out.push(call(() => {
          const d = markMissedWork(s)
          if (d.length) { store().flash(d); store().say('System', 'He skipped work today.', d); sfx.minus() }
          bubble('...Okay. Just this once.')
        }))
      } else bubble(a.startLine)
      out.push(
        call(() => { fx.doorTarget = 1; sfx.door() }),
        { k: 'walk', to: SPOTS.outside, status: 'Heading out' },
        call(() => {
          wessel.visible = false
          fx.doorTarget = 0
          store().set({ card: { kind: 'away', title: a.label, text: a.startLine, icon } })
        }),
        { k: 'away', minutes: outingDuration(s, id), seconds: Math.min(MOTION.awaySecondsMax, MOTION.awaySecondsMin + outingDuration(s, id) / 300) },
        call(() => {
          store().set({ card: null })
          wessel.visible = true
          wessel.x = SPOTS.outside[0]; wessel.z = SPOTS.outside[1]; wessel.yaw = Math.PI
          fx.doorTarget = 1; sfx.door()
        }),
        { k: 'walk', to: SPOTS.doorInside, status: 'Coming home' },
        call(() => { fx.doorTarget = 0; resolve(id) }),
        resultPose(id === 'run' || id.startsWith('climb') ? 'flex' : id === 'work' ? 'stomachRub' : 'pleased'),
      )
      return out
    }),
  ]
}

// ---------------------------------------------------------------------------------------------
// Public commands
// ---------------------------------------------------------------------------------------------
export function busyReason(): string | null {
  const j = actorW.job
  if (!j || j.kind === 'idle') return null
  if (j.kind === 'night') return 'He is going to bed.'
  return `Busy: ${j.label}`
}

export function blockedReason(id: ActionId): string | null {
  const s = sim()
  if (ACTIONS[id].outing) return outingBlockedReason(s, id)
  if (id === 'sleep' && s.minute < 21 * 60) return 'Too early to sleep (after 21:00).'
  if (s.minute + ACTIONS[id].minutes > CLOCK.bedMinute + 30) return 'Too late for that today.'
  return null
}

/** Start a player action. Returns an error message when it cannot start. */
export function issue(id: ActionId, payload: { foods?: string[] } = {}): string | null {
  const busy = busyReason()
  if (busy) return busy
  const blocked = blockedReason(id)
  if (blocked) return blocked
  if (id === 'meal' && !(payload.foods?.length)) return 'Pick one or two dishes first.'
  resetFx()
  store().set({ menu: null, thought: null })
  if (id === 'sleep') { actorW.job = nightJob(true); return null }
  actorW.job = job('player', ACTIONS[id].label, actionSteps(id, payload))
  return null
}

export function requestSave(): 'saved' | 'deferred' | 'failed' {
  const j = actorW.job
  if (j && j.kind !== 'idle') { pendingSave = true; return 'deferred' }
  const ok = saveGame(sim())
  if (ok) store().set({ lastSave: Date.now(), hasSave: true })
  return ok ? 'saved' : 'failed'
}

// ---------------------------------------------------------------------------------------------
// Automatic jobs: work, bedtime, idle routine, ambient phone events
// ---------------------------------------------------------------------------------------------
function workJob(): Job {
  store().say('System', `${formatClock(sim().minute)} on a weekday: time for work.`)
  return job('auto', ACTIONS.work.label, outingSteps('work'))
}

function nightJob(early = false): Job {
  const steps: Step[] = [
    call(() => { bubble(early ? ACTIONS.sleep.startLine : 'Midnight. Bedtime.'); status('Going to bed') }),
    ...walkTo(OBJECTS.bed.approach, OBJECTS.bed.spot, OBJECTS.bed.yaw, 'Going to bed'),
    { k: 'pose', pose: 'sleep', seconds: 1.0, minutes: 0, status: 'Falling asleep' },
    call(() => {
      const s = sim()
      const day = s.day
      const r = endDay(s)
      const st = store()
      st.flash(r.deltas)
      if (r.record.stamp) sfx.stamp()
      for (const m of r.messages) st.say('System', m)
      for (const d of r.deltas) st.say('System', d.cause, [d])
      st.set({ card: { kind: 'night', day, avg: r.record.avgHappiness, stamp: r.record.stamp, combo: r.record.combo, lines: r.messages, deltas: r.deltas } })
      st.refreshHud()
      if (r.finished) return [{ k: 'pose', pose: 'sleep', seconds: CLOCK.sleepSeconds, minutes: 0, status: 'Sleeping' }, call(() => { startEnding() })]
      return [
        { k: 'pose', pose: 'sleep', seconds: CLOCK.sleepSeconds, minutes: 0, status: 'Sleeping' },
        call(() => {
          store().set({ card: null })
          wessel.x = OBJECTS.bed.approach[0] + 0.25; wessel.z = OBJECTS.bed.approach[1]
          bubble(ACTIONS.sleep.doneLine)
          store().say('System', `Day ${sim().day} · ${formatClock(sim().minute)}. Good morning.`)
          saveGame(sim()); store().set({ lastSave: Date.now(), hasSave: true })
        }),
        { k: 'pose', pose: 'stand', seconds: 0.8 },
      ]
    }),
  ]
  return job('night', 'Going to bed', steps)
}

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
const rand = (a: number, b: number) => a + Math.random() * (b - a)

function idleJob(): Job {
  const weights = IDLE.weights
  const entries = (Object.keys(weights) as IdleKind[]).filter(k => k !== lastIdle)
  let r = Math.random() * entries.reduce((n, k) => n + weights[k], 0)
  let kind = entries[0]
  for (const k of entries) { r -= weights[k]; if (r <= 0) { kind = k; break } }
  lastIdle = kind
  const dur = rand(IDLE.durationSeconds.min, IDLE.durationSeconds.max)
  const line = Math.random() < 0.55 ? pick(IDLE.lines[kind]) : null
  const say = call(() => { if (line) bubble(line) })
  const snap = call(() => { snapshot(`idle:${kind}`, `Day ${sim().day}, ${formatClock(sim().minute)} · ${IDLE_LABEL[kind]}`, false) })
  let steps: Step[]
  switch (kind) {
    case 'wander': {
      const here = roomAt(wessel.x, wessel.z)
      const opts = SPOTS.wander.filter(p => roomAt(p[0], p[1]) !== here)
      steps = [{ k: 'walk', to: pick(opts), status: 'Wandering around' }, say, { k: 'pose', pose: Math.random() < 0.5 ? 'stand' : 'stomachRub', seconds: dur * 0.5, status: 'Pottering about' }]
      break
    }
    case 'toiletVisit':
      steps = [...at('toilet', 'Popping to the toilet'), say, { k: 'pose', pose: 'toiletSit', seconds: dur, status: 'Sitting on the toilet (idle)' }, snap, { k: 'walk', to: OBJECTS.toilet.approach }]
      break
    case 'sofaPhone':
      steps = [...at('sofa', 'Heading to the sofa'), say, { k: 'pose', pose: 'lounge', seconds: dur, prop: 'phone', status: 'Scrolling on his phone' }, snap]
      break
    case 'tableTyping':
      steps = [...walkTo(SPOTS.tableApproach, SPOTS.tableSeat, 0, 'Heading to the table'), call(() => { fx.tableLaptop = true; if (line) bubble(line) }),
        { k: 'pose', pose: 'sitType', seconds: dur, status: 'Typing at the dining table' }, snap, call(() => { fx.tableLaptop = false })]
      break
    case 'tableSnack':
      steps = [...walkTo(SPOTS.tableApproach, SPOTS.tableSeat, 0, 'Heading to the table'), say, { k: 'pose', pose: 'sitEat', seconds: dur, prop: 'chips', status: 'Snacking at the table (no effect)' }, snap]
      break
    case 'officeFart':
      steps = [{ k: 'walk', to: SPOTS.officeFart, yaw: Math.PI * 0.8, status: 'Strolling into the office' }, { k: 'pose', pose: 'stand', seconds: 0.7 },
        call(() => { fx.fartT = 0; sfx.fart() }), { k: 'pose', pose: 'fart', seconds: 1.3, status: 'Oops' }, snap, say, { k: 'pose', pose: 'pleased', seconds: 1.2 }]
      break
    case 'window':
      steps = [{ k: 'walk', to: SPOTS.window.pos, yaw: SPOTS.window.yaw, status: 'Going to the loggia' }, say, { k: 'pose', pose: 'windowLook', seconds: dur, status: 'Looking out over the canal' }, snap]
      break
  }
  return job('idle', IDLE_LABEL[kind], steps, kind)
}
const IDLE_LABEL: Record<IdleKind, string> = {
  wander: 'Wandering', toiletVisit: 'Toilet visit', sofaPhone: 'Phone on the sofa', tableTyping: 'Typing at the table',
  tableSnack: 'Snacking at the table', officeFart: 'An office fart', window: 'Looking out the window',
}

function ambientJob(kind: 'howAreYou' | 'boardGameInvite'): Job {
  const phone: Step[] = [call(() => { sfx.phone(); bubble('*bzzt bzzt*', 1.5) }), { k: 'pose', pose: 'phoneStand', seconds: 1.6, prop: 'phone', status: 'Checking his phone' }]
  if (kind === 'howAreYou') {
    return job('auto', 'A text message', [...phone, call(() => {
      const d = applyHowAreYou(sim())
      store().flash(d)
      store().say('Phone', '"Hey, how have you been?"', d)
      store().set({ card: { kind: 'event', title: 'A text message', text: '"Hey, how have you been?" ...How HAS he been? He stares at the screen, drafting replies in his head.', deltas: d, icon: 'howAreYou', tone: 'bad' } })
      bubble('How... have I been?')
      sfx.minus()
      snapshot('howAreYou', `Day ${sim().day}, ${formatClock(sim().minute)} · "Hey, how have you been?" (${deltaSummary(d)})`, true)
      store().refreshHud()
    }), { k: 'pose', pose: 'confused', seconds: 1.4 }])
  }
  return job('auto', 'An invitation', [...phone, call(() => {
    store().say('Phone', 'Friends: "Board game night at ours tonight? Come!"')
    store().set({ modal: { kind: 'invite' } })
  })])
}

export function answerInvite(accept: boolean) {
  store().set({ modal: null })
  actorW.job = null
  if (accept) {
    const err = issue('boardGames')
    if (err) store().say('System', err)
  } else {
    store().say('Wessel', 'He leaves the invitation on read. Nothing happens.')
    bubble('Maybe next time.')
  }
}

// ---------------------------------------------------------------------------------------------
// Step runner
// ---------------------------------------------------------------------------------------------
function advanceClock(minutes: number) {
  if (minutes > 0) advanceAwake(sim(), minutes)
}

function runActor(a: Actor, dt: number, clock: boolean): number {
  const j = a.job
  if (!j) return clock ? CLOCK.minutesPerSecond * dt : 0
  let used = 0
  const d = a.d
  const step = j.steps[j.idx]
  if (!step) { a.job = null; return 0 }
  const next = () => { j.idx += 1; j.t = 0; j.path = null; j.ffDone = 0 }
  switch (step.k) {
    case 'call': {
      const extra = step.fn()
      if (a.job !== j) return 0 // the call replaced the job (e.g. ending)
      if (extra?.length) j.steps.splice(j.idx + 1, 0, ...extra)
      next()
      return 0
    }
    case 'walk': {
      if (!j.path) j.path = findPath([d.x, d.z], step.to)
      if (step.status && a === actorW) status(step.status)
      let move = MOTION.walkSpeed * dt
      d.pose = 'walk'
      d.poseT += dt
      while (move > 0 && j.path.length) {
        const [tx, tz] = j.path[0]
        const dx = tx - d.x, dz = tz - d.z
        const dist = Math.hypot(dx, dz)
        if (dist < 1e-3) { j.path.shift(); continue }
        const m = Math.min(move, dist)
        d.x += (dx / dist) * m
        d.z += (dz / dist) * m
        d.yaw = Math.atan2(dx, dz)
        d.walkPhase += m * 5.2
        move -= m
        if (m >= dist - 1e-6) j.path.shift()
      }
      if (clock) used = CLOCK.minutesPerSecond * dt
      if (!j.path.length) {
        if (step.yaw !== undefined) d.yaw = step.yaw
        d.pose = 'stand'
        next()
      }
      return used
    }
    case 'pose': {
      if (j.t === 0) {
        d.pose = step.pose
        d.poseT = 0
        d.prop = step.prop ?? null
        if (step.at) { d.x = step.at[0]; d.z = step.at[1] }
        if (step.yaw !== undefined) d.yaw = step.yaw
        if (step.status && a === actorW) status(step.status)
      }
      j.t += dt
      d.poseT += dt
      if (clock) {
        if (step.minutes === undefined) used = CLOCK.minutesPerSecond * dt
        else {
          const target = Math.min(1, j.t / step.seconds) * step.minutes
          used = target - j.ffDone
          j.ffDone = target
        }
      }
      if (j.t >= step.seconds) { d.prop = null; next() }
      return used
    }
    case 'away': {
      if (a === actorW) status(`Away: ${j.label}`)
      j.t += dt
      const target = Math.min(1, j.t / step.seconds) * step.minutes
      used = target - j.ffDone
      j.ffDone = target
      if (j.t >= step.seconds) next()
      return used
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Frame tick
// ---------------------------------------------------------------------------------------------
export function tick(rawDt: number) {
  const st = store()
  const dt = Math.min(rawDt, 0.1)
  if (bubbleLeft > 0) { bubbleLeft -= dt; if (bubbleLeft <= 0) st.set({ bubble: null }) }

  if (st.screen === 'ending' || st.screen === 'recap') {
    runActor(actorW, dt, false)
    runActor(actorG, dt, false)
    // Scripted recap poses have no job; keep their animation time running.
    if (!actorW.job) wessel.poseT += dt
    if (!actorG.job) girlfriend.poseT += dt
    if (st.screen === 'recap') tickRecap(dt)
    return
  }
  if (timeFrozen(st)) return
  const s = sim()
  const gdt = dt * st.speed

  // Decide what to do when free (or when the routine must yield to work or bedtime).
  const j = actorW.job
  const free = !j || j.kind === 'idle'
  if (free) {
    if (s.minute >= CLOCK.bedMinute) { resetFx(); actorW.job = nightJob(); }
    else if (workStatus(s) === 'pending' && s.minute >= CLOCK.workStartMinute) { resetFx(); actorW.job = workJob() }
    else if (!j) {
      if (pendingSave) { pendingSave = false; requestSave(); st.set({ toast: 'Game saved.' }) }
      if (pauseLeft > 0) { pauseLeft -= gdt; wessel.pose = 'stand'; wessel.prop = null; status('Idle') }
      else { actorW.job = idleJob(); pauseLeft = rand(IDLE.pauseSeconds.min, IDLE.pauseSeconds.max) }
    }
  }

  const before = actorW.job
  let minutes = runActor(actorW, gdt, true)
  if (!actorW.job && before && before.kind !== 'idle') { resetFx(); status('Idle') }
  if (!actorW.job && !before) minutes = CLOCK.minutesPerSecond * gdt
  advanceClock(minutes)

  // Ambient phone events only interrupt the idle routine at home.
  const cur = actorW.job
  if ((!cur || cur.kind === 'idle') && wessel.visible && minutes > 0 && s.minute < CLOCK.bedMinute) {
    const amb = rollAmbient(s, minutes)
    if (amb) { resetFx(); actorW.job = ambientJob(amb) }
  }

  // Thought-bubble hints rotate while nothing else is being said.
  hintTimer -= dt
  if (hintTimer <= 0) {
    hintTimer = HINTS.rotateSeconds
    const hints = st.hud.hints
    const next = hints.length && wessel.visible ? hints[hintIdx++ % hints.length] : null
    if (st.thought !== next) st.set({ thought: next })
  }
  hudTimer -= dt
  if (hudTimer <= 0) { hudTimer = 0.2; st.refreshHud() }
}

// ---------------------------------------------------------------------------------------------
// Game lifecycle
// ---------------------------------------------------------------------------------------------
function placeAtStart() {
  resetFx()
  actorW.job = null
  actorG.job = null
  girlfriend.visible = false
  wessel.visible = true
  wessel.x = OBJECTS.bed.approach[0] + 0.25
  wessel.z = OBJECTS.bed.approach[1]
  wessel.yaw = Math.PI
  wessel.pose = 'stand'
  pauseLeft = 0.6
  fx.doorTarget = 0
}

export function newGame(durationOrSeed?: number, seed?: number) {
  const durationDays: GameDuration = durationOrSeed === 14 || durationOrSeed === 30 ? durationOrSeed : CLOCK.totalDays
  const actualSeed = durationOrSeed === 14 || durationOrSeed === 30 ? seed : durationOrSeed
  session.sim = createState(actualSeed, durationDays)
  resetSnaps(session.sim.seed)
  clearSave()
  placeAtStart()
  const st = store()
  st.set({ screen: 'playing', messages: [], flashes: [], card: null, modal: null, menu: null, summary: null, endingStage: null, placedMeal: null, paused: false, zoomRoom: null, mealSelection: [] })
  st.refreshHud()
  st.say('System', `Day 1, Monday ${formatClock(session.sim.minute)}. His girlfriend is away for ${durationDays} days. Keep Wessel happy until she is back.`)
  bubble('Good morning, apartment.')
  saveGame(session.sim)
  st.set({ hasSave: true, lastSave: Date.now() })
}

export function resumeGame(): boolean {
  const f = loadGame()
  if (!f) return false
  session.sim = f.sim
  placeAtStart()
  const st = store()
  st.set({ screen: 'playing', messages: [], flashes: [], card: null, modal: null, menu: null, summary: null, endingStage: null, placedMeal: null, paused: false })
  st.refreshHud()
  st.say('System', `Resumed: day ${f.sim.day}, ${formatClock(f.sim.minute)}.`)
  return true
}

// ---------------------------------------------------------------------------------------------
// Ending: girlfriend comes home, then the recap
// ---------------------------------------------------------------------------------------------
const ENDING_POSE: Record<string, PoseId> = {
  couchPotato: 'lounge', muscular: 'flex', wellFed: 'stomachRub', musician: 'guitar', happy: 'wave',
  veryHappy: 'cheer', extremelyHappy: 'cheer', overthinker: 'hesitate', dirty: 'pleased', clean: 'pleased',
}

export function startEnding() {
  const s = sim()
  const summary = monthSummary(s)
  recordRun(s.seed, summary)
  clearSave()
  resetFx()
  const st = store()
  st.set({ screen: 'ending', endingStage: 'arrival', summary, card: null, menu: null, modal: null, zoomRoom: 'hall', hasSave: false, bubble: null, thought: null })
  wessel.visible = true
  const pose = ENDING_POSE[summary.ending] ?? 'wave'
  const couch = summary.ending === 'couchPotato'
  wessel.x = 3.15; wessel.z = 9.2; wessel.yaw = 0; wessel.pose = 'stand'
  girlfriend.visible = true
  girlfriend.x = SPOTS.outside[0]; girlfriend.z = SPOTS.outside[1] + 0.2; girlfriend.yaw = Math.PI
  actorW.job = job('scene', 'Welcome home', [
    { k: 'pose', pose: 'stand', seconds: 1.2 },
    { k: 'pose', pose: couch ? 'slump' : pose, seconds: 4.5, prop: summary.ending === 'musician' ? 'guitar' : couch ? 'chips' : null },
    { k: 'pose', pose: 'hug', seconds: 60 },
  ])
  actorG.job = job('scene', 'Arrival', [
    call(() => { fx.doorTarget = 1; sfx.door() }),
    { k: 'pose', pose: 'stand', seconds: 0.6 },
    { k: 'walk', to: [3.0, 10.4], yaw: Math.PI },
    call(() => { fx.doorTarget = 0; sfx.chime() }),
    { k: 'pose', pose: 'wave', seconds: 2.0 },
    { k: 'walk', to: [3.12, 9.75], yaw: Math.PI },
    call(() => { store().set({ endingStage: 'still' }) }),
    { k: 'pose', pose: 'hug', seconds: 60 },
  ])
}

interface RecapScene { room: 'kitchen' | 'living' | 'bathroom'; gf: { at: [number, number]; yaw: number; pose: PoseId; prop?: PropId }; w: { at: [number, number]; yaw: number; pose: PoseId; prop?: PropId } }
const RECAP_SCENES: RecapScene[] = [
  { room: 'kitchen', gf: { at: SPOTS.stove, yaw: -Math.PI / 2, pose: 'cook', prop: 'spatula' }, w: { at: [1.25, 4.75], yaw: -Math.PI * 0.75, pose: 'stand', prop: 'cup' } },
  { room: 'living', gf: { at: [6.4, 5.85], yaw: -Math.PI / 2, pose: 'sit' }, w: { at: [6.4, 4.95], yaw: -Math.PI / 2, pose: 'sitTalk' } },
  { room: 'bathroom', gf: { at: [1.3, 10.55], yaw: Math.PI, pose: 'washHair', prop: 'towel' }, w: { at: [1.0, 11.4], yaw: Math.PI * 0.85, pose: 'stand' } },
]

export function startRecap() {
  const st = store()
  st.set({ screen: 'recap', endingStage: null })
  recapTimer = 0
  recapScene = -1
  actorW.job = null
  actorG.job = null
}

function tickRecap(dt: number) {
  recapTimer -= dt
  if (recapTimer > 0) return
  recapTimer = 9
  recapScene = (recapScene + 1) % RECAP_SCENES.length
  const sc = RECAP_SCENES[recapScene]
  for (const [d, p] of [[girlfriend, sc.gf], [wessel, sc.w]] as const) {
    d.visible = true
    d.x = p.at[0]; d.z = p.at[1]; d.yaw = p.yaw; d.pose = p.pose; d.prop = p.prop ?? null; d.poseT = 0
  }
  fx.stoveOn = sc.room === 'kitchen'
  store().set({ zoomRoom: sc.room })
}

export function backToTitle() {
  resetFx()
  actorW.job = null
  actorG.job = null
  girlfriend.visible = false
  store().set({ screen: 'title', summary: null, endingStage: null, zoomRoom: null, card: null, modal: null, menu: null })
}

/** Small test/debug surface used by the smoke test (window.__wessel). */
export const debug = {
  get job() { return actorW.job ? { kind: actorW.job.kind, label: actorW.job.label, step: actorW.job.idx } : null },
  get wessel() { return { x: wessel.x, z: wessel.z, pose: wessel.pose, visible: wessel.visible } },
  cancelIdle() { if (actorW.job?.kind === 'idle') { resetFx(); actorW.job = null } pauseLeft = 99999 },
  resumeIdle() { pauseLeft = 0 },
  snapshotsPerDay: SNAPSHOTS.max,
}
