/**
 * Headless integration test of the behaviour controller: drives the real job runner frame by
 * frame (no rendering) and checks that commands resolve exactly once with the right rules.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

// Rendering-only modules are replaced by the plain objects the controller reads.
vi.mock('../src/world/Effects', () => ({ moodOverride: { current: null } }))
vi.mock('../src/world/Furniture', () => ({ fxHeld: { current: null } }))

const mem = new Map<string, string>()
;(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, String(v)) }, removeItem: k => { mem.delete(k) },
  clear: () => mem.clear(), key: () => null, get length() { return mem.size },
} as Storage

import { ACTIONS, CLOCK, DAILY, MEAL } from '../src/sim/config'
import * as brain from '../src/store/brain'
import { session, useGame } from '../src/store/gameStore'
import { leaderboard, loadGame } from '../src/persist/storage'

const { tick, issue, newGame, requestSave, resumeGame, debug } = brain
const S = () => session.sim
/** Run the frame loop for `seconds` of real time (clamped 0.1 s frames). */
function run(seconds: number, until?: () => boolean) {
  for (let t = 0; t < seconds; t += 0.1) {
    tick(0.1)
    if (until?.()) return true
  }
  return false
}
const idleOrNone = () => !debug.job || debug.job.kind === 'idle'

beforeAll(() => { mem.clear() })
beforeEach(() => {
  newGame(777)
  useGame.setState({ speed: 1, paused: false, menu: null, modal: null })
})

describe('idle routine', () => {
  it('time advances at 5 min/s and Wessel runs his routine without solving needs', () => {
    const full0 = S().stats.fullness
    run(10)
    expect(S().minute).toBeGreaterThan(CLOCK.wakeMinute + 40)
    expect(S().minute).toBeLessThan(CLOCK.wakeMinute + 60)
    expect(S().stats.fullness).toBeLessThan(full0)
  })
  it('the clock stops while a menu is open', () => {
    useGame.setState({ menu: { id: 'fridge', x: 0, y: 0 } })
    const m = S().minute
    run(5)
    expect(S().minute).toBe(m)
  })
})

describe('player actions', () => {
  it('coffee: walks, fast-forwards and resolves once', () => {
    debug.cancelIdle()
    S().beans = 5
    S().lastEvent.noBeans = 1e9 // suppress the surprise empty-jar event for this test
    const h0 = S().stats.happiness
    expect(issue('coffee')).toBeNull()
    expect(issue('coffee')).toMatch(/Busy/)
    const m0 = S().minute
    const finished = run(60, () => !debug.job)
    expect(finished).toBe(true)
    expect(S().beans).toBe(4)
    expect(S().today.coffee).toBe(1)
    expect(S().stats.happiness).toBeGreaterThan(h0 + 20)
    expect(S().minute - m0).toBeGreaterThanOrEqual(ACTIONS.coffee.minutes)
  })
  it('two-item meal applies both dishes once', () => {
    debug.cancelIdle()
    S().stats.fullness = 5
    S().stats.happiness = 30
    expect(issue('meal', { foods: ['pizza', 'eggs'] })).toBeNull()
    expect(run(90, () => !debug.job)).toBe(true)
    expect(S().totals.meals).toBe(1)
    const expected = 5 + MEAL.groupEffects.hearty.fullness + MEAL.groupEffects.side.fullness
    expect(S().stats.fullness).toBeGreaterThan(expected - 6)
    expect(S().stats.fullness).toBeLessThanOrEqual(expected)
  })
  it('meal without dishes is rejected', () => {
    expect(issue('meal', { foods: [] })).toMatch(/Pick/)
  })
  it('shower either cleans him or is refused; bath never cleans', () => {
    debug.cancelIdle()
    S().stats.wesselClean = 10
    issue('bath')
    run(90, () => !debug.job)
    expect(S().stats.wesselClean).toBeLessThanOrEqual(10)
    expect(S().totals.baths).toBe(1)
    issue('shower')
    run(90, () => !debug.job)
    expect(S().totals.showers + S().totals.refusals).toBe(1)
    if (S().totals.showers) expect(S().stats.wesselClean).toBeGreaterThan(95)
    else expect(S().stats.wesselClean).toBeLessThanOrEqual(10)
  })
})

describe('work', () => {
  it('goes to work automatically at 09:00 on a weekday and returns at 18:00', () => {
    expect(run(200, () => S().today.worked)).toBe(true)
    expect(S().minute).toBeGreaterThanOrEqual(CLOCK.workEndMinute)
    expect(S().totals.workDays).toBe(1)
  })
  it('an outing over work time hesitates, is allowed and the missed-work penalty applies once', () => {
    debug.cancelIdle()
    S().minute = 8 * 60 + 30
    const stress0 = S().stats.stress
    expect(issue('climbSolo')).toBeNull()
    run(200, () => !debug.job && S().week.climbs === 1)
    expect(S().week.climbs).toBe(1)
    expect(S().today.missedWork).toBe(true)
    expect(S().totals.missedWork).toBe(1)
    expect(S().stats.stress).toBeGreaterThanOrEqual(Math.min(100, stress0 + DAILY.missedWorkStress) - 2)
    // No automatic work trip afterwards and no second penalty.
    run(40)
    expect(S().today.worked).toBe(false)
    expect(S().totals.missedWork).toBe(1)
  })
})

describe('days, saving and the month end', () => {
  it('bedtime ends the day, records it and moves to 08:00', () => {
    debug.cancelIdle()
    S().today.worked = true
    S().minute = CLOCK.bedMinute - 5
    debug.resumeIdle()
    expect(run(40, () => S().day === 2 && useGame.getState().card === null)).toBe(true)
    expect(S().days.length).toBe(1)
    expect(S().minute).toBeGreaterThanOrEqual(CLOCK.wakeMinute)
  })
  it('save and resume round-trip', () => {
    debug.cancelIdle()
    S().beans = 3
    expect(requestSave()).toBe('saved')
    const saved = loadGame()
    expect(saved?.sim.beans).toBe(3)
    S().beans = 9
    expect(resumeGame()).toBe(true)
    expect(S().beans).toBe(3)
  })
  it('saving during an action is deferred until he is done', () => {
    debug.cancelIdle()
    issue('toilet')
    expect(requestSave()).toBe('deferred')
  })
  it('after day 30 the girlfriend comes home, an ending is chosen and recorded, then the recap starts', () => {
    debug.cancelIdle()
    S().day = CLOCK.totalDays
    S().today.worked = true
    S().minute = CLOCK.bedMinute - 2
    debug.resumeIdle()
    expect(run(60, () => useGame.getState().screen === 'ending')).toBe(true)
    const sum = useGame.getState().summary
    expect(sum?.title).toBeTruthy()
    expect(leaderboard().length).toBeGreaterThan(0)
    expect(run(40, () => useGame.getState().endingStage === 'still')).toBe(true)
    brain.startRecap()
    run(1)
    expect(useGame.getState().screen).toBe('recap')
    expect(useGame.getState().zoomRoom).toBeTruthy()
  })
})

it('idle helper sanity', () => { expect(typeof idleOrNone()).toBe('boolean') })
