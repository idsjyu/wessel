import { createRoot } from 'react-dom/client'
import './styles/main.css'
import { setMuted, unlockAudio } from './audio/sfx'
import { hasSave, loadPrefs } from './persist/storage'
import { answerInvite, debug, issue, newGame, resumeGame, startEnding, startRecap, requestSave } from './store/brain'
import { session, useGame } from './store/gameStore'
import { App } from './ui/App'
import { wallSettings } from './world/Apartment'

const prefs = loadPrefs()
setMuted(prefs.muted)
wallSettings.lowered = prefs.lowWalls
useGame.setState({ muted: prefs.muted, speed: prefs.speed || 1, hasSave: hasSave() })

const unlock = () => { unlockAudio(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock) }
window.addEventListener('pointerdown', unlock)
window.addEventListener('keydown', unlock)

// Small automation surface used by the smoke test and for debugging in the console.
;(window as unknown as Record<string, unknown>).__wessel = { session, useGame, issue, debug, newGame, resumeGame, startEnding, startRecap, answerInvite, requestSave }

const boot = document.getElementById('boot')
window.addEventListener('error', () => {
  if (!boot || boot.classList.contains('gone')) return
  boot.classList.add('failed')
  const msg = boot.querySelector('.boot-msg')
  if (msg) msg.innerHTML = 'Something went wrong while loading. <button onclick="location.reload()">Retry</button>'
})
// Drei's Html uses a secondary React root. React 19 StrictMode's development-only
// mount/unmount replay can synchronously unmount that root while R3F is rendering,
// producing "Attempted to synchronously unmount a root" on the game page.
createRoot(document.getElementById('root')!).render(<App />)
// Hide the loader once the first frames (scene build, textures) have rendered.
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
  boot?.classList.add('gone')
  setTimeout(() => boot?.remove(), 500)
}, 150)))
