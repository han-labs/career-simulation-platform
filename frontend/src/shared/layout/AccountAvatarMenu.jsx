import { useEffect, useId, useRef, useState } from 'react'
import {
  Activity,
  BookOpen,
  Bookmark,
  BrainCircuit,
  Briefcase,
  Building2,
  ChevronDown,
  FileText,
  HelpCircle,
  LogOut,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n/useI18n.js'
import './AccountAvatarMenu.css'

const ROLE_LABELS = {
  STUDENT: 'Candidate',
  ENTERPRISE: 'Enterprise',
  ADMIN: 'Administrator',
}

const ROLE_LINKS = {
  STUDENT: [
    { label: 'My profile', to: '/dashboard', Icon: UserRound },
    { label: 'My CVs', to: '/dashboard?tab=cv', Icon: FileText },
    { label: 'Saved & Following', to: '/dashboard?tab=saved', Icon: Bookmark },
    { label: 'Applications', to: '/dashboard?tab=applications', Icon: Briefcase },
    { label: 'Activity', to: '/dashboard?tab=activity', Icon: Activity },
  ],
  ENTERPRISE: [
    { label: 'Recruitment management', to: '/enterprise', Icon: Briefcase },
    { label: 'Explore Library', to: '/enterprise/experiences', Icon: BookOpen },
    { label: 'Candidates & evaluation', to: '/enterprise/analytics', Icon: Users },
    { label: 'Company profile', to: '/enterprise/profile', Icon: Building2 },
    { label: 'Employer Guide', to: '/enterprise/guide', Icon: HelpCircle },
  ],
  ADMIN: [
    { label: 'Admin Studio', to: '/admin', Icon: ShieldCheck },
  ],
}

function getAccountInitials(account) {
  const source = (account?.displayName || account?.email || 'JV').trim()
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export default function AccountAvatarMenu({
  account,
  hasActiveStudentAgent = false,
  loggingOut = false,
  onOpenMemory,
  onLogout,
}) {
  const { t } = useI18n()
  const { pathname, search } = useLocation()
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const [lastLoc, setLastLoc] = useState(`${pathname}${search}`)

  const currentLoc = `${pathname}${search}`
  if (lastLoc !== currentLoc) {
    setLastLoc(currentLoc)
    if (open) setOpen(false)
  }

  useEffect(() => {
    if (!open) return undefined
    function handleMouseDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (!account) return null

  const initials = getAccountInitials(account)
  const displayName = account.displayName?.trim() || account.email || t(ROLE_LABELS[account.role] || 'Account')
  const roleLabel = t(ROLE_LABELS[account.role] || 'Account')
  const links = ROLE_LINKS[account.role] || []
  const roleTone = String(account.role || 'STUDENT').toLowerCase()

  return (
    <div className="account-menu" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`account-menu-trigger account-menu-trigger--${roleTone}`}
        aria-label={t('Account menu')}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        title={`${displayName} (${roleLabel})`}
        onClick={() => setOpen(current => !current)}
      >
        <span className="account-menu-avatar" aria-hidden="true">{initials}</span>
        <ChevronDown size={14} className={`account-menu-caret${open ? ' is-open' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          className="account-menu-popover"
          role="region"
          aria-label={t('Account menu')}
        >
          <div className="account-menu-header">
            <span className={`account-menu-avatar account-menu-avatar--lg account-menu-avatar--${roleTone}`} aria-hidden="true">
              {initials}
            </span>
            <div className="account-menu-identity">
              <strong>{displayName}</strong>
              {account.email && <small>{account.email}</small>}
              <span className={`account-menu-role account-menu-role--${roleTone}`}>{roleLabel}</span>
            </div>
          </div>

          <nav className="account-menu-links" aria-label={t('Account quick links')}>
            {links.map(item => {
              const Icon = item.Icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="account-menu-item"
                  onClick={() => setOpen(false)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{t(item.label)}</span>
                </Link>
              )
            })}

            {account.role === 'STUDENT' && hasActiveStudentAgent && onOpenMemory && (
              <button
                type="button"
                className="account-menu-item"
                onClick={() => {
                  setOpen(false)
                  onOpenMemory()
                }}
              >
                <BrainCircuit size={16} aria-hidden="true" />
                <span>{t('Jobi Memory')}</span>
              </button>
            )}
          </nav>

          <div className="account-menu-divider" />

          <button
            type="button"
            className="account-menu-signout"
            disabled={loggingOut}
            onClick={() => {
              setOpen(false)
              onLogout?.()
            }}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{t('Sign out')}</span>
          </button>
        </div>
      )}
    </div>
  )
}
