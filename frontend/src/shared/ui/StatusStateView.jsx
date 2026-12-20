import { AlertCircle, FileQuestion, KeyRound, ShieldAlert } from 'lucide-react'
import { Link, useInRouterContext } from 'react-router-dom'
import Button from './Button.jsx'
import './statusStateView.css'

const VARIANT_META = {
  'not-found': { Icon: FileQuestion, tone: 'neutral', isAlert: false },
  unauthorized: { Icon: KeyRound, tone: 'amber', isAlert: true },
  forbidden: { Icon: ShieldAlert, tone: 'rose', isAlert: true },
  error: { Icon: AlertCircle, tone: 'rose', isAlert: true },
}

function ActionControl({ action, variant }) {
  const inRouter = useInRouterContext()
  if (!action?.label) return null
  const cls = `cs-button ${variant === 'primary' ? 'cs-button--primary' : ''}`
  if (action.to && inRouter) {
    return (
      <Link className={cls} to={action.to} onClick={action.onClick}>
        {action.icon && <span className="cs-button-icon" aria-hidden="true">{action.icon}</span>}
        <span>{action.label}</span>
      </Link>
    )
  }
  if (action.to) {
    return (
      <a className={cls} href={action.to} onClick={action.onClick}>
        {action.icon && <span className="cs-button-icon" aria-hidden="true">{action.icon}</span>}
        <span>{action.label}</span>
      </a>
    )
  }
  return (
    <Button type="button" variant={variant} icon={action.icon} onClick={action.onClick}>
      {action.label}
    </Button>
  )
}

export default function StatusStateView({
  variant = 'error',
  eyebrow = '',
  title,
  description = '',
  primaryAction = null,
  secondaryAction = null,
  compact = false,
  headingLevel = 1,
  isAlert = undefined,
  alertScope = 'card',
}) {
  const meta = VARIANT_META[variant] ?? VARIANT_META.error
  const Icon = meta.Icon
  const shouldAlert = isAlert ?? meta.isAlert
  const Heading = headingLevel === 2 ? 'h2' : 'h1'

  return (
    <div className={`cs-ui status-state-shell${compact ? ' status-state-shell--compact' : ''}`}>
      <section
        className="status-state-card"
        role={shouldAlert && alertScope === 'card' ? 'alert' : undefined}
        aria-live={shouldAlert ? 'polite' : undefined}
      >
        <span className={`status-state-icon status-state-icon--${meta.tone}`} aria-hidden="true">
          <Icon size={28} />
        </span>

        {eyebrow && <span className="status-state-eyebrow">{eyebrow}</span>}

        <Heading
          className="status-state-title"
          role={shouldAlert && alertScope === 'title' ? 'alert' : undefined}
        >
          {title}
        </Heading>

        {description && (
          <p
            className="status-state-desc"
            role={shouldAlert && alertScope === 'description' ? 'alert' : undefined}
          >
            {description}
          </p>
        )}

        {(primaryAction || secondaryAction) && (
          <div className="status-state-actions">
            <ActionControl action={primaryAction} variant="primary" />
            <ActionControl action={secondaryAction} variant="secondary" />
          </div>
        )}
      </section>
    </div>
  )
}
