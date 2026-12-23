import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  Award,
  Bookmark,
  BriefcaseBusiness,
  Check,
  ExternalLink,
  FileText,
  GraduationCap,
  MailPlus,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { API_BASE_URL, apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../shared/ui/FeedbackPanel.jsx'
import { ProfileLinkIcon } from '../profiles/ProfileLinksCard.jsx'
import { safeExternalHref } from '../profiles/profileApi.js'
import SearchableJobPicker from './SearchableJobPicker.jsx'
import { isOpenUnexpiredJob } from './recruitmentApi.js'
import {
  parseSavedCandidatesRaw,
  readSavedCandidatesRaw,
  removeSavedCandidate,
  subscribeSavedTalent,
  toggleSavedCandidate,
} from './savedTalentStore.js'
import './talentDiscovery.css'

const FREE_SORTS = [
  ['relevance', 'Most relevant'],
  ['practiced_desc', 'Most practiced skills'],
  ['recent', 'Recently active'],
  ['name_asc', 'Name A–Z'],
]

const JD_SORTS = [
  ['match_desc', 'Best match'],
  ...FREE_SORTS,
]

const FIT_TIER_CONFIG = {
  STRONG_MATCH: { label: 'Strong match', cls: 'strong' },
  GOOD_FIT: { label: 'Good fit', cls: 'good' },
  EXPLORING: { label: 'Exploring', cls: 'exploring' },
}

const EDUCATION_LEVELS = [
  ['', 'All education levels'],
  ['High school', 'High school'],
  ['College', 'College'],
  ['Bachelor', 'Bachelor'],
  ['Master', 'Master'],
]

const BUILTIN_INVITE_TEMPLATE = {
  id: '__builtin_discovery_invite__',
  name: 'Job Exploration & Application Invitation',
  bodyTemplate:
    'Hello {{candidateName}},\n\nWe reviewed your public JobVibe profile and would love to invite you to explore and apply for {{jobTitle}} at {{companyName}}.\n\nLooking forward to connecting with you,\n{{companyName}} Hiring Team',
}

function interpolateInviteTemplate(templateBody, { candidateName, jobTitle, companyName }) {
  return String(templateBody || '')
    .replace(/\{\{candidateName\}\}/g, candidateName || '')
    .replace(/\{\{jobTitle\}\}/g, jobTitle || '')
    .replace(/\{\{companyName\}\}/g, companyName || '')
    .replace(/\{\{feedback\}\}/g, '')
    .replace(/\r?\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 1500)
}

function formatBreakdown(breakdown, t) {
  if (!breakdown) return ''
  const parts = []
  if (breakdown.skillMax > 0) parts.push(`${t('Skills')} ${breakdown.skillScore}/${breakdown.skillMax}`)
  if (breakdown.contextMax > 0) parts.push(`${t('Role')} ${breakdown.contextScore}/${breakdown.contextMax}`)
  if (breakdown.readinessMax > 0) parts.push(`${t('Readiness')} ${breakdown.readinessScore}/${breakdown.readinessMax}`)
  return parts.join(' · ')
}

function initialsOf(name) {
  const words = String(name || 'C').trim().split(/\s+/).filter(Boolean)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0] || ''}${words.at(-1)?.[0] || ''}`.toUpperCase()
}

function CandidateAvatar({ candidate, size = 'md' }) {
  const [failed, setFailed] = useState(false)
  const avatarUrl = candidate.hasAvatar && !failed
    ? `${API_BASE_URL}/v2/public/candidate-profiles/${encodeURIComponent(candidate.publicKey)}/media/avatar`
    : ''
  const sizeCls = size === 'sm' ? ' talent-avatar--sm' : ''
  if (avatarUrl) {
    return (
      <img
        className={`talent-avatar-img${sizeCls}`}
        src={avatarUrl}
        alt=""
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <span className={`talent-avatar-initials${sizeCls}`} aria-hidden="true">
      {initialsOf(candidate.displayName)}
    </span>
  )
}

export default function TalentDiscoveryView({ programs = [], companyName = '', enterpriseId = '' }) {
  const { t, locale } = useI18n()
  const enterpriseKey = enterpriseId ? String(enterpriseId) : 'default'
  const fallbackOpenJobs = useMemo(
    () => programs.filter(job => isOpenUnexpiredJob(job)),
    [programs],
  )

  const [mode, setMode] = useState('free')
  const [selectedJobId, setSelectedJobId] = useState(() => fallbackOpenJobs[0]?.scenarioId || '')
  const [keywordInput, setKeywordInput] = useState('')
  const [query, setQuery] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [educationLevel, setEducationLevel] = useState('')
  const [hasCv, setHasCv] = useState(false)
  const [hasPracticedSkills, setHasPracticedSkills] = useState(false)
  const [sort, setSort] = useState('relevance')
  const [page, setPage] = useState(0)
  const [reloadNonce, setReloadNonce] = useState(0)
  const [fetchState, setFetchState] = useState({ key: '', data: null, error: '' })

  const savedRaw = useSyncExternalStore(
    subscribeSavedTalent,
    () => readSavedCandidatesRaw(enterpriseKey),
  )
  const savedList = useMemo(() => parseSavedCandidatesRaw(savedRaw), [savedRaw])
  const [savedOpen, setSavedOpen] = useState(false)

  const [inviteTarget, setInviteTarget] = useState(null)
  const [inviteJobId, setInviteJobId] = useState('')
  const [inviteTemplates, setInviteTemplates] = useState([])
  const [templatesLoaded, setTemplatesLoaded] = useState(false)
  const [selectedTemplateId, setSelectedTemplateId] = useState(BUILTIN_INVITE_TEMPLATE.id)
  const [inviteMessage, setInviteMessage] = useState('')
  const [messageTouched, setMessageTouched] = useState(false)
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [inviteBanner, setInviteBanner] = useState('')
  const [sessionInvited, setSessionInvited] = useState(() => new Set())

  const number = new Intl.NumberFormat(locale)

  const openJobs = useMemo(
    () => (Array.isArray(fetchState.data?.openJobs) ? fetchState.data.openJobs : fallbackOpenJobs),
    [fetchState.data, fallbackOpenJobs],
  )
  const savedSet = useMemo(() => new Set(savedList.map(item => item.publicKey)), [savedList])

  const effectiveJobId = mode === 'jd'
    ? (openJobs.find(job => String(job.scenarioId) === String(selectedJobId))?.scenarioId || openJobs[0]?.scenarioId || '')
    : ''
  const emptyJdMode = mode === 'jd' && !effectiveJobId
  const fetchKey = emptyJdMode
    ? ''
    : `${mode}:${effectiveJobId}:${query.trim()}:${skillFilter.trim()}:${educationLevel}:${hasCv}:${hasPracticedSkills}:${sort}:${page}:${reloadNonce}`

  useEffect(() => {
    if (!fetchKey) return undefined
    const controller = new AbortController()
    let active = true

    const params = new URLSearchParams()
    if (query.trim()) params.set('q', query.trim())
    if (skillFilter.trim()) params.set('skill', skillFilter.trim())
    if (educationLevel) params.set('educationLevel', educationLevel)
    if (hasCv) params.set('hasCv', 'true')
    if (hasPracticedSkills) params.set('hasPracticedSkills', 'true')
    if (effectiveJobId) params.set('scenarioId', String(effectiveJobId))
    params.set('sort', sort)
    params.set('page', String(page))
    params.set('size', '12')

    apiRequest(`/v2/enterprise/talent-discovery?${params}`, { signal: controller.signal })
      .then(result => {
        if (!active) return
        setFetchState({ key: fetchKey, data: result, error: '' })
      })
      .catch(failure => {
        if (!active || controller.signal.aborted) return
        setFetchState({
          key: fetchKey,
          data: null,
          error: failure.message || 'Unable to load talent discovery',
        })
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [fetchKey, query, skillFilter, educationLevel, hasCv, hasPracticedSkills, effectiveJobId, sort, page])

  useEffect(() => {
    if (!inviteTarget || templatesLoaded) return undefined
    const controller = new AbortController()
    let active = true
    apiRequest('/v2/enterprise/email-templates', { signal: controller.signal })
      .catch(() => [])
      .then(rows => {
        if (!active) return
        const inviteOnly = Array.isArray(rows)
          ? rows.filter(tpl => tpl && tpl.templateType === 'INVITE')
          : []
        setInviteTemplates(inviteOnly)
        setTemplatesLoaded(true)
        const preferred = inviteOnly.find(tpl => tpl.defaultTemplate) || inviteOnly[0]
        if (preferred) {
          setSelectedTemplateId(preferred.id)
          if (!messageTouched) {
            const jobObj = openJobs.find(job => String(job.scenarioId) === String(inviteJobId))
            setInviteMessage(
              interpolateInviteTemplate(preferred.bodyTemplate, {
                candidateName: inviteTarget.displayName,
                jobTitle: jobObj?.title || jobObj?.targetRole || '',
                companyName,
              }),
            )
          }
        }
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [inviteTarget, templatesLoaded, messageTouched, openJobs, inviteJobId, companyName])

  const loading = Boolean(fetchKey) && fetchState.key !== fetchKey
  const error = !loading && fetchState.key === fetchKey ? fetchState.error : ''
  const data = emptyJdMode
    ? { mode: 'JD_MATCH', selectedJob: null, total: 0, page: 0, size: 12, totalPages: 0, availableSkills: [], items: [] }
    : (fetchState.key === fetchKey ? fetchState.data : null)

  function switchMode(nextMode) {
    if (nextMode === mode) return
    setMode(nextMode)
    setPage(0)
    if (nextMode === 'jd') {
      setSort('match_desc')
      if (!selectedJobId && openJobs[0]) {
        setSelectedJobId(openJobs[0].scenarioId)
      }
    } else {
      setSort('relevance')
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    setQuery(keywordInput.trim())
    setPage(0)
  }

  function clearAllFilters() {
    setKeywordInput('')
    setQuery('')
    setSkillFilter('')
    setEducationLevel('')
    setHasCv(false)
    setHasPracticedSkills(false)
    setSort(mode === 'jd' ? 'match_desc' : 'relevance')
    setPage(0)
  }

  function resolveTemplateById(tplId) {
    return inviteTemplates.find(tpl => tpl.id === tplId) || BUILTIN_INVITE_TEMPLATE
  }

  function openInviteModal(candidate) {
    const defaultJobObj = openJobs.find(job => String(job.scenarioId) === String(effectiveJobId)) || openJobs[0] || null
    const defaultJobId = defaultJobObj?.scenarioId || ''
    const defaultTpl = inviteTemplates.find(tpl => tpl.defaultTemplate) || inviteTemplates[0] || BUILTIN_INVITE_TEMPLATE
    setInviteTarget(candidate)
    setInviteJobId(defaultJobId)
    setSelectedTemplateId(defaultTpl.id)
    setMessageTouched(false)
    setInviteMessage(
      interpolateInviteTemplate(defaultTpl.bodyTemplate, {
        candidateName: candidate.displayName,
        jobTitle: defaultJobObj?.title || defaultJobObj?.targetRole || '',
        companyName,
      }),
    )
    setInviteError('')
    setInviteBanner('')
  }

  function handleInviteJobChange(nextJobId) {
    setInviteJobId(nextJobId)
    setInviteError('')
    if (!messageTouched && inviteTarget) {
      const nextJob = openJobs.find(job => String(job.scenarioId) === String(nextJobId))
      const tpl = resolveTemplateById(selectedTemplateId)
      setInviteMessage(
        interpolateInviteTemplate(tpl.bodyTemplate, {
          candidateName: inviteTarget.displayName,
          jobTitle: nextJob?.title || nextJob?.targetRole || '',
          companyName,
        }),
      )
    }
  }

  function handleTemplateChange(nextTplId) {
    setSelectedTemplateId(nextTplId)
    setMessageTouched(false)
    if (!inviteTarget) return
    const currentJob = openJobs.find(job => String(job.scenarioId) === String(inviteJobId))
    const tpl = resolveTemplateById(nextTplId)
    setInviteMessage(
      interpolateInviteTemplate(tpl.bodyTemplate, {
        candidateName: inviteTarget.displayName,
        jobTitle: currentJob?.title || currentJob?.targetRole || '',
        companyName,
      }),
    )
  }

  async function submitInvite(event) {
    event.preventDefault()
    if (!inviteTarget || !inviteJobId || inviteBusy) return
    setInviteBusy(true)
    setInviteError('')
    try {
      await command(`/v2/enterprise/talent-discovery/${encodeURIComponent(inviteTarget.publicKey)}/invite`, {
        scenarioId: String(inviteJobId),
        message: inviteMessage.trim() || undefined,
      })
      setSessionInvited(prev => {
        const next = new Set(prev)
        next.add(`${inviteTarget.publicKey}:${inviteJobId}`)
        return next
      })
      setInviteTarget(null)
      setInviteBanner('Invitation sent to candidate Inbox.')
    } catch (failure) {
      setInviteError(failure.message || 'Please try again later.')
    } finally {
      setInviteBusy(false)
    }
  }

  const items = Array.isArray(data?.items) ? data.items : []
  const availableSkills = Array.isArray(data?.availableSkills) ? data.availableSkills.slice(0, 10) : []
  const selectedJob = data?.selectedJob
  const sortOptions = mode === 'jd' ? JD_SORTS : FREE_SORTS
  const hasActiveFilters = Boolean(query || skillFilter || educationLevel || hasCv || hasPracticedSkills)
  const templateChoices = useMemo(
    () => (inviteTemplates.length ? [...inviteTemplates, BUILTIN_INVITE_TEMPLATE] : [BUILTIN_INVITE_TEMPLATE]),
    [inviteTemplates],
  )

  return (
    <div className="talent-discovery cs-stack">
      <div className="talent-privacy-banner" role="note">
        <ShieldCheck size={16} aria-hidden="true" />
        <span>
          {t('Only candidates who enabled Public Profile are shown here. Private contact details remain protected.')}
        </span>
      </div>

      <section className="cs-surface talent-toolbar-surface">
        <div className="talent-mode-row">
          <div className="talent-mode-switcher" role="tablist" aria-label={t('Discovery mode')}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'free'}
              className={`talent-mode-btn${mode === 'free' ? ' is-active' : ''}`}
              onClick={() => switchMode('free')}
            >
              <Users size={15} aria-hidden="true" />
              <span>{t('Browse candidates')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'jd'}
              className={`talent-mode-btn${mode === 'jd' ? ' is-active' : ''}`}
              onClick={() => switchMode('jd')}
            >
              <BriefcaseBusiness size={15} aria-hidden="true" />
              <span>{t('Match to a Job Post')}</span>
            </button>
          </div>

          <div className="talent-mode-meta">
            <button
              type="button"
              className={`talent-saved-toggle${savedOpen ? ' is-active' : ''}`}
              aria-expanded={savedOpen}
              onClick={() => setSavedOpen(open => !open)}
            >
              <Bookmark size={14} fill={savedList.length ? 'currentColor' : 'none'} aria-hidden="true" />
              <span>{t('Saved')} ({number.format(savedList.length)})</span>
            </button>

            {!loading && data && (
              <p className="cs-caption talent-result-count" role="status">
                {t('Showing')} {number.format(items.length)} / {number.format(data.total ?? items.length)} {t('candidates')}
              </p>
            )}
          </div>
        </div>

        {mode === 'jd' && (
          openJobs.length ? (
            <div className="talent-jd-bar">
              <SearchableJobPicker
                className="talent-jd-select"
                jobs={openJobs}
                value={effectiveJobId}
                onChange={nextId => { setSelectedJobId(nextId); setPage(0) }}
                label="Select Job Post"
              />
              {selectedJob?.requiredSkills?.length > 0 && (
                <div className="talent-jd-skills">
                  <span className="talent-jd-skills-label">{t('Required skills')}:</span>
                  <div className="talent-chip-list">
                    {selectedJob.requiredSkills.map(req => (
                      <span key={req} className="talent-req-chip">{req}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <FeedbackPanel kind="empty">
              {t('Publish an open, unexpired Job Post first to match candidates against its required skills.')}{' '}
              <Link to="/enterprise">{t('Back to enterprise workspace')}</Link>
            </FeedbackPanel>
          )
        )}

        <form className="talent-search-form" onSubmit={handleSearchSubmit}>
          <div className="talent-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              maxLength={120}
              aria-label={t('Search candidates')}
              placeholder={t('Search name, role, school, or skills (e.g., Java, Postgres, React, AI)...')}
              value={keywordInput}
              onChange={e => setKeywordInput(e.target.value)}
            />
            {keywordInput && (
              <button
                type="button"
                className="talent-clear-input"
                aria-label={t('Clear search')}
                onClick={() => { setKeywordInput(''); setQuery(''); setPage(0) }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          <Button type="submit" variant="primary">{t('Search')}</Button>
        </form>

        <div className="talent-filters-row">
          <label className="cs-field talent-filter-field">
            <span>{t('Skill filter')}</span>
            <input
              type="text"
              maxLength={80}
              placeholder={t('e.g. Java, React, SQL')}
              value={skillFilter}
              onChange={e => { setSkillFilter(e.target.value); setPage(0) }}
            />
          </label>

          <label className="cs-field talent-filter-field">
            <span>{t('Education level')}</span>
            <select
              value={educationLevel}
              onChange={e => { setEducationLevel(e.target.value); setPage(0) }}
            >
              {EDUCATION_LEVELS.map(([val, label]) => (
                <option key={val || 'all'} value={val}>{t(label)}</option>
              ))}
            </select>
          </label>

          <div className="talent-filter-pills">
            <button
              type="button"
              className={`talent-toggle-pill${hasCv ? ' is-active' : ''}`}
              aria-pressed={hasCv}
              onClick={() => { setHasCv(v => !v); setPage(0) }}
            >
              <FileText size={14} aria-hidden="true" />
              <span>{t('Has Shared CV')}</span>
            </button>
            <button
              type="button"
              className={`talent-toggle-pill${hasPracticedSkills ? ' is-active' : ''}`}
              aria-pressed={hasPracticedSkills}
              title={t('Optional supplementary signal: candidates who also completed Job Explore & shared activity')}
              onClick={() => { setHasPracticedSkills(v => !v); setPage(0) }}
            >
              <Award size={14} aria-hidden="true" />
              <span>{t('Job Explore badge')}</span>
            </button>
          </div>

          <label className="cs-field talent-filter-sort">
            <span>{t('Sort by')}</span>
            <select value={sort} onChange={e => { setSort(e.target.value); setPage(0) }}>
              {sortOptions.map(([val, label]) => (
                <option key={val} value={val}>{t(label)}</option>
              ))}
            </select>
          </label>
        </div>

        {availableSkills.length > 0 && (
          <div className="talent-popular-skills">
            <span className="talent-popular-label">{t('Quick skills')}:</span>
            <div className="talent-chip-list talent-chip-list--scroll">
              {availableSkills.map(sk => {
                const selected = skillFilter.toLocaleLowerCase() === sk.toLocaleLowerCase()
                return (
                  <button
                    key={sk}
                    type="button"
                    className={`talent-quick-skill${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setSkillFilter(selected ? '' : sk)
                      setPage(0)
                    }}
                  >
                    {sk}
                  </button>
                )
              })}
              {skillFilter && (
                <button
                  type="button"
                  className="talent-quick-skill talent-quick-skill--clear"
                  onClick={() => { setSkillFilter(''); setPage(0) }}
                >
                  {t('Clear skill')}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {savedOpen && (
        <section className="cs-surface talent-saved-panel" aria-label={t('Saved candidates')}>
          <header className="talent-saved-panel-head">
            <div className="talent-saved-panel-title">
              <Bookmark size={16} aria-hidden="true" />
              <h3>{t('Saved candidates')}</h3>
              <span className="talent-saved-count">{number.format(savedList.length)}</span>
            </div>
            <Button variant="quiet" onClick={() => setSavedOpen(false)}>
              {t('Close')}
            </Button>
          </header>

          {savedList.length ? (
            <ul className="talent-saved-list">
              {savedList.map(entry => {
                const sub = [entry.headline, entry.location].filter(Boolean).join(' · ')
                return (
                  <li key={entry.publicKey} className="talent-saved-row">
                    <div className="talent-saved-identity">
                      <CandidateAvatar candidate={entry} size="sm" />
                      <div className="talent-saved-copy">
                        <strong>{entry.displayName}</strong>
                        {sub && <span className="talent-saved-sub" title={sub}>{sub}</span>}
                      </div>
                    </div>
                    <div className="talent-saved-actions">
                      <a
                        className="cs-button cs-button--secondary talent-profile-link"
                        href={`/profiles/${encodeURIComponent(entry.publicKey)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink size={13} aria-hidden="true" />
                        <span>{t('View profile')}</span>
                      </a>
                      <Button
                        variant="primary"
                        icon={<MailPlus size={13} />}
                        disabled={!openJobs.length}
                        onClick={() => openInviteModal(entry)}
                      >
                        {t('Invite')}
                      </Button>
                      <button
                        type="button"
                        className="talent-icon-action"
                        aria-label={`${t('Remove from saved')} · ${entry.displayName}`}
                        title={t('Remove from saved')}
                        onClick={() => removeSavedCandidate(enterpriseKey, entry.publicKey)}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="cs-caption talent-saved-empty">
              {t('Bookmark public candidates from Talent Discovery or their shared profile to keep a shortlist here.')}
            </p>
          )}
        </section>
      )}

      {inviteBanner && (
        <FeedbackPanel kind="success" action={<Button variant="quiet" onClick={() => setInviteBanner('')}>{t('Close')}</Button>}>
          {t(inviteBanner)}
        </FeedbackPanel>
      )}

      {loading && (
        <div className="talent-loading" role="status">
          <FeedbackPanel kind="loading">{t('Loading candidates…')}</FeedbackPanel>
        </div>
      )}

      {error && (
        <FeedbackPanel
          kind="error"
          title={t('Unable to load talent discovery')}
          action={<Button onClick={() => setReloadNonce(n => n + 1)}>{t('Try again')}</Button>}
        >
          {t(error)}
        </FeedbackPanel>
      )}

      {!loading && !error && data && items.length === 0 && (
        <div className="cs-surface talent-empty">
          <h3>{t('No opt-in candidates match your filters.')}</h3>
          <p className="cs-caption">
            {t('Try broadening keywords, clearing skill filters, or toggling CV requirements.')}
          </p>
          {hasActiveFilters && (
            <Button variant="secondary" onClick={clearAllFilters}>{t('Clear filters')}</Button>
          )}
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <>
          <div className="talent-grid">
            {items.map(c => {
              const eduLine = [c.schoolName, c.major, c.graduationYear].filter(Boolean).join(' · ')
              const metaText = [eduLine, c.location].filter(Boolean).join(' · ')
              const match = c.match
              const tierCfg = match ? (FIT_TIER_CONFIG[match.fitTier] || FIT_TIER_CONFIG.EXPLORING) : null
              const breakdownLine = match ? formatBreakdown(match.breakdown, t) : ''
              const isInvited = mode === 'jd' && (c.invitedForSelectedJob || sessionInvited.has(`${c.publicKey}:${effectiveJobId}`))
              const isSaved = savedSet.has(c.publicKey)
              const displaySkills = Array.isArray(c.skills) ? c.skills.slice(0, 6) : []
              const extraSkillsCount = Math.max(0, (c.skills?.length ?? 0) - displaySkills.length)
              const matchedSet = new Set(
                (match?.matchedSkills || []).map(sk => String(sk || '').trim().toLocaleLowerCase()),
              )
              const lowMatchTopSkills = match && (match.matchedSkills?.length ?? 0) < 3 && Array.isArray(c.skills)
                ? (() => {
                    const distinct = c.skills.filter(
                      sk => !matchedSet.has(String(sk || '').trim().toLocaleLowerCase()),
                    )
                    return (distinct.length ? distinct : c.skills).slice(0, 4)
                  })()
                : []
              const freeContextLine = [
                c.major && !eduLine.includes(c.major) ? c.major : '',
                c.projectCount > 0 ? `${number.format(c.projectCount)} ${t('projects')}` : '',
                c.completedQuizTypes?.length > 0 ? c.completedQuizTypes.slice(0, 2).join(' · ') : '',
              ].filter(Boolean).join(' · ')
              const safeCardLinks = (Array.isArray(c.links) ? c.links : [])
                .map(lnk => ({ ...lnk, href: safeExternalHref(lnk?.url) }))
                .filter(lnk => Boolean(lnk.href))
                .slice(0, 3)

              return (
                <article key={c.publicKey} className="cs-surface talent-card">
                  <header className="talent-card-header">
                    <div className="talent-identity">
                      <CandidateAvatar candidate={c} />
                      <div className="talent-identity-copy">
                        <h3 title={c.displayName}>{c.displayName}</h3>
                        {c.headline && (
                          <p className="talent-headline" title={c.headline}>{c.headline}</p>
                        )}
                        {metaText && (
                          <div className="talent-meta-row" title={metaText}>
                            {eduLine && (
                              <span className="talent-meta-item">
                                <GraduationCap size={12} aria-hidden="true" />
                                <span className="talent-meta-truncate">{eduLine}</span>
                              </span>
                            )}
                            {c.location && (
                              <span className="talent-meta-item">
                                <MapPin size={12} aria-hidden="true" />
                                <span>{c.location}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {match && tierCfg && (
                      <div className={`talent-match-badge talent-match-badge--${tierCfg.cls}`}>
                        <span className="talent-match-pct">{match.matchPercent}% {t('Match')}</span>
                        <span className="talent-match-tier">{t(tierCfg.label)}</span>
                      </div>
                    )}
                  </header>

                  {match ? (
                    <div className="talent-match-body">
                      {match.reasons?.[0] && (
                        <p className="talent-match-reason">{match.reasons[0]}</p>
                      )}
                      {breakdownLine && (
                        <p className="talent-match-breakdown">{breakdownLine}</p>
                      )}
                      {match.matchedSkills?.length > 0 && (
                        <div className="talent-skill-group">
                          <span className="talent-skill-group-label">{t('Matched skills')}:</span>
                          <div className="talent-chip-list">
                            {match.matchedSkills.slice(0, 5).map(sk => (
                              <span key={sk} className="talent-chip talent-chip--matched">{sk}</span>
                            ))}
                            {match.matchedSkills.length > 5 && (
                              <span className="talent-chip talent-chip--more">
                                +{match.matchedSkills.length - 5}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      {lowMatchTopSkills.length > 0 && (
                        <div className="talent-skill-group">
                          <span className="talent-skill-group-label">{t('Top skills')}:</span>
                          <div className="talent-chip-list">
                            {lowMatchTopSkills.map(sk => (
                              <span key={sk} className="talent-chip talent-chip--skill">{sk}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {match.missingSkills?.length > 0 && (
                        <div className="talent-skill-group">
                          <span className="talent-skill-group-label">{t('Skills to probe')}:</span>
                          <div className="talent-chip-list">
                            {match.missingSkills.slice(0, 4).map(sk => (
                              <span key={sk} className="talent-chip talent-chip--probe">{sk}</span>
                            ))}
                            {match.missingSkills.length > 4 && (
                              <span className="talent-chip talent-chip--more">
                                +{match.missingSkills.length - 4}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="talent-free-body">
                      {freeContextLine && (
                        <p className="talent-context-snippet" title={freeContextLine}>{freeContextLine}</p>
                      )}
                      {displaySkills.length > 0 && (
                        <div className="talent-chip-list">
                          {displaySkills.map(sk => (
                            <span key={sk} className="talent-chip talent-chip--skill">{sk}</span>
                          ))}
                          {extraSkillsCount > 0 && (
                            <span className="talent-chip talent-chip--more">+{extraSkillsCount}</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <footer className="talent-card-footer">
                    <div className="talent-card-footer-signals">
                      {c.sharedCvs?.length > 0 && (
                        <span className="talent-signal-pill talent-signal-pill--cv">
                          <FileText size={12} aria-hidden="true" />
                          <span>{number.format(c.sharedCvs.length)} CV</span>
                        </span>
                      )}
                      {(c.practicedSkills?.length > 0 || c.completedExperienceCount > 0) && (
                        <span
                          className="talent-signal-pill talent-signal-pill--verified"
                          title={t('Optional supplementary signal: candidates who also completed Job Explore & shared activity')}
                        >
                          <Sparkles size={12} aria-hidden="true" />
                          <span>
                            {c.practicedSkills?.length
                              ? `${number.format(c.practicedSkills.length)} ${t('practiced skills')}`
                              : `${number.format(c.completedExperienceCount)} ${t('Job Explore')}`}
                          </span>
                        </span>
                      )}
                      {safeCardLinks.map((lnk, idx) => (
                        <a
                          key={`${lnk.href}-${idx}`}
                          className="talent-mini-link"
                          href={lnk.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${c.displayName} · ${lnk.label || lnk.platform || 'Link'}`}
                          title={lnk.label ? `${lnk.label} (${lnk.href})` : lnk.href}
                        >
                          <ProfileLinkIcon platform={lnk.platform} size={13} />
                        </a>
                      ))}
                    </div>

                    <div className="talent-card-actions">
                      <button
                        type="button"
                        className={`talent-icon-action${isSaved ? ' is-saved' : ''}`}
                        aria-pressed={isSaved}
                        aria-label={t(isSaved ? 'Remove from saved' : 'Save candidate')}
                        title={t(isSaved ? 'Remove from saved' : 'Save candidate')}
                        onClick={() => toggleSavedCandidate(enterpriseKey, c)}
                      >
                        <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                      </button>

                      <a
                        className="cs-button cs-button--secondary talent-profile-link"
                        href={`/profiles/${encodeURIComponent(c.publicKey)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink size={13} aria-hidden="true" />
                        <span>{t('View profile')}</span>
                      </a>

                      <Button
                        variant={isInvited ? 'secondary' : 'primary'}
                        icon={isInvited ? <Check size={13} /> : <MailPlus size={13} />}
                        disabled={isInvited || !openJobs.length}
                        onClick={() => openInviteModal(c)}
                      >
                        {t(isInvited ? 'Invited' : 'Invite')}
                      </Button>
                    </div>
                  </footer>
                </article>
              )
            })}
          </div>

          {(data.totalPages > 1 || page > 0) && (
            <nav className="cs-actions analytics-pagination" aria-label={t('Participant pages')}>
              <Button disabled={page === 0} onClick={() => setPage(p => Math.max(0, p - 1))}>
                {t('Previous page')}
              </Button>
              <span className="cs-caption">
                {t('Page')} {number.format((data.page ?? page) + 1)} / {number.format(Math.max(1, data.totalPages ?? 1))}
              </span>
              <Button
                disabled={(data.page ?? page) + 1 >= (data.totalPages ?? 1)}
                onClick={() => setPage(p => p + 1)}
              >
                {t('Next page')}
              </Button>
            </nav>
          )}
        </>
      )}

      {inviteTarget && (
        <Dialog
          title={t('Invite candidate to apply')}
          description={[inviteTarget.displayName, inviteTarget.headline || companyName].filter(Boolean).join(' · ')}
          closeLabel={t('Close')}
          busy={inviteBusy}
          onRequestClose={() => { if (!inviteBusy) setInviteTarget(null) }}
        >
          <form className="cs-stack talent-invite-form" onSubmit={submitInvite}>
            {openJobs.length > 0 ? (
              <SearchableJobPicker
                jobs={openJobs}
                value={inviteJobId}
                onChange={handleInviteJobChange}
                label="Choose a job post"
              />
            ) : (
              <FeedbackPanel kind="empty">
                {t('Publish an open, unexpired Job Post before inviting candidates.')}
              </FeedbackPanel>
            )}

            <label className="cs-field">
              <span>{t('Invitation template')}</span>
              <select
                value={selectedTemplateId}
                onChange={e => handleTemplateChange(e.target.value)}
              >
                {templateChoices.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.id === BUILTIN_INVITE_TEMPLATE.id ? t(tpl.name) : tpl.name}
                    {tpl.defaultTemplate ? ` (${t('Default')})` : ''}
                  </option>
                ))}
              </select>
            </label>

            <div className="cs-stack talent-invite-field-wrap">
              <label className="cs-field">
                <span>{t('Message to candidate')}</span>
                <textarea
                  rows={5}
                  maxLength={1500}
                  placeholder={t('Share why this role fits the candidate and invite them to explore or apply.')}
                  value={inviteMessage}
                  onChange={e => {
                    setInviteMessage(e.target.value)
                    setMessageTouched(true)
                  }}
                />
              </label>
              <small className="cs-caption">{inviteMessage.length} / 1500</small>
            </div>

            <p className="cs-caption talent-invite-note">
              {t("Sent to candidate's JobVibe Inbox & Notifications (private email remains protected).")}
            </p>

            {inviteError && <FeedbackPanel kind="error">{t(inviteError)}</FeedbackPanel>}

            <div className="cs-actions talent-invite-actions">
              <Button variant="quiet" disabled={inviteBusy} onClick={() => setInviteTarget(null)}>
                {t('Cancel')}
              </Button>
              <Button type="submit" variant="primary" busy={inviteBusy} disabled={!inviteJobId}>
                {t(inviteBusy ? 'Sending invitation…' : 'Send invitation')}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  )
}
