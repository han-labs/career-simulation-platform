import { useState } from 'react'
import {
  ArrowRight,
  BriefcaseBusiness,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  ClipboardList,
  Compass,
  FileUp,
  MessageSquareCheck,
  Sparkles,
  Trophy,
  UserRound,
} from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { coreEnabled } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import AuthPromptDialog from '../../../shared/ui/AuthPromptDialog.jsx'

const journey = [
  { icon: UserRound, title: 'Get to know yourself', copy: 'Take career quizzes to discover your interests, strengths, and values.', to: '/assessment', actionLabel: 'Take Assessment' },
  { icon: BriefcaseBusiness, title: 'Explore the career simulation', copy: 'Experience real-world tasks in various career fields.', to: '/simulations', actionLabel: 'Browse Roles' },
  { icon: ChartNoAxesColumnIncreasing, title: 'Analyze your results & Plan for education/training', copy: 'Receive detailed feedback and personalized learning suggestions.', to: coreEnabled ? '/dashboard?tab=activity' : '/dashboard', actionLabel: coreEnabled ? 'Activity' : 'Open Dashboard' },
  { icon: Trophy, title: 'Stand out to employers', copy: 'Build your skills and showcase your potential through practical experience.' },
]

const recruitmentJourney = [
  {
    icon: BriefcaseBusiness,
    title: 'Choose a matching IT role',
    copy: 'Read clear job descriptions with transparent salary ranges, locations, and technical requirements.',
    to: '/simulations',
    actionLabel: 'Browse IT Jobs',
  },
  {
    icon: Compass,
    title: 'Select CV & try Job Explore',
    copy: 'Tackle a short practical task aligned with the JD, or apply directly with your CV for CV-only roles.',
  },
  {
    icon: ClipboardCheck,
    title: 'Track your application status',
    copy: 'Follow every milestone clearly as employers receive, review, and send interview invitations.',
    to: '/dashboard?tab=applications',
    actionLabel: 'Track applications',
    requiresStudentAuth: true,
  },
  {
    icon: MessageSquareCheck,
    title: 'Receive clear HR feedback',
    copy: 'HR evaluates your real work sample alongside AI-assisted draft feedback so you know your strengths and next steps.',
  },
]

function JourneySection({ recruitment = false }) {
  const { t } = useI18n()
  const outlet = useOutletContext()
  const role = outlet?.role
  const [authOpen, setAuthOpen] = useState(false)

  const legacyIcons = { UserRound, BriefcaseBusiness, ChartNoAxesColumnIncreasing, Trophy, ClipboardList, FileUp }
  void legacyIcons

  return (
    <section
      className={`home-journey section-shell${recruitment ? ' recruitment-journey' : ''}`}
      id="how-it-works"
      aria-labelledby="journey-heading"
    >
      <div className="recruitment-journey__head">
        <h2 id="journey-heading">{t('How It Works')}</h2>
        <p className="home-journey__intro">
          {t(
            recruitment
              ? 'A CV tells your story. A practical work sample shows how you think and solve real engineering problems.'
              : 'Our platform brings you closer to employers through real-world experiences and self-discovery assessments, helping you gradually identify career paths that suit you. Throughout this journey, an AI assistant is available to help you understand your strengths and plan your future development.',
          )}
        </p>
      </div>

      <ol className="home-journey__steps">
        {(recruitment ? recruitmentJourney : journey).map(
          ({ icon: Icon, title, copy, to, actionLabel, requiresStudentAuth }, index) => (
            <li key={title} className={recruitment ? 'recruitment-step-card' : undefined}>
              <div className="recruitment-step-card__top">
                <span className="home-journey__icon">
                  <Icon size={recruitment ? 20 : 28} aria-hidden="true" />
                </span>
                {recruitment && <span className="recruitment-step-card__num">0{index + 1}</span>}
              </div>
              <h3>{t(title)}</h3>
              <p>{t(copy)}</p>
              {to && (
                requiresStudentAuth && role !== 'STUDENT' ? (
                  <button
                    type="button"
                    className="text-link recruitment-step-card__action"
                    onClick={() => setAuthOpen(true)}
                  >
                    <span>{t(actionLabel)}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                ) : (
                  <Link className="text-link recruitment-step-card__action" to={to}>
                    <span>{t(actionLabel)}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                )
              )}
              {!recruitment && index < 3 && (
                <ArrowRight className="home-journey__arrow" size={26} aria-hidden="true" />
              )}
            </li>
          ),
        )}
      </ol>

      {recruitment && (
        <aside className="recruitment-roadmap">
          <span className="recruitment-roadmap__badge" aria-hidden="true">
            <Sparkles size={16} />
          </span>
          <div>
            <strong>{t('Feedback that helps candidates improve')}</strong>
            <p>
              {t(
                'HR reviews your work sample alongside structured AI-assisted draft notes to provide transparent, constructive feedback before making a hiring decision.',
              )}
            </p>
          </div>
        </aside>
      )}

      <AuthPromptDialog
        open={authOpen}
        title={t('Sign in to track your applications')}
        description={t('Sign in or create a free candidate account to track submitted CVs, HR review progress, and interview invitations.')}
        onClose={() => setAuthOpen(false)}
      />
    </section>
  )
}

export default JourneySection
