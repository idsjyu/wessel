/** Root component: the 3D scene plus screen-dependent overlays. */
import { useEffect } from 'react'
import { useGame } from '../store/gameStore'
import { Scene } from '../world/Scene'
import { ActionMenu } from './ActionMenu'
import { ClockPanel, MessageBar, SettingsMenu, StatsPanel, Toast } from './Hud'
import { Cards, EndingOverlay, Modals, RecapScreen, TitleScreen } from './Overlays'

export function App() {
  const screen = useGame(s => s.screen)
  const set = useGame(s => s.set)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useGame.getState()
      if (e.key === 'Escape') set({ menu: null, settingsOpen: false, modal: st.modal?.kind === 'invite' ? st.modal : null })
      if (e.key === ' ' && st.screen === 'playing' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); set({ paused: !st.paused }) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [set])
  return (
    <div className={`app screen-${screen}`}>
      <div className="stage"><Scene /></div>
      <div className="paper-grain" aria-hidden />
      {screen === 'title' && <TitleScreen />}
      {screen === 'playing' && (
        <>
          <StatsPanel />
          <ClockPanel />
          <MessageBar />
          <SettingsMenu />
          <ActionMenu />
          <Cards />
        </>
      )}
      {screen === 'ending' && <EndingOverlay />}
      {screen === 'recap' && <RecapScreen />}
      <Modals />
      <Toast />
    </div>
  )
}
