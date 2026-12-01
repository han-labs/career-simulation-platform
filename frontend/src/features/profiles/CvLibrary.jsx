import { useState } from 'react'
import { FileText, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import { cvLibrary, ownCandidate, profileAsset, uploadProfileAsset } from './profileApi.js'

export default function CvLibrary({ cvs, shared, onUpdated }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function mutate(run) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await run()
      setEditing(null)
      setRemoving(null)
      setNotice('CV library updated.')
      try { onUpdated(await apiRequest(ownCandidate)) }
      catch { setError('Your change was saved. Reload the profile to refresh the CV list.') }
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  function update(cv, fields) {
    return command(cvLibrary + '/' + cv.id, {
      title: cv.title, defaultCv: cv.defaultCv, visible: cv.visible, ...fields,
    }, cv.revision, 'PUT')
  }

  function save(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get('file')
    const title = form.get('title').trim()
    mutate(async () => {
      if (!title) throw new Error('Enter a CV name.')
      const body = { title }
      if (file?.size) {
        if (file.type !== 'application/pdf' || file.size > 10 * 1024 * 1024)
          throw new Error('Use a PDF file up to 10 MiB.')
        body.fileId = await uploadProfileAsset(file)
      }
      if (editing.id) return update(editing, body)
      if (!body.fileId) throw new Error('Choose a PDF file.')
      return command(cvLibrary, { ...body, visible: false, defaultCv: false })
    })
  }

  return <section className="profile-panel">
    <div className="profile-panel-heading">
      <div><h2>{t('My CVs')}</h2><p>{t('Choose a default CV for new experiences. You can change it before you start.')}</p></div>
      <Button variant="primary" icon={<Plus />} disabled={busy || Boolean(editing) || cvs.length >= 10} onClick={() => setEditing({ title: '' })}>{t('Add CV')}</Button>
    </div>
    {error && <p role="alert" className="profile-error">{t(error)}</p>}
    {notice && <p role="status">{t(notice)}</p>}
    {!shared && <p className="profile-muted">{t('CVs marked visible are hidden while your profile link is off.')}</p>}
    {editing && <form onSubmit={save} className="profile-form profile-subpanel">
      <label className="cs-field">{t('CV name')}<input name="title" required maxLength={100} defaultValue={editing.title} /></label>
      <label className="cs-field">{t(editing.id ? 'Replace PDF (optional)' : 'PDF file')}<input type="file" name="file" accept="application/pdf,.pdf" required={!editing.id} /></label>
      {editing.id && <p className="profile-muted">{t('A replacement is hidden from the shared profile until you choose to show it again.')}</p>}
      <div className="profile-actions">
        <Button variant="primary" type="submit" busy={busy}>{t('Save CV')}</Button>
        <Button disabled={busy} onClick={() => setEditing(null)}>{t('Cancel')}</Button>
      </div>
    </form>}
    {cvs.length === 0 ? <p className="profile-muted">{t('No CVs yet. Add a PDF to get started.')}</p> :
      <ul className="profile-cvs">
        {cvs.map(cv => <li key={cv.id}>
          <div className="profile-cv-info">
            <span className="profile-symbol"><FileText aria-hidden="true" /></span>
            <div><a href={profileAsset(cvLibrary + '/' + cv.id + '/download')}>{cv.title}</a>
              {cv.defaultCv && <small>{t('Default CV')}</small>}</div>
          </div>
          <label className="profile-check"><input type="checkbox" role="switch" checked={cv.visible}
            disabled={busy} onChange={e => mutate(() => update(cv, { visible: e.target.checked }))} />
            <span aria-hidden="true">{t('On profile')}</span><span className="profile-sr-only">{t('Show on shared profile')}</span></label>
          <div className="profile-actions profile-cv-actions">
            <Button className="profile-icon-button" icon={<Star fill={cv.defaultCv ? 'currentColor' : 'none'} />}
              title={t(cv.defaultCv ? 'Default CV' : 'Set as default')} aria-label={t(cv.defaultCv ? 'Default CV' : 'Set as default')}
              aria-pressed={cv.defaultCv} disabled={busy || cv.defaultCv} onClick={() => mutate(() => update(cv, { defaultCv: true }))} />
            <Button className="profile-icon-button" icon={<Pencil />} title={t('Edit CV')} aria-label={t('Edit CV')}
              disabled={busy || Boolean(editing)} onClick={() => setEditing(cv)} />
            <Button className="profile-icon-button" icon={<Trash2 />} title={t('Remove CV')} aria-label={t('Remove CV')}
              disabled={busy} onClick={() => setRemoving(cv)} />
          </div>
          {removing?.id === cv.id && <div className="profile-subpanel">
            <p>{t('Remove this CV from your library? Submitted work keeps the attached copy.')}</p>
            <Button busy={busy} onClick={() => mutate(() => apiRequest(cvLibrary + '/' + cv.id, {
              method: 'DELETE', headers: { 'If-Match': String(cv.revision) },
            }))}>{t('Remove CV')}</Button>{' '}
            <Button disabled={busy} onClick={() => setRemoving(null)}>{t('Cancel')}</Button>
          </div>}
        </li>)}
      </ul>}
  </section>
}
