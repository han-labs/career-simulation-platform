import { useState } from 'react'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import { useI18n } from '../../shared/i18n/useI18n.js'
import { profileImageId, updateCandidateFields, uploadProfileAsset } from './profileApi.js'

const titles = {
  avatar: 'Edit profile photo', cover: 'Edit cover photo', contact: 'Contact info', section: 'Add section',
}

export default function CandidateProfileDialog({ mode, profile, sharedPath, sectionIndex, onClose, onSaved }) {
  const { t } = useI18n()
  const details = profile?.details
  const section = details?.extraSections?.[sectionIndex]
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const media = mode === 'avatar' || mode === 'cover'
  const title = section ? 'Edit section' : titles[mode]

  async function save(fields) {
    setBusy(true)
    setError('')
    try {
      const patch = typeof fields === 'function' ? await fields() : fields
      onSaved(await updateCandidateFields(profile, patch))
    } catch (reason) {
      setError(reason.status === 409 ? 'A newer profile was saved. Copy your changes before closing this editor.' : reason.message)
    } finally { setBusy(false) }
  }

  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (media) return save(async () => ({ [mode + 'Id']: await profileImageId(form.get('image'), null, uploadProfileAsset) }))
    if (mode === 'contact') return save({
      location: form.get('location').trim(),
      phone: String(form.get('phone') || '').trim(),
      contactEmail: form.get('contactEmail').trim(),
      showContactEmail: form.has('showContactEmail') && Boolean(form.get('contactEmail').trim()),
    })
    const sections = details.extraSections ?? []
    const next = { title: form.get('title').trim(), content: form.get('content').trim() }
    if (!next.title || !next.content) { setError('Enter a section name and details.'); return }
    return save({ extraSections: section ? sections.map((item, index) => index === sectionIndex ? next : item) : [...sections, next] })
  }

  return <Dialog title={t(title)} closeLabel={t('Close')} busy={busy} onRequestClose={onClose}>
    {error && <p className="profile-error" role="alert">{t(error)}</p>}
    {mode === 'contact' && <dl className="profile-dialog-links">
      {sharedPath && <div><dt>{t('Profile link')}</dt><dd><a href={sharedPath}>{new URL(sharedPath, window.location.origin).href}</a></dd></div>}
      {details?.phone && <div><dt>{t('Phone number')}</dt><dd>{details.phone}</dd></div>}
      {!details && !profile?.contactEmail &&
        <div><dt>{t('Contact email')}</dt><dd>{t('No contact email shared.')}</dd></div>}
      {!details && profile?.contactEmail && <div><dt>{t('Contact email')}</dt><dd><a href={'mailto:' + profile.contactEmail}>{profile.contactEmail}</a></dd></div>}
      {details && !sharedPath && <div><dt>{t('Profile link')}</dt><dd>{t('Profile sharing is off.')}</dd></div>}
    </dl>}
    {details && <form className="profile-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        {media && <label className="cs-field">{t(mode === 'avatar' ? 'Profile photo' : 'Cover photo')}
          <input className="cs-control" name="image" type="file" accept="image/jpeg,image/png" required />
        </label>}
        {mode === 'contact' && <>
          <label className="cs-field">{t('Location')}<input name="location" maxLength={160} defaultValue={details.location} /></label>
          <label className="cs-field">{t('Phone number')}<input name="phone" type="tel" maxLength={40} placeholder="0901 234 567" defaultValue={details.phone || ''} /></label>
          <p className="profile-muted">{t('Used only to pre-fill job applications for HR; never shown on public profile links.')}</p>
          <label className="cs-field">{t('Contact email')}<input name="contactEmail" type="email" maxLength={254} defaultValue={details.contactEmail} /></label>
          <label className="profile-check"><input name="showContactEmail" type="checkbox" defaultChecked={details.showContactEmail} />{t('Show contact email on shared profile')}</label>
          <p className="profile-muted">{t('This email is separate from your sign-in email.')}</p>
        </>}
        {mode === 'section' && <>
          <label className="cs-field">{t('Section name')}<input name="title" required maxLength={80} list="candidate-section-names" defaultValue={section?.title} /></label>
          <datalist id="candidate-section-names">{['Work experience', 'Certifications', 'Languages', 'Volunteer work'].map(name => <option value={t(name)} key={name} />)}</datalist>
          <label className="cs-field">{t('Section details')}<textarea rows={5} name="content" required maxLength={1200} defaultValue={section?.content} /></label>
          <p className="profile-muted">{t('Additional sections are visible to anyone with your shared profile link.')}</p>
        </>}
        <div className="profile-actions">
          <Button variant="primary" type="submit" busy={busy}>{t('Save')}</Button>
          {media && details[mode + 'Id'] && <Button onClick={() => save({ [mode + 'Id']: null })}>{t('Remove current image')}</Button>}
          {section && <Button onClick={() => save({ extraSections: details.extraSections.filter((_, i) => i !== sectionIndex) })}>{t('Remove section')}</Button>}
          <Button onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </fieldset>
    </form>}
  </Dialog>
}
