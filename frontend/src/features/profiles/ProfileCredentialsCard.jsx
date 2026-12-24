import { useState } from 'react'
import { Award, ExternalLink, GraduationCap, Medal, Pencil, Plus, Trash2, Trophy } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import {
  CREDENTIAL_KINDS,
  MAX_PROFILE_CREDENTIALS,
  safeExternalHref,
  updateCandidateFields,
} from './profileApi.js'

const KIND_LABELS = Object.fromEntries(CREDENTIAL_KINDS)

function normalizeKind(raw) {
  const upper = String(raw || '').trim().toUpperCase()
  return KIND_LABELS[upper] ? upper : 'CERTIFICATION'
}

function CredentialKindIcon({ kind, size = 16 }) {
  const upper = normalizeKind(kind)
  if (upper === 'AWARD') return <Trophy size={size} aria-hidden="true" />
  if (upper === 'SCHOLARSHIP') return <GraduationCap size={size} aria-hidden="true" />
  if (upper === 'HONOR') return <Medal size={size} aria-hidden="true" />
  return <Award size={size} aria-hidden="true" />
}

function toEditableRows(rawItems) {
  if (!Array.isArray(rawItems)) return []
  return rawItems.slice(0, MAX_PROFILE_CREDENTIALS).map(item => ({
    kind: normalizeKind(item?.kind),
    title: String(item?.title || ''),
    issuer: String(item?.issuer || ''),
    year: String(item?.year || ''),
    url: String(item?.url || ''),
  }))
}

/**
 * Airy minimalist card showcasing candidate Certifications, Scholarships & Awards
 * inside the Overview and Public Profile left column, with full CRUD modal on `/dashboard`.
 */
export default function ProfileCredentialsCard({
  credentials = [],
  editable = false,
  profile = null,
  onSaved,
}) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const safeItems = (Array.isArray(credentials) ? credentials : [])
    .map(item => {
      const title = String(item?.title || '').trim()
      if (!title) return null
      return {
        kind: normalizeKind(item?.kind),
        title,
        issuer: String(item?.issuer || '').trim(),
        year: String(item?.year || '').trim(),
        url: safeExternalHref(item?.url),
      }
    })
    .filter(Boolean)
    .slice(0, MAX_PROFILE_CREDENTIALS)

  if (!editable && safeItems.length === 0) {
    return null
  }

  function openEditor() {
    const initial = toEditableRows(credentials)
    setDraft(initial.length ? initial : [{ kind: 'CERTIFICATION', title: '', issuer: '', year: '', url: '' }])
    setError('')
    setEditing(true)
  }

  function addEntry() {
    if (draft.length >= MAX_PROFILE_CREDENTIALS) return
    setError('')
    setDraft(current => [...current, { kind: 'CERTIFICATION', title: '', issuer: '', year: '', url: '' }])
  }

  function updateRow(index, field, value) {
    setError('')
    setDraft(current => current.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)))
  }

  function removeRow(index) {
    setError('')
    setDraft(current => current.filter((_, idx) => idx !== index))
  }

  async function submitCredentials(event) {
    event.preventDefault()
    if (!profile || busy) return

    const prepared = []
    for (const row of draft) {
      const cleanTitle = row.title.trim()
      const cleanIssuer = row.issuer.trim()
      const cleanYear = row.year.trim()
      const cleanUrl = row.url.trim()
      if (!cleanTitle && !cleanIssuer && !cleanYear && !cleanUrl) continue

      if (!cleanTitle) {
        setError('Enter a title and valid http:// or https:// URL (if provided) for each entry.')
        return
      }
      let validUrl = ''
      if (cleanUrl) {
        const checked = safeExternalHref(cleanUrl)
        if (!checked) {
          setError('Enter a valid http:// or https:// link.')
          return
        }
        validUrl = checked.slice(0, 500)
      }
      prepared.push({
        kind: normalizeKind(row.kind),
        title: cleanTitle.slice(0, 120),
        issuer: cleanIssuer.slice(0, 100),
        year: cleanYear.slice(0, 20),
        url: validUrl,
      })
    }

    if (prepared.length > MAX_PROFILE_CREDENTIALS) {
      setError('Save up to 10 certifications or awards.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const saved = await updateCandidateFields(profile, { credentials: prepared })
      onSaved?.(saved)
      setEditing(false)
    } catch (reason) {
      setError(
        reason.status === 409
          ? 'A newer profile was saved. Copy your changes before closing this editor.'
          : (reason.message || 'Could not save certifications & awards.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="profile-panel profile-panel--credentials"
      aria-labelledby="profile-credentials-heading"
    >
      <div className="profile-section-head profile-credentials-head">
        <span className="profile-section-icon profile-section-icon--amber" aria-hidden="true">
          <Award size={17} />
        </span>
        <h2 id="profile-credentials-heading">{t('Certifications & Awards')}</h2>
        {editable && (
          <button
            type="button"
            className="shared-cv-icon-btn profile-credentials-edit-btn"
            aria-label={t('Manage certifications & awards')}
            title={t('Manage certifications & awards')}
            onClick={openEditor}
          >
            {safeItems.length > 0 ? <Pencil size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          </button>
        )}
      </div>

      {safeItems.length > 0 ? (
        <ul className="profile-credentials-list">
          {safeItems.map((item, idx) => {
            const subLine = [item.issuer, item.year].filter(Boolean).join(' · ')
            return (
              <li key={`${item.title}-${idx}`} className="profile-credential-row">
                <span className="profile-credential-icon" aria-hidden="true">
                  <CredentialKindIcon kind={item.kind} size={15} />
                </span>
                <div className="profile-credential-copy">
                  <div className="profile-credential-title-row">
                    <strong>{item.title}</strong>
                    <span className="profile-credential-kind">{t(KIND_LABELS[item.kind])}</span>
                  </div>
                  {subLine && <p className="profile-credential-meta">{subLine}</p>}
                </div>
                {item.url && (
                  <a
                    className="shared-cv-icon-btn profile-credential-ext"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${item.title} · ${t('Open credential link')}`}
                    title={item.url}
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="profile-credentials-empty">
          <p className="profile-muted">{t('No certifications or awards added yet.')}</p>
          <Button variant="secondary" icon={<Plus size={14} />} onClick={openEditor}>
            {t('Add certification or award')}
          </Button>
        </div>
      )}

      {editing && (
        <Dialog
          title={t('Manage certifications & awards')}
          description={t('Share up to 10 certifications, scholarships, hackathons, or academic awards.')}
          closeLabel={t('Close')}
          busy={busy}
          wide
          onRequestClose={() => { if (!busy) setEditing(false) }}
        >
          <form className="cs-stack profile-links-editor" noValidate onSubmit={submitCredentials}>
            {draft.length === 0 ? (
              <p className="profile-muted">{t('No certifications or awards added yet.')}</p>
            ) : (
              <div className="profile-links-rows">
                {draft.map((row, index) => {
                  const kindId = `profile-cred-kind-${index}`
                  const titleId = `profile-cred-title-${index}`
                  const issuerId = `profile-cred-issuer-${index}`
                  const yearId = `profile-cred-year-${index}`
                  const urlId = `profile-cred-url-${index}`
                  return (
                    <div key={index} className="profile-credentials-edit-card">
                      <div className="profile-credentials-edit-grid">
                        <label className="cs-field" htmlFor={kindId}>
                          <span>{t('Category')}</span>
                          <select
                            id={kindId}
                            value={row.kind}
                            disabled={busy}
                            onChange={e => updateRow(index, 'kind', e.target.value)}
                          >
                            {CREDENTIAL_KINDS.map(([code, label]) => (
                              <option key={code} value={code}>{t(label)}</option>
                            ))}
                          </select>
                        </label>
                        <label className="cs-field" htmlFor={titleId}>
                          <span>{t('Title')}</span>
                          <input
                            id={titleId}
                            type="text"
                            maxLength={120}
                            placeholder={t('e.g. AWS Certified Cloud Practitioner')}
                            value={row.title}
                            disabled={busy}
                            onChange={e => updateRow(index, 'title', e.target.value)}
                          />
                        </label>
                        <label className="cs-field" htmlFor={issuerId}>
                          <span>{t('Issuer / Organization')}</span>
                          <input
                            id={issuerId}
                            type="text"
                            maxLength={100}
                            placeholder={t('e.g. Amazon Web Services')}
                            value={row.issuer}
                            disabled={busy}
                            onChange={e => updateRow(index, 'issuer', e.target.value)}
                          />
                        </label>
                        <label className="cs-field" htmlFor={yearId}>
                          <span>{t('Year')}</span>
                          <input
                            id={yearId}
                            type="text"
                            maxLength={20}
                            placeholder={t('e.g. 2026')}
                            value={row.year}
                            disabled={busy}
                            onChange={e => updateRow(index, 'year', e.target.value)}
                          />
                        </label>
                        <label className="cs-field profile-credentials-edit-url" htmlFor={urlId}>
                          <span>{t('Credential URL (optional, https://)')}</span>
                          <input
                            id={urlId}
                            type="url"
                            maxLength={500}
                            placeholder="https://..."
                            value={row.url}
                            disabled={busy}
                            onChange={e => updateRow(index, 'url', e.target.value)}
                          />
                        </label>
                        <button
                          type="button"
                          className="shared-cv-icon-btn"
                          aria-label={t('Remove entry')}
                          title={t('Remove entry')}
                          disabled={busy}
                          onClick={() => removeRow(index)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {error && <p className="profile-error" role="alert">{t(error)}</p>}

            <div className="profile-links-footer">
              <Button
                type="button"
                variant="secondary"
                icon={<Plus size={14} />}
                disabled={draft.length >= MAX_PROFILE_CREDENTIALS || busy}
                onClick={addEntry}
              >
                {t('Add entry')}
              </Button>
              <div className="cs-actions">
                <Button type="button" variant="quiet" disabled={busy} onClick={() => setEditing(false)}>
                  {t('Cancel')}
                </Button>
                <Button type="submit" variant="primary" busy={busy}>
                  {t('Save credentials')}
                </Button>
              </div>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
