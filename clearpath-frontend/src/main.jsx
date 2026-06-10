import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'

// Installed-PWA hot updates: the service worker only checks for a new build
// on cold start by default, so a desktop-installed app can run stale for
// days. Re-check hourly and whenever the app returns to the foreground —
// with registerType 'autoUpdate' a found update activates and reloads.
registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return
    const check = () => registration.update().catch(() => {})
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
  },
})

createRoot(document.getElementById('root')).render(
 // <StrictMode>
    <App />
// </StrictMode>,
)
