/**
 * UI-facing game store (Zustand). Holds what React needs to render: screen, menus, messages,
 * stat flashes and a throttled HUD view of the simulation. The simulation itself lives in
 * `session.sim` and is advanced by the behaviour controller (`brain.ts`).
 */
import { create } from 'zustand'
import { STAT_KEYS, type StatKey } from '../sim/config'
import {
  activeHints, createState, isWorkday, workStatus, type DayRecord, type Delta, type HintId, type MonthSummary,
  type SimState, type WorkStatus,
} from '../sim/engine'
import type { ObjectId, RoomId } from '../world/layout'

export type Screen = 'title' | 'playing' | 'ending' | 'recap'
export type Speaker = 'Wessel' | 'System' | 'Phone' | 'Event'
export interface Msg { id: number; speaker: Speaker; text: string; deltas?: Delta[] }
export interface Flash { id: number; stat: StatKey | 'social' | 'climbs'; delta: number; cause: string; at: number }

export interface HudView {
  day: number; durationDays: number; minute: number; workday: boolean
  stats: Record<StatKey, number>
  beans: number
  weekIndex: number; weekSocial: number; weekClimbs: number
  stamps: number; combo: number; longestCombo: number
  days: DayRecord[]
  gauges: SimState['gauges']
  hints: HintId[]
  work: WorkStatus
}

export type Card =
  | { kind: 'event'; title: string; text: string; deltas: Delta[]; icon: string; tone?: 'good' | 'bad' }
  | { kind: 'away'; title: string; text: string; icon: string }
  | { kind: 'night'; day: number; avg: number; stamp: boolean; combo: number; lines: string[]; deltas: Delta[] }

export type Modal =
  | { kind: 'invite' }
  | { kind: 'credits' }
  | { kind: 'leaderboard' }
  | { kind: 'help' }
  | { kind: 'restart' }

export const session: { sim: SimState } = { sim: createState(1) }

export function hudFrom(s: SimState): HudView {
  const stats = {} as Record<StatKey, number>
  for (const k of STAT_KEYS) stats[k] = s.stats[k]
  return {
    day: s.day, durationDays: s.durationDays, minute: s.minute, workday: isWorkday(s), stats, beans: s.beans,
    weekIndex: s.week.index, weekSocial: s.week.social, weekClimbs: s.week.climbs,
    stamps: s.stamps, combo: s.combo, longestCombo: s.longestCombo, days: s.days.slice(),
    gauges: { ...s.gauges }, hints: activeHints(s), work: workStatus(s),
  }
}

interface GameStore {
  screen: Screen
  paused: boolean
  speed: number
  menu: { id: ObjectId; x: number; y: number } | null
  hovered: ObjectId | null
  modal: Modal | null
  card: Card | null
  messages: Msg[]
  flashes: Flash[]
  hud: HudView
  status: string
  zoomRoom: RoomId | null
  mealSelection: string[]
  placedMeal: string[] | null
  muted: boolean
  settingsOpen: boolean
  summary: MonthSummary | null
  endingStage: 'arrival' | 'still' | null
  toast: string | null
  /** Speech bubble above Wessel. */
  bubble: { id: number; text: string } | null
  /** Thought-bubble hint icon above Wessel. */
  thought: HintId | null
  lastSave: number
  hasSave: boolean
  set: (p: Partial<GameStore>) => void
  say: (speaker: Speaker, text: string, deltas?: Delta[]) => void
  flash: (deltas: Delta[]) => void
  flashCount: (stat: 'social' | 'climbs', delta: number, cause: string) => void
  refreshHud: () => void
}

let nextId = 1
export const useGame = create<GameStore>((set, get) => ({
  screen: 'title',
  paused: false,
  speed: 1,
  menu: null,
  hovered: null,
  modal: null,
  card: null,
  messages: [],
  flashes: [],
  hud: hudFrom(session.sim),
  status: '',
  zoomRoom: null,
  mealSelection: [],
  placedMeal: null,
  muted: false,
  settingsOpen: false,
  summary: null,
  endingStage: null,
  toast: null,
  bubble: null,
  thought: null,
  lastSave: 0,
  hasSave: false,
  set: p => set(p),
  say: (speaker, text, deltas) => {
    const msgs = [...get().messages, { id: nextId++, speaker, text, deltas }]
    set({ messages: msgs.slice(-6) })
  },
  flash: deltas => {
    if (!deltas.length) return
    const now = performance.now()
    const fresh = deltas.filter(d => Math.abs(d.delta) >= 0.5).map(d => ({ id: nextId++, stat: d.stat, delta: d.delta, cause: d.cause, at: now }))
    set({ flashes: [...get().flashes.filter(f => now - f.at < 4000), ...fresh] })
  },
  flashCount: (stat, delta, cause) => {
    const now = performance.now()
    set({ flashes: [...get().flashes.filter(f => now - f.at < 4000), { id: nextId++, stat, delta, cause, at: now }] })
  },
  refreshHud: () => set({ hud: hudFrom(session.sim) }),
}))

/** The clock (and Wessel) freeze while a menu or a blocking dialog is open. */
export function timeFrozen(s: Pick<GameStore, 'paused' | 'menu' | 'modal' | 'screen' | 'settingsOpen'>): boolean {
  return s.screen !== 'playing' || s.paused || !!s.menu || !!s.modal
}
