/** Small hand-drawn style SVG icons (no emoji, no external assets). */
import type { ReactNode } from 'react'
import type { StatKey } from '../sim/config'
import type { HintId } from '../sim/engine'

const S = (children: ReactNode, vb = '0 0 24 24') => (
  <svg viewBox={vb} width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
)

export const STAT_ICONS: Record<StatKey, ReactNode> = {
  happiness: S(<><circle cx="12" cy="12" r="9" /><path d="M8 14c1.2 1.8 6.8 1.8 8 0" /><path d="M9 9.5h.01M15 9.5h.01" strokeWidth={2.6} /></>),
  stress: S(<><path d="M13 2 5 13h6l-1 9 8-12h-6z" /></>),
  fullness: S(<><path d="M3 11h18a9 7 0 0 1-18 0z" /><path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3" /></>),
  muscle: S(<><path d="M4 15c0-5 3-9 6-9 1.6 0 2 1.5 1 2.5L9 10c2-.5 4 0 5 1.5 1.5-1 4-1 5 1 1 3-2 6-6 6H8c-2.5 0-4-1-4-3.5z" /></>),
  wesselClean: S(<><path d="M5 10h14l-1.5 9h-11z" /><circle cx="8" cy="6" r="2" /><circle cx="13.5" cy="4.5" r="1.4" /><circle cx="17" cy="7" r="1.2" /></>),
  homeClean: S(<><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></>),
}

export const HINT_ICONS: Record<HintId, ReactNode> = {
  food: S(<><path d="M3 12h18a9 7 0 0 1-18 0z" /><path d="M7 9 17 3M10 9l8-4" /></>),
  work: S(<><rect x="3" y="7" width="18" height="12" rx="2" /><path d="M9 7V5h6v2M3 12h18" /></>),
  climbing: S(<><path d="M3 15c3 0 4-5 7-5l5 3c2 1 4 1 6 1v3H3z" /><path d="M8 13l1 1.5M11 12l1 1.5" /></>),
  friends: S(<><circle cx="8" cy="8" r="3" /><circle cx="16.5" cy="9" r="2.5" /><path d="M2.5 20c.5-4 3-6 5.5-6s5 2 5.5 6M13 15c1-1.2 2.2-1.5 3.5-1.5 2.5 0 4.5 2 5 5.5" /></>),
  girlfriend: S(<><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></>),
}

export const HINT_TEXT: Record<HintId, string> = {
  food: 'He is hungry. Put a meal on the table (fridge).',
  work: 'Work starts at 09:00.',
  climbing: 'His climbing shoes are calling. Climbing is behind this week.',
  friends: 'He has not seen friends this week.',
  girlfriend: 'He misses his girlfriend. Maybe a video call?',
}

export const Icon = {
  pause: S(<><path d="M8 5v14M16 5v14" strokeWidth={2.6} /></>),
  play: S(<><path d="M7 4.5v15l12-7.5z" /></>),
  gear: S(<><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>),
  zoomIn: S(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M8 10.5h5M10.5 8v5" /></>),
  zoomOut: S(<><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M8 10.5h5" /></>),
  stamp: S(<><path d="M9 3h6l-1 7h-4z" /><path d="M5 13h14v4H5zM4 20h16" /></>),
  close: S(<><path d="M6 6l12 12M18 6 6 18" /></>),
  sound: S(<><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /></>),
  mute: S(<><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 9l4 6M21 9l-4 6" /></>),
  walls: S(<><path d="M3 20h18M5 20V9l7-5 7 5v11" /><path d="M9 20v-6h6v6" /></>),
  bean: S(<><ellipse cx="12" cy="12" rx="6" ry="8.5" transform="rotate(25 12 12)" /><path d="M9.5 5.5c3 3 0 9 4 13" /></>),
  phone: S(<><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M11 18.5h2" /></>),
  users: S(<><circle cx="8" cy="8" r="3" /><circle cx="16.5" cy="9" r="2.5" /><path d="M2.5 20c.5-4 3-6 5.5-6s5 2 5.5 6M13 15c1-1.2 2.2-1.5 3.5-1.5 2.5 0 4.5 2 5 5.5" /></>),
  shoe: S(<><path d="M3 15c3 0 4-5 7-5l5 3c2 1 4 1 6 1v3H3z" /></>),
  door: S(<><path d="M6 21V3h12v18M3 21h18" /><circle cx="15" cy="12" r=".6" strokeWidth={2.4} /></>),
  moon: S(<><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></>),
  share: S(<><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6" /></>),
  trophy: S(<><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4c0 3 1.5 4.5 3.5 4.5M17 6h3c0 3-1.5 4.5-3.5 4.5M12 14v3M8 21h8M9 17h6v4H9z" /></>),
  warn: S(<><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17h.01" strokeWidth={2.4} /></>),
}
