import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Building2,
  ChevronDown,
  ClipboardCheck,
  FileText,
  HelpCircle,
  Plus,
  Sparkles,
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
      'Step 1 — Job Info & Mode: Paste or upload your JD, choose Recruitment + Job Explore (CV + practical task) or CV-only, and set salary range, location, work mode, and deadline.',
      'Step 2 — Explore Task & AI Draft: Use Gemini to generate a practical task and optional quick screening questions directly from the JD, or reuse an approved task from Explore Library.',
      'Step 3 — Evaluation Rubric: Set clear criteria totaling 100% weight so reviewers and AI feedback drafts share an objective standard.',
      'Step 4 — Preview & Publish: Inspect the candidate-facing job detail card, JD sections, and task preview before publishing to IT Jobs.',
    ],
  },
  {
    id: 'explore-library',
    icon: BookOpen,
    title: '2. Manage Reusable Tasks in Explore Library',
    summary: 'Build once, inspect versions, and attach proven Job Explore challenges across multiple hiring campaigns.',
    steps: [
      'Filter your library by Approved, Draft, or Archived status and search by role title or career track.',
      'Open any Explore item to review its tasks, screening questions, and rubric breakdown without leaving the workspace.',
      'Select Use for new job to launch a new campaign pre-filled with that task while preserving historical candidate submissions.',
    ],
  },
  {
    id: 'evaluation',
    icon: ClipboardCheck,
    title: '3. Evidence-First Candidate Evaluation & AI Feedback',
    summary: 'Review practical candidate submissions alongside attached CVs before sending invitations or transparent feedback.',
    steps: [
      'Open Candidates & evaluation to track enrollment and completion metrics per role and filter by date or status.',
      'In the candidate drawer, inspect the candidate profile summary, attached CV, and submitted work samples first.',
      'Generate an AI feedback draft aligned with your rubric, edit it to match your tone, and send it clearly for either interview invitations or polite rejections.',
    ],
  },
  {
    id: 'company-profile',
    icon: Building2,
    title: '4. Optimize Your Company Profile & Grow Followers',
    summary: 'Complete company storytelling, headquarters, industry, size, and logo so candidates trust and follow your brand.',
    steps: [
      'Click Edit company profile on the Company profile tab to add a two-paragraph overview, website, headquarters, team size, and company logo/cover.',
      'Candidates browsing any job post can open your public company page, inspect all open positions in one place, and click + Follow.',
      'Track your live follower count directly on your Company profile header card.',
    ],
  },
  {
    id: 'faq',
    icon: HelpCircle,
    title: '5. Employer Frequently Asked Questions (FAQ)',
    summary: 'Quick answers on hiring modes, consent privacy, publishing permissions, and versioning.',
    steps: [
      'When should we pick CV-only vs CV + Job Explore? Use CV-only for rapid senior pipeline collection; use CV + Job Explore (1–2h) when evaluating problem-solving beyond a CV matters most.',
      'When can HR see a candidate name and CV? Candidate details appear only after the candidate grants explicit sharing consent on completion or CV-only submission.',
      'Why do edits create a new draft version? Keeping published versions immutable guarantees fair, consistent scoring for candidates already evaluated under an earlier version.',
      'Why is Publish disabled on a new account? Newly registered enterprise accounts require administrator verification before live postings appear in the public IT Jobs catalog.',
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
        <Link className="enterprise-guide-shortcut" to="/enterprise/experiences">
          <span className="enterprise-guide-shortcut-icon"><FileText size={18} aria-hidden="true" /></span>
          <div>
            <strong>{t('Open Explore Library')}</strong>
            <small>{t('Browse or reuse practical tasks')}</small>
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
