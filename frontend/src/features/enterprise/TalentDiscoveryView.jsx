import { useEffect, useMemo, useState } from 'react'
import {
  Award,
  BriefcaseBusiness,
  Check,
  Compass,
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

function initialsOf(name) {
  const words = String(name || 'C').trim().split(/\s+/).filter(Boolean)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0] || ''}${words.at(-1)?.[0] || ''}`.toUpperCase()
}

function CandidateAvatar({ candidate }) {
  const [failed, setFailed] = useState(false)
  const avatarUrl = candidate.hasAvatar && !failed
    ? `${API_BASE_URL}/v2/public/candidate-profiles/${encodeURIComponent(candidate.publicKey)}/media/avatar`
    : ''
  if (avatarUrl) {
    return (
      <img
        className="talent-avatar-img"
        src={avatarUrl}
        alt=""
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <span className="talent-avatar-initials" aria-hidden="true">
      {initialsOf(candidate.displayName)}
    </span>
  )
}

export default function TalentDiscoveryView({ programs = [], companyName = '' }) {
  const { t, locale } = useI18n()
  const openPrograms = useMemo(
    () => programs.filter(job => job.availability !== 'ARCHIVED'),
    [programs],
  )
  const selectableJobs = programs.length ? programs : []

  const [mode, setMode] = useState('free')
  const [selectedJobId, setSelectedJobId] = useState(() => openPrograms[0]?.scenarioId || programs[0]?.scenarioId || '')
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

  const [inviteTarget, setInviteTarget] = useState(null)
  const [inviteJobId, setInviteJobId] = useState('')
  const [inviteMessage, setInviteMessage] = useState('')
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [inviteBanner, setInviteBanner] = useState('')
  const [sessionInvited, setSessionInvited] = useState(() => new Set())

  const number = new Intl.NumberFormat(locale)
  const effectiveJobId = mode === 'jd' ? (selectedJobId || openPrograms[0]?.scenarioId || programs[0]?.scenarioId || '') : ''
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
      if (!selectedJobId && (openPrograms[0] || programs[0])) {
        setSelectedJobId((openPrograms[0] || programs[0]).scenarioId)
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

  function openInviteModal(candidate) {
    const defaultJob = effectiveJobId || openPrograms[0]?.scenarioId || programs[0]?.scenarioId || ''
    setInviteTarget(candidate)
    setInviteJobId(defaultJob)
    setInviteMessage('')
    setInviteError('')
    setInviteBanner('')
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
  const availableSkills = Array.isArray(data?.availableSkills) ? data.availableSkills : []
  const selectedJob = data?.selectedJob
  const sortOptions = mode === 'jd' ? JD_SORTS : FREE_SORTS
  const hasActiveFilters = Boolean(query || skillFilter || educationLevel || hasCv || hasPracticedSkills)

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

          {!loading && data && (
            <p className="cs-caption talent-result-count" role="status">
              {t('Showing')} {number.format(items.length)} / {number.format(data.total ?? items.length)} {t('candidates')}
            </p>
          )}
        </div>

        {mode === 'jd' && (
          selectableJobs.length ? (
            <div className="talent-jd-bar">
              <label className="cs-field talent-jd-select">
                <span>{t('Select Job Post')}</span>
                <select
                  value={effectiveJobId}
                  onChange={e => { setSelectedJobId(e.target.value); setPage(0) }}
                >
                  {selectableJobs.map(job => (
                    <option key={job.scenarioId} value={job.scenarioId}>
                      {job.targetRole || job.title}
                      {job.availability === 'ARCHIVED' ? ` (${t('Closed')})` : ''}
                    </option>
                  ))}
                </select>
              </label>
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
              {t('Publish a Job Post first to match candidates against its required skills.')}{' '}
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
              placeholder={t('Search name, headline, major, skills, or projects')}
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
              onClick={() => { setHasPracticedSkills(v => !v); setPage(0) }}
            >
              <Award size={14} aria-hidden="true" />
              <span>{t('Has Practiced Skills')}</span>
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
            <span className="talent-popular-label">{t('Popular skills')}:</span>
            <div className="talent-chip-list">
              {availableSkills.slice(0, 12).map(sk => {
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
              const match = c.match
              const tierCfg = match ? (FIT_TIER_CONFIG[match.fitTier] || FIT_TIER_CONFIG.EXPLORING) : null
              const isInvited = mode === 'jd' && (c.invitedForSelectedJob || sessionInvited.has(`${c.publicKey}:${effectiveJobId}`))
              const displaySkills = Array.isArray(c.skills) ? c.skills.slice(0, 6) : []
              const extraSkillsCount = Math.max(0, (c.skills?.length ?? 0) - displaySkills.length)

              return (
                <article key={c.publicKey} className="cs-surface talent-card">
                  <header className="talent-card-header">
                    <div className="talent-identity">
                      <CandidateAvatar candidate={c} />
                      <div className="talent-identity-copy">
                        <h3>{c.displayName}</h3>
                        {c.headline && <p className="talent-headline">{c.headline}</p>}
                        <div className="talent-meta-row">
                          {eduLine && (
                            <span className="talent-meta-item">
                              <GraduationCap size={13} aria-hidden="true" />
                              <span>{eduLine}</span>
                            </span>
                          )}
                          {c.location && (
                            <span className="talent-meta-item">
                              <MapPin size={13} aria-hidden="true" />
                              <span>{c.location}</span>
                            </span>
                          )}
                        </div>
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
                      {match.matchedSkills?.length > 0 && (
                        <div className="talent-skill-group">
                          <span className="talent-skill-group-label">{t('Matched skills')}:</span>
                          <div className="talent-chip-list">
                            {match.matchedSkills.slice(0, 6).map(sk => (
                              <span key={sk} className="talent-chip talent-chip--matched">{sk}</span>
                            ))}
                            {match.matchedSkills.length > 6 && (
                              <span className="talent-chip talent-chip--more">
                                +{match.matchedSkills.length - 6} {t('more')}
                              </span>
                            )}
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
                                +{match.missingSkills.length - 4} {t('more')}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="talent-free-body">
                      {displaySkills.length > 0 && (
                        <div className="talent-chip-list">
                          {displaySkills.map(sk => (
                            <span key={sk} className="talent-chip talent-chip--skill">{sk}</span>
                          ))}
                          {extraSkillsCount > 0 && (
                            <span className="talent-chip talent-chip--more">+{extraSkillsCount} {t('more')}</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="talent-evidence-strip">
                    {(c.practicedSkills?.length > 0 || c.completedExperienceCount > 0) && (
                      <span className="talent-signal-pill talent-signal-pill--verified">
                        <Sparkles size={13} aria-hidden="true" />
                        <span>
                          {c.practicedSkills?.length
                            ? `${number.format(c.practicedSkills.length)} ${t('practiced skills')}`
                            : `${number.format(c.completedExperienceCount)} ${t('Practiced skills')}`}
                        </span>
                      </span>
                    )}
                    {c.sharedCvs?.length > 0 && (
                      <span className="talent-signal-pill talent-signal-pill--cv">
                        <FileText size={13} aria-hidden="true" />
                        <span>{number.format(c.sharedCvs.length)} CV</span>
                      </span>
                    )}
                    {c.completedQuizTypes?.length > 0 && (
                      <span className="talent-signal-pill talent-signal-pill--quiz">
                        <Compass size={13} aria-hidden="true" />
                        <span>{c.completedQuizTypes.join(' · ')}</span>
                      </span>
                    )}
                  </div>

                  <footer className="talent-card-footer">
                    <a
                      className="cs-button cs-button--secondary talent-profile-link"
                      href={`/profiles/${encodeURIComponent(c.publicKey)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      <span>{t('View profile')}</span>
                    </a>

                    <Button
                      variant={isInvited ? 'secondary' : 'primary'}
                      icon={isInvited ? <Check size={14} /> : <MailPlus size={14} />}
                      disabled={isInvited || !selectableJobs.length}
                      onClick={() => openInviteModal(c)}
                    >
                      {t(isInvited ? 'Invited' : 'Invite to apply')}
                    </Button>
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
            <label className="cs-field">
              <span>{t('Choose a job post')}</span>
              <select
                required
                value={inviteJobId}
                onChange={e => { setInviteJobId(e.target.value); setInviteError('') }}
              >
                {selectableJobs.map(job => (
                  <option key={job.scenarioId} value={job.scenarioId}>
                    {job.targetRole || job.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="cs-field">
              <span>{t('Message to candidate (optional)')}</span>
              <textarea
                rows={3}
                maxLength={500}
                placeholder={t('Share why this role fits the candidate and invite them to explore or apply.')}
                value={inviteMessage}
                onChange={e => setInviteMessage(e.target.value)}
              />
              <small className="cs-caption">{inviteMessage.length} / 500</small>
            </label>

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
