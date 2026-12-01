import { ClipboardList, FileCheck, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../shared/i18n/useI18n.js'

const steps = [
  [ClipboardList, 'Start with a job description', 'Turn the role’s day-to-day responsibilities into a short, practical exercise.'],
  [FileCheck, 'Review work alongside the CV', 'See how candidates approach the task before an interview.'],
  [UsersRound, 'Give useful feedback', 'JobVibe plans to help HR draft specific feedback for review before it is sent.'],
]

export default function EnterpriseIntroPage() {
  const { t } = useI18n()
  return <section className="jobvibe-enterprise section-shell">
    <div className="jobvibe-enterprise-intro">
      <h1>{t('See how candidates work')}</h1>
      <p>{t('JobVibe helps employers use short, role-based tasks to add work samples to the hiring process.')}</p>
      <div className="jobvibe-enterprise-actions">
        <Link className="button button--primary" to="/account">{t('Sign in or register')}</Link>
        <Link className="button button--secondary" to="/simulations">{t('Explore published jobs')}</Link>
      </div>
    </div>
    <div className="jobvibe-enterprise-grid">
      {steps.map(([Icon, title, text]) => <article key={title}>
        <Icon size={23} aria-hidden="true" />
        <h2>{t(title)}</h2><p>{t(text)}</p>
      </article>)}
    </div>
    <p className="jobvibe-enterprise-note">{t('HR makes the final hiring decision. Interviews and existing hiring channels still have a place.')}</p>
  </section>
}
