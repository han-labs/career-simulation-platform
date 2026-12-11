import { useEffect, useRef, useState } from 'react'
import { Bold, CheckCircle2, FileUp, List, Plus, Star, Trash2 } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Dialog from '../../shared/ui/Dialog.jsx'
import Button from '../../shared/ui/Button.jsx'
import { applyTextFormatting, parseUploadedTemplateFile } from './recruitmentApi.js'

const PLACEHOLDERS = ['{{candidateName}}', '{{jobTitle}}', '{{companyName}}', '{{feedback}}']

export default function EmailTemplatesDialog({ initialKind = 'INVITE', onClose, onSaved }) {
  const { t } = useI18n()
  const fileRef = useRef(null)
  const bodyRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [templates, setTemplates] = useState([])
  const [filterKind, setFilterKind] = useState('ALL')
  const [editingId, setEditingId] = useState(null)

  const [templateType, setTemplateType] = useState(initialKind)
  const [name, setName] = useState('')
  const [subjectTemplate, setSubjectTemplate] = useState('')
  const [bodyTemplate, setBodyTemplate] = useState('')
  const [defaultTemplate, setDefaultTemplate] = useState(false)

  async function loadTemplates(signal) {
    const rows = await apiRequest('/v2/enterprise/email-templates', signal ? { signal } : undefined)
    return Array.isArray(rows) ? rows : []
  }

  useEffect(() => {
    const controller = new AbortController()
    loadTemplates(controller.signal)
      .then(list => {
        if (controller.signal.aborted) return
        setTemplates(list)
        if (list.length > 0) {
          const preferred = list.find(item => item.templateType === initialKind) || list[0]
          selectForEdit(preferred)
        }
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message || t('Could not load email templates.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [initialKind, t])

  function selectForEdit(tpl) {
    setEditingId(tpl.id)
    setTemplateType(tpl.templateType || 'INVITE')
    setName(tpl.name || '')
    setSubjectTemplate(tpl.subjectTemplate || '')
    setBodyTemplate(tpl.bodyTemplate || '')
    setDefaultTemplate(Boolean(tpl.defaultTemplate))
    setNotice('')
    setError('')
  }

  function startNew() {
    setEditingId(null)
    setTemplateType(filterKind === 'REJECT' ? 'REJECT' : 'INVITE')
    setName('')
    setSubjectTemplate('')
    setBodyTemplate('')
    setDefaultTemplate(false)
    setNotice('')
    setError('')
  }

  function insertPlaceholder(token) {
    const el = bodyRef.current
    const current = bodyTemplate || ''
    const start = el ? el.selectionStart : current.length
    const end = el ? el.selectionEnd : current.length
    const next = current.slice(0, start) + token + current.slice(end)
    setBodyTemplate(next)
    window.requestAnimationFrame(() => {
      if (!bodyRef.current) return
      bodyRef.current.focus()
      const pos = start + token.length
      bodyRef.current.setSelectionRange(pos, pos)
    })
  }

  async function handleFileUpload(file) {
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseUploadedTemplateFile(file.name, text)
      if (!name.trim() && parsed.name) setName(parsed.name)
      if (parsed.subject) setSubjectTemplate(parsed.subject)
      setBodyTemplate(parsed.body)
      setNotice(t('Loaded content from uploaded template file.'))
    } catch {
      setError(t('Could not read the uploaded template file.'))
    }
  }

  async function handleSave(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        templateType,
        name: name.trim(),
        subjectTemplate: subjectTemplate.trim(),
        bodyTemplate: bodyTemplate.trim(),
        defaultTemplate,
      }
      const saved = editingId
        ? await command(`/v2/enterprise/email-templates/${encodeURIComponent(editingId)}`, payload, undefined, 'PUT')
        : await command('/v2/enterprise/email-templates', payload)
      const list = await loadTemplates()
      setTemplates(list)
      if (saved?.id) setEditingId(saved.id)
      setNotice(t('Email template saved.'))
      onSaved?.(list)
    } catch (failure) {
      setError(failure.message || t('Could not save email template.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSetDefault(item) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        templateType: item.templateType || 'INVITE',
        name: item.name || '',
        subjectTemplate: item.subjectTemplate || '',
        bodyTemplate: item.bodyTemplate || '',
        defaultTemplate: true,
      }
      await command(`/v2/enterprise/email-templates/${encodeURIComponent(item.id)}`, payload, undefined, 'PUT')
      const list = await loadTemplates()
      setTemplates(list)
      if (editingId === item.id) setDefaultTemplate(true)
      setNotice(t('Default email template updated.'))
      onSaved?.(list)
    } catch (failure) {
      setError(failure.message || t('Could not set default email template.'))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/v2/enterprise/email-templates/${encodeURIComponent(id)}`, { method: 'DELETE' })
      const list = await loadTemplates()
      setTemplates(list)
      if (editingId === id) {
        if (list.length > 0) selectForEdit(list[0])
        else startNew()
      }
      setNotice(t('Template deleted.'))
      onSaved?.(list)
    } catch (failure) {
      setError(failure.message || t('Could not delete template.'))
    } finally {
      setBusy(false)
    }
  }

  const visible = templates.filter(item => filterKind === 'ALL' || item.templateType === filterKind)

  return (
    <Dialog
      className="enterprise-modal enterprise-modal--lg"
      title={t('Email Templates')}
      description={t('Create reusable Invite and Rejection templates or upload .txt / .html files.')}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      {loading ? (
        <p role="status">{t('Loading email templates…')}</p>
      ) : (
        <div className="enterprise-tpl-layout">
          <div className="enterprise-tpl-sidebar">
            <div className="enterprise-tpl-filters">
              <select
                aria-label={t('Filter template kind')}
                value={filterKind}
                onChange={e => setFilterKind(e.target.value)}
              >
                <option value="ALL">{t('All templates')}</option>
                <option value="INVITE">{t('Invite templates')}</option>
                <option value="REJECT">{t('Reject templates')}</option>
              </select>
              <Button type="button" icon={<Plus size={14} />} onClick={startNew}>
                {t('New template')}
              </Button>
            </div>
            <div className="enterprise-tpl-list">
              {visible.length === 0 ? (
                <p className="cs-caption">{t('No email templates found.')}</p>
              ) : (
                visible.map(item => (
                  <div
                    key={item.id}
                    className={`enterprise-tpl-item${editingId === item.id ? ' is-selected' : ''}`}
                  >
                    <button type="button" className="enterprise-tpl-select" onClick={() => selectForEdit(item)}>
                      <span className={`enterprise-tpl-badge enterprise-tpl-badge--${String(item.templateType || '').toLowerCase()}`}>
                        {t(item.templateType === 'INVITE' ? 'Invite' : 'Reject')}
                      </span>
                      <strong>{item.name}</strong>
                      {item.defaultTemplate && (
                        <small className="enterprise-tpl-default-badge">
                          <Star size={11} aria-hidden="true" />
                          <span>{t('Default')}</span>
                        </small>
                      )}
                    </button>
                    <div className="enterprise-tpl-item-actions">
                      {!item.defaultTemplate && (
                        <button
                          type="button"
                          className="enterprise-tpl-default-btn"
                          aria-label={`${t('Set as default')} ${item.name}`}
                          disabled={busy}
                          onClick={() => handleSetDefault(item)}
                        >
                          {t('Set as default')}
                        </button>
                      )}
                      <button
                        type="button"
                        className="enterprise-icon-btn"
                        aria-label={`${t('Delete template')} ${item.name}`}
                        disabled={busy}
                        onClick={() => handleDelete(item.id)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <form className="enterprise-modal-form" onSubmit={handleSave}>
            {error && <p role="alert" className="enterprise-form-alert">{error}</p>}
            {notice && (
              <p role="status" className="enterprise-form-success">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{notice}</span>
              </p>
            )}

            <div className="enterprise-modal-grid2">
              <label className="cs-field">
                <span>{t('Template name')}</span>
                <input required maxLength={120} value={name} onChange={e => setName(e.target.value)} />
              </label>
              <label className="cs-field">
                <span>{t('Template type')}</span>
                <select value={templateType} onChange={e => setTemplateType(e.target.value)}>
                  <option value="INVITE">{t('Interview invitation')}</option>
                  <option value="REJECT">{t('Polite rejection')}</option>
                </select>
              </label>
            </div>

            <label className="cs-field">
              <span>{t('Email subject')}</span>
              <input required maxLength={300} value={subjectTemplate} onChange={e => setSubjectTemplate(e.target.value)} />
            </label>

            <div className="enterprise-tpl-tools">
              <div className="enterprise-tpl-chips">
                <button
                  type="button"
                  className="enterprise-tpl-fmt-btn"
                  aria-label={t('Bold')}
                  title={t('Bold')}
                  onClick={() => applyTextFormatting(bodyRef.current, bodyTemplate, setBodyTemplate, 'bold')}
                >
                  <Bold size={13} aria-hidden="true" />
                  <span>{t('Bold')}</span>
                </button>
                <button
                  type="button"
                  className="enterprise-tpl-fmt-btn"
                  aria-label={t('Bullets')}
                  title={t('Bullets')}
                  onClick={() => applyTextFormatting(bodyRef.current, bodyTemplate, setBodyTemplate, 'bullets')}
                >
                  <List size={13} aria-hidden="true" />
                  <span>{t('Bullets')}</span>
                </button>
                {PLACEHOLDERS.map(token => (
                  <button key={token} type="button" className="enterprise-tpl-chip" onClick={() => insertPlaceholder(token)}>
                    {token}
                  </button>
                ))}
              </div>
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt,.html,.htm"
                  style={{ display: 'none' }}
                  onChange={e => handleFileUpload(e.target.files?.[0])}
                />
                <Button type="button" icon={<FileUp size={14} />} onClick={() => fileRef.current?.click()}>
                  {t('Upload .txt / .html')}
                </Button>
              </div>
            </div>

            <label className="cs-field">
              <span>{t('Email body')}</span>
              <textarea
                ref={bodyRef}
                required
                rows={8}
                value={bodyTemplate}
                onChange={e => setBodyTemplate(e.target.value)}
              />
            </label>

            <label className="enterprise-check-inline">
              <input type="checkbox" checked={defaultTemplate} onChange={e => setDefaultTemplate(e.target.checked)} />
              <span>{t('Use as default template for this type')}</span>
            </label>

            <div className="enterprise-modal-actions">
              <Button type="button" onClick={onClose}>{t('Close')}</Button>
              <Button type="submit" variant="primary" busy={busy}>
                {t(editingId ? 'Save template' : 'Create template')}
              </Button>
            </div>
          </form>
        </div>
      )}
    </Dialog>
  )
}
