/** Full-screen and floating overlays: event/away/night cards, modals, title, ending and recap. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { sfx, unlockAudio } from '../audio/sfx'
import { CLOCK, CREDITS, STAT_LABELS } from '../sim/config'
import { formatClock } from '../sim/engine'
import { answerInvite, backToTitle, newGame, resumeGame, startRecap } from '../store/brain'
import { useGame } from '../store/gameStore'
import { leaderboard, recapSnaps, type RunRecord, type Snap } from '../persist/storage'
import { session } from '../store/gameStore'
import { Icon } from './icons'
import { shareResult } from './share'
import { drawEnding } from './vignette'

const sign = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n)}`

function DeltaList({ deltas }: { deltas: { stat: keyof typeof STAT_LABELS; delta: number; cause: string }[] }) {
  const shown = deltas.filter(d => Math.abs(d.delta) >= 0.5)
  if (!shown.length) return null
  return (
    <div className="card-deltas">
      {shown.map((d, i) => {
        const good = d.stat === 'stress' ? d.delta < 0 : d.delta > 0
        return <span key={i} className={`delta ${good ? 'good' : 'bad'}`}>{STAT_LABELS[d.stat]} {sign(d.delta)}</span>
      })}
    </div>
  )
}

export function Cards() {
  const card = useGame(s => s.card)
  const set = useGame(s => s.set)
  useEffect(() => {
    if (card?.kind !== 'event') return
    const t = setTimeout(() => { if (useGame.getState().card === card) set({ card: null }) }, 5200)
    return () => clearTimeout(t)
  }, [card, set])
  if (!card) return null
  if (card.kind === 'event') {
    return (
      <div className={`panel card event-card tone-${card.tone ?? 'good'}`} onClick={() => set({ card: null })} role="status">
        <div className="card-icon">{card.icon === 'howAreYou' || card.icon === 'invite' ? Icon.phone : card.tone === 'bad' ? Icon.warn : Icon.stamp}</div>
        <div>
          <h3>{card.title}</h3>
          <p>{card.text}</p>
          <DeltaList deltas={card.deltas} />
        </div>
      </div>
    )
  }
  if (card.kind === 'away') {
    return (
      <div className="away-card">
        <div className="panel card">
          <div className="card-icon big">{Icon.door}</div>
          <h3>{card.title}</h3>
          <p>{card.text}</p>
          <p className="muted">He is out. The apartment waits quietly...</p>
          <div className="away-dots"><i /><i /><i /></div>
        </div>
      </div>
    )
  }
  return (
    <div className="night-card">
      <div className="panel card">
        <div className="card-icon big">{Icon.moon}</div>
        <h3>End of day {card.day}</h3>
        <p className="avg">Average happiness today: <b>{Math.round(card.avg)}</b></p>
        {card.stamp
          ? <div className="big-stamp" data-testid="stamp">HAPPY DAY{card.combo > 1 ? <small>combo x{card.combo}</small> : null}</div>
          : <p className="muted">No stamp today (needs an average of 90 or more).</p>}
        {card.lines.map((l, i) => <p key={i} className="night-line">{l}</p>)}
        <DeltaList deltas={card.deltas} />
      </div>
    </div>
  )
}

function Leaderboard({ highlight }: { highlight?: string }) {
  const rows: RunRecord[] = useMemo(() => leaderboard(), [])
  if (!rows.length) return <p className="muted">No finished months yet. Finish all 30 days to set a score.</p>
  return (
    <table className="board">
      <thead><tr><th>#</th><th>Ending</th><th>Score</th><th>Stamps</th><th>Combo</th><th>Avg</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.id} className={r.id === highlight ? 'me' : ''}>
            <td>{i + 1}</td><td>{r.title}<small>{new Date(r.finishedAt).toLocaleDateString('en-GB')}</small></td>
            <td>{r.score}</td><td>{r.stamps}</td><td>{r.longestCombo}</td><td>{Math.round(r.avgHappiness)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function Modals() {
  const modal = useGame(s => s.modal)
  const set = useGame(s => s.set)
  if (!modal) return null
  const close = () => { sfx.click(); set({ modal: null }) }
  if (modal.kind === 'invite') {
    return (
      <div className="modal-back">
        <div className="panel modal" role="dialog" aria-label="Board game invitation">
          <div className="card-icon big">{Icon.phone}</div>
          <h3>Board game night?</h3>
          <p>His friends invite him over for board games tonight. It counts as a social activity (Stress +20 if it is already his 2nd or later this week).</p>
          <div className="menu-row">
            <button className="ghost" onClick={() => { sfx.click(); answerInvite(false) }}>Leave it on read</button>
            <button className="primary" onClick={() => { sfx.open(); answerInvite(true) }} data-testid="accept-invite">Go play</button>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="modal-back" onClick={close}>
      <div className="panel modal wide" role="dialog" onClick={e => e.stopPropagation()}>
        <button className="icon-btn close-x" onClick={close} aria-label="Close">{Icon.close}</button>
        {modal.kind === 'credits' && (<><h3>Credits</h3>{CREDITS.map((c, i) => <p key={i}>{c}</p>)}</>)}
        {modal.kind === 'leaderboard' && (<><h3>Local leaderboard</h3><p className="muted">Stored only on this device.</p><Leaderboard /></>)}
        {modal.kind === 'help' && (
          <>
            <h3>How to play</h3>
            <p>His girlfriend is away for {CLOCK.totalDays} days. Keep Wessel happy until she comes home.</p>
            <ul className="help-list">
              <li>Click an object in the apartment to open its actions. Wessel walks over and does it; the clock fast-forwards through the action.</li>
              <li>When you leave him alone he follows his own little routine, but idle habits never fix his needs.</li>
              <li>A day whose average Happiness is 90 or more earns a stamp. Stamps on consecutive days build a combo.</li>
              <li>Weekdays mean work from 09:00 to 18:00. Skipping is allowed, but it costs him.</li>
              <li>Each week he wants climbing three times and some social time, but not too much.</li>
              <li>Double-click or use the Follow button to zoom into his room. Time stops while a menu is open.</li>
            </ul>
          </>
        )}
        {modal.kind === 'restart' && (
          <>
            <h3>Restart the month?</h3>
            <p>Your current progress will be lost. Finished months stay on the leaderboard.</p>
            <div className="menu-row">
              <button className="ghost" onClick={close}>Keep playing</button>
              <button className="primary" onClick={() => { set({ modal: null }); newGame() }}>Start over</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function TitleScreen() {
  const hasSave = useGame(s => s.hasSave)
  const set = useGame(s => s.set)
  return (
    <div className="title-screen">
      <div className="title-card panel">
        <h1 className="wordmark" aria-label="Wessel"><span>W</span><span>e</span><span>s</span><span>s</span><span>e</span><span>l</span></h1>
        <p className="tagline">Thirty days alone in an Amsterdam apartment. One tall, bald, very sensitive man.</p>
        <div className="title-buttons">
          {hasSave && <button className="primary" onClick={() => { unlockAudio(); sfx.open(); resumeGame() }} data-testid="resume">Resume month</button>}
          <button className={hasSave ? 'ghost' : 'primary'} onClick={() => { unlockAudio(); sfx.open(); newGame() }} data-testid="new-game">New month</button>
        </div>
        <div className="title-links">
          <button className="link" onClick={() => set({ modal: { kind: 'help' } })}>How to play</button>
          <button className="link" onClick={() => set({ modal: { kind: 'leaderboard' } })}>Leaderboard</button>
          <button className="link" onClick={() => set({ modal: { kind: 'credits' } })}>Credits</button>
        </div>
      </div>
    </div>
  )
}

function SummaryStats() {
  const summary = useGame(s => s.summary)
  if (!summary) return null
  const happyDays = summary.days.filter(d => d.avgHappiness >= 90).length
  return (
    <dl className="summary">
      <div><dt>Average happiness</dt><dd>{Math.round(summary.avgHappiness)}</dd></div>
      <div><dt>90+ days</dt><dd>{happyDays}</dd></div>
      <div><dt>Longest combo</dt><dd>{summary.longestCombo}</dd></div>
      <div><dt>Climbing trips</dt><dd>{summary.climbs}</dd></div>
      <div><dt>Social activities</dt><dd>{summary.social}</dd></div>
      <div><dt>Score</dt><dd>{summary.score}</dd></div>
    </dl>
  )
}

export function EndingOverlay() {
  const summary = useGame(s => s.summary)
  const stage = useGame(s => s.endingStage)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current && summary && stage === 'still') drawEnding(ref.current, summary.ending) }, [summary, stage])
  if (!summary) return null
  if (stage !== 'still') return <div className="ending-banner panel">The front door opens...</div>
  return (
    <div className="ending-overlay">
      <div className="panel ending-card">
        <p className="eyebrow">Day {CLOCK.totalDays}. She is home.</p>
        <canvas ref={ref} width={880} height={560} className="vignette" />
        <h2 data-testid="ending-title">{summary.title}</h2>
        <p className="caption">{summary.caption}</p>
        <SummaryStats />
        <button className="primary" onClick={() => { sfx.chime(); startRecap() }} data-testid="to-recap">See the month together</button>
      </div>
    </div>
  )
}

function SnapReel() {
  const snaps: Snap[] = useMemo(() => recapSnaps(session.sim.seed), [])
  const [i, setI] = useState(0)
  useEffect(() => {
    if (snaps.length < 2) return
    const t = setInterval(() => setI(n => (n + 1) % snaps.length), 3400)
    return () => clearInterval(t)
  }, [snaps.length])
  if (!snaps.length) return <div className="snap-bubble empty">No snapshots this month.</div>
  const visible = [snaps[(i + snaps.length - 1) % snaps.length], snaps[i]].filter((x, k, a) => a.indexOf(x) === k)
  return (
    <div className="snap-reel" aria-label="Snapshots from the month">
      {visible.map((s, k) => (
        <figure key={`${s.day}-${s.minute}-${s.kind}-${k === visible.length - 1 ? i : 'p'}`} className={`snap-bubble ${k === visible.length - 1 ? 'current' : 'previous'}`}>
          <img src={s.img} alt={s.caption} />
          <figcaption>Day {s.day}, {formatClock(s.minute)} · {s.caption}</figcaption>
        </figure>
      ))}
      <div className="snap-count">{i + 1} / {snaps.length}</div>
    </div>
  )
}

export function RecapScreen() {
  const summary = useGame(s => s.summary)
  const set = useGame(s => s.set)
  const latest = useMemo(() => leaderboard().find(r => r.title === summary?.title && r.score === summary?.score)?.id, [summary])
  return (
    <div className="recap">
      <section className="recap-left panel">
        <h2>{summary?.title ?? 'The month'}</h2>
        <SummaryStats />
        <h3>Local leaderboard</h3>
        <Leaderboard highlight={latest} />
        <div className="menu-row">
          <button className="ghost" onClick={() => { void shareResult(summary).then(t => set({ toast: t })) }}>{Icon.share} Share result</button>
          <button className="ghost" onClick={() => backToTitle()}>Title</button>
          <button className="primary" onClick={() => newGame()}>New month</button>
        </div>
      </section>
      <section className="recap-right">
        <SnapReel />
      </section>
    </div>
  )
}
