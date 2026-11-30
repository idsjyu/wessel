/**
 * Pure simulation rules for Wessel. No React, no Three.js: everything here operates on a plain
 * `SimState` object so it can be saved, resumed and unit-tested. All numbers come from
 * `config.ts`.
 */
import {
  ACTIONS, BEANS, CLOCK, DAILY, ENDINGS, EVENTS, GAUGES, HINTS, INSTRUMENTS, MEAL, PASSIVE,
  SCORING, SHOWER, STATS, STAT_KEYS, STAT_LABELS, WEEKLY,
  type ActionId, type Effects, type EndingId, type GameDuration, type StatKey,
} from './config'

export interface Delta { stat: StatKey; delta: number; cause: string }

export interface DayRecord {
  day: number
  avgHappiness: number
  stamp: boolean
  combo: number
  coffee: number
}

export interface WeekRecord { week: number; social: number; climbs: number }

export interface SimState {
  version: 1
  /** mulberry32 state — makes every run reproducible from its seed and resumable from a save. */
  rng: number
  seed: number
  durationDays: GameDuration
  day: number
  /** Minutes since midnight of the current day; may briefly exceed 1440 before he lies down. */
  minute: number
  stats: Record<StatKey, number>
  beans: number
  week: { index: number; social: number; climbs: number }
  gauges: { acoustic: number; bass: number; acousticDone: boolean; bassDone: boolean }
  today: { hSum: number; sampled: number; coffee: number; worked: boolean; missedWork: boolean }
  days: DayRecord[]
  weeks: WeekRecord[]
  stamps: number
  combo: number
  longestCombo: number
  comboPoints: number
  monthSums: Record<StatKey, number>
  monthMinutes: number
  totals: {
    climbs: number; social: number; instrumentSessions: number; instrumentKinds: string[]
    outings: number; showers: number; refusals: number; baths: number; meals: number
    coffees: number; workDays: number; missedWork: number
  }
  /** Absolute waking minutes counter (only advances while awake). */
  awakeMinutes: number
  lastVideoCallAwake: number
  /** Absolute in-game minute of the last time each chance event fired. */
  lastEvent: Record<string, number>
  lastAmbient: number
  finished: boolean
}

// ---------------------------------------------------------------------------------------------
// Basics
// ---------------------------------------------------------------------------------------------
export function createState(seed = (Math.random() * 2 ** 32) >>> 0, durationDays: GameDuration = CLOCK.totalDays): SimState {
  return {
    version: 1, rng: seed >>> 0, seed: seed >>> 0, durationDays,
    day: 1, minute: CLOCK.wakeMinute,
    stats: { ...STATS.start },
    beans: BEANS.start,
    week: { index: 1, social: 0, climbs: 0 },
    gauges: { acoustic: 0, bass: 0, acousticDone: false, bassDone: false },
    today: freshToday(),
    days: [], weeks: [],
    stamps: 0, combo: 0, longestCombo: 0, comboPoints: 0,
    monthSums: { happiness: 0, stress: 0, fullness: 0, muscle: 0, wesselClean: 0, homeClean: 0 },
    monthMinutes: 0,
    totals: {
      climbs: 0, social: 0, instrumentSessions: 0, instrumentKinds: [], outings: 0, showers: 0,
      refusals: 0, baths: 0, meals: 0, coffees: 0, workDays: 0, missedWork: 0,
    },
    awakeMinutes: 0, lastVideoCallAwake: 0,
    lastEvent: {}, lastAmbient: -1e9,
    finished: false,
  }
}

function freshToday(): SimState['today'] {
  return { hSum: 0, sampled: 0, coffee: 0, worked: false, missedWork: false }
}

/** Deterministic PRNG step (mulberry32). */
export function random(s: SimState): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0
  let t = s.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function clampStat(stat: StatKey, v: number): number {
  if (stat === 'muscle') return Math.max(STATS.min, v)
  return Math.min(STATS.max, Math.max(STATS.min, v))
}

export const absMinute = (s: SimState) => (s.day - 1) * 1440 + s.minute
export const weekdayIndex = (s: SimState, day = s.day) => (CLOCK.firstWeekday + day - 1) % 7
export const isWorkday = (s: SimState, day = s.day) => (CLOCK.workdays as readonly number[]).includes(weekdayIndex(s, day))
export const dayOfWeekNumber = (s: SimState) => ((s.day - 1) % WEEKLY.daysPerWeek) + 1
export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function formatClock(minute: number): string {
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** Apply a set of stat changes, clamped, and report the ACTUAL change for each stat. */
export function applyEffects(s: SimState, effects: Effects, cause: string): Delta[] {
  const out: Delta[] = []
  for (const stat of STAT_KEYS) {
    const raw = effects[stat]
    if (!raw) continue
    const before = s.stats[stat]
    s.stats[stat] = clampStat(stat, before + raw)
    out.push({ stat, delta: Math.round((s.stats[stat] - before) * 10) / 10, cause })
  }
  return out
}

export function describeDelta(d: Delta): string {
  const sign = d.delta > 0 ? '+' : ''
  return `${STAT_LABELS[d.stat]} ${sign}${Math.round(d.delta)}`
}

// ---------------------------------------------------------------------------------------------
// Passive change
// ---------------------------------------------------------------------------------------------
export function happinessDecayMultiplier(stats: Record<StatKey, number>): number {
  const c = PASSIVE.happinessDecay
  let m = 1
  if (stats.stress >= c.stressSevere.atOrAbove) m += c.stressSevere.extra
  else if (stats.stress >= c.stressHigh.atOrAbove) m += c.stressHigh.extra
  if (stats.fullness <= c.hungry.atOrBelow) m += c.hungry.extra
  return m
}

export function homeDecayMultiplier(stats: Record<StatKey, number>): number {
  const r = PASSIVE.homeDirtiedByWessel
  return stats.wesselClean <= r.wesselCleanAtOrBelow ? r.multiplier : 1
}

/**
 * Advance the clock while Wessel is awake. Passive change is applied continuously in small
 * slices so multipliers react to thresholds as they are crossed. Happiness is sampled for the
 * daily average.
 */
export function advanceAwake(s: SimState, minutes: number): void {
  let left = minutes
  while (left > 1e-9) {
    const dt = Math.min(left, 2)
    left -= dt
    const f = dt / PASSIVE.wakingMinutes
    const p = PASSIVE.perDay
    s.stats.happiness = clampStat('happiness', s.stats.happiness + p.happiness * f * happinessDecayMultiplier(s.stats))
    s.stats.stress = clampStat('stress', s.stats.stress + p.stress * f)
    s.stats.fullness = clampStat('fullness', s.stats.fullness + p.fullness * f)
    s.stats.muscle = clampStat('muscle', s.stats.muscle + p.muscle * f)
    s.stats.homeClean = clampStat('homeClean', s.stats.homeClean + p.homeClean * f * homeDecayMultiplier(s.stats))
    s.stats.wesselClean = clampStat('wesselClean', s.stats.wesselClean + p.wesselClean * f)
    s.minute += dt
    s.awakeMinutes += dt
    s.today.hSum += s.stats.happiness * dt
    s.today.sampled += dt
    for (const k of STAT_KEYS) s.monthSums[k] += s.stats[k] * dt
    s.monthMinutes += dt
  }
}

// ---------------------------------------------------------------------------------------------
// Day and week boundaries
// ---------------------------------------------------------------------------------------------
export interface BoundaryResult {
  deltas: Delta[]
  messages: string[]
  record: DayRecord
  newWeek: boolean
  finished: boolean
}

/**
 * Called when Wessel lies down for the night (at or after midnight, or earlier via "Go to
 * sleep"). Evaluates the day, then moves the clock to the configured wake time of the next day and evaluates the
 * week boundary when a new week starts.
 */
export function endDay(s: SimState): BoundaryResult {
  const deltas: Delta[] = []
  const messages: string[] = []
  const avg = s.today.sampled > 0 ? s.today.hSum / s.today.sampled : s.stats.happiness
  const stamp = avg >= SCORING.stampAverageHappiness
  if (stamp) {
    s.stamps += 1
    s.combo += 1
    s.longestCombo = Math.max(s.longestCombo, s.combo)
    s.comboPoints += SCORING.comboBonus * (s.combo - 1)
    messages.push(s.combo > 1 ? `Stamp earned! Combo x${s.combo}.` : 'Stamp earned! Average happiness 90+.')
  } else {
    if (s.combo > 0) messages.push(`No stamp today (average happiness ${Math.round(avg)}). Combo reset.`)
    else messages.push(`No stamp today (average happiness ${Math.round(avg)}).`)
    s.combo = 0
  }
  const record: DayRecord = { day: s.day, avgHappiness: Math.round(avg * 10) / 10, stamp, combo: s.combo, coffee: s.today.coffee }
  s.days.push(record)
  if (s.today.coffee === 0) {
    deltas.push(...applyEffects(s, { happiness: DAILY.noCoffeeHappiness }, 'No coffee all day'))
  }
  if (s.day >= s.durationDays) {
    s.finished = true
    closeWeekIfComplete(s, deltas, messages, true)
    return { deltas, messages, record, newWeek: false, finished: true }
  }
  s.day += 1
  s.minute = CLOCK.wakeMinute
  s.today = freshToday()
  const newWeek = (s.day - 1) % WEEKLY.daysPerWeek === 0
  if (newWeek) closeWeekIfComplete(s, deltas, messages, false)
  return { deltas, messages, record, newWeek, finished: false }
}

function closeWeekIfComplete(s: SimState, deltas: Delta[], messages: string[], monthEnd: boolean): void {
  // At month end only a fully completed week is evaluated (day 28 closes week 4; days 29–30 are partial).
  if (monthEnd && s.day % WEEKLY.daysPerWeek !== 0) return
  s.weeks.push({ week: s.week.index, social: s.week.social, climbs: s.week.climbs })
  if (!monthEnd) {
    if (s.week.social === 0) {
      deltas.push(...applyEffects(s, { happiness: WEEKLY.noSocialHappiness }, `Week ${s.week.index}: no social activities`))
    }
    if (s.week.climbs < WEEKLY.climbsTarget) {
      deltas.push(...applyEffects(s, { stress: WEEKLY.tooFewClimbsStress }, `Week ${s.week.index}: only ${s.week.climbs} climbing trip${s.week.climbs === 1 ? '' : 's'}`))
    }
    messages.push(`Week ${s.week.index + 1} begins.`)
  }
  s.week = { index: s.week.index + 1, social: 0, climbs: 0 }
}

// ---------------------------------------------------------------------------------------------
// Work
// ---------------------------------------------------------------------------------------------
export type WorkStatus = 'offDay' | 'pending' | 'done' | 'missed'
export function workStatus(s: SimState): WorkStatus {
  if (!isWorkday(s)) return 'offDay'
  if (s.today.worked) return 'done'
  if (s.today.missedWork) return 'missed'
  if (s.minute > CLOCK.workEndMinute - CLOCK.workMinShiftMinutes) return 'missed'
  return 'pending'
}

/** Minutes a work trip would take if he left now (until 18:00, at least the minimum shift). */
export function workDuration(s: SimState): number {
  const start = Math.max(s.minute, 0)
  return Math.max(CLOCK.workMinShiftMinutes, CLOCK.workEndMinute - start)
}

/** True when sending him on this outing now would make him skip weekday work. */
export function outingConflictsWithWork(s: SimState, id: ActionId): boolean {
  if (id === 'work' || !ACTIONS[id].outing) return false
  if (workStatus(s) !== 'pending') return false
  return s.minute + ACTIONS[id].minutes > CLOCK.workStartMinute
}

export function markMissedWork(s: SimState): Delta[] {
  if (s.today.missedWork || s.today.worked || !isWorkday(s)) return []
  s.today.missedWork = true
  s.totals.missedWork += 1
  return applyEffects(s, { stress: DAILY.missedWorkStress }, 'Skipped work')
}

export function outingDuration(s: SimState, id: ActionId): number {
  return id === 'work' ? workDuration(s) : ACTIONS[id].minutes
}

/** Why an outing is not available right now, or null when it is. */
export function outingBlockedReason(s: SimState, id: ActionId): string | null {
  if (id === 'work') {
    const st = workStatus(s)
    if (st === 'offDay') return 'No work today: it is the weekend.'
    if (st === 'done') return 'Already worked today.'
    if (st === 'missed') return 'Too late for work today.'
    return null
  }
  if (s.minute + outingDuration(s, id) > CLOCK.latestOutingEnd) return 'Too late to go out tonight.'
  return null
}

// ---------------------------------------------------------------------------------------------
// Social
// ---------------------------------------------------------------------------------------------
export function addSocial(s: SimState, source: 'climb' | 'other', cause: string): Delta[] {
  s.week.social += 1
  s.totals.social += 1
  const n = s.week.social
  if (source === 'climb') {
    return applyEffects(s, { stress: n === 1 ? WEEKLY.climbFriendsStressFirst : WEEKLY.climbFriendsStressLater }, cause)
  }
  return n >= 2 ? applyEffects(s, { stress: WEEKLY.socialStressFromSecond }, `${cause} (2nd+ social this week)`) : []
}

// ---------------------------------------------------------------------------------------------
// Chance helpers
// ---------------------------------------------------------------------------------------------
function chanceEvent(s: SimState, key: string, p: number): boolean {
  const last = s.lastEvent[key]
  if (last !== undefined && absMinute(s) - last < EVENTS.repeatCooldownMinutes) return false
  if (random(s) < p) {
    s.lastEvent[key] = absMinute(s)
    return true
  }
  return false
}

export function rollShowerRefusal(s: SimState): string | null {
  if (random(s) < SHOWER.refuseChance) {
    s.totals.refusals += 1
    return SHOWER.refuseLines[Math.floor(random(s) * SHOWER.refuseLines.length)]
  }
  return null
}

export interface BeanCheck { ok: boolean; deltas: Delta[]; message?: string }
/** Before making coffee: no beans left, or a 10% chance the jar turns out to be empty. */
export function checkBeans(s: SimState): BeanCheck {
  let empty = s.beans < BEANS.perCup
  let surprise = false
  if (!empty && chanceEvent(s, 'noBeans', EVENTS.noBeans.chance)) { empty = true; surprise = true }
  if (!empty) return { ok: true, deltas: [] }
  s.beans = 0
  return {
    ok: false,
    deltas: applyEffects(s, EVENTS.noBeans.effects, 'No coffee beans'),
    message: surprise ? 'The jar... is empty?! He was sure there was more.' : 'The bean jar is empty. Buy or roast more.',
  }
}

// ---------------------------------------------------------------------------------------------
// Action resolution
// ---------------------------------------------------------------------------------------------
export interface ActionPayload { foods?: string[]; hungryBefore?: boolean }
export interface SimEvent { id: string; title: string; text: string; deltas: Delta[] }
export interface ActionResult { deltas: Delta[]; lines: string[]; events: SimEvent[] }

export function completeAction(s: SimState, id: ActionId, payload: ActionPayload = {}): ActionResult {
  const def = ACTIONS[id]
  const deltas: Delta[] = []
  const lines: string[] = []
  const events: SimEvent[] = []
  const label = def.label
  switch (id) {
    case 'meal': {
      const foods = (payload.foods ?? []).slice(0, MEAL.maxItemsPerMeal)
      let disliked = 0
      for (const fid of foods) {
        const food = MEAL.foods.find(f => f.id === fid)
        if (!food) continue
        deltas.push(...applyEffects(s, MEAL.groupEffects[food.group], food.label))
        if (food.group === 'disliked') disliked += 1
      }
      s.totals.meals += 1
      if (foods.includes('salad')) lines.push('I like salad.')
      if (disliked === foods.length && foods.length > 0) lines.push(foods.includes('salad') ? '...and yet. Not tasty. And now I am full.' : 'Not tasty... and now I am full.')
      else if (disliked > 0) lines.push('Half delicious. Half... a learning experience.')
      else lines.push('Delicious. I will remember this meal.')
      return { deltas, lines, events }
    }
    case 'coffee':
      s.beans = Math.max(0, s.beans - BEANS.perCup)
      s.today.coffee += 1
      s.totals.coffees += 1
      break
    case 'roast':
      s.beans = Math.min(BEANS.max, s.beans + BEANS.roastAmount)
      break
    case 'buyCoffee':
      s.beans = Math.min(BEANS.max, s.beans + BEANS.purchaseAmount)
      s.today.coffee += 1
      s.totals.coffees += 1
      break
    case 'bath':
      s.totals.baths += 1
      break
    case 'shower':
      s.totals.showers += 1
      break
    case 'videoCall':
      s.lastVideoCallAwake = s.awakeMinutes
      break
    case 'work':
      s.today.worked = true
      s.totals.workDays += 1
      break
  }
  deltas.push(...applyEffects(s, def.effects, label))

  if (INSTRUMENTS.includes(id)) {
    s.totals.instrumentSessions += 1
    if (!s.totals.instrumentKinds.includes(id)) s.totals.instrumentKinds.push(id)
  }
  if (id === 'acoustic' || id === 'bass') {
    const g = s.gauges
    g[id] = Math.min(GAUGES.max, g[id] + GAUGES.perSession)
    const doneKey = id === 'acoustic' ? 'acousticDone' : 'bassDone'
    if (g[id] >= GAUGES.max && !g[doneKey]) {
      g[doneKey] = true
      const d = applyEffects(s, { happiness: GAUGES.completionBonus }, `${id === 'acoustic' ? 'Acoustic' : 'Bass'} gauge full`)
      deltas.push(...d)
      events.push({ id: `${id}Mastered`, title: id === 'acoustic' ? 'Acoustic mastery!' : 'Bass mastery!', text: 'The gauge is full. He finally nailed the whole song.', deltas: d })
    }
  }
  if (def.outing) s.totals.outings += 1
  if (id === 'climbSolo' || id === 'climbFriends') {
    s.week.climbs += 1
    s.totals.climbs += 1
    if (id === 'climbFriends') deltas.push(...addSocial(s, 'climb', 'Climbing with friends'))
    if (chanceEvent(s, 'climbCompliment', EVENTS.climbCompliment.chance)) {
      const d = applyEffects(s, EVENTS.climbCompliment.effects, 'Compliment at the gym')
      deltas.push(...d)
      events.push({ id: 'climbCompliment', title: 'A stranger at the gym', text: '"Wow, that heel hook was so clean!" Wessel will replay this for weeks.', deltas: d })
    }
  }
  if (id === 'boardGames') deltas.push(...addSocial(s, 'other', 'Board game night'))
  if (id === 'work' && chanceEvent(s, 'workJoke', EVENTS.workJoke.chance)) {
    const d = applyEffects(s, EVENTS.workJoke.effects, 'Joke landed at work')
    deltas.push(...d)
    events.push({ id: 'workJoke', title: 'The joke landed', text: 'Someone actually laughed at his joke in the meeting. A real laugh!', deltas: d })
  }
  if (id === 'shower') {
    const p = payload.hungryBefore ? EVENTS.showerThought.hungryChance : EVENTS.showerThought.chance
    if (chanceEvent(s, 'showerThought', p)) {
      const d = applyEffects(s, EVENTS.showerThought.effects, 'Spiralling shower thought')
      deltas.push(...d)
      events.push({
        id: 'showerThought', title: 'A heavy shower thought',
        text: 'Under the water, a news story about transgender rights pops into his head. He keeps worrying about the people affected and cannot stop spiralling.',
        deltas: d,
      })
    }
  }
  lines.push(def.doneLine)
  return { deltas, lines, events }
}

// ---------------------------------------------------------------------------------------------
// Ambient phone events
// ---------------------------------------------------------------------------------------------
export type AmbientId = 'howAreYou' | 'boardGameInvite'
/**
 * Roll for ambient phone events over `minutes` of idle, at-home, awake time. Returns at most one.
 */
export function rollAmbient(s: SimState, minutes: number): AmbientId | null {
  const now = absMinute(s)
  if (now - s.lastAmbient < EVENTS.globalAmbientGapMinutes) return null
  const hours = minutes / 60
  const inv = EVENTS.boardGameInvite
  const inviteWindow = s.minute >= inv.earliestMinute && s.minute <= inv.latestMinute &&
    !(isWorkday(s) && s.minute < CLOCK.workEndMinute && workStatus(s) === 'pending') &&
    s.minute + ACTIONS.boardGames.minutes <= CLOCK.latestOutingEnd
  const cool = (key: string, cd: number) => s.lastEvent[key] === undefined || now - s.lastEvent[key] >= cd
  if (inviteWindow && cool('boardGameInvite', inv.cooldownMinutes) && random(s) < 1 - Math.pow(1 - inv.chancePerHour, hours)) {
    s.lastEvent.boardGameInvite = now
    s.lastAmbient = now
    return 'boardGameInvite'
  }
  const txt = EVENTS.howAreYouText
  if (cool('howAreYou', txt.cooldownMinutes) && random(s) < 1 - Math.pow(1 - txt.chancePerHour, hours)) {
    s.lastEvent.howAreYou = now
    s.lastAmbient = now
    return 'howAreYou'
  }
  return null
}

export function applyHowAreYou(s: SimState): Delta[] {
  return applyEffects(s, EVENTS.howAreYouText.effects, '"Hey, how have you been?" text')
}

// ---------------------------------------------------------------------------------------------
// Thought hints
// ---------------------------------------------------------------------------------------------
export type HintId = 'food' | 'work' | 'climbing' | 'friends' | 'girlfriend'
export function activeHints(s: SimState): HintId[] {
  const out: HintId[] = []
  if (s.stats.fullness <= HINTS.hungryAtOrBelow) out.push('food')
  if (workStatus(s) === 'pending' && s.minute >= CLOCK.workStartMinute - HINTS.workLeadMinutes && s.minute < CLOCK.workStartMinute) out.push('work')
  const dow = dayOfWeekNumber(s)
  const expected = Math.ceil((WEEKLY.climbsTarget * dow) / WEEKLY.daysPerWeek) - HINTS.climbingSlack
  if (s.week.climbs < expected || (dow >= WEEKLY.daysPerWeek - 1 && s.week.climbs < WEEKLY.climbsTarget)) out.push('climbing')
  if (s.week.social === 0 && dow > HINTS.socialDaysWithout) out.push('friends')
  if (s.awakeMinutes - s.lastVideoCallAwake >= HINTS.girlfriendAfterMinutes) out.push('girlfriend')
  return out
}

// ---------------------------------------------------------------------------------------------
// Month summary & endings
// ---------------------------------------------------------------------------------------------
export function monthAverage(s: SimState, stat: StatKey): number {
  return s.monthMinutes > 0 ? s.monthSums[stat] / s.monthMinutes : s.stats[stat]
}

export function averageDailyHappiness(s: SimState): number {
  if (!s.days.length) return monthAverage(s, 'happiness')
  return s.days.reduce((n, d) => n + d.avgHappiness, 0) / s.days.length
}

export function computeScore(s: SimState): number {
  return Math.round(s.stamps * SCORING.pointsPerStamp + s.comboPoints + averageDailyHappiness(s) * SCORING.averageHappinessWeight)
}

export function computeEnding(s: SimState): EndingId {
  const avg = (k: StatKey) => monthAverage(s, k)
  for (const id of ENDINGS.ruleOrder) {
    if (id === 'extremelyHappy' && s.longestCombo >= ENDINGS.extremelyHappyCombo) return id
    if (id === 'veryHappy' && s.longestCombo >= ENDINGS.veryHappyCombo) return id
    if (id === 'couchPotato') {
      const c = ENDINGS.couchPotato
      if (avg('happiness') < c.maxAvgHappiness && avg('muscle') < c.maxAvgMuscle && s.totals.outings < c.maxOutings) return id
    }
    if (id === 'musician') {
      const m = ENDINGS.musician
      if (s.totals.instrumentSessions >= m.minSessions && s.totals.instrumentKinds.length >= m.minKinds) return id
    }
    if (id === 'dirty' && avg('wesselClean') <= ENDINGS.dirtyMaxAvgClean) return id
  }
  let best: EndingId = ENDINGS.tieBreakOrder[0]
  let bestValue = -Infinity
  for (const id of ENDINGS.tieBreakOrder) {
    const c = ENDINGS.contest[id]
    if (!c) continue
    const v = avg(c.stat) / c.divisor
    if (v > bestValue + 1e-9) { best = id; bestValue = v }
  }
  return best
}

export interface MonthSummary {
  durationDays: GameDuration
  ending: EndingId
  title: string
  caption: string
  score: number
  stamps: number
  longestCombo: number
  avgHappiness: number
  climbs: number
  social: number
  days: DayRecord[]
}

export function monthSummary(s: SimState): MonthSummary {
  const ending = computeEnding(s)
  return {
    durationDays: s.durationDays,
    ending, title: ENDINGS.titles[ending], caption: ENDINGS.captions[ending],
    score: computeScore(s), stamps: s.stamps, longestCombo: s.longestCombo,
    avgHappiness: Math.round(averageDailyHappiness(s) * 10) / 10,
    climbs: s.totals.climbs, social: s.totals.social, days: s.days.slice(),
  }
}

/** Validate/repair a parsed save so a corrupted or older save can never crash the game. */
export function reviveState(raw: unknown): SimState | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<SimState>
  if (r.version !== 1 || typeof r.day !== 'number' || !r.stats) return null
  const durationDays = r.durationDays === 14 || r.durationDays === 30 ? r.durationDays : CLOCK.totalDays
  const base = createState(typeof r.seed === 'number' ? r.seed : 1, durationDays)
  const merged = { ...base, ...r, stats: { ...base.stats, ...r.stats }, totals: { ...base.totals, ...r.totals },
    gauges: { ...base.gauges, ...r.gauges }, today: { ...base.today, ...r.today }, week: { ...base.week, ...r.week } } as SimState
  for (const k of STAT_KEYS) if (!Number.isFinite(merged.stats[k])) merged.stats[k] = STATS.start[k]
  return merged
}
