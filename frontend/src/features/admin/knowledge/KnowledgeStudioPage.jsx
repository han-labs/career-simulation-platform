import { ArrowLeft, ArrowUpRight, BookOpen, FileText, Pencil, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../../shared/ui/FormField.jsx'
import Tabs from '../../../shared/ui/Tabs.jsx'
import KnowledgeStatus from './KnowledgeStatus.jsx'
import './knowledgeStudio.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { draftKey, readDraft, writeDraft } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import KnowledgeBaseDialog from './KnowledgeBaseDialog.jsx'
import KnowledgeBaseBatchTest from './KnowledgeBaseBatchTest.jsx'
import KnowledgeBaseTestPanel from './KnowledgeBaseTestPanel.jsx'
import KnowledgeDocumentInspector from './KnowledgeDocumentInspector.jsx'
import { kbPath, platformCommand, uploadSource } from '../agentPlatform/platformApi.js'
import { groupDocuments, selectSource, sourceFileError, SOURCE_ACCEPT, SOURCE_RIGHTS, sourceRightsChoice, uploadInput, validUpload } from './knowledgeDocuments.js'
import useKnowledgeData from './useKnowledgeData.js'

export default function KnowledgeStudioPage() {
  const { t } = useI18n(), [search, setSearch] = useSearchParams()
  const [me, setMe] = useState(null), [bases, setBases] = useState([]), [options, setOptions] = useState(null)
  const [error, setError] = useState(''), [loading, setLoading] = useState(true), [refreshing, setRefreshing] = useState(false), [creating, setCreating] = useState(false), [created, setCreated] = useState(null)
  const alive = useRef(true), request = useRef(0), loadingRequest = useRef(null)
  const load = useCallback(async () => {
    if (loadingRequest.current) return loadingRequest.current
    const pending = (async () => {
    const token = ++request.current
    setRefreshing(true)
    try {
      const [user, list, choices] = await Promise.all([apiRequest('/v2/me'), apiRequest('/v2/admin/knowledge-bases'), apiRequest('/v2/admin/agent-platform/options')])
      if (alive.current && token === request.current) { setMe(user); setBases(list); setOptions(choices); setError('') }
    } catch (e) { if (alive.current && token === request.current) setError(e.message) }
    finally { if (alive.current && token === request.current) { setLoading(false); setRefreshing(false) } }
    })()
    loadingRequest.current = pending
    try { await pending } finally { if (loadingRequest.current === pending) loadingRequest.current = null }
  }, [])
  useEffect(() => { let active = true; alive.current = true; Promise.resolve().then(() => { if (active) load() }); return () => { active = false; alive.current = false } }, [load])
  const selected = search.get('kb')
  const requestedTab = search.get('tab')
  const tab = ['test', 'batch'].includes(requestedTab) ? requestedTab : 'documents'
  const [collectionEdit, setCollectionEdit] = useState(null)
  const [showArchived, setShowArchived] = useState(false)
  const [archived, setArchived] = useState(false)
  const visibleBases = showArchived ? bases : bases.filter(base => base.status !== 'ARCHIVED')
  function setTab(value) {
    if (value === tab) return
    const next = new URLSearchParams(search)
    if (value === 'documents') next.delete('tab')
    else next.set('tab', value)
    setSearch(next)
  }
  function updateCard(saved) {
    if (saved) setBases(rows => rows.map(base => base.id === saved.id ? { ...base, ...saved } : base))
  }
  return <section className="cs-ui knowledge-studio">
    <div className="kb-main">
    {!selected ? <header className="cs-page-header kb-header">
      <div><h1>{t('Knowledge bases')}</h1><p>{t('Manage and test reviewed sources.')}</p></div>
      <div className="cs-actions">
        {bases.some(base => base.status === 'ARCHIVED') && <Button variant="quiet" aria-pressed={showArchived} onClick={() => setShowArchived(value => !value)}>{t('Show archived')}</Button>}
        <Button variant="primary" className="kb-refresh-icon-btn" onClick={load} aria-label={t('Refresh knowledge bases')} title={t('Refresh knowledge bases')} busy={refreshing} icon={<RefreshCw size={17} />} />
        <Button variant="primary" disabled={me?.role !== 'ADMIN'} onClick={() => setCreating(true)} icon={<Plus size={17} />}>{t('Create knowledge base')}</Button>
      </div>
    </header> : <Link className="cs-button cs-button--quiet kb-back" to="/admin/knowledge"><ArrowLeft size={18} aria-hidden="true" />{t('Back to knowledge bases')}</Link>}
    {error && <FeedbackPanel kind="error" action={<Button onClick={load} aria-label={t('Refresh knowledge bases')}>{t('Reload')}</Button>}>{t(error)}</FeedbackPanel>}
    {loading && <FeedbackPanel kind="loading">{t('Loading knowledge base...')}</FeedbackPanel>}
    {created && created === selected && <FeedbackPanel kind="success">{t('Knowledge base created.')}</FeedbackPanel>}
    {!selected && archived && <FeedbackPanel kind="success">{t('Knowledge base archived.')}</FeedbackPanel>}
    {selected ? me && options && <KnowledgeWorkspace key={me.id + ':' + selected} owner={me.id} id={selected} options={options} tab={tab} onTabChange={setTab} onChanged={updateCard} onArchived={saved => {
      updateCard(saved); setShowArchived(false); setArchived(true); setSearch({}, { replace: true })
    }} /> : <div className="kb-collection studio-collection">
      {!loading && !error && !visibleBases.length && <FeedbackPanel kind="empty">{t(bases.length ? 'All knowledge bases are archived.' : 'No knowledge bases yet. Create an empty knowledge base to begin.')}</FeedbackPanel>}
      {visibleBases.map(base => {
        const path = '?kb=' + encodeURIComponent(base.id)
        const openLabel = t('Open') + ': ' + base.name
        const editLabel = t('Edit knowledge base') + ': ' + base.name
        return <article className="cs-surface kb-collection-row" key={base.id}>
          <Link className="kb-collection-name" aria-label={t('Open knowledge base') + ': ' + base.name} to={path}>
            <span className="kb-document-icon" aria-hidden="true"><BookOpen size={19} /></span>
            <div><h2 className="kb-item-title">{base.name}</h2><p className="cs-caption">{Number.isInteger(base.documentCount) && Number.isInteger(base.publishedChunkCount) ? `${base.documentCount} ${t(base.documentCount === 1 ? 'document' : 'documents')} · ${base.publishedChunkCount} ${t(base.publishedChunkCount === 1 ? 'chunk' : 'chunks')}` : t('Counts unavailable')}</p></div>
          </Link>
          <div className="kb-collection-bottom studio-card-footer"><KnowledgeStatus value={base.status} /><div className="cs-actions kb-collection-actions">
            <Link className="cs-button cs-button--quiet kb-icon-action" to={path} aria-label={openLabel} title={openLabel}><ArrowUpRight size={18} aria-hidden="true" /></Link>
            <Button variant="quiet" className="kb-icon-action" onClick={() => setCollectionEdit(base)} aria-label={editLabel} title={editLabel} icon={<Pencil size={17} />} />
          </div></div>
        </article>
      })}
      </div>}
    {creating && me && <KnowledgeBaseDialog owner={me.id} onClose={() => setCreating(false)} onSaved={saved => { setCreating(false); setCreated(saved.id); setBases(rows => [...rows.filter(base => base.id !== saved.id), saved]); setSearch({ kb: saved.id }); load() }} />}
    {collectionEdit && me && <KnowledgeBaseDialog owner={me.id} base={collectionEdit} onClose={() => setCollectionEdit(null)} onSaved={saved => { setCollectionEdit(null); updateCard(saved); load() }} />}
    </div>
  </section>
}


function KnowledgeWorkspace({ owner, id, options, tab, onTabChange, onChanged, onArchived }) {
  const { t } = useI18n()
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const safeAction = useRef(null), workspaceHeading = useRef(null), sourceFile = useRef(null)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [batchOpened, setBatchOpened] = useState(tab === 'batch')
  if (!batchOpened && tab === 'batch') setBatchOpened(true)
  const [editing, setEditing] = useState(false), [sourceEpoch, setSourceEpoch] = useState(0), [confirming, setConfirming] = useState(null)
  const [inspected, setInspected] = useState(null), [selection, setSelection] = useState(null)
  const key = draftKey(owner, 'kb-upload', id)
  const [metadata, setMetadata] = useState(() => readDraft(key) ?? {})
  const [file, setFile] = useState(null), [busy, setBusy] = useState(false), [ingesting, setIngesting] = useState(null), [error, setError] = useState(''), [notice, setNotice] = useState(''), [fileError, setFileError] = useState(''), [dragging, setDragging] = useState(false)
  const { base, setBase, versions, jobs, setJobs, refresh } = useKnowledgeData(id, ingesting, setError)
  useEffect(() => { if (base?.id) workspaceHeading.current?.focus() }, [base?.id])
  const operation = useRef(false), receipt = useRef(metadata.stagedJob ?? null), uploadArea = useRef(null), documentTitle = useRef(null)
  useEffect(() => { if (file && !receipt.current) documentTitle.current?.focus() }, [file])
  // Focus invalidates inspected evidence; it does not start another network loop.
  useEffect(() => { const focus = () => setSourceEpoch(n => n + 1); window.addEventListener('focus', focus); return () => window.removeEventListener('focus', focus) }, [])
  function edit(field, value) {
    const next = { ...metadata, [field]: value, requestId: field === 'reviewed' || metadata[field] === value ? metadata.requestId : crypto.randomUUID() }
    setMetadata(next); writeDraft(key, next)
  }
  function editRights(value) {
    const license = SOURCE_RIGHTS.find(option => option.value === value)?.label ?? ''
    const next = { ...metadata, rightsChoice: value, license, requestId: crypto.randomUUID() }
    setMetadata(next); writeDraft(key, next)
  }
  function chooseFiles(files) {
    if (operation.current || base.status !== 'ACTIVE') return
    const problem = sourceFileError(files); setFileError(problem)
    if (problem) return
    const next = selectSource(files[0], metadata)
    receipt.current = next.stagedJob ?? null
    setFile(files[0]); setMetadata(next); writeDraft(key, next)
  }
  function clearFile() { if (operation.current) return; setFile(null); setFileError(''); setMetadata({}); receipt.current = null; writeDraft(key, null); if (sourceFile.current) sourceFile.current.value = '' }
  function rememberJob(job) { setJobs(rows => [job, ...rows.filter(row => row.id !== job.id)]) }
  async function action(work) {
    if (operation.current) return
    operation.current = true
    setBusy(true); setError(''); setNotice('')
    try { await work(); if (!alive.current) return; setSourceEpoch(n => n + 1); const updated = await refresh(); if (alive.current) onChanged(updated) }
    catch (e) { if (alive.current) setError(e.message) }
    finally { operation.current = false; if (alive.current) setBusy(false) }
  }
  async function upload(event) {
    event.preventDefault()
    if (operation.current || receipt.current || !file) return
    if (!validUpload(metadata)) { setFileError('Complete the required document information and source authorization confirmation.'); event.currentTarget.querySelector(':invalid')?.focus(); return }
    operation.current = true; setBusy(true); setError(''); setFileError(''); setNotice('')
    try {
      const job = await uploadSource(id, file, uploadInput(metadata))
      if (!alive.current) return
      receipt.current = job; rememberJob(job)
      const saved = { ...metadata, stagedJob: job }; setMetadata(saved); writeDraft(key, saved)
      setFile(null); if (sourceFile.current) sourceFile.current.value = ''
      uploadArea.current?.focus()
      setNotice('Upload saved. Processing the document...')
      await processJob(job)
      if (alive.current) { setSourceEpoch(n => n + 1); const updated = await refresh(); if (alive.current) onChanged(updated) }
    } catch (e) { if (alive.current) setError(e.message) }
    finally { operation.current = false; if (alive.current) setBusy(false) }
  }
  async function processJob(job, reprocess = false) {
    setIngesting(job.id); setError(''); setNotice('')
    try {
      const result = await platformCommand(`${kbPath(id)}/ingestions/${job.id}/${reprocess ? 'reprocess' : 'retry'}`, {}, reprocess ? job.revision : undefined)
      if (!alive.current) return
      rememberJob(result)
      const last = result.attempts?.at(-1)
      if (result.state === 'FAILED') setError('Processing failed. Your uploaded file is saved. Retry processing from the document list.')
      else setNotice(last?.outcome === 'UNCHANGED' ? 'Index unchanged. The existing version was reused; no rebuild or new version was created.' : result.state === 'READY' ? 'Document ready. Review it before publishing.' : result.state === 'PUBLISHED' ? 'This document is already published.' : 'The document is waiting or processing. Its status will update here.')
      return result
    } catch (e) { if (alive.current) { setError(e.status === 429 ? e.message : 'The processing request could not finish. Your uploaded file is saved. Refresh or retry from the document list.'); if (e.status !== 429) setNotice(e.message) } }
    finally { if (alive.current) setIngesting(null) }
  }
  async function ingest(job, reprocess = false) {
    if (operation.current) return
    operation.current = true; setBusy(true)
    try { await processJob(job, reprocess); if (alive.current) { setSourceEpoch(n => n + 1); const updated = await refresh(); if (alive.current) onChanged(updated) } }
    catch (e) { if (alive.current) setError(e.message) }
    finally { operation.current = false; if (alive.current) setBusy(false) }
  }
  function replace(version) {
    onTabChange('documents'); setFile(null); receipt.current = null
    const next = { replacementKey: version.assetKey, assetKey: version.assetKey, title: version.title, license: version.license ?? '', sourceUri: version.sourceUri ?? '', language: version.language ?? '', track: version.provenance?.track ?? '', reviewed: false, requestId: crypto.randomUUID() }
    setMetadata(next); writeDraft(key, next)
    setNotice('Choose the replacement file above. Published content stays in use until you review and publish a new version.')
    if (sourceFile.current) sourceFile.current.value = ''
    uploadArea.current?.scrollIntoView?.({ block: 'start' }); sourceFile.current?.focus()
  }
  async function lifecycle() {
    const selected = confirming
    await action(async () => {
      if (selected.kind === 'delete') {
        // Stop workers first; their existing generation fence prevents late staging.
        const pending = await apiRequest(`${kbPath(id)}/ingestions`)
        for (const job of pending.filter(job => job.assetKey === selected.row.assetKey && ['QUEUED', 'PARSING', 'EMBEDDING', 'FAILED'].includes(job.state))) {
          await platformCommand(`${kbPath(id)}/ingestions/${job.id}/cancel`, {})
        }
        const sources = await apiRequest(`${kbPath(id)}/assets`)
        for (const version of sources.filter(version => version.assetKey === selected.row.assetKey && version.status !== 'RETIRED')) {
          await platformCommand(`${kbPath(id)}/assets/${encodeURIComponent(version.assetKey)}/versions/${version.id}/retire`, {})
        }
        if (alive.current) {
          if (metadata.assetKey === selected.row.assetKey) { setFile(null); setMetadata({}); receipt.current = null; writeDraft(key, null); if (sourceFile.current) sourceFile.current.value = '' }
          setInspected(null); setSelection(null); setInspectorOpen(false)
          setNotice('Document removed from normal use. Publication history is retained.')
        }
        return
      }
      if (selected.kind === 'cancel') { await platformCommand(`${kbPath(id)}/ingestions/${selected.job.id}/cancel`, {}); return }
      await platformCommand(`${kbPath(id)}/assets/${encodeURIComponent(selected.version.assetKey)}/versions/${selected.version.id}/${selected.kind}`, selected.kind === 'publish' ? { confirmed: true } : {}, selected.kind === 'publish' ? selected.revision : undefined)
      if (alive.current) { setInspected(null); setSelection(null); setInspectorOpen(false) }
    })
    if (alive.current) setConfirming(null)
  }
  async function archiveBase() {
    if (operation.current) return
    operation.current = true; setBusy(true); setError('')
    try {
      const saved = await platformCommand(kbPath(id), {}, confirming.revision, 'DELETE')
      if (alive.current) { writeDraft(draftKey(owner, 'kb-settings', id), null); onArchived(saved) }
    } catch (failure) { if (alive.current) setError(failure.message) }
    finally { operation.current = false; if (alive.current) setBusy(false) }
  }
  const reviewed = useCallback(value => setInspected(value), [])
  function inspect(version) { setInspectorOpen(true); setInspected(null); setSelection({ kind: 'version', id: version.id, assetKey: version.assetKey, revision: base.revision, inspectionId: crypto.randomUUID() }) }
  function inspectJob(job) { setInspectorOpen(true); setInspected(null); setSelection({ kind: 'attempt', id: job.id, assetKey: job.assetKey, revision: job.revision, inspectionId: crypto.randomUUID() }) }
  function inspectDocument(row) { if (row.current) inspect(row.current); else if (row.job) inspectJob(row.job) }
  if (!base) return <FeedbackPanel kind={error ? 'error' : 'loading'} action={error && <Button onClick={() => refresh().catch(failure => setError(failure.message))}>{t('Reload knowledge base')}</Button>}>{error ? t(error) : t('Loading knowledge base...')}</FeedbackPanel>
  const rows = groupDocuments(versions, jobs, base.id)
  const publishedSources = rows.flatMap(row => row.published ? [row.published] : [])
  const readyCount = rows.filter(row => row.ready).length
  const active = base.status === 'ACTIVE'
  const archiving = confirming?.kind === 'archive'
  const publishVersion = selection?.kind === 'version' ? versions.find(version => version.id === selection.id && version.status === 'READY') : null
  const statusLabels = { QUEUED: 'Waiting to process', PARSING: 'Processing', EMBEDDING: 'Processing', READY: 'Ready for review', PUBLISHED: 'Published', FAILED: 'Processing failed', CANCELLED: 'Cancelled', RETIRED: 'Retired' }
  const documents = <div className="cs-stack">
    <section ref={uploadArea} tabIndex={-1} aria-label={t('Upload document')} className="cs-stack kb-upload-area">
      <h2>{t('Documents')}</h2>
      <div className={'kb-dropzone' + (dragging ? ' kb-dropzone--active' : '')} aria-disabled={busy || base.status !== 'ACTIVE'}
        onDragOver={event => { event.preventDefault(); if (!busy && base.status === 'ACTIVE') setDragging(true) }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
        onDrop={event => { event.preventDefault(); setDragging(false); chooseFiles([...event.dataTransfer.files]) }}>
        <div className="kb-upload-symbol" aria-hidden="true"><Upload size={22} /></div>
        <div><h3>{t('Drop a document here')}</h3><p className="cs-caption">{t('TXT, MD, PDF, DOCX or XLSX · 8 MiB per file')}</p></div>
        <input ref={sourceFile} className="kb-native-file" type="file" aria-label={t('Source file')} accept={SOURCE_ACCEPT} disabled={busy || base.status !== 'ACTIVE'} onChange={event => chooseFiles([...event.target.files])} />
        <Button variant={file ? 'secondary' : 'primary'} disabled={busy || base.status !== 'ACTIVE'} onClick={() => sourceFile.current?.click()}>{t(file ? 'Choose another file' : 'Browse')}</Button>
        {busy && <p role="status">{t(ingesting ? 'Processing document...' : 'Uploading document...')}</p>}
      </div>
      {fileError && <FeedbackPanel kind="error">{t(fileError)}</FeedbackPanel>}
      {metadata.replacementKey && <FeedbackPanel kind="info" live={false}>{t('Replacing an existing document. Its published version remains available until a new version is explicitly published.')}</FeedbackPanel>}
      {file && <div className="cs-surface cs-stack">
        <div className="cs-section-header"><div><h3>{file.name}</h3><p className="cs-caption">{file.size.toLocaleString()} {t('bytes')}</p></div><Button variant="quiet" disabled={busy} aria-label={t('Clear file selection')} icon={<X size={18} />} onClick={clearFile} /></div>
        {receipt.current ? <FeedbackPanel kind="info">{t('This file is already uploaded. Use the document list to retry processing.')}</FeedbackPanel> :
        <form onSubmit={upload} noValidate className="cs-stack">
          <fieldset className="cs-fieldset cs-stack" disabled={busy || base.status !== 'ACTIVE'}>
            <div className="cs-fields">
              <FormField label={t('Document title')} required><input ref={documentTitle} maxLength={240} value={metadata.title ?? ''} onChange={event => edit('title', event.target.value)} /></FormField>
              <FormField label={t('Topic / domain')} required hint={t('For example: BACKEND or DATA. Enter the topic covered by this document.')}><input maxLength={60} value={metadata.track ?? ''} onChange={event => edit('track', event.target.value)} /></FormField>
              <FormField label={t('Source usage rights')} required hint={t('Record why this document may be used as AI knowledge. Selecting a category does not grant permission.')}><select value={sourceRightsChoice(metadata)} onChange={event => editRights(event.target.value)}><option value="">{t('Choose source usage rights')}</option>{SOURCE_RIGHTS.map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}<option value="other">{t('Other')}</option></select></FormField>
              {sourceRightsChoice(metadata) === 'other' && <FormField label={t('Source usage rights details')} required hint={t('Briefly describe the permission or terms that allow this use.')}><input maxLength={240} value={metadata.license ?? ''} onChange={event => edit('license', event.target.value)} /></FormField>}
              <FormField label={t('Document language')} required hint={t('Choose the language of the document. It is not detected automatically.')}><select value={metadata.language ?? ''} onChange={event => edit('language', event.target.value)}><option value="">{t('Choose a language')}</option><option value="EN">{t('English (EN)')}</option><option value="VI">{t('Vietnamese (VI)')}</option></select></FormField>
            </div>
            <details className="cs-disclosure"><summary>{t('Additional information (optional)')}</summary><FormField label={t('Source HTTPS reference (optional)')}><input type="url" maxLength={600} value={metadata.sourceUri ?? ''} onChange={event => edit('sourceUri', event.target.value)} /></FormField></details>
            <p className="cs-caption">{t('Only reviewed public or synthetic content is allowed. Ingestion sends source text to the configured embedding provider; answer tests send the query and retrieved passages.')}</p>
            <label className="cs-choice"><input type="checkbox" required checked={Boolean(metadata.reviewed)} onChange={event => edit('reviewed', event.target.checked)} /><span>{t('I reviewed this content and confirm the rights and approved external processing described above.')}</span></label>
            <div className="cs-actions"><Button variant="primary" type="submit" busy={busy}>{t('Upload and process')}</Button></div>
          </fieldset>
        </form>}
      </div>}
    </section>
    <section className="cs-surface" aria-label={t('Document list')}>
      <div className="cs-section-header"><h3>{t('Your documents')}</h3></div>
      {!rows.length && <FeedbackPanel kind="empty">{t('No documents yet. Upload a file to begin.')}</FeedbackPanel>}
      <ul className="kb-document-list">{rows.map(row => {
        const processing = ['PARSING', 'EMBEDDING'].includes(row.state)
        return <li className="kb-document-row" key={row.assetKey} aria-label={t('Document') + ': ' + row.name}>
          <div className="kb-document-name"><div className="kb-document-icon" aria-hidden="true"><FileText size={22} /></div><div><h4><button type="button" className="kb-document-title" onClick={() => inspectDocument(row)}>{row.name}</button></h4>
            {row.published && <p className="cs-caption">{t('Published version')}: {row.published.versionNumber}</p>}
            {row.published && ['FAILED', 'CANCELLED'].includes(row.state) && <p className="kb-document-warning">{t('Replacement did not complete. The published version is still in use.')}</p>}
          </div></div>
          <KnowledgeStatus value={row.state} label={statusLabels[row.state]} />
          <div className="cs-actions kb-document-controls">
            {row.ready && !processing && <Button variant="primary" disabled={busy || base.status !== 'ACTIVE'} onClick={() => inspect(row.ready)}>{t('Review and publish')}</Button>}
            <Button onClick={() => inspectDocument(row)}>{t('Detail')}</Button>
            <Button disabled={busy || processing || !row.job || base.status !== 'ACTIVE'} busy={ingesting === row.job?.id} onClick={() => ingest(row.job, true)}>{t('Reprocess')}</Button>
            <Button variant="danger" className="kb-icon-action" disabled={busy} aria-label={t('Delete document')} title={t('Delete document')} icon={<Trash2 size={17} />} onClick={() => setConfirming({ kind: 'delete', row })} />
          </div>
        </li>
      })}</ul>
    </section>
  </div>
  return <div className="cs-stack kb-workspace">
    <header className="cs-page-header kb-header">
      <div><h1 ref={workspaceHeading} tabIndex={-1}>{base.name}</h1><div className="kb-workspace-meta">
        <KnowledgeStatus value={base.status} />
        <section className="kb-publication-summary" aria-label={t('Source publication')}><p><strong>{publishedSources.length}</strong> {t('published')} · <strong>{readyCount}</strong> {t('ready for review')}</p>
          {readyCount > 0 && active && <Button variant="quiet" onClick={() => inspect(rows.find(row => row.ready).ready)}>{t('Review pending documents')}</Button>}
        </section>
      </div></div>
      <div className="cs-actions"><Button variant="primary" className="kb-refresh-icon-btn" icon={<RefreshCw size={17} />} aria-label={t('Reload knowledge base')} title={t('Reload knowledge base')} disabled={busy} onClick={() => action(async () => {})} />
        <Button variant="quiet" className="kb-icon-action" title={t('Edit knowledge base')} aria-label={t('Edit knowledge base')} disabled={busy} onClick={() => setEditing(true)} icon={<Pencil size={18} />} /></div>
    </header>
    {error && !archiving && <FeedbackPanel kind="error">{t(error)}</FeedbackPanel>}
    {notice && <FeedbackPanel kind="info" live={false}>{t(notice)}</FeedbackPanel>}
    {!active && <FeedbackPanel kind="warning">{t('Knowledge base unavailable.')}</FeedbackPanel>}
    {editing && <KnowledgeBaseDialog owner={owner} base={base} onClose={() => setEditing(false)} onSaved={saved => { setBase(saved); setEditing(false); setNotice('Knowledge base updated.'); setSourceEpoch(number => number + 1); setInspected(null); setSelection(null); setInspectorOpen(false); onChanged(saved) }}
      onDelete={base.status !== 'ARCHIVED' ? () => { setEditing(false); setError(''); setConfirming({ kind: 'archive', revision: base.revision }) } : undefined} />}
    <Tabs label={t('Knowledge workspace views')} value={tab} onChange={onTabChange} items={[
      { value: 'documents', label: t('Documents'), content: documents },
      { value: 'test', label: t('Test KB'), content: tab === 'test' ? <KnowledgeBaseTestPanel key={sourceEpoch} owner={owner} id={id} options={options} active={active} /> : null },
      { value: 'batch', label: t('Batch test'), content: batchOpened ? <KnowledgeBaseBatchTest key={String(active)} owner={owner} id={id} options={options} active={active} viewActive={tab === 'batch'} publishedSources={publishedSources} /> : null },
    ]} />
    {archiving && <Dialog title={t('Delete this knowledge base?')} description={t('This archives the knowledge base and removes its sources from retrieval. Linked Agents lose access to those sources. You can restore the base from the archived list.')} closeLabel={t('Close dialog')} busy={busy} initialFocusRef={safeAction} restoreFocusRef={workspaceHeading} onRequestClose={() => setConfirming(null)} footer={<>
      <Button ref={safeAction} disabled={busy} onClick={() => setConfirming(null)}>{t('Cancel')}</Button>
      <Button variant="danger" busy={busy} onClick={archiveBase}>{t('Archive knowledge base')}</Button>
    </>}><p>{base.name}</p>{error && <FeedbackPanel kind="error">{t(error)}</FeedbackPanel>}</Dialog>}
    {selection && inspectorOpen && <KnowledgeDocumentInspector key={selection.inspectionId} kb={id} selection={selection} versions={versions.filter(version => version.assetKey === selection.assetKey)} jobs={jobs.filter(job => job.assetKey === selection.assetKey)} onSelectVersion={inspect} onSelectJob={inspectJob} onReplace={version => { setInspectorOpen(false); replace(version) }} onReprocess={job => { setInspectorOpen(false); ingest(job, true) }} reprocessDisabled={busy || base.status !== 'ACTIVE'} onReviewed={reviewed} onClose={() => setInspectorOpen(false)} publishDisabled={busy || base.status !== 'ACTIVE' || inspected?.id !== selection.id} onPublish={publishVersion ? () => { setInspectorOpen(false); setConfirming({ kind: 'publish', version: publishVersion, revision: inspected.revision }) } : undefined} onRetire={selection.kind === 'version' && versions.find(version => version.id === selection.id && version.status !== 'RETIRED') ? () => { setInspectorOpen(false); setConfirming({ kind: 'retire', version: versions.find(version => version.id === selection.id) }) } : undefined} />}
    {confirming && !archiving && <Dialog title={t(confirming.kind === 'delete' ? 'Delete this document?' : confirming.kind === 'publish' ? 'Publish this reviewed version?' : 'Retire this source? Current citations will become unavailable.')} description={t(confirming.kind === 'delete' ? 'Processing will stop and published content will no longer be available for retrieval. History and provenance are retained.' : confirming.kind === 'publish' ? 'Publishing replaces the currently published content only after this reviewed version is accepted.' : 'Changing availability can revoke access to current sources and results.')} closeLabel={t('Close dialog')} busy={busy} initialFocusRef={safeAction} restoreFocusRef={workspaceHeading} onRequestClose={() => setConfirming(null)} footer={<>
      <Button ref={safeAction} disabled={busy} onClick={() => setConfirming(null)}>{t(confirming.kind === 'delete' ? 'Keep document' : 'Keep current publication')}</Button><Button variant={confirming.kind === 'publish' ? 'primary' : 'danger'} busy={busy} onClick={lifecycle}>{t(confirming.kind === 'delete' ? 'Confirm delete document' : 'Confirm source action')}</Button>
    </>}>{confirming.kind === 'delete' ? <p>{confirming.row.name}</p> : <dl className="cs-metadata"><div><dt>{t('Document')}</dt><dd>{confirming.version?.title}</dd></div>{confirming.version && <div><dt>{t('Version')}</dt><dd>{confirming.version.versionNumber}</dd></div>}</dl>}</Dialog>}
  </div>
}
