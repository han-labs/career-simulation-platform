import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import {
  Award,
  Bookmark,
  Briefcase,
  Building2,
  Camera,
  Compass,
  Download,
  ExternalLink,
  Eye,
  FileText,
  LayoutDashboard,
  Link2,
  MapPin,
  Pencil,
  Plus,
  UserRound,
} from 'lucide-react'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import StatusStateView from '../../shared/ui/StatusStateView.jsx'
import { apiRequest, API_BASE_URL } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import CoreDashboardPage from '../guidance/pages/CoreDashboardPage.jsx'
import CompanyAvatar from '../simulations/components/CompanyAvatar.jsx'
import JobListingCard from '../simulations/components/JobListingCard.jsx'
import {
  isCandidateSaved,
  subscribeSavedTalent,
  toggleSavedCandidate,
} from '../enterprise/savedTalentStore.js'
import CandidateProfileDialog from './CandidateProfileDialog.jsx'
import CandidateEditor from './CandidateEditor.jsx'
import CandidateSummary from './CandidateSummary.jsx'
import Applications from './Applications.jsx'
import CvLibrary from './CvLibrary.jsx'
import ProfileHero from './ProfileHero.jsx'
import ProfileCredentialsCard from './ProfileCredentialsCard.jsx'
import ProfileLinksCard from './ProfileLinksCard.jsx'
import {
  QUIZ_HIGHLIGHT_META,
  cvLibrary,
  followedCompanies,
  followedCompany,
  ownCandidate,
  profileAsset,
  savedExperiences,
  sharedCandidate,
} from './profileApi.js'
import useProfileRead from './useProfileRead.js'
import RecommendedJobsSection from '../simulations/components/RecommendedJobsSection.jsx'

const tabs = [
  ['overview', 'Overview', UserRound],
  ['cv', 'My CVs', FileText],
  ['activity', 'Activity', LayoutDashboard],
  ['saved', 'Saved & Following', Bookmark],
  ['applications', 'Applications', Briefcase],
]

function SavedAndFollowing({ subTab, onSwitchSubTab }) {
  const { t } = useI18n()
  const savedList = useProfileRead(savedExperiences)
  const followedList = useProfileRead(followedCompanies)
  const [pendingSave, setPendingSave] = useState('')
  const [saveError, setSaveError] = useState('')
  const [pendingFollow, setPendingFollow] = useState('')
  const [followError, setFollowError] = useState('')

  async function removeSaved(id) {
    const targetId = String(id)
    setPendingSave(targetId)
    setSaveError('')
    try {
      await apiRequest(savedExperiences + '/' + encodeURIComponent(targetId), { method: 'DELETE' })
      savedList.update(savedList.data.filter(item => String(item.id) !== targetId))
    } catch (err) {
      setSaveError(err.message)
    } finally {
      setPendingSave('')
    }
  }

  async function unfollow(enterpriseId) {
    const targetId = String(enterpriseId)
    setPendingFollow(targetId)
    setFollowError('')
    try {
      await apiRequest(followedCompany(targetId), { method: 'DELETE' })
      followedList.update(followedList.data.filter(item => String(item.enterpriseId) !== targetId))
    } catch (err) {
      setFollowError(err.message)
    } finally {
      setPendingFollow('')
    }
  }

  const savedItems = Array.isArray(savedList.data) ? savedList.data : []
  const followedItems = followedList.error?.status === 404 ? [] : (Array.isArray(followedList.data) ? followedList.data : [])
  const savedReady = Array.isArray(savedList.data)
  const followedReady = followedList.error?.status === 404 || Array.isArray(followedList.data)

  return (
    <section className="profile-panel" aria-labelledby="saved-following-heading">
      <div className="saved-following-head">
        <div>
          <h2 id="saved-following-heading">{t('Saved & Following')}</h2>
          <p className="profile-muted">{t('Revisit bookmarked IT openings and track updates from employers you follow.')}</p>
        </div>
        <div className="saved-subtabs" role="tablist" aria-label={t('Saved and followed sections')}>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'saved'}
            className={`saved-subtab${subTab === 'saved' ? ' is-active' : ''}`}
            onClick={() => onSwitchSubTab('saved')}
          >
            <Bookmark size={15} aria-hidden="true" />
            <span>{t('Saved Jobs')}</span>
            {savedReady && <span className="saved-subtab-count">{savedItems.length}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'following'}
            className={`saved-subtab${subTab === 'following' ? ' is-active' : ''}`}
            onClick={() => onSwitchSubTab('following')}
          >
            <Building2 size={15} aria-hidden="true" />
            <span>{t('Followed Companies')}</span>
            {followedReady && <span className="saved-subtab-count">{followedItems.length}</span>}
          </button>
        </div>
      </div>

      {subTab === 'saved' ? (
        <div className="saved-subpanel" role="tabpanel" aria-label={t('Saved Jobs')}>
          {savedList.error ? (
            <div role="alert">{t('Saved jobs could not be loaded.')} <Button onClick={savedList.reload}>{t('Try again')}</Button></div>
          ) : !savedList.data ? (
            <p role="status">{t('Loading saved jobs…')}</p>
          ) : (
            <>
              {saveError && <p role="alert" className="profile-error">{t(saveError)}</p>}
              {savedItems.length === 0 ? (
                <div className="applications-empty">
                  <Bookmark size={22} aria-hidden="true" />
                  <h3>{t('No saved jobs yet')}</h3>
                  <p>{t('Save an IT job from the catalog or job details page to revisit it here.')}</p>
                  <Link className="cs-button cs-button--secondary" to="/simulations">{t('Browse IT Jobs')}</Link>
                </div>
              ) : (
                <div className="job-card-list">
                  {savedItems.map(item => (
                    <JobListingCard
                      key={item.slug || item.id}
                      job={item}
                      isSaved
                      saveBusy={pendingSave === String(item.id)}
                      onToggleSave={card => removeSaved(card.scenarioId ?? card.id)}
                      headingAs="h3"
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="saved-subpanel" role="tabpanel" aria-label={t('Followed Companies')}>
          {followedList.error && followedList.error.status !== 404 ? (
            <div role="alert">
              {t('Followed companies could not be loaded.')} <Button onClick={followedList.reload}>{t('Try again')}</Button>
            </div>
          ) : !followedReady ? (
            <p role="status">{t('Loading followed companies…')}</p>
          ) : (
            <>
              {followError && <p role="alert" className="profile-error">{t(followError)}</p>}
              {followedItems.length === 0 ? (
                <div className="applications-empty">
                  <Building2 size={22} aria-hidden="true" />
                  <h3>{t('No followed companies yet')}</h3>
                  <p>{t('Follow employers from their company page to keep track of their IT openings.')}</p>
                  <Link className="cs-button cs-button--secondary" to="/simulations">{t('Browse IT Jobs')}</Link>
                </div>
              ) : (
                <ul className="followed-company-list">
                  {followedItems.map(company => {
                    const logoUrl = company.logo
                      ? `${API_BASE_URL}/v2/public/company-profiles/${encodeURIComponent(company.enterpriseId)}/media/logo`
                      : company.companyLogoUrl || null
                    const openCount = Number(company.openJobCount ?? 0)
                    return (
                      <li key={company.enterpriseId} className="followed-company-card">
                        <div className="followed-company-main">
                          <CompanyAvatar name={company.name} logoUrl={logoUrl} size="lg" />
                          <div className="followed-company-info">
                            <Link className="followed-company-name" to={`/companies/${encodeURIComponent(company.enterpriseId)}`}>
                              {company.name}
                            </Link>
                            <div className="followed-company-meta">
                              {company.industry && <span>{t(company.industry)}</span>}
                              {company.location && (
                                <span>
                                  <MapPin size={13} aria-hidden="true" />
                                  <span>{company.location}</span>
                                </span>
                              )}
                              {company.openJobCount != null && (
                                <span>
                                  <Briefcase size={13} aria-hidden="true" />
                                  <span>
                                    {openCount} {t(openCount === 1 ? 'open position' : 'open positions')}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="followed-company-actions">
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={pendingFollow === String(company.enterpriseId)}
                            busy={pendingFollow === String(company.enterpriseId)}
                            onClick={() => unfollow(company.enterpriseId)}
                          >
                            {t('Unfollow')}
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}

function ContactLine({ location, phone, onOpen }) {
  const { t } = useI18n()
  const summary = [location, phone].filter(Boolean).join(' · ')
  return <p className="profile-contact-line">
    {summary && <span>{summary}</span>}
    <button type="button" className="profile-contact-action" onClick={onOpen}>{t('Contact info')}</button>
  </p>
}

function ExtraSections({ sections = [], onEdit }) {
  const { t } = useI18n()
  return sections.map(({ title, content }, index) => <section className="profile-panel profile-added-section" key={index}>
    <div className="profile-panel-heading">
      <h2>{title}</h2>
      {onEdit && <Button className="profile-round" icon={<Pencil />} aria-label={t('Edit section')}
        title={t('Edit section')} onClick={() => onEdit(index)} />}
    </div>
    <p>{content}</p>
  </section>)
}

function SharedCvCard({ cvs = [], resolveHref, editable = false, onPreview }) {
  const { t } = useI18n()
  if (!editable && cvs.length === 0) return null
  return (
    <section className="profile-panel profile-panel--accent-blue profile-panel--shared-cvs" aria-labelledby="shared-cvs-heading">
      <div className="profile-section-head shared-cvs-head">
        <span className="profile-section-icon shared-cvs-icon" aria-hidden="true"><FileText size={17} /></span>
        <div className="shared-cvs-title-group">
          <h2 id="shared-cvs-heading">{t('Shared CVs')}</h2>
          {cvs.length > 0 && <span className="shared-cvs-count">{cvs.length}</span>}
        </div>
        {editable && (
          <Link
            to="/dashboard?tab=cv"
            className="shared-cv-icon-btn shared-cv-manage-link"
            aria-label={t('Manage CVs')}
            title={t('Manage CVs')}
          >
            <Pencil size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
      {cvs.length > 0 ? (
        <ul className="shared-cvs-list">
          {cvs.map(cv => {
            const downloadHref = resolveHref(cv)
            return (
              <li key={cv.id} className="shared-cv-row">
                <div className="shared-cv-info">
                  <FileText size={16} className="shared-cv-doc-icon" aria-hidden="true" />
                  <span className="shared-cv-title" title={cv.title}>{cv.title}</span>
                </div>
                <div className="shared-cv-actions">
                  <button
                    type="button"
                    className="shared-cv-icon-btn"
                    aria-label={t('Preview CV')}
                    title={t('Preview CV')}
                    onClick={() => onPreview(cv)}
                  >
                    <Eye size={16} aria-hidden="true" />
                  </button>
                  <a
                    className="shared-cv-icon-btn"
                    href={downloadHref}
                    download
                    aria-label={t('Download CV')}
                    title={t('Download CV')}
                  >
                    <Download size={16} aria-hidden="true" />
                  </a>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="shared-cvs-empty">
          <p className="profile-muted">{t('Upload a PDF resume in My CVs and enable visibility to feature it on your profile.')}</p>
          <Link className="cs-button cs-button--secondary" to="/dashboard?tab=cv">
            {t('Manage CVs')}
          </Link>
        </div>
      )}
    </section>
  )
}

function SharedCvPreviewDialog({ cv, downloadHref, onClose }) {
  const { t } = useI18n()
  if (!cv || !downloadHref) return null
  const inlineHref = `${downloadHref}${downloadHref.includes('?') ? '&' : '?'}inline=true`
  return (
    <Dialog
      className="enterprise-modal--lg cv-preview-modal shared-cv-preview-dialog"
      title={`${t('Shared CVs')} · ${cv.title}`}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div className="shared-cv-preview-shell">
        <div className="shared-cv-preview-toolbar">
          <span className="shared-cv-preview-name">
            <FileText size={16} aria-hidden="true" />
            <span>{cv.title}</span>
          </span>
          <div className="shared-cv-preview-links">
            <a
              className="cs-button cs-button--secondary"
              href={inlineHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span>{t('Open in new tab')}</span>
            </a>
            <a className="cs-button cs-button--primary" href={downloadHref} download>
              <Download size={14} aria-hidden="true" />
              <span>{t('Download PDF')}</span>
            </a>
          </div>
        </div>
        <iframe
          className="shared-cv-preview-frame"
          title={`${t('Shared CVs')} · ${cv.title}`}
          src={inlineHref}
        />
        <p className="cs-caption" style={{ margin: 0 }}>
          {t('If the browser does not render PDF inline, open it in a new tab or download the file.')}
        </p>
      </div>
    </Dialog>
  )
}

function ExperienceAndSkillsCard({ completedExperiences = [], practicedSkills = [] }) {
  const { t } = useI18n()
  if (!completedExperiences.length && !practicedSkills.length) return null
  return (
    <section className="profile-panel profile-panel--accent-teal profile-panel--compact-evidence">
      <div className="profile-section-head">
        <span className="profile-section-icon profile-section-icon--teal" aria-hidden="true">
          <Award size={17} />
        </span>
        <h2>{t('Experience and practiced skills')}</h2>
      </div>
      {completedExperiences.length > 0 && (
        <ul className="profile-plain-list profile-compact-exp-list">
          {completedExperiences.map(item => <li key={item}>{item}</li>)}
        </ul>
      )}
      {practicedSkills.length > 0 && (
        <ul className="profile-tags">
          {practicedSkills.map(item => <li key={item}>{item}</li>)}
        </ul>
      )}
    </section>
  )
}

function CareerQuizHighlightsCard({ quizHighlights = [], completedQuizzes = [] }) {
  const { t } = useI18n()
  const items = Array.isArray(quizHighlights) && quizHighlights.length > 0
    ? quizHighlights.map(item => {
        const typeCode = String(item?.typeCode || '').toUpperCase()
        const meta = QUIZ_HIGHLIGHT_META[typeCode] || {}
        return {
          typeCode,
          title: meta.title ? t(meta.title) : typeCode,
          headline: item.headline || (meta.headline ? t(meta.headline) : typeCode),
          summary: item.summary || (meta.summary ? t(meta.summary) : ''),
        }
      })
    : (Array.isArray(completedQuizzes) ? completedQuizzes : []).map(rawType => {
        const typeCode = String(rawType || '').toUpperCase()
        const meta = QUIZ_HIGHLIGHT_META[typeCode] || {}
        return {
          typeCode,
          title: meta.title ? t(meta.title) : t(rawType),
          headline: meta.headline ? t(meta.headline) : '',
          summary: meta.summary ? t(meta.summary) : '',
        }
      })

  if (items.length === 0) return null

  return (
    <section className="profile-panel profile-panel--accent-indigo profile-panel--compact-evidence">
      <div className="profile-section-head">
        <span className="profile-section-icon profile-section-icon--indigo" aria-hidden="true">
          <Compass size={17} />
        </span>
        <h2>{t('Career quiz highlights')}</h2>
      </div>
      <ul className="profile-quiz-highlights-list">
        {items.map((item, idx) => (
          <li key={`${item.typeCode}-${idx}`} className="profile-quiz-highlight-card">
            <div className="profile-quiz-highlight-head">
              <strong>{item.title}</strong>
              {item.headline && (
                <span className="profile-quiz-highlight-badge">{item.headline}</span>
              )}
            </div>
            {item.summary && (
              <p className="profile-quiz-highlight-summary">{item.summary}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function CandidateProfilePage() {
  const outlet = useOutletContext()
  const role = outlet?.role
  const { t } = useI18n()
  const [search, setSearch] = useSearchParams()
  const rawTab = search.get('tab')
  const savedSubTab = rawTab === 'following' ? 'following' : 'saved'
  const tab = rawTab === 'following' ? 'saved' : (tabs.some(([id]) => id === rawTab) ? rawTab : 'overview')
  const data = useProfileRead(ownCandidate)
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [previewCv, setPreviewCv] = useState(null)
  const [copyNotice, setCopyNotice] = useState('')
  if (data.error) return (
    <section className="feature-page section-shell cs-ui">
      <StatusStateView
        variant={data.error.status === 401 ? 'unauthorized' : 'error'}
        eyebrow={data.error.status ? String(data.error.status) : undefined}
        title={t('My profile')}
        description={t('Your profile could not be loaded.')}
        primaryAction={data.error.status === 401
          ? { label: t('Sign in'), to: '/account' }
          : { label: t('Try again'), onClick: data.reload }}
        secondaryAction={{ label: t('Back to home'), to: '/' }}
        compact
      />
    </section>
  )
  if (!data.data) return <section className="feature-page section-shell"><p role="status">{t('Loading profile…')}</p></section>

  const profile = data.data
  const { details, education, cvs } = profile
  const sharedPath = details.publicKey ? '/profiles/' + details.publicKey : null
  const reservedSlots = (details.links?.length ? 1 : 0) + (details.credentials?.length ? 1 : 0)
  const maxExtraSections = Math.max(0, 6 - reservedSlots)
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(sharedPath, window.location.origin).href)
      setCopyNotice('Profile link copied.')
    } catch { setCopyNotice('Copy the profile link from Contact info.') }
  }

  return <div className="cs-ui feature-page section-shell profile-page candidate-profile-page">
    <ProfileHero name={profile.displayName} headline={details.headline}
      avatar={details.avatarId && profileAsset(ownCandidate + '/media/avatar', details.revision)}
      cover={details.coverId && profileAsset(ownCandidate + '/media/cover', details.revision)}
      avatarAction={!editing && <button type="button" className="profile-avatar-edit" aria-label={t('Edit profile photo')}
        title={t('Edit profile photo')} onClick={() => setDialog({ mode: 'avatar' })}><Camera aria-hidden="true" /></button>}
      coverAction={!editing && <Button className="profile-round profile-cover-edit" icon={<Pencil />}
        aria-label={t('Edit cover photo')} title={t('Edit cover photo')} onClick={() => setDialog({ mode: 'cover' })} />}
      metadata={editing ? (details.location || details.phone) && <p className="profile-contact-line">{[details.location, details.phone].filter(Boolean).join(' · ')}</p> :
        <ContactLine location={details.location} phone={details.phone} onOpen={() => setDialog({ mode: 'contact' })} />}
      secondaryActions={!editing && <Button className="profile-pill profile-add-section" icon={<Plus />}
        disabled={(details.extraSections?.length ?? 0) >= maxExtraSections}
        onClick={() => setDialog({ mode: 'section' })}>{t('Add section')}</Button>}
      actions={!editing && <>
        {sharedPath && <Button className="profile-round" icon={<Link2 />} onClick={copy}
          title={t('Copy profile link')} aria-label={t('Copy profile link')} />}
        <Button className="profile-round" icon={<Pencil />} title={t('Edit profile')} aria-label={t('Edit profile')}
          onClick={() => setEditing(true)} />
      </>} />
    {dialog && <CandidateProfileDialog {...dialog} profile={profile} sharedPath={sharedPath}
      onClose={() => setDialog(null)} onSaved={saved => { data.update(saved); setDialog(null) }} />}
    {copyNotice && <p role="status">{t(copyNotice)}</p>}
    {editing ? <CandidateEditor profile={profile} onCancel={() => setEditing(false)}
      onSaved={saved => { data.update(saved); setEditing(false); setCopyNotice('') }} /> :
      <><nav className="profile-tabs" aria-label={t('Profile sections')}>
        {tabs.map(([id, label, Icon]) => <Link key={id} to={id === 'overview' ? '/dashboard' : '/dashboard?tab=' + id}
          className={tab === id ? 'profile-tab-active' : undefined} aria-current={tab === id ? 'page' : undefined}
          preventScrollReset><Icon aria-hidden="true" />{t(label)}</Link>)}
      </nav>
      {tab === 'overview' && <>
        <CandidateSummary
          signedIn
          about={details.about}
          education={education}
          skills={details.skills}
          projects={details.projects}
          afterProjects={
            <>
              <ProfileCredentialsCard
                credentials={details.credentials ?? []}
                editable
                profile={profile}
                onSaved={saved => data.update(saved)}
              />
              <ExtraSections
                sections={details.extraSections}
                onEdit={sectionIndex => setDialog({ mode: 'section', sectionIndex })}
              />
            </>
          }
          beforeSkills={
            <>
              <SharedCvCard
                cvs={cvs.filter(c => c.visible || c.defaultCv).length ? cvs.filter(c => c.visible || c.defaultCv) : cvs}
                resolveHref={cv => profileAsset(`${cvLibrary}/${cv.id}/download`)}
                editable
                onPreview={setPreviewCv}
              />
              <ProfileLinksCard
                links={details.links ?? []}
                editable
                profile={profile}
                onSaved={saved => data.update(saved)}
              />
            </>
          }
          afterSkills={<RecommendedJobsSection enabled={role === 'STUDENT'} limit={6} variant="compact-vertical" />}
        />
        <SharedCvPreviewDialog
          cv={previewCv}
          downloadHref={previewCv ? profileAsset(`${cvLibrary}/${previewCv.id}/download`) : ''}
          onClose={() => setPreviewCv(null)}
        />
      </>}
      {tab === 'cv' && <CvLibrary cvs={cvs} shared={Boolean(sharedPath)} onUpdated={data.update} />}
      {tab === 'activity' && <CoreDashboardPage embedded />}
      {tab === 'saved' && <SavedAndFollowing subTab={savedSubTab} onSwitchSubTab={next => setSearch({ tab: next }, { replace: true })} />}
      {tab === 'applications' && <Applications />}</>}
  </div>
}

export function SharedCandidateProfilePage() {
  const outlet = useOutletContext()
  const role = outlet?.role
  const { t } = useI18n()
  const { key } = useParams()
  const path = sharedCandidate(key)
  const shared = useProfileRead(path)
  const [contact, setContact] = useState(false)
  const [previewCv, setPreviewCv] = useState(null)
  const [profileNotice, setProfileNotice] = useState('')
  const [enterpriseKey, setEnterpriseKey] = useState('')

  useEffect(() => {
    if (role !== 'ENTERPRISE') return undefined
    let active = true
    apiRequest('/v2/enterprises/me')
      .then(me => {
        if (active) setEnterpriseKey(me?.enterpriseId ? String(me.enterpriseId) : 'default')
      })
      .catch(() => {
        if (active) setEnterpriseKey('default')
      })
    return () => { active = false }
  }, [role])

  const saved = useSyncExternalStore(
    subscribeSavedTalent,
    () => (role === 'ENTERPRISE' && enterpriseKey ? isCandidateSaved(enterpriseKey, key) : false),
  )

  async function copySharedLink() {
    const shareUrl = typeof window !== 'undefined'
      ? new URL(`/profiles/${encodeURIComponent(key)}`, window.location.origin).href
      : `/profiles/${encodeURIComponent(key)}`
    try {
      await navigator.clipboard.writeText(shareUrl)
      setProfileNotice('Profile link copied.')
    } catch {
      setProfileNotice('Copy the profile link from the browser address bar.')
    }
  }

  function toggleEnterpriseBookmark() {
    if (role !== 'ENTERPRISE' || !shared.data) return
    const activeKey = enterpriseKey || 'default'
    const res = toggleSavedCandidate(activeKey, {
      publicKey: key,
      displayName: shared.data.displayName,
      headline: shared.data.headline,
      location: shared.data.location,
      skills: shared.data.skills,
      hasAvatar: shared.data.avatar,
    })
    setProfileNotice(res.saved ? 'Candidate saved to shortlist.' : 'Removed from saved candidates.')
  }
  if (shared.error) return (
    <section className="feature-page section-shell">
      <StatusStateView
        variant={shared.error.status === 404 ? 'not-found' : 'error'}
        eyebrow={shared.error.status ? String(shared.error.status) : undefined}
        title={t('Profile unavailable')}
        description={t('This candidate profile may be private or no longer available.')}
        primaryAction={{ label: t('Browse more jobs'), to: '/simulations' }}
        secondaryAction={{ label: t('Back to home'), to: '/' }}
        compact
      />
    </section>
  )
  if (!shared.data) return <section className="feature-page section-shell">
    <p role="status">{t('Loading profile…')}</p></section>
  const p = shared.data

  return <div className="cs-ui feature-page section-shell profile-page candidate-profile-page">
    <ProfileHero label={t('Candidate profile')} name={p.displayName} headline={p.headline}
      avatar={p.avatar && profileAsset(path + '/media/avatar')} cover={p.cover && profileAsset(path + '/media/cover')}
      metadata={<ContactLine location={p.location} onOpen={() => setContact(true)} />}
      actions={
        <>
          <Button
            className="profile-round"
            icon={<Link2 />}
            onClick={copySharedLink}
            title={t('Copy profile link')}
            aria-label={t('Copy profile link')}
          />
          {role === 'ENTERPRISE' && (
            <Button
              className={`profile-round${saved ? ' is-saved' : ''}`}
              icon={<Bookmark fill={saved ? 'currentColor' : 'none'} />}
              aria-pressed={saved}
              onClick={toggleEnterpriseBookmark}
              title={t(saved ? 'Remove from saved' : 'Save candidate')}
              aria-label={t(saved ? 'Remove from saved' : 'Save candidate')}
            />
          )}
        </>
      } />
    {profileNotice && <p className="profile-status-toast" role="status">{t(profileNotice)}</p>}
    {contact && <CandidateProfileDialog mode="contact" profile={p} sharedPath={'/profiles/' + encodeURIComponent(key)}
      onClose={() => setContact(false)} />}
    <CandidateSummary
      about={p.about}
      education={p}
      skills={p.skills}
      projects={p.projects}
      afterProjects={
        <>
          <ProfileCredentialsCard credentials={p.credentials ?? []} />
          {p.extraSections?.length > 0 && <ExtraSections sections={p.extraSections} />}
        </>
      }
      beforeSkills={
        <>
          <SharedCvCard
            cvs={p.cvs}
            resolveHref={cv => profileAsset(`${path}/cvs/${cv.id}`)}
            onPreview={setPreviewCv}
          />
          <ProfileLinksCard links={p.links ?? []} />
        </>
      }
      afterSkills={
        <>
          <ExperienceAndSkillsCard
            completedExperiences={p.completedExperiences}
            practicedSkills={p.practicedSkills}
          />
          <CareerQuizHighlightsCard
            quizHighlights={p.quizHighlights}
            completedQuizzes={p.completedQuizzes}
          />
        </>
      }
    />
    <SharedCvPreviewDialog
      cv={previewCv}
      downloadHref={previewCv ? profileAsset(`${path}/cvs/${previewCv.id}`) : ''}
      onClose={() => setPreviewCv(null)}
    />
  </div>
}
