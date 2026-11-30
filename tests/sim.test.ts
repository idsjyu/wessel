import { beforeEach, describe, expect, it } from 'vitest'
import { ACTIONS, BEANS, CLOCK, DAILY, MEAL, SHOWER, STATS, WEEKLY } from '../src/sim/config'
import {
  activeHints, advanceAwake, checkBeans, completeAction, computeEnding, createState, endDay, markMissedWork,
  monthSummary, outingBlockedReason, outingConflictsWithWork, reviveState, rollShowerRefusal, workStatus, type SimState,
} from '../src/sim/engine'

let s: SimState
beforeEach(() => { s = createState(12345) })

/** Play out a waking day at constant happiness (no passive decay) and end it. */
function dayAt(state: SimState, happiness: number, coffee = true) {
  state.stats.happiness = happiness
  state.today.hSum = happiness * 960
  state.today.sampled = 960
  if (coffee) state.today.coffee = 1
  return endDay(state)
}

describe('start state and clock', () => {
  it('starts on day 1 at 08:00 with the configured stats', () => {
    expect(s.day).toBe(1)
    expect(s.minute).toBe(CLOCK.wakeMinute)
    expect(s.stats).toEqual(STATS.start)
  })
  it('idle progression applies passive decay while awake and advances the clock', () => {
    const before = { ...s.stats }
    advanceAwake(s, 240)
    expect(s.minute).toBe(CLOCK.wakeMinute + 240)
    expect(s.stats.fullness).toBeLessThan(before.fullness)
    expect(s.stats.homeClean).toBeLessThan(before.homeClean)
    expect(s.today.sampled).toBeCloseTo(240)
  })
  it('stats are clamped to 1..100 except muscle', () => {
    s.stats.happiness = 95
    completeAction(s, 'coffee')
    expect(s.stats.happiness).toBe(100)
    s.stats.muscle = 98
    completeAction(s, 'climbSolo')
    expect(s.stats.muscle).toBe(108)
  })
})

describe('coffee', () => {
  it('uses one cup of beans and counts as the daily coffee', () => {
    const beans = s.beans
    const r = completeAction(s, 'coffee')
    expect(s.beans).toBe(beans - BEANS.perCup)
    expect(s.today.coffee).toBe(1)
    expect(r.deltas.find(d => d.stat === 'happiness')?.delta).toBe(ACTIONS.coffee.effects.happiness)
  })
  it('fails with an empty jar and applies the no-beans penalty', () => {
    s.beans = 0
    const c = checkBeans(s)
    expect(c.ok).toBe(false)
    expect(c.deltas.length).toBeGreaterThan(0)
  })
  it('a day without coffee costs happiness at day end', () => {
    s.stats.happiness = 80
    dayAt(s, 80, false)
    expect(s.stats.happiness).toBe(80 + DAILY.noCoffeeHappiness)
  })
  it('roasting and buying restock beans', () => {
    s.beans = 0
    completeAction(s, 'roast')
    expect(s.beans).toBe(BEANS.roastAmount)
    completeAction(s, 'buyCoffee')
    expect(s.beans).toBe(Math.min(BEANS.max, BEANS.roastAmount + BEANS.purchaseAmount))
  })
})

describe('meals', () => {
  it('two items apply each dish effect separately', () => {
    s.stats.fullness = 10
    s.stats.happiness = 40
    const r = completeAction(s, 'meal', { foods: ['pizza', 'garlic'] })
    const hearty = MEAL.groupEffects.hearty, side = MEAL.groupEffects.side
    expect(s.stats.fullness).toBe(Math.min(100, 10 + hearty.fullness + side.fullness))
    expect(s.stats.happiness).toBe(40 + hearty.happiness + side.happiness)
    expect(r.deltas.map(d => d.cause)).toContain('Pizza')
    expect(r.deltas.map(d => d.cause)).toContain('Garlic')
  })
  it('never applies more than two items', () => {
    s.stats.happiness = 10
    completeAction(s, 'meal', { foods: ['eggs', 'cheese', 'garlic'] })
    expect(s.stats.happiness).toBe(10 + 2 * MEAL.groupEffects.side.happiness)
  })
  it('disliked food lowers happiness but fills him up', () => {
    s.stats.happiness = 50; s.stats.fullness = 20
    const r = completeAction(s, 'meal', { foods: ['salad'] })
    expect(s.stats.happiness).toBe(40)
    expect(s.stats.fullness).toBe(40)
    expect(r.lines.join(' ')).toMatch(/I like salad/)
  })
})

describe('bath vs shower', () => {
  it('bath gives happiness but no cleanliness', () => {
    s.stats.wesselClean = 20
    completeAction(s, 'bath')
    expect(s.stats.wesselClean).toBe(20)
    expect(s.stats.happiness).toBe(STATS.start.happiness + (ACTIONS.bath.effects.happiness ?? 0))
  })
  it('shower restores cleanliness', () => {
    s.stats.wesselClean = 5
    completeAction(s, 'shower')
    expect(s.stats.wesselClean).toBe(100)
  })
  it('shower refusal happens at roughly the configured rate', () => {
    let refused = 0
    const n = 4000
    for (let i = 0; i < n; i++) if (rollShowerRefusal(s)) refused++
    expect(refused / n).toBeGreaterThan(SHOWER.refuseChance - 0.04)
    expect(refused / n).toBeLessThan(SHOWER.refuseChance + 0.04)
  })
})

describe('work and missed work', () => {
  it('weekday work is pending in the morning and done after working', () => {
    expect(workStatus(s)).toBe('pending')
    completeAction(s, 'work')
    expect(workStatus(s)).toBe('done')
    expect(outingBlockedReason(s, 'work')).toMatch(/Already/)
  })
  it('an outing overlapping 09:00 conflicts with work and the penalty applies only once', () => {
    s.minute = 8 * 60 + 50
    expect(outingConflictsWithWork(s, 'climbSolo')).toBe(true)
    const stress = s.stats.stress
    const d1 = markMissedWork(s)
    const d2 = markMissedWork(s)
    expect(d1.length).toBe(1)
    expect(d2.length).toBe(0)
    expect(s.stats.stress).toBe(Math.min(100, stress + DAILY.missedWorkStress))
    expect(workStatus(s)).toBe('missed')
  })
  it('no work on the weekend', () => {
    for (let i = 0; i < 5; i++) dayAt(s, 50)
    expect(s.day).toBe(6)
    expect(workStatus(s)).toBe('offDay')
    expect(outingConflictsWithWork(s, 'run')).toBe(false)
  })
})

describe('climbing and social', () => {
  it('climbing alone counts a trip but no social activity', () => {
    completeAction(s, 'climbSolo')
    expect(s.week.climbs).toBe(1)
    expect(s.week.social).toBe(0)
  })
  it('climbing with friends counts both, with +10 then +20 stress', () => {
    s.stats.stress = 10
    completeAction(s, 'climbFriends')
    expect(s.week.climbs).toBe(1)
    expect(s.week.social).toBe(1)
    const firstStress = s.stats.stress
    expect(firstStress).toBe(10 + WEEKLY.climbFriendsStressFirst + (ACTIONS.climbFriends.effects.stress ?? 0))
    completeAction(s, 'climbFriends')
    expect(s.stats.stress).toBe(firstStress + WEEKLY.climbFriendsStressLater + (ACTIONS.climbFriends.effects.stress ?? 0))
  })
})

describe('weekly penalties', () => {
  it('a week with no social and fewer than 3 climbs is penalised at the next week start', () => {
    for (let i = 0; i < 6; i++) dayAt(s, 50)
    s.stats.happiness = 80; s.stats.stress = 30
    s.today.hSum = 80 * 960; s.today.sampled = 960; s.today.coffee = 1
    const r = endDay(s)
    expect(r.newWeek).toBe(true)
    expect(s.day).toBe(8)
    expect(s.stats.happiness).toBe(80 + WEEKLY.noSocialHappiness)
    expect(s.stats.stress).toBe(30 + WEEKLY.tooFewClimbsStress)
    expect(s.week).toEqual({ index: 2, social: 0, climbs: 0 })
  })
  it('a full week (3 climbs + 1 social) has no penalty', () => {
    completeAction(s, 'climbSolo'); completeAction(s, 'climbSolo'); completeAction(s, 'climbFriends')
    for (let i = 0; i < 6; i++) dayAt(s, 50)
    s.stats.happiness = 80; s.stats.stress = 30
    s.today.hSum = 80 * 960; s.today.sampled = 960; s.today.coffee = 1
    endDay(s)
    expect(s.stats.happiness).toBe(80)
    expect(s.stats.stress).toBe(30)
  })
})

describe('stamps and combos', () => {
  it('average happiness >= 90 earns a stamp, consecutive stamps form a combo', () => {
    dayAt(s, 95); dayAt(s, 92); dayAt(s, 91)
    expect(s.stamps).toBe(3)
    expect(s.combo).toBe(3)
    dayAt(s, 60)
    expect(s.combo).toBe(0)
    expect(s.longestCombo).toBe(3)
    dayAt(s, 90)
    expect(s.stamps).toBe(4)
    expect(s.combo).toBe(1)
  })
})

describe('instrument gauges', () => {
  it('ten guitar sessions fill the gauge and pay the bonus once', () => {
    let events = 0
    for (let i = 0; i < 12; i++) { s.stats.happiness = 10; events += completeAction(s, 'acoustic').events.filter(e => e.id === 'acousticMastered').length }
    expect(s.gauges.acoustic).toBe(100)
    expect(events).toBe(1)
  })
})

describe('save / resume', () => {
  it('a serialised state revives identically', () => {
    completeAction(s, 'coffee'); advanceAwake(s, 100); dayAt(s, 95)
    const back = reviveState(JSON.parse(JSON.stringify(s)))
    expect(back).toEqual(s)
  })
  it('garbage saves are rejected', () => {
    expect(reviveState(null)).toBeNull()
    expect(reviveState('nope')).toBeNull()
  })
})

describe('month end', () => {
  it('after 30 days the month finishes with a deterministic ending and summary', () => {
    for (let i = 0; i < CLOCK.totalDays; i++) dayAt(s, i % 2 ? 95 : 70)
    expect(s.finished).toBe(true)
    const a = monthSummary(s), b = monthSummary(s)
    expect(a).toEqual(b)
    expect(a.days.length).toBe(30)
    expect(typeof computeEnding(s)).toBe('string')
    expect(a.title.length).toBeGreaterThan(0)
  })
  it('a two-week run finishes on day 14 and records its selected duration', () => {
    const short = createState(12345, 14)
    for (let i = 0; i < 14; i++) dayAt(short, 95)
    expect(short.finished).toBe(true)
    expect(short.day).toBe(14)
    expect(monthSummary(short).durationDays).toBe(14)
  })
  it('hints point at unmet needs', () => {
    s.stats.fullness = 5
    expect(activeHints(s)).toContain('food')
  })
})
