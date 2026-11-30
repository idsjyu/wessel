/** Compact action menu that opens next to the clicked object. The clock is frozen while it is open. */
import { useLayoutEffect, useRef, useState } from 'react'
import { sfx } from '../audio/sfx'
import { ACTIONS, GAUGES, MEAL, type ActionId } from '../sim/config'
import { outingConflictsWithWork } from '../sim/engine'
import { blockedReason, busyReason, issue } from '../store/brain'
import { session, useGame } from '../store/gameStore'
import type { ObjectId } from '../world/layout'
import { Icon } from './icons'

export const OBJECT_TITLES: Record<ObjectId, string> = {
  fridge: 'Fridge', coffeeStation: 'Coffee station', roaster: 'Coffee roaster', table: 'Dining table',
  piano: 'Piano', acousticGuitar: 'Acoustic guitar', bassGuitar: 'Bass guitar', computer: 'Computer',
  vacuum: 'Robot vacuum', laundryRack: 'Laundry rack', toilet: 'Toilet', bathtub: 'Bathtub', shower: 'Shower',
  sofa: 'Sofa', bed: 'Bed', frontDoor: 'Front door',
}

export const OBJECT_ACTIONS: Record<ObjectId, ActionId[]> = {
  fridge: ['meal'], table: [], coffeeStation: ['coffee'], roaster: ['roast'], piano: ['piano'],
  acousticGuitar: ['acoustic'], bassGuitar: ['bass'], computer: ['game'], vacuum: ['vacuum'], laundryRack: ['laundry'],
  toilet: ['toilet'], bathtub: ['bath'], shower: ['shower'], sofa: ['videoCall', 'laptop'], bed: ['nap', 'sleep'],
  frontDoor: ['work', 'run', 'climbSolo', 'climbFriends', 'buyCoffee'],
}

const MENU_W = 300

function FoodPicker({ onBack }: { onBack: () => void }) {

  const sel = useGame(s => s.mealSelection)
  const set = useGame(s => s.set)
  const [err, setErr] = useState<string | null>(null)
  const toggle = (id: string) => {
    sfx.click()
    if (sel.includes(id)) set({ mealSelection: sel.filter(x => x !== id) })
    else if (sel.length < MEAL.maxItemsPerMeal) set({ mealSelection: [...sel, id] })
    else set({ mealSelection: [sel[1], id] })
  }
  const groups: { g: 'hearty' | 'side' | 'disliked'; title: string; fx: string }[] = [
    { g: 'hearty', title: 'Hearty favourites', fx: 'Affects Happiness and Fullness' },
    { g: 'side', title: 'Little extras', fx: 'Affects Happiness and Fullness' },
    { g: 'disliked', title: 'Things he dislikes', fx: 'Affects Happiness and Fullness' },
  ]
  const go = () => {
    if (!sel.length) { setErr('Pick at least one dish.'); return }
    sfx.open()
    const e = issue('meal', { foods: sel })
    if (e) { setErr(e); sfx.refuse(); return }
    set({ mealSelection: [] })
  }
  return (
    <div className="food-picker">
      <p className="menu-sub">Choose up to {MEAL.maxItemsPerMeal} dishes ({sel.length}/{MEAL.maxItemsPerMeal}). He will carry them straight to the table.</p>
      {groups.map(gr => (
        <div key={gr.g} className={`food-group food-${gr.g}`}>
          <div className="food-group-title">{gr.title} <small>{gr.fx}</small></div>
          <div className="food-items">
            {MEAL.foods.filter(f => f.group === gr.g).map(f => (
              <button key={f.id} className={`food available ${sel.includes(f.id) ? 'picked' : ''}`} title="Available: click to choose" onClick={() => toggle(f.id)} data-food={f.id}>
                <i style={{ background: f.color }} />{f.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      {err && <p className="menu-error">{err}</p>}
      <div className="menu-row">
        <button className="ghost" onClick={onBack}>Back</button>
        <button className="primary" disabled={sel.length === 0} onClick={go} data-testid="serve-on-table">Serve on the table ({sel.length})</button>
      </div>
    </div>
  )
}

export function ActionMenu() {
  const menu = useGame(s => s.menu)
  const hud = useGame(s => s.hud)
  const set = useGame(s => s.set)
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [err, setErr] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const id = menu?.id

  useLayoutEffect(() => {
    if (!menu) return
    setErr(null); setPicking(menu.id === 'fridge')
  }, [menu?.id, menu?.x, menu?.y])

  useLayoutEffect(() => {
    if (!menu || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    const vw = window.innerWidth, vh = window.innerHeight
    let x = menu.x + 18, y = menu.y - 30
    if (x + r.width > vw - 10) x = menu.x - r.width - 18
    x = Math.max(10, Math.min(x, vw - r.width - 10))
    y = Math.max(10, Math.min(y, vh - r.height - 10))
    setPos({ x, y })
  }, [menu, picking, err])

  if (!menu || !id) return null
  const busy = busyReason()
  const actions = OBJECT_ACTIONS[id]
  const s = session.sim
  const sel = useGame.getState().mealSelection
  const close = () => { sfx.click(); set({ menu: null }) }

  const run = (a: ActionId) => {
    if (a === 'meal' && id === 'fridge') { sfx.click(); setPicking(true); return }
    const e = a === 'meal' ? issue('meal', { foods: sel }) : issue(a)
    if (!e && a === 'meal') set({ mealSelection: [] })
    if (e) { setErr(e); sfx.refuse() } else sfx.open()
  }

  return (
    <div className="panel action-menu" ref={ref} style={{ left: pos.x, top: pos.y, width: MENU_W }} role="dialog" aria-label={OBJECT_TITLES[id]} data-testid="action-menu">
      <div className="menu-head">
        <h3>{OBJECT_TITLES[id]}</h3>
        <button className="icon-btn" onClick={close} aria-label="Close">{Icon.close}</button>
      </div>
      {busy && <p className="menu-busy">{busy} — wait until he is done.</p>}
      {picking ? <FoodPicker onBack={() => setPicking(false)} /> : (
        <ul className="menu-actions">
          {actions.map(a => {
            const def = ACTIONS[a]
            const blocked = blockedReason(a) ?? (a === 'meal' && id === 'table' && !sel.length ? 'Choose dishes at the fridge first.' : null)
            const label = a === 'meal' ? (id === 'fridge' ? 'Choose dishes' : 'Serve the meal') : def.label
            const picked = sel.map(f => MEAL.foods.find(x => x.id === f)?.label ?? f).join(' + ')
            const conflict = def.outing && a !== 'work' && outingConflictsWithWork(s, a)
            const gauge = a === 'acoustic' ? s.gauges.acoustic : a === 'bass' ? s.gauges.bass : null
            const done = a === 'acoustic' ? s.gauges.acousticDone : a === 'bass' ? s.gauges.bassDone : false
            return (
              <li key={a}>
                <button className={`action ${blocked || busy ? 'unavailable' : 'available'}`} disabled={!!busy || !!blocked} onClick={() => run(a)} data-action={a}>
                  <span className="action-label">{label}</span>
                  <span className="action-state">{blocked ? 'Unavailable' : 'Available'}</span>
                  <span className="action-hint">{def.hint}</span>
                  {a === 'meal' && sel.length > 0 && <span className="action-note">{id === 'table' ? 'On the counter: ' : 'Already picked: '}{picked}</span>}
                  {a === 'coffee' && <span className={`action-note ${hud.beans < 1 ? 'bad' : ''}`}>{Icon.bean} {hud.beans} cup{hud.beans === 1 ? '' : 's'} of beans left{hud.beans < 1 ? ' — roast or buy more!' : ''}</span>}
                  {gauge !== null && (
                    <span className="gauge"><span className="gauge-fill" style={{ width: `${Math.min(100, gauge)}%` }} /><em>{Math.round(gauge)}/{GAUGES.max}{done ? ' · mastered' : ''}</em></span>
                  )}
                  {conflict && <span className="action-note warn">{Icon.warn} It is work time. He will hesitate. Skipping work affects Stress once today.</span>}
                  {blocked && <span className="action-note bad">{blocked}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {err && <p className="menu-error">{err}</p>}
      <p className="menu-foot">Time is paused while you choose.</p>
    </div>
  )
}
