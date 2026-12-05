import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BarChart3, Building2, Plus } from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command, draftKey, readDraft, writeDraft } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import JsonField from '../../shared/ui/JsonField.jsx'
import Button from '../../shared/ui/Button.jsx'
import ProfileStatus from '../profiles/ProfileStatus.jsx'
import ScenarioTaskEditor from './ScenarioTaskEditor.jsx'
import '../profiles/profiles.css'
import './enterpriseAnalytics.css'

const blankMetadata = { title: '', targetRole: '', careerTrack: '', summary: '', introduction: '', learningObjectives: '', difficulty: 'INTRODUCTORY', estimatedMinutes: 30, translations: {}, provenance: {} }
const textDefinition = () => ({ id: null, position: 1, name: 'Response', format: 'TEXT', required: true, validationConfig: { schemaVersion: 1, minLength: 1, maxLength: 10000 } })
const blankTask = position => ({ id: null, position, title: '', workplaceContext: '', instructions: '', required: true, taskType: 'PRACTICAL', rubric: null, translations: {}, definitions: [textDefinition()], resources: [], skillIds: [], modelAnswer: null })

export default function EnterpriseWorkspace() {
  const researchLabel = useId()
  const { t } = useI18n()
  const [me, setMe] = useState(null), [membership, setMembership] = useState(null), [versions, setVersions] = useState([]), [stats, setStats] = useState([])
  const [skills, setSkills] = useState([])
  const [version, setVersion] = useState(null), [draft, setDraft] = useState({ metadata: blankMetadata, tasks: [] }), [slug, setSlug] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [preview, setPreview] = useState(false), [dirty, setDirty] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [summaryError, setSummaryError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const read = path => apiRequest(path, { signal: controller.signal })
    Promise.all(['/v2/me', '/v2/enterprises/me', '/v2/enterprise/scenario-versions', '/v2/career-skills'].map(read))
      .then(async ([user, member, list, vocabulary]) => {
        if (controller.signal.aborted) return
        setMe(user); setMembership(member); setVersions(list)
        setSkills(vocabulary.filter(skill => skill.status === 'ACTIVE'))
        setDraft(readDraft(draftKey(user.id, 'enterprise-scenario', 'new')) || { metadata: blankMetadata, tasks: [] })
        setSlug(readDraft(draftKey(user.id, 'enterprise-slug', 'new')) || '')
        try {
          const summary = await read(`/v2/enterprises/${member.enterpriseId}/participation-summary`)
          if (!controller.signal.aborted) setStats(summary)
        } catch {
          if (!controller.signal.aborted) setSummaryError(true)
        }
      }).catch(failure => { if (!controller.signal.aborted) setError(failure.message) })
    return () => controller.abort()
  }, [])
  const key = me && draftKey(me.id, 'enterprise-scenario', version?.id ?? 'new')
  function edit(next) { setDraft(next); setDirty(true); setPreview(false); if (key) writeDraft(key, next) }
  function select(v) {
    const local = v.status === 'DRAFT' && readDraft(draftKey(me.id, 'enterprise-scenario', v.id))
    setVersion(v); setDraft(local || { metadata: v.metadata, tasks: v.tasks }); setDirty(Boolean(local)); setPreview(false); setError('')
  }
  function openEditor(id) {
    if (id) select(versions.find(v => v.id === id))
    else if (version) {
      setVersion(null)
      setDraft(readDraft(draftKey(me.id, 'enterprise-scenario', 'new')) || { metadata: blankMetadata, tasks: [] })
      setPreview(false)
      setDirty(true)
    }
    setEditorOpen(true)
  }
  async function action(kind) {
    setBusy(true); setError('')
    try {
      let v
      if (kind === 'clone') v = await command(`/v2/enterprise/scenarios/${version.scenarioId}/versions`, { sourceVersionId: version.id })
      else if (kind === 'publish') v = await command(`/v2/enterprise/scenario-versions/${version.id}/publish`, {}, version.revision)
      else if (!version) v = await command('/v2/enterprise/scenarios', { slug, draft })
      else v = await command(`/v2/enterprise/scenario-versions/${version.id}`, draft, version.revision, 'PUT')
      setVersion(v); setDraft({ metadata: v.metadata, tasks: v.tasks }); setDirty(false); setPreview(kind === 'publish'); writeDraft(draftKey(me.id, 'enterprise-scenario', v.id), null)
      setVersions(await apiRequest('/v2/enterprise/scenario-versions'))
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const field = (name, label, multiline = false) => <label key={name}>{t(label)}{multiline ? <textarea required value={draft.metadata[name]} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, [name]: e.target.value } })} /> : <input required value={draft.metadata[name]} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, [name]: e.target.value } })} />}</label>
  function taskField(index, values) { edit({ ...draft, tasks: draft.tasks.map((task, i) => i === index ? { ...task, ...values } : task) }) }
  return <section className="cs-ui feature-page section-shell profile-page enterprise-workspace browse-page">
    <header className="workspace-heading browse-heading">
      <div>
        <h1>{t('Enterprise workspace')}</h1>
        <p>{t('Publish job experiences and follow candidates from enrollment to shared work.')}</p>
      </div>
      {membership && <Button variant="primary" icon={<Plus size={18} />} disabled={busy} onClick={() => openEditor('')}>{t('New scenario draft')}</Button>}
    </header>
    {error && <p role="alert" className="profile-panel profile-error">{t(error)}</p>}
    {!membership && !error && <p role="status" className="profile-panel">{t('Loading enterprise workspace…')}</p>}
    {membership && <>
      {membership.membershipStatus === 'ACTIVE' && <section className="workspace-shortcuts" aria-label={t('Enterprise tools')}>
        <Link className="profile-panel workspace-shortcut" to="/enterprise/analytics" aria-label={t('View analytics')}>
          <span className="profile-symbol"><BarChart3 aria-hidden="true" /></span>
          <span><strong>{t('View analytics')}</strong><small>{t('Review participation and shared candidate evidence for each position.')}</small></span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className="profile-panel workspace-shortcut" to="/enterprise/profile" aria-label={t('Company profile')}>
          <span className="profile-symbol"><Building2 aria-hidden="true" /></span>
          <span><strong>{t('Company profile')}</strong><small>{membership.name}</small></span>
          <ArrowUpRight size={18} aria-hidden="true" />
        </Link>
      </section>}
      <section className="profile-panel workspace-status" aria-label={t('Company status')}>
        <div><strong>{t('Company verification')}</strong><ProfileStatus value={membership.verificationStatus} /></div>
        <div><strong>{t('Publishing permission')}</strong><ProfileStatus value={membership.publishingStatus} /></div>
      </section>
      <section className="profile-panel workspace-scenarios">
        <div className="profile-panel-heading"><h2>{t('Job experiences and drafts')}</h2></div>
        {versions.length > 0 ? <ul className="activity-list">
          {versions.map(v => <li key={v.id} className="activity-item-heading">
            <div><strong>{v.metadata.title}</strong> <span className="profile-muted">V{v.versionNumber}</span> <ProfileStatus value={v.status} />
              <p className="profile-muted">{[v.metadata.targetRole, v.metadata.careerTrack].filter(Boolean).join(' · ')}</p></div>
            <div className="profile-actions">
              {membership.membershipStatus === 'ACTIVE' && v.status === 'PUBLISHED' && <Link className="cs-button cs-button--secondary" to={'/enterprise/analytics/' + v.scenarioId}>{t('View participants')}</Link>}
              <Button disabled={busy} onClick={() => openEditor(v.id)}>{t('Open version')}</Button>
            </div>
          </li>)}</ul> : <p className="profile-empty">{t('No scenario versions yet.')}</p>}
      </section>
      {editorOpen && <section className="profile-panel enterprise-editor">
      <div className="profile-panel-heading"><div><h2>{t('Scenario draft')}</h2>
        {version && <p>{version.metadata.title} · V{version.versionNumber}</p>}</div>
        <Button disabled={busy} onClick={() => setEditorOpen(false)}>{t('Close editor')}</Button></div>
      <div className="profile-actions">
        <Button disabled={busy || !version} onClick={() => action('clone')}>{t('Clone as new draft')}</Button>
        <Button disabled={busy || dirty || !version} onClick={() => setPreview(v => !v)}>{t('Preview saved version')}</Button>
        <Button disabled={busy || dirty || !preview || version?.status !== 'DRAFT' || !membership.publishingPermission} onClick={() => action('publish')}>{t('Publish reviewed version')}</Button>
      </div>
      <form className="profile-form" onSubmit={e => { e.preventDefault(); action('save') }}><fieldset disabled={busy || version?.status === 'PUBLISHED'} aria-label={t('Scenario draft')}>
        <div className="profile-form-grid">
        {!version && <label>{t('Slug')}<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={120} value={slug} onChange={e => { setSlug(e.target.value); writeDraft(draftKey(me.id, 'enterprise-slug', 'new'), e.target.value) }} /></label>}
        {field('title', 'Title')}{field('targetRole', 'Target role')}{field('careerTrack', 'Career track')}
        <label>{t('Difficulty')}<select value={draft.metadata.difficulty} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, difficulty: e.target.value } })}>{['INTRODUCTORY', 'INTERMEDIATE', 'ADVANCED'].map(v => <option key={v}>{v}</option>)}</select></label>
        <label>{t('Estimated minutes')}<input required type="number" min="1" max="4800" value={draft.metadata.estimatedMinutes} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, estimatedMinutes: Number(e.target.value) } })} /></label>
        <label><span id={researchLabel}>{t('Assessment mode')}</span><select aria-labelledby={researchLabel}
          aria-describedby={researchLabel + '-hint'} value={draft.metadata.researchAllowed === false ? 'restricted' : 'allowed'}
          onChange={event => edit({ ...draft, metadata: { ...draft.metadata, researchAllowed: event.target.value === 'allowed' } })}>
          <option value="allowed">{t('Open-book')}</option>
          <option value="restricted">{t('Closed-book')}</option>
        </select><small id={researchLabel + '-hint'}>{t('Open-book allows external references. Closed-book pauses on tab changes or fullscreen exit and keeps provided attachments available. The Career Agent is hidden in both modes.')}</small></label>
        </div>
        {field('summary', 'Summary', true)}{field('introduction', 'Introduction', true)}{field('learningObjectives', 'Learning objectives', true)}
        <details className="profile-details"><summary>{t('Translations and publication rights')}</summary><div className="profile-form">
        <JsonField label={t('Translations (EN/VI)')} value={draft.metadata.translations} onChange={translations => edit({ ...draft, metadata: { ...draft.metadata, translations } })} />
        <label>{t('Content origin')}<select value={draft.metadata.provenance.origin ?? 'ORIGINAL'} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, provenance: { ...draft.metadata.provenance, origin: e.target.value } } })}><option value="ORIGINAL">{t('Original content')}</option><option value="LICENSED">{t('Licensed content')}</option></select></label>
        <label>{t('License or authorship statement')}<input value={draft.metadata.provenance.license ?? ''} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, provenance: { ...draft.metadata.provenance, license: e.target.value } } })} /></label>
        {draft.metadata.provenance.origin === 'LICENSED' && <label>{t('Source URL')}<input type="url" value={draft.metadata.provenance.sourceUrl ?? ''} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, provenance: { ...draft.metadata.provenance, sourceUrl: e.target.value } } })} /></label>}
        <label><input type="checkbox" checked={draft.metadata.provenance.reviewedByUserId === me.id} onChange={e => edit({ ...draft, metadata: { ...draft.metadata, provenance: { ...draft.metadata.provenance, schemaVersion: 1, origin: draft.metadata.provenance.origin ?? 'ORIGINAL', reviewedByUserId: e.target.checked ? me.id : null, reviewedAt: e.target.checked ? new Date().toISOString() : null } } })} />{t('I have reviewed the content, answers and publication rights.')}</label>
        </div></details>
        {draft.tasks.map((task, i) => <ScenarioTaskEditor key={task.id ?? i} task={task} index={i} skills={skills} onChange={values => taskField(i, values)} onRemove={() => edit({ ...draft, tasks: draft.tasks.filter((_, index) => index !== i).map((tk, index) => ({ ...tk, position: index + 1 })) })} onUpload={async (resource, file) => { if (!file) return; setBusy(true); try { const body = new FormData(); body.set('file', file); const asset = await apiRequest('/v2/files', { method: 'POST', body }); taskField(i, { resources: task.resources.map((r, n) => n === resource ? { ...r, fileAssetId: asset.id, externalUrl: null } : r) }) } catch (e) { setError(e.message) } finally { setBusy(false) } }} />)}
        <div className="profile-actions"><Button onClick={() => edit({ ...draft, tasks: [...draft.tasks, blankTask(draft.tasks.length + 1)] })}>{t('Add task')}</Button>
          <Button type="submit" variant="primary" busy={busy}>{t('Save draft')}</Button></div>
      </fieldset></form>
      {preview && <article><h2>{draft.metadata.title}</h2><p>{draft.metadata.introduction}</p>{draft.tasks.map(task => <section key={task.id}><h3>{task.position}. {task.title}</h3><p>{task.workplaceContext}</p><p>{task.instructions}</p><ul>{task.definitions.map(d => <li key={d.id}>{d.name} · {d.format}</li>)}</ul><p>{task.modelAnswer?.content}</p></section>)}</article>}
      </section>}
      <section className="profile-panel"><h2>{t('Aggregate participation')}</h2><p className="profile-muted">{t('Only aggregate counts are shown; private student evidence requires separate consent.')}</p>
        {summaryError ? <p role="status" className="profile-empty">{t('Analytics could not be loaded. Please refresh the page or try again later.')}</p> : stats.length ? <ul className="activity-list">{stats.map(s => <li key={s.scenarioVersionId}>
          <strong>{s.title} · V{s.versionNumber}</strong><p>{s.enrollments} {t('Enrollments')} · {s.participants} {t('Participants')} · {s.completions} {t('Completions')}</p>
        </li>)}</ul> : <p className="profile-empty">{t('No participation data yet.')}</p>}</section>
    </>}
  </section>
}
