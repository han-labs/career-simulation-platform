import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  ChevronDown,
  ClipboardCheck,
  HelpCircle,
  Mail,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import './enterpriseGuide.css'

const GUIDE_SECTIONS = [
  {
    id: 'jd-wizard',
    icon: Sparkles,
    title: '1. Create a Job Post & Job Explore from a JD (4 steps)',
    summary: 'Turn any existing IT job description into a structured job post with an optional hands-on role preview.',
    steps: [
      'Step 1 — Job Info & Mode: Format or upload your JD with the Markdown toolbar, choose Recruitment + Job Explore (CV + practical task) or CV-only, and auto-save drafts across tab switches.',
      'Step 2 — Explore Task & AI Draft: Start from 5 built-in Explore Frameworks, upload brief materials + generate with Gemini, or choose Open-book vs Closed-book exam integrity.',
      'Step 3 — Screening Quiz & Rubric: Add 1-click HR screening presets (start date, expected salary, work mode) alongside your 100% evaluation rubric.',
      'Step 4 — Preview & Publish: Inspect the candidate-facing job detail card, JD sections, and task preview before publishing to IT Jobs.',
    ],
  },
  {
    id: 'explore-frameworks',
    icon: ClipboardCheck,
    title: '2. Manage Recruitment Posts & Job Lifecycle',
    summary: 'Organize active openings, preview candidate-facing pages, hide seasonal posts, or delete unused drafts.',
    steps: [
      'Click any job row on Recruitment management to reopen the 4-step editor with your existing tasks and rubric.',
      'Use inline actions right on each row to jump straight to Applicants (N), Edit, Preview, Hide/Reopen, or Delete jobs with 0 applicants.',
      'Previously published versions stay protected when candidates have applied—hide closed openings cleanly without losing submission history.',
    ],
  },
  {
    id: 'evaluation',
    icon: Users,
    title: '3. 3-Pillar Fit Evaluation & Evidence-First Review',
    summary: 'Review CV–JD match, practical Explore work samples verbatim, and screening quiz answers side by side.',
    steps: [
      'Open Candidates & evaluation to view all jobs with live applicant counts, then click a job row to inspect its paginated applicants table.',
      'Open Fit assessment on any candidate row to see all 3 pillars: (1) CV–JD Match %, (2) AI summary + verbatim candidate Explore work, and (3) Screening quiz answers vs JD.',
      'Select candidates individually or in bulk (up to 50) to send interview invitations or polite rejections using your saved email templates.',
    ],
  },
  {
    id: 'email-config',
    icon: Mail,
    title: '4. Real Email Delivery, Templates & Company Brand',
    summary: 'Connect Gmail/SMTP or Resend, maintain reusable Invite/Reject templates, and keep your Company profile complete.',
    steps: [
      'Open Email Settings from Candidates & evaluation to configure Gmail/SMTP or Resend API and verify delivery with a real test email.',
      'Customize or upload .txt/.html Invite and Reject templates with dynamic placeholders such as {{candidateName}}, {{jobTitle}}, {{companyName}}, and {{feedback}}.',
      'Even before SMTP/Resend is configured, candidates still receive every HR decision and message immediately via their in-app notification bell.',
    ],
  },
  {
    id: 'faq',
    icon: HelpCircle,
    title: '5. Employer Frequently Asked Questions (FAQ)',
    summary: 'Quick answers on hiring modes, Open vs Closed-book integrity, consent privacy, and deleting posts.',
    steps: [
      'When should we pick CV-only vs CV + Job Explore? Use CV-only for rapid pipeline collection; use CV + Job Explore (1–2h) when evaluating real problem-solving matters most.',
      'What happens in Closed-book mode? AI Jobi assistant and external reference links stay hidden during the attempt, and tab switches or fullscreen exits are logged for HR review.',
      'Can a candidate re-apply after feedback? Yes—candidates who finish a role can submit a fresh attempt, labeled cleanly for HR alongside previous attempts.',
      'When can we delete vs hide a job? Jobs with 0 applicants can be deleted cleanly; jobs with existing applications should be hidden or closed to preserve evaluation records.',
    ],
  },
]

export default function EnterpriseGuidePage() {
  const { t } = useI18n()
  const [openIds, setOpenIds] = useState(() => new Set(['jd-wizard']))

  const allExpanded = openIds.size === GUIDE_SECTIONS.length

  function toggleSection(id) {
    setOpenIds(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    setOpenIds(allExpanded ? new Set() : new Set(GUIDE_SECTIONS.map(item => item.id)))
  }

  return (
    <section className="cs-ui enterprise-hub enterprise-guide-page" aria-label={t('Employer Guide')}>
      <header className="enterprise-hub-header">
        <div>
          <h1>{t('Employer Guide')}</h1>
          <p>{t('Everything HR teams need to publish transparent IT jobs, design practical Job Explore tasks, and evaluate candidates fairly.')}</p>
        </div>
        <Button type="button" variant="secondary" onClick={toggleAll}>
          {t(allExpanded ? 'Collapse all' : 'Expand all')}
        </Button>
      </header>

      <div className="enterprise-guide-shortcuts">
        <Link className="enterprise-guide-shortcut" to="/enterprise/jobs/new">
          <span className="enterprise-guide-shortcut-icon"><Plus size={18} aria-hidden="true" /></span>
          <div>
            <strong>{t('Create job from JD')}</strong>
            <small>{t('Start the 4-step AI job wizard')}</small>
          </div>
        </Link>
        <Link className="enterprise-guide-shortcut" to="/enterprise/analytics">
          <span className="enterprise-guide-shortcut-icon"><Users size={18} aria-hidden="true" /></span>
          <div>
            <strong>{t('Candidates & evaluation')}</strong>
            <small>{t('Review Fit assessment & send decisions')}</small>
          </div>
        </Link>
        <Link className="enterprise-guide-shortcut" to="/enterprise/profile">
          <span className="enterprise-guide-shortcut-icon"><Building2 size={18} aria-hidden="true" /></span>
          <div>
            <strong>{t('Edit company profile')}</strong>
            <small>{t('Update brand story, logo & details')}</small>
          </div>
        </Link>
      </div>

      <div className="enterprise-guide-accordion">
        {GUIDE_SECTIONS.map(section => {
          const Icon = section.icon
          const isOpen = openIds.has(section.id)
          const panelId = `guide-panel-${section.id}`
          return (
            <article key={section.id} className={`enterprise-guide-card${isOpen ? ' is-open' : ''}`}>
              <h2 className="enterprise-guide-card-heading">
                <button
                  type="button"
                  className="enterprise-guide-toggle"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleSection(section.id)}
                >
                  <span className="enterprise-guide-toggle-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="enterprise-guide-toggle-copy">
                    <strong>{t(section.title)}</strong>
                    <small>{t(section.summary)}</small>
                  </span>
                  <ChevronDown size={18} className="enterprise-guide-chevron" aria-hidden="true" />
                </button>
              </h2>
              {isOpen && (
                <div id={panelId} className="enterprise-guide-body">
                  <ul>
                    {section.steps.map(step => (
                      <li key={step}>{t(step)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
