import { useRef, useState, useSyncExternalStore } from 'react'
import { ArrowRight, BookOpen, Briefcase, Building2, Menu, Plus, Users } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Breadcrumbs from '../../shared/layout/Breadcrumbs.jsx'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import './enterpriseLayout.css'

const mobileMediaQuery = '(max-width: 980px)'

function subscribeViewport(listener) {
  const media = window.matchMedia?.(mobileMediaQuery)
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

function isMobileViewport() {
  return window.matchMedia?.(mobileMediaQuery).matches ?? false
}

const navItems = [
  { to: '/enterprise', label: 'Recruitment management', icon: <Briefcase size={18} />, end: true },
  { to: '/enterprise/experiences', label: 'Explore Library', icon: <BookOpen size={18} /> },
  { to: '/enterprise/analytics', label: 'Candidates & evaluation', icon: <Users size={18} /> },
  { to: '/enterprise/profile', label: 'Company profile', icon: <Building2 size={18} /> },
]

function SidebarBody({ onNavigate }) {
  const { t } = useI18n()
  return (
    <>
      <Link className="cs-button cs-button--primary enterprise-sidebar-cta" to="/enterprise/jobs/new" onClick={onNavigate}>
        <Plus size={18} aria-hidden="true" />
        <span>{t('Create job from JD')}</span>
      </Link>
      <nav aria-label={t('Enterprise navigation')} className="enterprise-nav">
        {navItems.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className="enterprise-nav-link"
            onClick={onNavigate}
          >
            <span aria-hidden="true" className="enterprise-nav-icon">{item.icon}</span>
            <span>{t(item.label)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="enterprise-sidebar-tip">
        <p>{t('From your existing JD, create a short Job Explore task to evaluate candidates on real work.')}</p>
        <Link className="enterprise-sidebar-tip-link" to="/enterprise/guide" onClick={onNavigate}>
          <span>{t('View guide')}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </>
  )
}

function DesktopSidebar() {
  const { t } = useI18n()
  return (
    <aside className="cs-ui enterprise-sidebar" aria-label={t('JobVibe for Enterprise')}>
      <div className="enterprise-sidebar-brand">
        <span className="enterprise-brand-badge" aria-hidden="true">
          <Briefcase size={20} />
        </span>
        <div>
          <strong className="enterprise-brand-title">{t('JobVibe for Enterprise')}</strong>
          <span className="enterprise-brand-subtitle">{t('Practical recruitment platform')}</span>
        </div>
      </div>
      <SidebarBody />
    </aside>
  )
}

function MobileDrawer() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  return (
    <div className="cs-ui enterprise-mobile-nav">
      <Button
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        icon={<Menu size={18} />}
        onClick={() => setOpen(true)}
      >
        {t('JobVibe for Enterprise')}
      </Button>
      {open && (
        <Dialog
          className="enterprise-nav-drawer"
          title={t('JobVibe for Enterprise')}
          closeLabel={t('Close enterprise navigation')}
          restoreFocusRef={trigger}
          onRequestClose={() => setOpen(false)}
        >
          <SidebarBody onNavigate={() => setOpen(false)} />
        </Dialog>
      )}
    </div>
  )
}

export default function EnterpriseLayout({ children }) {
  const mobile = useSyncExternalStore(subscribeViewport, isMobileViewport, () => false)
  return (
    <div className="enterprise-shell">
      {mobile ? <MobileDrawer /> : <DesktopSidebar />}
      <div className="enterprise-shell-content">
        <Breadcrumbs role="ENTERPRISE" compact />
        {children ?? <Outlet />}
      </div>
    </div>
  )
}
