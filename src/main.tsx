import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Register service worker for PWA (auto-updates when a new version is available)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      try {
        registerSW({ immediate: true })
      } catch (_) {
        // noop
      }
    })
    .catch(() => {
      // Plugin not available in this environment (e.g., tests). Skip SW.
    })
} else if ('serviceWorker' in navigator && import.meta.env.DEV) {
  // In dev, proactively unregister any existing SW to prevent stale caches
  navigator.serviceWorker.getRegistrations?.().then(regs => {
    regs.forEach(r => r.unregister())
  })
  caches?.keys?.().then(keys => keys.forEach(k => caches.delete(k)))
}
