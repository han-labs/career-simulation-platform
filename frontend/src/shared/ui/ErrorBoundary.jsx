import { Component } from 'react'
import { Home, RefreshCw } from 'lucide-react'
import { useI18n } from '../i18n/useI18n.js'
import StatusStateView from './StatusStateView.jsx'

function ErrorBoundaryFallback({ onReset }) {
  const { t } = useI18n()
  return (
    <main className="feature-page section-shell">
      <StatusStateView
        variant="error"
        title={t('Something went wrong')}
        description={t('An unexpected display error occurred. Reload this page or return to the homepage to continue.')}
        primaryAction={{
          label: t('Reload page'),
          icon: <RefreshCw size={16} />,
          onClick: () => window.location.reload(),
        }}
        secondaryAction={{
          label: t('Back to home'),
          icon: <Home size={16} />,
          onClick: () => {
            onReset()
            window.location.assign('/')
          },
        }}
      />
    </main>
  )
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return <ErrorBoundaryFallback onReset={() => this.setState({ hasError: false })} />
    }
    return this.props.children
  }
}
