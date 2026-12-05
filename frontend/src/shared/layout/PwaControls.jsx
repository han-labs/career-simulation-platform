import { useEffect, useState, useSyncExternalStore } from 'react'
import { Download, WifiOff } from 'lucide-react'
import { useI18n } from '../i18n/useI18n.js'

function subscribeConnection(callback) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

const isOnline = () => navigator.onLine
const assumeOnline = () => true

export function ConnectionNotice() {
  const { t } = useI18n()
  const online = useSyncExternalStore(subscribeConnection, isOnline, assumeOnline)
  return !online && <p role="status" className="connection-notice">
    <WifiOff size={18} aria-hidden="true" />
    {t('You’re offline. Reconnect to load data or submit changes.')}
  </p>
}

export function InstallJobVibe() {
  const { t } = useI18n()
  const [prompt, setPrompt] = useState(null)
  useEffect(() => {
    function remember(event) {
      event.preventDefault()
      setPrompt(event)
    }
    function clear() { setPrompt(null) }
    window.addEventListener('beforeinstallprompt', remember)
    window.addEventListener('appinstalled', clear)
    return () => {
      window.removeEventListener('beforeinstallprompt', remember)
      window.removeEventListener('appinstalled', clear)
    }
  }, [])

  if (!prompt) return null
  return <button type="button" className="button button--secondary site-install" onClick={async () => {
    setPrompt(null)
    try { await prompt.prompt() } catch { /* The browser can still offer installation from its menu. */ }
  }}>
    <Download size={16} aria-hidden="true" />{t('Install JobVibe')}
  </button>
}
