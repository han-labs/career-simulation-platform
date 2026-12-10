import { useI18n } from '../i18n/useI18n.js'
import { Menu, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, matchPath, useLocation, useNavigate } from 'react-router-dom'
import StudentAgentLauncher from '../../features/agents/StudentAgentLauncher.jsx'
import ApplicantMemoryDialog from '../../features/agents/ApplicantMemoryDialog.jsx'
import { agentPlatformEnabled } from '../../features/admin/agentPlatform/platformApi.js'
import AccountAvatarMenu from './AccountAvatarMenu.jsx'
import NotificationBell from './NotificationBell.jsx'
import Breadcrumbs from './Breadcrumbs.jsx'
import BrandMark from '../ui/BrandMark.jsx'
import LanguageSwitcher from '../i18n/LanguageSwitcher.jsx'
import { ConnectionNotice, InstallJobVibe } from './PwaControls.jsx'
import { apiRequest } from '../api/httpClient.js'
import { command, coreEnabled } from '../api/coreApi.js'

const navigation = [
  { label: 'Home', to: '/' },
  { label: 'Jobs', to: '/simulations' },
  { label: 'Career quizzes', to: '/assessment' },
  { label: 'For enterprise', to: '/enterprise', coreOnly: true, enterpriseEntry: true },
  { label: 'How it works', href: '/#how-it-works' },
]

function AppShell() {
  const { t } = useI18n()
  const { pathname, search } = useLocation()
  const inSimulationAttempt = Boolean(matchPath('/simulations/:slug/attempt', pathname) || (
    coreEnabled && matchPath('/simulations/:slug', pathname) && new URLSearchParams(search).get('enrollment')
  ))
  const [menuOpen, setMenuOpen] = useState(false)
  const [studentAgentRequest, setStudentAgentRequest] = useState({ open: false })
  const [previousAttempt, setPreviousAttempt] = useState(inSimulationAttempt)
  if (previousAttempt !== inSimulationAttempt) {
    setPreviousAttempt(inSimulationAttempt)
    if (inSimulationAttempt && studentAgentRequest.open) setStudentAgentRequest({ ...studentAgentRequest, open: false })
  }
  const openStudentAgent = useCallback(target => {
    if (inSimulationAttempt) return
    setStudentAgentRequest(current => ({ ...current, ...(target?.agentId && target.agentId !== current.agentId ? { sessionId: null } : {}), ...target, open: true, activated: true }))
  }, [inSimulationAttempt])
  const [account, setAccount] = useState(null)
  const [accountReady, setAccountReady] = useState(false)
  const showEnterprise = accountReady && (!account || account.role === 'ENTERPRISE')
  const [localWorkspace,setLocalWorkspace]=useState(null)
  const [logoutError, setLogoutError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)
  const [hasActiveStudentAgent, setHasActiveStudentAgent] = useState(false)
  const [memoryOpen, setMemoryOpen] = useState(false)
  const logoutPending = useRef(false)
  const menuTrigger = useRef(null)
  const menuNavigation = useRef(null)
  const navigate = useNavigate()
  const adminRoute = /^\/admin(?:\/|$)/.test(pathname)
  const adminStudio = adminRoute || pathname === '/account'
  const inEnterpriseWorkspace = account?.role === 'ENTERPRISE' && /^\/enterprise(?:\/|$)/.test(pathname)
  useEffect(() => {
    if (menuOpen) menuNavigation.current?.querySelector('a')?.focus()
  }, [menuOpen])
  useEffect(() => {
    let active = true
    apiRequest('/v2/auth/providers').then(value=>{if(active)setLocalWorkspace(value.localWorkspace===true)}).catch(()=>{if(active)setLocalWorkspace(null)})
    apiRequest('/v2/me').then(value => { if (active) setAccount(value) }).catch(() => {})
      .finally(() => { if (active) setAccountReady(true) })
    return () => { active = false }
  }, [])

  async function logout() {
    if (logoutPending.current) return
    logoutPending.current = true; setLoggingOut(true); setLogoutError('')
    try {
      await command('/v2/auth/logout', {})
      // httpClient invalidates the account generation and clears CSRF/session UI.
      setAccount(null)
      try { sessionStorage.removeItem('careersim_pending_simulation_path') } catch { /* Optional tab state. */ }
      navigate('/', { replace: true })
    } catch (failure) { setLogoutError(failure.message) }
    finally { logoutPending.current = false; setLoggingOut(false) }
  }

  return (
    <div className={adminRoute ? 'app-shell app-shell--admin' : 'app-shell'}>
      <a className="skip-to-content" href="#main-content" onClick={event => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>{t('Skip to content')}</a>
      <header className="site-header hcmute-header" onKeyDown={event => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuTrigger.current?.focus() } }}>
        <div className="site-header__inner">
          <Link className="brand-link" to="/" aria-label={t('JobVibe home')}>
            <BrandMark />
          </Link>
          {adminRoute && account?.role === 'ADMIN' && <Link className="admin-header-label" to="/admin">{t('Admin Studio')}</Link>}

          {!adminStudio && <nav ref={menuNavigation} id="site-navigation" aria-label={t('Main navigation')} className={`site-nav ${menuOpen ? 'site-nav--open' : ''}`}>
            {account?.role === 'ADMIN' && <NavLink to="/admin" onClick={() => setMenuOpen(false)}>{t('Admin studio')}</NavLink>}
            {!adminStudio && navigation.filter(item => (!item.coreOnly || coreEnabled) && (!item.studentOnly || account?.role === 'STUDENT') && (!item.enterpriseEntry || showEnterprise)).map((item) =>
              item.to ? (
                <NavLink
                  key={item.label}
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(item.enterpriseEntry && account?.role === 'ENTERPRISE' ? 'Enterprise workspace' : item.label)}
                </NavLink>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(item.label)}
                </a>
              ),
            )}
          </nav>}

          <div className="header-actions">
            {!adminStudio && !account && <Link className="button button--primary header-auth" to="/account" aria-label={t('Sign in / sign up')} onClick={() => setMenuOpen(false)}>
              <span className="header-auth-full">{t('Sign in / sign up')}</span>
              <span className="header-auth-short">{t('Sign in')}</span>
            </Link>}
            <LanguageSwitcher />
            {account?.role === 'STUDENT' && localWorkspace === false && pathname !== '/account' && (
              <NotificationBell accountId={account.id} />
            )}
            {account && localWorkspace === true && <span className="session-local-workspace" role="status" title={t('Developer auto-admin is explicitly enabled. Disable LOCAL_DEMO_MODE to use real authentication.')}>{t('Local demo')}</span>}
            {account && localWorkspace === false && pathname !== '/account' && (
              <AccountAvatarMenu
                account={account}
                hasActiveStudentAgent={hasActiveStudentAgent}
                loggingOut={loggingOut}
                onOpenMemory={() => setMemoryOpen(true)}
                onLogout={logout}
              />
            )}

            {!adminStudio && <button
              ref={menuTrigger}
              className="menu-button"
              aria-controls="site-navigation"
              type="button"
              aria-label={t(menuOpen ? 'Close menu' : 'Open menu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((current) => !current)}
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>}
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <ConnectionNotice />
        {(!adminRoute || !agentPlatformEnabled) && !inEnterpriseWorkspace && <Breadcrumbs role={account?.role} />}
        {logoutError && <p role="alert">{t(logoutError)}</p>}
        <Outlet context={{ role: account?.role, accountReady, openStudentAgent: account?.role === 'STUDENT' && !inSimulationAttempt ? openStudentAgent : null }} />
      </main>

      {memoryOpen && <ApplicantMemoryDialog onClose={() => setMemoryOpen(false)} />}
      {agentPlatformEnabled && account?.role === 'STUDENT' && <StudentAgentLauncher key={account.id} account={account} request={studentAgentRequest} hidden={inSimulationAttempt} onOpen={openStudentAgent} onClose={() => setStudentAgentRequest(current => ({ ...current, open: false }))} onSessionChange={(sessionId, agentId) => setStudentAgentRequest(current => ({ ...current, sessionId, agentId }))} onAgentsLoaded={agents => setHasActiveStudentAgent(agents.length > 0)} />}
      {!adminStudio && <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <BrandMark compact />
            <p className="site-footer__description">{t('Beyond the CV. Experience the role.')}</p>
            {import.meta.env.PROD && <InstallJobVibe />}
          </div>

          <nav className="site-footer__nav" aria-label={t("Footer navigation links")}>
            <div>
              <strong>{t('Candidates')}</strong>
              <Link to="/simulations">{t('Jobs')}</Link>
              <Link to="/assessment">{t('Career Assessments')}</Link>
              {account?.role === 'STUDENT' && <Link to={coreEnabled ? '/dashboard' : '/guidance'}>{t(coreEnabled ? 'My profile' : 'Dashboard')}</Link>}
            </div>
            <div>
              <strong>{t('About JobVibe')}</strong>
              <a href="/#how-it-works">{t('How it works')}</a>
              {coreEnabled && showEnterprise && <Link to="/enterprise">{t(account?.role === 'ENTERPRISE' ? 'Enterprise workspace' : 'For enterprise')}</Link>}
            </div>
          </nav>
        </div>

        <div className="site-footer__bottom">
          <div className="site-footer__bottom-inner">
            <span>© {new Date().getFullYear()} JobVibe</span>
            <span>{t('A project by students at HCM-UTE.')}</span>
          </div>
        </div>
      </footer>}
    </div>
  )
}

export default AppShell
