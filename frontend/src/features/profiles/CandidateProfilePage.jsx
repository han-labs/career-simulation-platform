import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Bookmark, Briefcase, Camera, FileText, LayoutDashboard, Link2, Pencil, Plus, UserRound } from 'lucide-react'
import Button from '../../shared/ui/Button.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import CoreDashboardPage from '../guidance/pages/CoreDashboardPage.jsx'
import CandidateProfileDialog from './CandidateProfileDialog.jsx'
import CandidateEditor from './CandidateEditor.jsx'
import CandidateSummary from './CandidateSummary.jsx'
import Applications from './Applications.jsx'
import CvLibrary from './CvLibrary.jsx'
import ProfileExperienceList from './ProfileExperienceList.jsx'
import ProfileHero from './ProfileHero.jsx'
import { ownCandidate, profileAsset, savedExperiences, sharedCandidate } from './profileApi.js'
import useProfileRead from './useProfileRead.js'
import { agentPlatformEnabled } from '../admin/agentPlatform/platformApi.js'
import ApplicantMemoryDialog from '../agents/ApplicantMemoryDialog.jsx'

const tabs = [['overview', 'Overview', UserRound], ['cv', 'My CVs', FileText],
  ['activity', 'Activity', LayoutDashboard], ['saved', 'Saved', Bookmark], ['applications', 'Applications', Briefcase]]

function SavedExperiences() {
  const { t } = useI18n()
  const list = useProfileRead(savedExperiences)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  async function remove(id) {
    setPending(id)
    setError('')
    try {
      await apiRequest(savedExperiences + '/' + id, { method: 'DELETE' })
      list.update(list.data.filter(item => item.id !== id))
    } catch (err) { setError(err.message) }
    finally { setPending('') }
  }
  if (list.error) return <div role="alert">{t('Saved experiences could not be loaded.')} <Button onClick={list.reload}>{t('Try again')}</Button></div>
  if (!list.data) return <p role="status">{t('Loading saved experiences…')}</p>
  return <>{error && <p role="alert">{t(error)}</p>}
    <ProfileExperienceList title={t('Saved')} experiences={list.data} pending={pending}
      empty={t('Save an experience from its details page to find it here.')} onRemove={remove} /></>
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
      {tab === 'applications' && <Applications />}
      {tab === 'saved' && <SavedExperiences />}</>}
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
