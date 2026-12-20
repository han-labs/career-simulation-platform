import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import StatusStateView from '../../../shared/ui/StatusStateView.jsx'

// UI guard complements (never replaces) server-side Admin authorization.
export default function AdminAccessGate({ children }) {
  const { t } = useI18n()
  const [state, setState] = useState('loading'), [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    apiRequest('/v2/me').then(account => { if (active) setState(account.role === 'ADMIN' ? 'admin' : 'denied') })
      .catch(error => { if (active) setState(error.status === 401 ? 'anonymous' : error.status === 403 ? 'denied' : 'error') })
    return () => { active = false }
  }, [retry])
  if (state === 'admin') return children
  if (state === 'anonymous') return <Navigate to="/account" replace />
  if (state === 'loading') {
    return (
      <section className="feature-page section-shell core-flow">
        <p role="status">{t('Checking your session…')}</p>
      </section>
    )
  }
  return (
    <section className="feature-page section-shell core-flow">
      {state === 'denied' ? (
        <StatusStateView
          variant="forbidden"
          eyebrow="403"
          alertScope="title"
          title={t('Administrator access is required.')}
          description={t('Sign in with an administrator account to access Admin Studio.')}
          primaryAction={{ label: t('Home'), to: '/' }}
          secondaryAction={{ label: t('Sign in'), to: '/account' }}
        />
      ) : (
        <StatusStateView
          variant="error"
          alertScope="description"
          title={t('Service temporarily unavailable')}
          description={t('The platform is not reachable. Please try again shortly.')}
          primaryAction={{
            label: t('Retry'),
            onClick: () => { setState('loading'); setRetry(value => value + 1) },
          }}
          secondaryAction={{ label: t('Home'), to: '/' }}
        />
      )}
    </section>
  )
}
