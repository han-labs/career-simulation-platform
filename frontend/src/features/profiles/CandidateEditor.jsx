import { useState } from 'react'
import Button from '../../shared/ui/Button.jsx'
import { useI18n } from '../../shared/i18n/useI18n.js'
import ProfileImageFields from './ProfileImageFields.jsx'
import { profileImageId, saveCandidate, uploadProfileAsset } from './profileApi.js'

const basicFields = [
  ['displayName', 'Display name', 150, true],
  ['headline', 'Profile headline', 160],
]
const educationFields = [
  ['schoolName', 'School', 255],
  ['educationLevel', 'Education level', 80],
  ['major', 'Major', 160],
]

export default function CandidateEditor({ profile, onSaved, onCancel }) {
  const { t } = useI18n()
  const { details, education } = profile
  const [draft, setDraft] = useState({
    displayName: profile.displayName,
    headline: details.headline,
    phone: details.phone ?? '',
    about: details.about,
    skills: details.skills.join(', '),
    projects: details.projects,
    schoolName: education.schoolName ?? '',
    educationLevel: education.educationLevel ?? '',
    major: education.major ?? '',
    graduationYear: education.graduationYear ?? '',
    shared: Boolean(details.publicKey),
    showActivity: details.showActivity,
    showQuizzes: details.showQuizzes,
  })
  const [images, setImages] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const change = (field, value) => setDraft(current => ({ ...current, [field]: value }))

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const avatarId = await profileImageId(images.avatar, details.avatarId, uploadProfileAsset)
      const coverId = await profileImageId(images.cover, details.coverId, uploadProfileAsset)
      const { schoolName, educationLevel, major, graduationYear, skills, ...body } = draft
      const saved = await saveCandidate({
        ...body,
        skills: [...new Set(skills.split(',').map(skill => skill.trim()).filter(Boolean))],
        avatarId,
        coverId,
        education: {
          schoolName: schoolName.trim() || null, educationLevel: educationLevel.trim() || null,
          major: major.trim() || null, graduationYear: graduationYear ? Number(graduationYear) : null,
          careerGoal: education.careerGoal ?? null, declaredInterests: education.declaredInterests ?? [],
        },
      }, details.revision, education.revision)
      onSaved(saved)
    } catch (reason) {
      setError(reason.status === 409 ? 'A newer profile was saved. Copy your changes before closing this editor.' : reason.message)
    } finally { setBusy(false) }
  }

  function textFields(fields) {
    return fields.map(([key, label, maxLength, required]) => <label key={key} className="cs-field">
      {t(label)}<input required={required} maxLength={maxLength} value={draft[key]} onChange={e => change(key, e.target.value)} />
    </label>)
  }

  function editProject(index, key, value) {
    change('projects', draft.projects.map((p, i) => i === index ? { ...p, [key]: value } : p))
  }

  return <section className="profile-panel">
    <h2>{t('Edit profile')}</h2>
    {error && <p role="alert" className="profile-error">{t(error)}</p>}
    <form onSubmit={save} className="profile-form">
      <fieldset disabled={busy}>
        <div className="profile-form-grid">
          {textFields(basicFields)}
          <label className="cs-field">
            {t('Phone number')}
            <input
              type="tel"
              maxLength={40}
              placeholder="0901 234 567"
              value={draft.phone}
              onChange={e => change('phone', e.target.value)}
            />
          </label>
        </div>
        <label className="cs-field">{t('About me')}<textarea maxLength={2000} rows={4} value={draft.about} onChange={e => change('about', e.target.value)} /></label>
        <ProfileImageFields images={images} setImages={setImages} fields={[
          { key: 'avatar', label: 'Profile photo', saved: details.avatarId },
          { key: 'cover', label: 'Cover photo', saved: details.coverId },
        ]} />
        <div className="profile-form-grid">{textFields(educationFields)}
          <label className="cs-field">{t('Graduation year')}<input type="number" min={1900} max={2200} value={draft.graduationYear}
            onChange={e => change('graduationYear', e.target.value)} /></label>
        </div>
        <label className="cs-field">{t('Skills (separated by commas)')}<input maxLength={2400} value={draft.skills}
          onChange={e => change('skills', e.target.value)} /></label>
        <div className="profile-projects">
          <h3>{t('Projects')}</h3>
          {draft.projects.map((project, i) => <div className="profile-project" key={i}>
            <label className="cs-field">{t('Project name')}<input maxLength={120} required value={project.title}
              onChange={e => editProject(i, 'title', e.target.value)} /></label>
            <label className="cs-field">{t('Project description')}<textarea maxLength={600} value={project.description}
              onChange={e => editProject(i, 'description', e.target.value)} /></label>
            <Button onClick={() => change('projects', draft.projects.filter((_, index) => index !== i))}>{t('Remove project')}</Button>
          </div>)}
          <Button disabled={draft.projects.length >= 12} onClick={() => change('projects', [...draft.projects, { title: '', description: '' }])}>{t('Add project')}</Button>
        </div>
        <div className="profile-settings">
          <label className="profile-check"><input type="checkbox" role="switch" checked={draft.shared} onChange={e => change('shared', e.target.checked)} />
            {t('Allow anyone with the profile link to view it')}</label>
          <label className="profile-check"><input type="checkbox" role="switch" checked={draft.showActivity}
            onChange={e => change('showActivity', e.target.checked)} />{t('Show completed experiences and practiced skills')}</label>
          <label className="profile-check"><input type="checkbox" role="switch" checked={draft.showQuizzes}
            onChange={e => change('showQuizzes', e.target.checked)} />{t('Show completed quiz types')}</label>
          <p>{t('Quiz scores, submitted work and saved experiences stay private.')}</p>
        </div>
        <div className="profile-actions">
          <Button variant="primary" type="submit" busy={busy}>{t('Save profile')}</Button>
          <Button onClick={onCancel}>{t('Cancel')}</Button>
        </div>
      </fieldset>
    </form>
  </section>
}
