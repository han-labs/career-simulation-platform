import { ArrowRight, BriefcaseBusiness, ChartNoAxesColumnIncreasing, ClipboardList, FileUp, Trophy, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { coreEnabled } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'

const journey = [
  { icon: UserRound, title: 'Get to know yourself', copy: 'Take career quizzes to discover your interests, strengths, and values.', to: '/assessment', actionLabel: 'Take Assessment' },
  { icon: BriefcaseBusiness, title: 'Explore the career simulation', copy: 'Experience real-world tasks in various career fields.', to: '/simulations', actionLabel: 'Browse Roles' },
  { icon: ChartNoAxesColumnIncreasing, title: 'Analyze your results & Plan for education/training', copy: 'Receive detailed feedback and personalized learning suggestions.', to: coreEnabled ? '/dashboard?tab=activity' : '/dashboard', actionLabel: coreEnabled ? 'Activity' : 'Open Dashboard' },
  { icon: Trophy, title: 'Stand out to employers', copy: 'Build your skills and showcase your potential through practical experience.' },
]

const recruitmentJourney = [
  { icon: BriefcaseBusiness, title: 'Find a role', copy: 'Start with a published role and see what the work involves.', to: '/simulations', actionLabel: 'Browse Roles' },
  { icon: ClipboardList, title: 'Try a practical task', copy: 'Try a short assignment based on the job description.' },
  { icon: FileUp, title: 'Submit your work', copy: 'Choose your CV and submit a work sample to show how you approach the task.', to: '/dashboard?tab=activity', actionLabel: 'Activity' },
  { icon: UserRound, title: 'Support HR review', copy: 'Your work gives HR something concrete to discuss in the interview.' },
]

function JourneySection({ recruitment = false }) {
  const { t } = useI18n()
  return <section className={"home-journey section-shell" + (recruitment ? " recruitment-journey" : "")} id="how-it-works" aria-labelledby="journey-heading">
    <h2 id="journey-heading">{t('How It Works')}</h2>
    <p className="home-journey__intro">{t(recruitment ? 'A CV tells your story. A work sample shows how you think and what you can do.' : 'Our platform brings you closer to employers through real-world experiences and self-discovery assessments, helping you gradually identify career paths that suit you. Throughout this journey, an AI assistant is available to help you understand your strengths and plan your future development.')}</p>
    <ol className="home-journey__steps">{(recruitment ? recruitmentJourney : journey).map(({ icon: Icon, title, copy, to, actionLabel }, index) => <li key={title}>
      <span className="home-journey__icon"><Icon size={28} aria-hidden="true" /></span>
      <h3>{t(title)}</h3><p>{t(copy)}</p>
      {to && <Link className="text-link" to={to}>{t(actionLabel)} <ArrowRight size={14} aria-hidden="true" /></Link>}
      {!recruitment && index < 3 && <ArrowRight className="home-journey__arrow" size={26} aria-hidden="true" />}
    </li>)}</ol>
    {recruitment && <aside className="recruitment-roadmap">
      <strong>{t('Feedback that helps candidates improve')}</strong>
      <p>{t('JobVibe plans to use AI to help HR draft feedback on how the CV and work sample align with the role. HR reviews feedback before it is sent and makes the hiring decision.')}</p>
    </aside>}
  </section>
}
export default JourneySection
