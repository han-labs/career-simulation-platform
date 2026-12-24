import { useState } from 'react'
import {
  BookOpen,
  BriefcaseBusiness,
  Code2,
  ExternalLink,
  GitBranch,
  Globe,
  Link2,
  Palette,
  Pencil,
  Plus,
  Terminal,
  Trash2,
} from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import {
  LINK_PLATFORM_PRESETS,
  MAX_PROFILE_LINKS,
  formatLinkDisplayHost,
  safeExternalHref,
  updateCandidateFields,
} from './profileApi.js'

/** Renders a safe platform glyph using verified built-in Lucide icons. */
export function ProfileLinkIcon({ platform, size = 15 }) {
  const key = String(platform || '').toLowerCase()
  if (key === 'github' || key === 'gitlab') return <GitBranch size={size} aria-hidden="true" />
  if (key === 'linkedin') return <BriefcaseBusiness size={size} aria-hidden="true" />
  if (key === 'figma' || key === 'dribbble' || key === 'behance') return <Palette size={size} aria-hidden="true" />
  if (key === 'leetcode' || key === 'stackoverflow') return <Terminal size={size} aria-hidden="true" />
  if (key === 'kaggle' || key === 'huggingface') return <Code2 size={size} aria-hidden="true" />
  if (key === 'devto' || key === 'medium') return <BookOpen size={size} aria-hidden="true" />
  return <Globe size={size} aria-hidden="true" />
}

function normalizeEditableLinks(rawLinks) {
  if (!Array.isArray(rawLinks)) return []
  return rawLinks.slice(0, MAX_PROFILE_LINKS).map(item => ({
    platform: String(item?.platform || 'other').toLowerCase(),
    label: String(item?.label || ''),
    url: String(item?.url || ''),
  }))
}

/**
 * Displays verified http/https portfolio and IT developer links inside the profile right column.
 * Supports candidate link customization modal when `editable` and `profile` are supplied.
 */
export default function ProfileLinksCard({
  links = [],
  editable = false,
  profile = null,
  onSaved,
}) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const safeLinks = (Array.isArray(links) ? links : [])
    .map(item => {
      const href = safeExternalHref(item?.url)
      if (!href) return null
      return {
        label: String(item?.label || '').trim() || formatLinkDisplayHost(href),
        url: href,
        platform: String(item?.platform || 'other').toLowerCase(),
      }
    })
    .filter(Boolean)
    .slice(0, MAX_PROFILE_LINKS)

  if (!editable && safeLinks.length === 0) {
    return null
  }

  function openEditor() {
    const initial = normalizeEditableLinks(links)
    setDraft(initial.length ? initial : [{ platform: 'github', label: 'GitHub', url: '' }])
    setError('')
    setEditing(true)
  }

  function addPreset(preset) {
    if (draft.length >= MAX_PROFILE_LINKS) return
    setError('')
    setDraft(current => [
      ...current,
      {
        platform: preset.key,
        label: preset.key === 'other' ? '' : preset.label,
        url: '',
      },
    ])
  }

  function updateRow(index, field, value) {
    setError('')
    setDraft(current =>
      current.map((item, idx) => {
        if (idx !== index) return item
        if (field === 'platform') {
          const prevPreset = LINK_PLATFORM_PRESETS.find(p => p.key === item.platform)
          const nextPreset = LINK_PLATFORM_PRESETS.find(p => p.key === value)
          const shouldAutoLabel = !item.label.trim() || item.label === prevPreset?.label
          return {
            ...item,
            platform: value,
            label: shouldAutoLabel && nextPreset && nextPreset.key !== 'other' ? nextPreset.label : item.label,
          }
        }
        return { ...item, [field]: value }
      }),
    )
  }

  function removeRow(index) {
    setError('')
    setDraft(current => current.filter((_, idx) => idx !== index))
  }

  async function submitLinks(event) {
    event.preventDefault()
    if (!profile || busy) return

    const prepared = []
    for (const row of draft) {
      const cleanLabel = row.label.trim()
      const cleanUrl = row.url.trim()
      if (!cleanLabel && !cleanUrl) continue
      const safeHref = safeExternalHref(cleanUrl)
      if (!cleanLabel) {
        setError('Enter a label and valid http:// or https:// URL for each link.')
        return
      }
      if (!safeHref) {
        setError('Enter a valid http:// or https:// link.')
        return
      }
      prepared.push({
        label: cleanLabel.slice(0, 40),
        url: safeHref.slice(0, 500),
        platform: row.platform || 'other',
      })
    }

    if (prepared.length > MAX_PROFILE_LINKS) {
      setError('Save up to 8 profile links.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const saved = await updateCandidateFields(profile, { links: prepared })
      onSaved?.(saved)
      setEditing(false)
    } catch (reason) {
      setError(
        reason.status === 409
          ? 'A newer profile was saved. Copy your changes before closing this editor.'
          : (reason.message || 'Could not save profile links.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="profile-panel profile-panel--links" aria-labelledby="profile-links-heading">
      <div className="profile-section-head profile-links-head">
        <span className="profile-section-icon profile-section-icon--indigo" aria-hidden="true">
          <Link2 size={17} />
        </span>
        <h2 id="profile-links-heading">{t('Links')}</h2>
        {editable && (
          <button
            type="button"
            className="shared-cv-icon-btn profile-links-edit-btn"
            aria-label={t('Manage links')}
            title={t('Manage links')}
            onClick={openEditor}
          >
            {safeLinks.length > 0 ? <Pencil size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          </button>
        )}
      </div>

      {safeLinks.length > 0 ? (
        <ul className="profile-links-list">
          {safeLinks.map((link, idx) => {
            const displayHost = formatLinkDisplayHost(link.url)
            return (
              <li key={`${link.url}-${idx}`} className="profile-link-row">
                <a
                  className="profile-link-anchor"
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={link.url}
                >
                  <span className="profile-link-platform" aria-hidden="true">
                    <ProfileLinkIcon platform={link.platform} />
                  </span>
                  <span className="profile-link-copy">
                    <span className="profile-link-label">{link.label}</span>
                    {displayHost && <span className="profile-link-host">{displayHost}</span>}
                  </span>
                  <ExternalLink size={14} className="profile-link-ext" aria-hidden="true" />
                </a>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="profile-links-empty">
          <p className="profile-muted">
            {t('Add GitHub, LinkedIn, Portfolio, Kaggle, Figma, or LeetCode links so employers can explore your work.')}
          </p>
          <Button variant="secondary" icon={<Plus size={14} />} onClick={openEditor}>
            {t('Add links')}
          </Button>
        </div>
      )}

      {editing && (
        <Dialog
          title={t('Manage links')}
          description={t('Share up to 8 developer or portfolio links using https:// URLs.')}
          closeLabel={t('Close')}
          busy={busy}
          onRequestClose={() => { if (!busy) setEditing(false) }}
        >
          <form className="cs-stack profile-links-editor" noValidate onSubmit={submitLinks}>
            <div className="profile-links-presets">
              <span className="cs-caption">{t('Quick presets')}:</span>
              <div className="profile-links-preset-list">
                {LINK_PLATFORM_PRESETS.slice(0, 10).map(preset => (
                  <button
                    key={preset.key}
                    type="button"
                    className="profile-link-preset-btn"
                    disabled={draft.length >= MAX_PROFILE_LINKS || busy}
                    onClick={() => addPreset(preset)}
                  >
                    + {t(preset.label)}
                  </button>
                ))}
              </div>
            </div>

            {draft.length === 0 ? (
              <p className="profile-muted">{t('No links added yet. Pick a preset or add a custom link below.')}</p>
            ) : (
              <div className="profile-links-rows">
                {draft.map((row, index) => {
                  const preset = LINK_PLATFORM_PRESETS.find(p => p.key === row.platform) || LINK_PLATFORM_PRESETS.at(-1)
                  return (
                    <div key={index} className="profile-links-edit-row">
                      <label className="cs-field">
                        <span>{t('Platform')}</span>
                        <select
                          value={row.platform}
                          disabled={busy}
                          onChange={e => updateRow(index, 'platform', e.target.value)}
                        >
                          {LINK_PLATFORM_PRESETS.map(opt => (
                            <option key={opt.key} value={opt.key}>{t(opt.label)}</option>
                          ))}
                        </select>
                      </label>
                      <label className="cs-field">
                        <span>{t('Link label')}</span>
                        <input
                          type="text"
                          maxLength={40}
                          disabled={busy}
                          placeholder={t('e.g. GitHub Profile')}
                          value={row.label}
                          onChange={e => updateRow(index, 'label', e.target.value)}
                        />
                      </label>
                      <label className="cs-field profile-links-url-field">
                        <span>{t('URL (https://)')}</span>
                        <input
                          type="url"
                          maxLength={500}
                          disabled={busy}
                          placeholder={preset.placeholder}
                          value={row.url}
                          onChange={e => updateRow(index, 'url', e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="shared-cv-icon-btn profile-links-remove-btn"
                        aria-label={`${t('Remove link')} ${index + 1}`}
                        title={t('Remove link')}
                        disabled={busy}
                        onClick={() => removeRow(index)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="profile-links-add-row">
              <Button
                type="button"
                variant="secondary"
                icon={<Plus size={14} />}
                disabled={draft.length >= MAX_PROFILE_LINKS || busy}
                onClick={() => addPreset(LINK_PLATFORM_PRESETS.at(-1))}
              >
                {t('Add link')} ({draft.length}/{MAX_PROFILE_LINKS})
              </Button>
            </div>

            {error && <p role="alert" className="profile-error">{t(error)}</p>}

            <div className="cs-actions profile-actions">
              <Button type="button" variant="quiet" disabled={busy} onClick={() => setEditing(false)}>
                {t('Cancel')}
              </Button>
              <Button type="submit" variant="primary" busy={busy}>
                {t('Save links')}
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  )
}
