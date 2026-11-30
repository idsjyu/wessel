/** In-game HUD: stats (left), clock & calendar (upper right), messages (bottom), settings (lower right). */
import { useEffect, useRef, useState } from 'react'
import { setMuted, sfx, unlockAudio } from '../audio/sfx'
import { CLOCK, STATS, STAT_KEYS, STAT_LABELS, VISUAL, WEEKLY, type StatKey } from '../sim/config'
import { WEEKDAY_NAMES, formatClock, weekdayIndex } from '../sim/engine'
import { requestSave, resumeGame } from '../store/brain'
import { session, useGame, type Flash } from '../store/gameStore'
import { savePrefs } from '../persist/storage'
import { wallSettings } from '../world/Apartment'
import { HINT_ICONS, HINT_TEXT, Icon, STAT_ICONS } from './icons'
import { shareResult } from './share'

function useNow(ms = 400) {
  const [, set] = useState(0)
  useEffect(() => { const t = setInterval(() => set(n => n + 1), ms); return () => clearInterval(t) }, [ms])
  return performance.now()
}

const sign = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}`

/** Recent changes to one stat, merged so simultaneous causes (e.g. two dishes) stay visible. */
function latestFlash(flashes: Flash[], stat: Flash['stat'], now: number): Flash | null {
  const recent = flashes.filter(f => f.stat === stat && now - f.at < 2800)
  if (!recent.length) return null
  const last = recent[recent.length - 1]
  const group = recent.filter(f => last.at - f.at < 400)
  if (group.length === 1) return last
  const parts = group.map(f => `${f.cause} ${sign(f.delta)}`)
  return { ...last, delta: group.reduce((n, f) => n + f.delta, 0), cause: `(${parts.join(', ')})` }
}

/** Stress is "good" when it goes down. */
const goodDelta = (stat: Flash['stat'], d: number) => (stat === 'stress' ? d < 0 : d > 0)

function StatBar({ k, value, flash }: { k: StatKey; value: number; flash: Flash | null }) {
  const isMuscle = k === 'muscle'
  const pct = Math.min(100, value)
  const over = isMuscle && value > 100 ? Math.min(STATS.muscleVisualMax, value) - 100 : 0
  const warn = (k === 'stress' && value >= VISUAL.steamAtOrAbove) || (k === 'fullness' && value <= 30) || (k === 'wesselClean' && value <= VISUAL.wesselSmudgeAtOrBelow) || (k === 'homeClean' && value <= VISUAL.homeDirtyAtOrBelow + 10) || (k === 'happiness' && value < 30)
  return (
    <div className={`stat stat-${k} ${flash ? (goodDelta(k, flash.delta) ? 'flash-good' : 'flash-bad') : ''} ${warn ? 'warn' : ''}`} data-stat={k}>
      <div className="stat-head">
        <span className="stat-icon">{STAT_ICONS[k]}</span>
        <span className="stat-name">{STAT_LABELS[k] === 'Cleanliness' ? 'Wessel Cleanliness' : STAT_LABELS[k]}</span>
        <span className="stat-val">{Math.round(value)}</span>
      </div>
      <div className={`meter ${over > 0 ? 'broken' : ''}`}>
        <div className="meter-fill" style={{ width: `${pct}%` }} />
        {over > 0 && <div className="meter-over" style={{ width: `${over * 0.9}%` }} />}
      </div>
      {flash && (
        <div className="stat-chip" key={flash.id}>
          <b>{sign(flash.delta)}</b> {flash.cause}
        </div>
      )}
    </div>
  )
}

export function StatsPanel() {
  const hud = useGame(s => s.hud)
  const flashes = useGame(s => s.flashes)
  const now = useNow(350)
  const socialFlash = latestFlash(flashes, 'social', now)
  const climbFlash = latestFlash(flashes, 'climbs', now)
  return (
    <aside className="panel stats-panel" aria-label="Wessel's condition">
      <h2 className="panel-title">Wessel</h2>
      {STAT_KEYS.map(k => <StatBar key={k} k={k} value={hud.stats[k]} flash={latestFlash(flashes, k, now)} />)}
      <div className="weekly">
        <div className={`weekly-row ${socialFlash ? 'flash-good' : ''}`}>
          <span className="stat-icon">{Icon.users}</span>
          <span>Social this week</span>
          <span className="dots">{Array.from({ length: Math.max(3, hud.weekSocial) }).map((_, i) => <i key={i} className={i < hud.weekSocial ? 'on' : ''} />)}</span>
        </div>
        <div className={`weekly-row ${climbFlash ? 'flash-good' : ''}`}>
          <span className="stat-icon">{Icon.shoe}</span>
          <span>Climbing trips</span>
          <span className={`count ${hud.weekClimbs >= WEEKLY.climbsTarget ? 'ok' : ''}`}>{hud.weekClimbs}/{WEEKLY.climbsTarget}</span>
        </div>
        <div className="weekly-row" title="Earn a stamp by finishing a day with an average Happiness of 90 or more.">
          <span className="stat-icon">{Icon.stamp}</span>
          <span>Stamps</span>
          <span className="count">{hud.stamps}</span>
        </div>
        <div className="weekly-row" title="A stamp on consecutive days increases the combo. Missing a stamp resets it.">
          <span className="stat-icon">{HINT_ICONS.girlfriend}</span>
          <span>Combo</span>
          <span className="count">{hud.combo > 0 ? `x${hud.combo}` : '-'} <small>best {hud.longestCombo}</small></span>
        </div>
      </div>
      <div className="beans"><span className="stat-icon">{Icon.bean}</span> Coffee beans: <b>{hud.beans}</b> cup{hud.beans === 1 ? '' : 's'}</div>
      {hud.hints.length > 0 && (
        <ul className="hints">
          {hud.hints.map(h => <li key={h}><span className="stat-icon">{HINT_ICONS[h]}</span>{HINT_TEXT[h]}</li>)}
        </ul>
      )}
    </aside>
  )
}

export function ClockPanel() {
  const hud = useGame(s => s.hud)
  const paused = useGame(s => s.paused)
  const speed = useGame(s => s.speed)
  const menu = useGame(s => s.menu)
  const set = useGame(s => s.set)
  const [cal, setCal] = useState(false)
  const wd = weekdayIndex(session.sim, hud.day)
  const workText = hud.work === 'offDay' ? 'Weekend' : hud.work === 'done' ? 'Worked today' : hud.work === 'missed' ? 'Skipped work' : 'Work 09:00-18:00'
  const setSpeed = (n: number) => { set({ speed: n, paused: false }); savePrefs({ muted: useGame.getState().muted, lowWalls: wallSettings.lowered, speed: n }) }
  return (
    <section className="panel clock-panel" aria-label="Day and time">
      <div className="clock-top">
        <div>
          <div className="day">Day {hud.day}<small>/{CLOCK.totalDays}</small></div>
          <div className="weekday">{WEEKDAY_NAMES[wd]} · <span className={hud.workday ? 'tag work' : 'tag free'}>{workText}</span></div>
        </div>
        <div className="time" data-testid="clock">{formatClock(hud.minute)}</div>
      </div>
      <div className="clock-controls">
        <button className={`chip ${paused ? 'active' : ''}`} onClick={() => set({ paused: !paused })} aria-label={paused ? 'Resume time' : 'Pause time'}>
          {paused ? Icon.play : Icon.pause}
        </button>
        {CLOCK.speedSteps.map(n => (
          <button key={n} className={`chip ${speed === n && !paused ? 'active' : ''}`} onClick={() => setSpeed(n)}>{n}x</button>
        ))}
        <button className={`chip ${cal ? 'active' : ''}`} onClick={() => setCal(!cal)} aria-label="Stamp calendar">{Icon.stamp}</button>
        {(paused || menu) && <span className="frozen">{paused ? 'Paused' : 'Time stops while choosing'}</span>}
      </div>
      {cal && <Calendar />}
    </section>
  )
}

export function Calendar({ compact = false }: { compact?: boolean }) {
  const hud = useGame(s => s.hud)
  return (
    <div className={`calendar ${compact ? 'compact' : ''}`}>
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={`h${i}`} className="cal-head">{d}</div>)}
      {Array.from({ length: CLOCK.totalDays }).map((_, i) => {
        const day = i + 1
        const rec = hud.days.find(d => d.day === day)
        return (
          <div key={day} className={`cal-day ${day === hud.day ? 'today' : ''} ${rec ? 'past' : ''} ${rec?.stamp ? 'stamped' : ''}`} title={rec ? `Day ${day}: average happiness ${Math.round(rec.avgHappiness)}` : `Day ${day}`}>
            <span>{day}</span>
            {rec?.stamp && <i className="stamp-mark">{rec.combo > 1 ? `x${rec.combo}` : ''}</i>}
          </div>
        )
      })}
    </div>
  )
}

export function MessageBar() {
  const messages = useGame(s => s.messages)
  const status = useGame(s => s.status)
  const log = useRef<HTMLUListElement>(null)
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' }) }, [messages.length])
  return (
    <section className="message-bar" aria-live="polite">
      <div className="status-line"><i className="pulse" /> {status || 'Idle'}</div>
      <ul ref={log} className="message-log">
        {messages.map(m => (
          <li key={m.id} className={`msg msg-${m.speaker.toLowerCase()}`}>
            <span className="who">{m.speaker}</span>
            <span className="text">{m.text}</span>
            {m.deltas?.filter(d => Math.abs(d.delta) >= 0.5).map((d, i) => (
              <span key={i} className={`delta ${goodDelta(d.stat, d.delta) ? 'good' : 'bad'}`}>{d.cause}: {STAT_LABELS[d.stat]} {sign(d.delta)}</span>
            ))}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function SettingsMenu() {
  const open = useGame(s => s.settingsOpen)
  const muted = useGame(s => s.muted)
  const zoomRoom = useGame(s => s.zoomRoom)
  const hasSave = useGame(s => s.hasSave)
  const set = useGame(s => s.set)
  const [lowWalls, setLow] = useState(wallSettings.lowered)
  const prefs = (p: Partial<{ muted: boolean; lowWalls: boolean }>) => savePrefs({ muted, lowWalls, speed: useGame.getState().speed, ...p })
  const doSave = () => {
    const r = requestSave()
    set({ toast: r === 'saved' ? 'Game saved on this device.' : r === 'deferred' ? 'Saving as soon as he finishes this action...' : 'Could not save (storage full?)' })
  }
  return (
    <div className="settings">
      <div className="zoom-buttons">
        <button className="chip" onClick={() => set({ zoomRoom: zoomRoom ? null : 'living' })} title="Zoom to Wessel's room (or double-click the apartment)">
          {zoomRoom ? Icon.zoomOut : Icon.zoomIn}<span>{zoomRoom ? 'Overview' : 'Follow'}</span>
        </button>
        <button className="chip round" onClick={() => { unlockAudio(); sfx.click(); set({ settingsOpen: !open, menu: null }) }} aria-label="Settings">{Icon.gear}</button>
      </div>
      {open && (
        <div className="panel settings-panel">
          <button onClick={doSave}>Save</button>
          <button disabled={!hasSave} onClick={() => { if (resumeGame()) set({ toast: 'Resumed your last save.', settingsOpen: false }) }}>Resume last save</button>
          <button onClick={() => set({ modal: { kind: 'restart' }, settingsOpen: false })}>Restart month</button>
          <button onClick={() => { void shareResult(null).then(t => set({ toast: t })) }}>Share result</button>
          <button onClick={() => set({ modal: { kind: 'leaderboard' }, settingsOpen: false })}>Local leaderboard</button>
          <button onClick={() => set({ modal: { kind: 'help' }, settingsOpen: false })}>How to play</button>
          <button onClick={() => set({ modal: { kind: 'credits' }, settingsOpen: false })}>Credits</button>
          <div className="toggles">
            <label><input type="checkbox" checked={!muted} onChange={e => { const m = !e.target.checked; setMuted(m); set({ muted: m }); prefs({ muted: m }) }} /> Sound</label>
            <label><input type="checkbox" checked={lowWalls} onChange={e => { wallSettings.lowered = e.target.checked; setLow(e.target.checked); prefs({ lowWalls: e.target.checked }) }} /> Low walls</label>
          </div>
        </div>
      )}
    </div>
  )
}

export function Toast() {
  const toast = useGame(s => s.toast)
  const set = useGame(s => s.set)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => set({ toast: null }), 2600)
    return () => clearTimeout(t)
  }, [toast, set])
  return toast ? <div className="toast" role="status">{toast}</div> : null
}
