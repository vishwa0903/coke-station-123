import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// ── Crash catcher ──────────────────────────────────────────────────────
// If anything unexpected goes wrong, show a friendly reload screen
// instead of a black/blank screen.
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', backgroundColor: '#0a0a0f', color: '#f0ece4', fontFamily: "'Outfit', system-ui, sans-serif", display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 44, marginBottom: 14 }}>🥤</div>
          <div style={{ fontWeight: 900, fontSize: 20, marginBottom: 8 }}>Coke Station hit a small bump</div>
          <div style={{ color: '#9996a8', fontSize: 14, lineHeight: 1.6, marginBottom: 22 }}>Tap the button below to reload the app.<br />Your orders and history are safe in the cloud.</div>
          <button
            onClick={() => {
              try {
                if ('caches' in window) {
                  caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))).finally(() => window.location.reload())
                  return
                }
              } catch { /* ignore */ }
              window.location.reload()
            }}
            style={{ backgroundColor: '#e8332a', color: 'white', border: 'none', borderRadius: 12, padding: '14px 28px', fontWeight: 900, fontSize: 16, cursor: 'pointer', fontFamily: 'inherit' }}
          >
            🔄 Reload App
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

// Register the service worker so the app works as an installable phone app (PWA).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      // Always check for a newer version when the app opens.
      reg.update().catch(() => {})
    }).catch(() => {})
  })
}
