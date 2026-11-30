import { CLOCK } from '../sim/config'
import { monthSummary, type MonthSummary } from '../sim/engine'
import { session } from '../store/gameStore'

/** Share the result through the Web Share API, falling back to the clipboard. Returns a toast text. */
export async function shareResult(summary: MonthSummary | null): Promise<string> {
  const s = session.sim
  const sum = summary ?? monthSummary(s)
  const text = summary
    ? `Wessel: ${sum.title}. ${sum.stamps} happy stamps in ${CLOCK.totalDays} days, longest combo ${sum.longestCombo}, average happiness ${Math.round(sum.avgHappiness)}. Score ${sum.score}.`
    : `Wessel, day ${s.day}/${CLOCK.totalDays}: ${s.stamps} happy stamps so far, best combo ${s.longestCombo}.`
  try {
    if (navigator.share) { await navigator.share({ title: 'Wessel', text }); return 'Shared!' }
  } catch { /* cancelled */ }
  try { await navigator.clipboard.writeText(text); return 'Result copied to the clipboard.' } catch { return text }
}
