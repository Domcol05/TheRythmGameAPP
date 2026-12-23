import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'
import { useAppStore } from './state/useAppStore.ts'

// Aggiornamenti PWA rapidi: controlla spesso se c'e una nuova versione
// e ricarica appena e pronta (mai durante una partita in corso).
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    const tryReload = () => {
      if (useAppStore.getState().activeView === 'stage') {
        window.setTimeout(tryReload, 15000)
        return
      }
      void updateSW(true)
    }
    tryReload()
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return
    const checkForUpdate = () => {
      void registration.update().catch(() => undefined)
    }
    window.setInterval(checkForUpdate, 5 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkForUpdate()
    })
    window.addEventListener('focus', checkForUpdate)
    window.addEventListener('online', checkForUpdate)
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
