import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Bookmark, Copy, ExternalLink, FileText, LayoutDashboard, Pencil, UserRound } from 'lucide-react'
import Button from '../../shared/ui/Button.jsx'
import { apiRequest } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import CoreDashboardPage from '../guidance/pages/CoreDashboardPage.jsx'
import CandidateEditor from './CandidateEditor.jsx'
import CandidateSummary from './CandidateSummary.jsx'
import CvLibrary from './CvLibrary.jsx'
import ProfileExperienceList from './ProfileExperienceList.jsx'
import ProfileHero from './ProfileHero.jsx'
import { ownCandidate, profileAsset, savedExperiences, sharedCandidate } from './profileApi.js'
import useProfileRead from './useProfileRead.js'

const tabs = [['overview', 'Overview', UserRound], ['cv', 'My CVs', FileText],
  ['activity', 'Activity', LayoutDashboard], ['saved', 'Saved experiences', Bookmark]]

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
    <ProfileExperienceList title={t('Saved experiences')} experiences={list.data} pending={pending}
      empty={t('Save an experience from its details page to find it here.')} onRemove={remove} /></>
}

export default function CandidateProfilePage() {
  const { t } = useI18n()
  const [search] = useSearchParams()
  const tab = tabs.some(([id]) => id === search.get('tab')) ? search.get('tab') : 'overview'
  const data = useProfileRead(ownCandidate)
  const [editing, setEditing] = useState(false)
  const [copyNotice, setCopyNotice] = useState('')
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
    } catch { setCopyNotice('Open the shared profile and copy its address.') }
  }

  return <div className="cs-ui feature-page section-shell profile-page">
    <ProfileHero name={profile.displayName} headline={details.headline}
      avatar={details.avatarId && profileAsset(ownCandidate + '/media/avatar', details.revision)}
      cover={details.coverId && profileAsset(ownCandidate + '/media/cover', details.revision)}
      actions={<>
        {sharedPath && <><Link className="cs-button cs-button--secondary" to={sharedPath}><ExternalLink aria-hidden="true" /> {t('View shared profile')}</Link>
          <Button icon={<Copy />} onClick={copy}>{t('Copy profile link')}</Button></>}
        <Button variant="primary" icon={<Pencil />} onClick={() => setEditing(true)}>{t('Edit profile')}</Button>
      </>} />
    {copyNotice && <p role="status">{t(copyNotice)}</p>}
    {editing ? <CandidateEditor profile={profile} onCancel={() => setEditing(false)}
      onSaved={saved => { data.update(saved); setEditing(false); setCopyNotice('') }} /> :
      <><nav className="profile-tabs" aria-label={t('Profile sections')}>
        {tabs.map(([id, label, Icon]) => <Link key={id} to={id === 'overview' ? '/dashboard' : '/dashboard?tab=' + id}
          className={tab === id ? 'profile-tab-active' : undefined} aria-current={tab === id ? 'page' : undefined}
          preventScrollReset><Icon aria-hidden="true" />{t(label)}</Link>)}
      </nav>
      {tab === 'overview' && <CandidateSummary signedIn about={details.about} education={education} skills={details.skills} projects={details.projects} />}
      {tab === 'cv' && <CvLibrary cvs={cvs} shared={Boolean(sharedPath)} onUpdated={data.update} />}
      {tab === 'activity' && <CoreDashboardPage embedded />}
      {tab === 'saved' && <SavedExperiences />}</>}
  </div>
}

export function SharedCandidateProfilePage() {
  const { t } = useI18n()
  const { key } = useParams()
  const path = sharedCandidate(key)
  const shared = useProfileRead(path)
  if (shared.error || !shared.data) return <section className="feature-page section-shell">
    <h1>{t(shared.error ? 'Profile unavailable' : 'Loading profile…')}</h1></section>
  const p = shared.data
  return <div className="cs-ui feature-page section-shell profile-page">
    <ProfileHero label={t('Candidate profile')} name={p.displayName} headline={p.headline}
      avatar={p.avatar && profileAsset(path + '/media/avatar')} cover={p.cover && profileAsset(path + '/media/cover')} />
    <CandidateSummary about={p.about} education={p} skills={p.skills} projects={p.projects} />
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
