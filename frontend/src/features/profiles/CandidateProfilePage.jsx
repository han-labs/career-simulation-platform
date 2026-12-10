import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Bookmark, Briefcase, Building2, Camera, FileText, LayoutDashboard, Link2, MapPin, Pencil, Plus, UserRound } from 'lucide-react'
import Button from '../../shared/ui/Button.jsx'
import { apiRequest, API_BASE_URL } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import CoreDashboardPage from '../guidance/pages/CoreDashboardPage.jsx'
import CompanyAvatar from '../simulations/components/CompanyAvatar.jsx'
import JobListingCard from '../simulations/components/JobListingCard.jsx'
import CandidateProfileDialog from './CandidateProfileDialog.jsx'
import CandidateEditor from './CandidateEditor.jsx'
import CandidateSummary from './CandidateSummary.jsx'
import Applications from './Applications.jsx'
import CvLibrary from './CvLibrary.jsx'
import ProfileHero from './ProfileHero.jsx'
import { followedCompanies, followedCompany, ownCandidate, profileAsset, savedExperiences, sharedCandidate } from './profileApi.js'
import useProfileRead from './useProfileRead.js'
import { agentPlatformEnabled } from '../admin/agentPlatform/platformApi.js'
import ApplicantMemoryDialog from '../agents/ApplicantMemoryDialog.jsx'

const tabs = [
  ['overview', 'Overview', UserRound],
  ['cv', 'My CVs', FileText],
  ['activity', 'Activity', LayoutDashboard],
  ['saved', 'Saved Jobs', Bookmark],
  ['following', 'Following', Building2],
  ['applications', 'Applications', Briefcase],
]

function SavedExperiences() {
  const { t } = useI18n()
  const list = useProfileRead(savedExperiences)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  async function remove(id) {
    const targetId = String(id)
    setPending(targetId)
    setError('')
    try {
      await apiRequest(savedExperiences + '/' + encodeURIComponent(targetId), { method: 'DELETE' })
      list.update(list.data.filter(item => String(item.id) !== targetId))
    } catch (err) { setError(err.message) }
    finally { setPending('') }
  }
  if (list.error) return <div role="alert">{t('Saved jobs could not be loaded.')} <Button onClick={list.reload}>{t('Try again')}</Button></div>
  if (!list.data) return <p role="status">{t('Loading saved jobs…')}</p>
  return (
    <section className="profile-panel" aria-labelledby="saved-jobs-heading">
      <div className="company-positions-head">
        <h2 id="saved-jobs-heading">{t('Saved Jobs')}</h2>
        <span className="company-positions-badge">{list.data.length}</span>
      </div>
      {error && <p role="alert">{t(error)}</p>}
      {list.data.length === 0 ? (
        <div className="applications-empty">
          <Bookmark size={22} aria-hidden="true" />
          <h3>{t('No saved jobs yet')}</h3>
          <p>{t('Save an IT job from the catalog or job details page to revisit it here.')}</p>
          <Link className="cs-button cs-button--secondary" to="/simulations">{t('Browse IT Jobs')}</Link>
        </div>
      ) : (
        <div className="job-card-list">
          {list.data.map(item => (
            <JobListingCard
              key={item.slug || item.id}
              job={item}
              isSaved
              saveBusy={pending === String(item.id)}
              onToggleSave={card => remove(card.scenarioId ?? card.id)}
              headingAs="h3"
            />
          ))}
        </div>
      )}
    </section>
  )
}

function FollowedCompanies() {
  const { t } = useI18n()
  const list = useProfileRead(followedCompanies)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')

  async function unfollow(enterpriseId) {
    const targetId = String(enterpriseId)
    setPending(targetId)
    setError('')
    try {
      await apiRequest(followedCompany(targetId), { method: 'DELETE' })
      list.update(list.data.filter(item => String(item.enterpriseId) !== targetId))
    } catch (err) {
      setError(err.message)
    } finally {
      setPending('')
    }
  }

  if (list.error && list.error.status !== 404) {
    return (
      <div className="profile-panel" role="alert">
        {t('Followed companies could not be loaded.')} <Button onClick={list.reload}>{t('Try again')}</Button>
      </div>
    )
  }

  const items = list.error?.status === 404 ? [] : list.data
  if (!items) return <p role="status">{t('Loading followed companies…')}</p>

  return (
    <section className="profile-panel" aria-labelledby="followed-companies-heading">
      <div className="company-positions-head">
        <h2 id="followed-companies-heading">{t('Followed Companies')}</h2>
        <span className="company-positions-badge">{items.length}</span>
      </div>
      {error && <p role="alert" className="profile-error">{t(error)}</p>}
      {items.length === 0 ? (
        <div className="applications-empty">
          <Building2 size={22} aria-hidden="true" />
          <h3>{t('No followed companies yet')}</h3>
          <p>{t('Follow employers from their company page to keep track of their IT openings.')}</p>
          <Link className="cs-button cs-button--secondary" to="/simulations">{t('Browse IT Jobs')}</Link>
        </div>
      ) : (
        <ul className="followed-company-list">
          {items.map(company => {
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
                    disabled={pending === String(company.enterpriseId)}
                    busy={pending === String(company.enterpriseId)}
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
    </section>
  )
}

function ContactLine({ location, onOpen }) {
  const { t } = useI18n()
  return <p className="profile-contact-line">
    {location && <span>{location}</span>}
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

export default function CandidateProfilePage() {
  const { t } = useI18n()
  const [search] = useSearchParams()
  const tab = tabs.some(([id]) => id === search.get('tab')) ? search.get('tab') : 'overview'
  const data = useProfileRead(ownCandidate)
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState(null)
  const [copyNotice, setCopyNotice] = useState('')
  const [memoryOpen, setMemoryOpen] = useState(false)
  if (data.error) return <section className="feature-page section-shell cs-ui"><h1>{t('My profile')}</h1>
    <p role="alert">{t('Your profile could not be loaded.')}</p>
    {data.error.status === 401 ? <Link to="/account">{t('Sign in')}</Link> : <Button onClick={data.reload}>{t('Try again')}</Button>}</section>
  if (!data.data) return <section className="feature-page section-shell"><p role="status">{t('Loading profile…')}</p></section>

  const profile = data.data
  const { details, education, cvs } = profile
  const sharedPath = details.publicKey ? '/profiles/' + details.publicKey : null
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
      metadata={editing ? details.location && <p className="profile-contact-line">{details.location}</p> :
        <ContactLine location={details.location} onOpen={() => setDialog({ mode: 'contact' })} />}
      secondaryActions={!editing && <><Button className="profile-pill profile-add-section" icon={<Plus />}
        disabled={(details.extraSections?.length ?? 0) >= 6}
        onClick={() => setDialog({ mode: 'section' })}>{t('Add section')}</Button>
        {agentPlatformEnabled && <Button className="profile-pill" variant="quiet" onClick={() => setMemoryOpen(true)}>{t('Agent memory')}</Button>}
      </>}
      actions={!editing && <>
        {sharedPath && <Button className="profile-round" icon={<Link2 />} onClick={copy}
          title={t('Copy profile link')} aria-label={t('Copy profile link')} />}
        <Button className="profile-round" icon={<Pencil />} title={t('Edit profile')} aria-label={t('Edit profile')}
          onClick={() => setEditing(true)} />
      </>} />
    {dialog && <CandidateProfileDialog {...dialog} profile={profile} sharedPath={sharedPath}
      onClose={() => setDialog(null)} onSaved={saved => { data.update(saved); setDialog(null) }} />}
    {memoryOpen && <ApplicantMemoryDialog onClose={() => setMemoryOpen(false)} />}
    {copyNotice && <p role="status">{t(copyNotice)}</p>}
    {editing ? <CandidateEditor profile={profile} onCancel={() => setEditing(false)}
      onSaved={saved => { data.update(saved); setEditing(false); setCopyNotice('') }} /> :
      <><nav className="profile-tabs" aria-label={t('Profile sections')}>
        {tabs.map(([id, label, Icon]) => <Link key={id} to={id === 'overview' ? '/dashboard' : '/dashboard?tab=' + id}
          className={tab === id ? 'profile-tab-active' : undefined} aria-current={tab === id ? 'page' : undefined}
          preventScrollReset><Icon aria-hidden="true" />{t(label)}</Link>)}
      </nav>
      {tab === 'overview' && <>
        <CandidateSummary signedIn about={details.about} education={education} skills={details.skills} projects={details.projects} />
        <ExtraSections sections={details.extraSections} onEdit={sectionIndex => setDialog({ mode: 'section', sectionIndex })} />
      </>}
      {tab === 'cv' && <CvLibrary cvs={cvs} shared={Boolean(sharedPath)} onUpdated={data.update} />}
      {tab === 'activity' && <CoreDashboardPage embedded />}
      {tab === 'saved' && <SavedExperiences />}
      {tab === 'following' && <FollowedCompanies />}
      {tab === 'applications' && <Applications />}</>}
  </div>
}

export function SharedCandidateProfilePage() {
  const { t } = useI18n()
  const { key } = useParams()
  const path = sharedCandidate(key)
  const shared = useProfileRead(path)
  const [contact, setContact] = useState(false)
  if (shared.error || !shared.data) return <section className="feature-page section-shell">
    <h1>{t(shared.error ? 'Profile unavailable' : 'Loading profile…')}</h1></section>
  const p = shared.data
  return <div className="cs-ui feature-page section-shell profile-page candidate-profile-page">
    <ProfileHero label={t('Candidate profile')} name={p.displayName} headline={p.headline}
      avatar={p.avatar && profileAsset(path + '/media/avatar')} cover={p.cover && profileAsset(path + '/media/cover')}
      metadata={<ContactLine location={p.location} onOpen={() => setContact(true)} />} />
    {contact && <CandidateProfileDialog mode="contact" profile={p} sharedPath={'/profiles/' + encodeURIComponent(key)}
      onClose={() => setContact(false)} />}
    <CandidateSummary about={p.about} education={p} skills={p.skills} projects={p.projects} />
    <ExtraSections sections={p.extraSections} />
    {(p.completedExperiences.length > 0 || p.practicedSkills.length > 0) && <section className="profile-panel">
      <h2>{t('Experience and practiced skills')}</h2>
      <ul className="profile-plain-list">{p.completedExperiences.map(item => <li key={item}>{item}</li>)}</ul>
      <ul className="profile-tags">{p.practicedSkills.map(item => <li key={item}>{item}</li>)}</ul>
    </section>}
    {p.completedQuizzes.length > 0 && <section className="profile-panel"><h2>{t('Completed quiz types')}</h2>
      <ul className="profile-tags">{p.completedQuizzes.map(type => <li key={type}>{t(type)}</li>)}</ul>
    </section>}
    {p.cvs.length > 0 && <section className="profile-panel"><h2>{t('Shared CVs')}</h2>
      <ul className="profile-plain-list">{p.cvs.map(cv => <li key={cv.id}><a href={profileAsset(path + '/cvs/' + cv.id)}>{cv.title}</a></li>)}</ul>
    </section>}
  </div>
}
