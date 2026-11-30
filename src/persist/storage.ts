/**
 * Local-only persistence: the current run, completed-run history (local leaderboard) and the
 * recap snapshots. Everything is stored in localStorage; nothing leaves the device.
 */
import { SNAPSHOTS } from '../sim/config'
import { reviveState, type MonthSummary, type SimState } from '../sim/engine'

const SAVE_KEY = 'wessel.save.v1'
const HISTORY_KEY = 'wessel.history.v1'
const SNAP_KEY = 'wessel.snaps.v1'
const PREFS_KEY = 'wessel.prefs.v1'

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch { return null }
}
function write(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

// ---------------------------------------------------------------------------------------------
// Save game
// ---------------------------------------------------------------------------------------------
export interface SaveFile { sim: SimState; savedAt: number }

export function saveGame(sim: SimState): boolean {
  return write(SAVE_KEY, { sim, savedAt: Date.now() } satisfies SaveFile)
}
export function loadGame(): SaveFile | null {
  const f = read<SaveFile>(SAVE_KEY)
  if (!f) return null
  const sim = reviveState(f.sim)
  if (!sim || sim.finished) return null
  return { sim, savedAt: f.savedAt ?? 0 }
}
export function hasSave(): boolean { return !!loadGame() }
export function clearSave(): void { try { localStorage.removeItem(SAVE_KEY) } catch { /* ignore */ } }

// ---------------------------------------------------------------------------------------------
// Run history / local leaderboard
// ---------------------------------------------------------------------------------------------
export interface RunRecord {
  id: string
  finishedAt: number
  score: number
  stamps: number
  longestCombo: number
  avgHappiness: number
  title: string
  ending: string
  climbs: number
  social: number
}

export function loadHistory(): RunRecord[] {
  const h = read<RunRecord[]>(HISTORY_KEY)
  return Array.isArray(h) ? h : []
}
export function recordRun(seed: number, s: MonthSummary): RunRecord {
  const rec: RunRecord = {
    id: `${seed}-${Date.now()}`, finishedAt: Date.now(), score: s.score, stamps: s.stamps, longestCombo: s.longestCombo,
    avgHappiness: s.avgHappiness, title: s.title, ending: s.ending, climbs: s.climbs, social: s.social,
  }
  const all = [...loadHistory().filter(r => !r.id.startsWith(`${seed}-`)), rec]
  write(HISTORY_KEY, all.slice(-50))
  return rec
}
export function leaderboard(): RunRecord[] {
  return loadHistory().slice().sort((a, b) => b.score - a.score || b.stamps - a.stamps || a.finishedAt - b.finishedAt).slice(0, 10)
}

// ---------------------------------------------------------------------------------------------
// Snapshots for the recap: stat-changing moments (reservoir sampled) + distinct idle moments
// ---------------------------------------------------------------------------------------------
export interface Snap { img: string; caption: string; day: number; minute: number; kind: string }
export interface SnapStore { seed: number; statSeen: number; stat: Snap[]; idle: Snap[] }

let snapCache: SnapStore | null = null
export function loadSnaps(seed: number): SnapStore {
  if (snapCache && snapCache.seed === seed) return snapCache
  const s = read<SnapStore>(SNAP_KEY)
  snapCache = s && s.seed === seed ? s : { seed, statSeen: 0, stat: [], idle: [] }
  return snapCache
}
export function resetSnaps(seed: number): void {
  snapCache = { seed, statSeen: 0, stat: [], idle: [] }
  write(SNAP_KEY, snapCache)
}

/**
 * Decide whether a new snapshot should be kept BEFORE paying for the capture.
 * Returns a commit function or null.
 */
export function offerSnap(seed: number, kind: string, statChanging: boolean, rand: () => number): ((snap: Snap) => void) | null {
  const store = loadSnaps(seed)
  if (statChanging) {
    store.statSeen += 1
    if (store.stat.length < SNAPSHOTS.statPool) return snap => { store.stat.push(snap); persistSnaps(store) }
    const j = Math.floor(rand() * store.statSeen)
    if (j >= SNAPSHOTS.statPool) return null
    return snap => { store.stat[j] = snap; persistSnaps(store) }
  }
  if (store.idle.some(s => s.kind === kind) || store.idle.length >= SNAPSHOTS.idlePool) return null
  return snap => { store.idle.push(snap); persistSnaps(store) }
}

function persistSnaps(store: SnapStore) {
  if (write(SNAP_KEY, store)) return
  // Storage full: drop filler snapshots first, then the oldest stat ones.
  while (!write(SNAP_KEY, store) && (store.idle.length || store.stat.length)) {
    if (store.idle.length) store.idle.shift()
    else store.stat.shift()
  }
}

/** Up to SNAPSHOTS.max images, stat-changing moments first, then distinct idle moments; chronological. */
export function recapSnaps(seed: number): Snap[] {
  const store = loadSnaps(seed)
  const order = (s: Snap) => s.day * 1440 + s.minute
  const picked = store.stat.slice().sort((a, b) => order(a) - order(b)).slice(0, SNAPSHOTS.max)
  for (const s of store.idle) if (picked.length < SNAPSHOTS.max) picked.push(s)
  return picked.sort((a, b) => order(a) - order(b))
}

// ---------------------------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------------------------
export interface Prefs { muted: boolean; lowWalls: boolean; speed: number }
export function loadPrefs(): Prefs {
  return { muted: false, lowWalls: false, speed: 1, ...(read<Partial<Prefs>>(PREFS_KEY) ?? {}) }
}
export function savePrefs(p: Prefs): void { write(PREFS_KEY, p) }
