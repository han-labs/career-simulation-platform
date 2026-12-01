import { useId, useRef, useState } from 'react'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import Dialog from '../../shared/ui/Dialog.jsx'
import { authorizationUnavailable, deliveryFailed, recruitmentPath } from './recruitmentApi.js'
import './recruitment.css'

const OUTSIDE = 'Some participant information cannot be shared under the current authorization.'
const TEMPLATES = {
  interview: ['Interview invitation', 'We enjoyed reviewing your work and would like to arrange an interview.', 'Reply with a few times that work for you.'],
  followUp: ['Invitation to discuss your work', 'We would like to discuss your approach and share feedback on your work.', 'Let us know if you would like to arrange a conversation.'],
}
const FIELDS = [
  { name: 'title', label: 'Invitation title', maxLength: 160 },
  { name: 'body', label: 'Invitation message', maxLength: 3000 },
  { name: 'nextStep', label: 'Next step after acceptance', maxLength: 1000 },
]

export default function RecruitmentDialog({ query, references, onClose, onChanged }) {
  const { locale, t } = useI18n()
  const [draft, setDraft] = useState({ title: '', body: '', nextStep: '' })
  const [limit, setLimit] = useState('20')
  const [template, setTemplate] = useState('')
  const [preview, setPreview] = useState(null)
  const [phase, setPhase] = useState('compose')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState({})
  const pending = useRef(false)
  const title = useRef(null)
  const fieldPrefix = useId()
  const number = new Intl.NumberFormat(locale)
  async function submit(event) {
    event.preventDefault()
    if (pending.current || phase === 'result') return
    pending.current = true
    setBusy(true)
    setError('')
    setFields({})
    try {
      if (phase === 'compose') {
        const selection = references ? { references } : { limit: Number(limit) }
        const frozen = preview ?? await command(recruitmentPath + '/previews' + (query ? '?' + query : ''), selection)
        setPreview(frozen)
        setPhase('review')
      } else {
        const outcome = await command(recruitmentPath + '/previews/' + preview.previewId + '/send', draft)
        setResult(outcome)
        setPhase('result')
        onChanged()
      }
    } catch (failure) {
      setError(failure.message)
      const violations = failure.payload?.fieldErrors ?? []
      if (violations.length) setFields(Object.fromEntries(violations.map(v => [v.field, v.message])))
      if (violations.length || failure.message === OUTSIDE || failure.status === 409 || failure.status === 404) {
        if (failure.status === 409 || failure.status === 404) setPreview(null)
        setPhase('compose')
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  const compose = phase === 'compose'
  const review = phase === 'review'
  const fieldsForm = FIELDS.map(({ name, label, maxLength }) => {
    const id = fieldPrefix + '-' + name
    const props = {
      id, name, maxLength, required: true, value: draft[name],
      'aria-invalid': !!fields[name],
      'aria-describedby': fields[name] ? id + '-error' : undefined,
      onChange: event => {
        setDraft(old => ({ ...old, [name]: event.target.value }))
        setFields(old => ({ ...old, [name]: undefined }))
      },
    }
    return <div className="cs-field" key={name}>
      <label htmlFor={id}>{t(label)}</label>
      {name === 'title' ? <input ref={title} {...props} /> : <textarea rows={name === 'body' ? 4 : 2} {...props} />}
      {fields[name] && <span id={id + '-error'} className="cs-field-error">{t(fields[name])}</span>}
    </div>
  })
  return <Dialog title={t('Recruitment invitation')} closeLabel={t('Close')} busy={busy}
    initialFocusRef={title} onRequestClose={onClose} wide>
    {error && <p role="alert">{t(error)}</p>}
    {phase === 'result' ? <div className="cs-stack">
      <p role="status">{t('Delivered invitations')} <strong>{number.format(result.invitations.filter(item => item.deliveryStatus === 'DELIVERED').length)}</strong>
        {' · '}{t('Skipped after confirmation')} <strong>{number.format(result.skipped)}</strong></p>
      {result.skipped > 0 && <p>{t(authorizationUnavailable)}</p>}
      {result.deliveryFailed && <p role="alert">{t(deliveryFailed)} {t('Retry from the candidate details.')}</p>}
      <div className="cs-actions"><Button onClick={onClose}>{t('Close')}</Button></div>
    </div> : <form className="cs-stack recruitment-form" onSubmit={submit}>
      <fieldset disabled={busy} className="cs-stack">
        {compose && <>
          {references ? <p>{t('Selected completion references')} <strong>{references.join(', ')}</strong></p>
            : <label className="cs-field">{t('Maximum recipients in current filters')}
              <input type="number" min="1" max="20" required value={limit} disabled={Boolean(preview)} onChange={e => setLimit(e.target.value)} />
            </label>}
          <p className="cs-caption">{t('Delivery channel: JobVibe inbox.')}</p>
          <div className="cs-actions">
            <label className="cs-field">{t('Invite template')}<select value={template} onChange={event => setTemplate(event.target.value)}>
              <option value="">—</option>
              <option value="interview">{t('Interview')}</option>
              <option value="followUp">{t('Follow up')}</option>
            </select></label>
            <Button disabled={!template} onClick={() => {
              const [title, body, nextStep] = TEMPLATES[template].map(t)
              setDraft({ title, body, nextStep })
              setFields({})
            }}>{t('Apply template')}</Button>
          </div>
          {fieldsForm}
        </>}
        {review && <>
          <p>{t('Recipients')} <strong>{number.format(preview.recipients.length)}</strong>
            {' · '}{t('Skipped or outside this batch')} <strong>{number.format(preview.skipped)}</strong></p>
          <ul className="recruitment-scope">{preview.recipients.map(item => <li key={item.reference}>
            {item.programTitle} · {t('Version')} {item.versionNumber} · {t('Reference')} {item.reference}
          </li>)}</ul>
          <p className="cs-caption">{t('JobVibe checks permission again before delivery. No replacement recipients are added.')}</p>
          <dl className="recruitment-review">{FIELDS.map(field => <div key={field.name}>
            <dt>{t(field.label)}</dt><dd>{draft[field.name]}</dd>
          </div>)}</dl>
        </>}
        <div className="cs-actions">
          <Button variant="primary" type="submit" busy={busy}>
            {compose ? t('Review recipients') : t('Send invitations') + ' (' + number.format(preview.recipients.length) + ')'}
          </Button>
          {review && <Button onClick={() => setPhase('compose')}>{t('Edit invitation')}</Button>}
          <Button onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </fieldset>
    </form>}
  </Dialog>
}
