import { ChevronRight } from 'lucide-react'
import { Link, matchPath, useLocation } from 'react-router-dom'
import { useI18n } from '../i18n/useI18n.js'

const jobs = { label: 'Jobs', to: '/simulations' }
const quizzes = { label: 'Career quizzes', to: '/assessment' }
const enterprise = { label: 'Enterprise workspace', to: '/enterprise' }
const admin = { label: 'Admin studio', to: '/admin' }
const profile = { label: 'My profile', to: '/dashboard' }

function trail(pathname, search, role) {
  const match = pattern => matchPath(pattern, pathname)
  const simulation = match('/simulations/:slug/*')
  if (simulation) {
    const job = { label: 'Job details', to: '/simulations/' + encodeURIComponent(simulation.params.slug) }
    const step = simulation.params['*']
    if (step === 'results') return [jobs, job, { label: 'Results' }]
    if (step === 'attempt') return [jobs, job, { label: 'Job tasks' }]
    if (!step) return [jobs, job]
  }
  if (match('/simulations')) return [jobs]
  if (match('/assessment/:assessmentType')) return [quizzes, { label: 'Career quiz' }]
  if (match('/assessment')) return [quizzes]
  if (match('/enterprise/guide')) return [enterprise, { label: 'Employer Guide' }]
  if (match('/enterprise/jobs/new')) return [enterprise, { label: 'Create job from JD' }]
  if (match('/enterprise/jobs/:scenarioId/edit')) return [enterprise, { label: 'Edit job' }]
  if (match('/enterprise/experiences/:experienceId')) return [enterprise, { label: 'Explore Library', to: '/enterprise/experiences' }, { label: 'Explore details' }]
  if (match('/enterprise/experiences')) return [enterprise, { label: 'Explore Library' }]
  if (match('/enterprise/profile')) return [enterprise, { label: 'Company profile' }]
  if (match('/enterprise/analytics/:scenarioId')) return [enterprise, { label: 'Candidates & evaluation', to: '/enterprise/analytics' }, { label: 'Participants' }]
  if (match('/enterprise/analytics')) return [enterprise, { label: 'Candidates & evaluation' }]
  if (match('/enterprise')) return [role === 'ENTERPRISE' ? enterprise : { label: 'For enterprise' }]
  if (match('/companies/:id')) return [jobs, { label: 'Company profile' }]
  if (match('/profiles/:key')) return [{ label: 'Candidate profile' }]
  if (match('/dashboard')) {
    const label = {
      cv: 'My CVs',
      activity: 'Activity',
      saved: 'Saved & Following',
      following: 'Saved & Following',
      applications: 'Applications',
    }[new URLSearchParams(search).get('tab')]
    return typeof label === 'string' ? [profile, { label }] : [profile]
  }
  if (match('/guidance')) return [{ label: 'Dashboard' }]
  if (match('/agents/:agentId')) return [{ label: 'Assigned Agents', to: '/agents' }, { label: 'Career Agent' }]
  if (match('/agents')) return [{ label: 'Assigned Agents' }]
  if (match('/admin/knowledge')) return [admin, { label: 'Knowledge Studio' }]
  if (match('/admin/agents')) return [admin, { label: 'Agent Builder' }]
  if (match('/admin/usage')) return [admin, { label: 'AI Usage' }]
  if (match('/admin')) return [admin]
  if (match('/account')) return [{ label: 'Account access' }]
  return [{ label: 'Page not found' }]
}

export default function Breadcrumbs({ role, compact = false }) {
  const { t } = useI18n()
  const { pathname, search } = useLocation()
  if (pathname === '/') return null
  const items = [{ label: 'Home', to: '/' }, ...trail(pathname, search, role)]
  return <nav aria-label={t('Breadcrumb')} className={compact ? 'site-breadcrumb site-breadcrumb--compact' : 'site-breadcrumb section-shell'}>
    <ol>{items.map(({ label, to }, index) => <li key={label}>
      {index > 0 && <ChevronRight size={13} aria-hidden="true" />}
      {index === items.length - 1 ? <span aria-current="page">{t(label)}</span> : <Link to={to}>{t(label)}</Link>}
    </li>)}</ol>
  </nav>
}
