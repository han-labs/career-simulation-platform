import { useId, useRef, useState } from 'react'
import { Play, RefreshCw, Square } from 'lucide-react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import FormField from '../../../shared/ui/FormField.jsx'
import StatusBadge from '../../../shared/ui/StatusBadge.jsx'
import ExecutionResult from '../agentPlatform/ExecutionResult.jsx'
import useExecution from '../agentPlatform/useExecution.js'
import useKnowledgeBaseBatch, { MAX_BATCH_CASES, MAX_QUESTION_LENGTH } from './useKnowledgeBaseBatch.js'

const stageLabels = {
  QUEUED: ['Queued', 'neutral'], SENDING: ['Submitting test...', 'info'], ACCEPTED: ['Accepted', 'info'],
  RUNNING: ['Running', 'info'], SUCCEEDED: ['Succeeded', 'success'], FAILED: ['Failed', 'danger'],
  REFUSED: ['Refused', 'warning'], CANCELLED: ['Cancelled', 'neutral'], STOPPED: ['Skipped', 'neutral'],
  REQUEST_ERROR: ['Request rejected', 'danger'], UNCONFIRMED: ['Submission unconfirmed', 'warning'],
  UNAVAILABLE: ['Unavailable', 'warning'], SAVED: ['Saved', 'neutral'], CHECK_REQUIRED: ['Check execution', 'warning'],
}
const qualityLabels = {
  found: ['Expected source found', 'success'], missing: ['Expected source missing', 'warning'],
  empty: ['No evidence', 'warning'], review: ['Needs review', 'info'], error: ['Execution error', 'danger'],
  unavailable: ['Assessment unavailable', 'warning'],
}
const errorStages = ['FAILED', 'REFUSED', 'REQUEST_ERROR']
const unavailableStages = ['UNCONFIRMED', 'CHECK_REQUIRED', 'UNAVAILABLE']
const openStages = ['QUEUED', 'SENDING', 'ACCEPTED', 'RUNNING', 'SAVED']

function summarize(row) {
  const passages = [...new Map((row.execution?.toolStepsAndSources ?? [])
    .flatMap(step => step.sources ?? []).map(passage => [passage.chunkId, passage])).values()]
  const match = row.expected ? passages.findIndex(passage => passage.versionId === row.expected.id) : -1
  let quality
  let diagnostic = row.error || row.execution?.errorCode
  if (errorStages.includes(row.stage)) quality = 'error'
  if (unavailableStages.includes(row.stage)) quality = 'unavailable'
  if (row.stage === 'SUCCEEDED') {
    quality = !passages.length ? 'empty' : !row.expected ? 'review' : match >= 0 ? 'found' : 'missing'
    diagnostic = {
      empty: 'No authorized passage was retrieved.',
      review: 'No expected source was selected.',
      found: 'The selected source version is in the retrieved passages.',
      missing: 'The selected source version is outside the retrieved passages.',
    }[quality]
  }
  return { ...row, passages, match, quality, diagnostic }
}

function BatchExecutionDialog({ row, onClose }) {
  const { t } = useI18n()
  const result = useExecution(row.executionId)
  return <Dialog title={t('Batch case details')} closeLabel={t('Close dialog')} onRequestClose={onClose}>
    <div className="cs-stack"><p className="cs-prose">{row.query}</p>
      <ExecutionResult presentation="studio" id={row.executionId} {...result} />
    </div>
  </Dialog>
}

export default function KnowledgeBaseBatchTest({ owner, id, options, active, viewActive = true, publishedSources }) {
  const { t } = useI18n()
  const resultsHeading = useId()
  const expectationPicker = useRef(null)
  const [questions, setQuestions] = useState('')
  const [expectations, setExpectations] = useState({})
  const [retrievalOnly, setRetrievalOnly] = useState(true)
  const [topK, setTopK] = useState('5')
  const models = options.models.filter(model => model.available)
  const [selectedModel, setSelectedModel] = useState('')
  const defaultModelKey = models.find(model => !model.managed)?.key ?? ''
  const modelKey = models.some(model => model.key === selectedModel) ? selectedModel : defaultModelKey
  const [filter, setFilter] = useState('all')
  const [detail, setDetail] = useState(null)
  const { batch, operation, notice, awaitingResult, start, stop, refresh } = useKnowledgeBaseBatch({ owner, id, active, viewActive })

  const queries = questions.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const queryError = queries.length > MAX_BATCH_CASES ? 'Enter at most 20 questions.' : queries.some(query => query.length > MAX_QUESTION_LENGTH) ? 'Each question must fit within 2,000 characters.' : ''
  const validTopK = Number.isInteger(Number(topK)) && Number(topK) >= 1 && Number(topK) <= 10
  const sources = new Map(publishedSources.map(source => [source.id, source]))
  const expectationKey = (query, index) => `${index}:${query}`
  const rows = batch?.rows.map(summarize) ?? []
  const batchModelLabel = options.models.find(model => model.key === batch?.settings.modelKey)?.model ?? batch?.settings.modelKey
  const settled = rows.filter(row => !openStages.includes(row.stage)).length
  const found = rows.filter(row => row.quality === 'found').length
  const needsAttention = rows.filter(row => row.quality && row.quality !== 'found').length
  const visible = filter === 'all' ? rows : rows.filter(row => row.quality === filter)
  const busy = Boolean(operation)

  function run(event) {
    event.preventDefault()
    if (!active || busy || awaitingResult || !queries.length || queryError || !validTopK || (!retrievalOnly && !modelKey)) return
    const cases = queries.map((query, index) => {
      const version = sources.get(expectations[expectationKey(query, index)])
      return { query, position: index + 1, requestId: crypto.randomUUID(), stage: 'QUEUED', expected: version ? { id: version.id, title: version.title, number: version.versionNumber } : null }
    })
    if (expectationPicker.current) expectationPicker.current.open = false
    setFilter('all')
    start(cases, { retrievalOnly, topK: Number(topK), modelKey: retrievalOnly ? null : modelKey })
  }

  if (!active) return <FeedbackPanel kind="warning">{t('Knowledge base unavailable.')}</FeedbackPanel>

  return <div className="cs-stack kb-batch">
    <form className="cs-surface cs-stack" onSubmit={run}>
      <div><h2>{t('Batch test')}</h2><p className="cs-caption">{t('Compare retrieval across a set of questions against this knowledge base.')}</p></div>
      <fieldset disabled={busy} className="cs-fieldset cs-stack">
        <FormField label={t('Test questions')} hint={t('Paste one question per line. Blank lines are ignored. Maximum 20 questions.')} error={queryError ? t(queryError) : undefined}>
          <textarea rows={4} maxLength={MAX_BATCH_CASES * (MAX_QUESTION_LENGTH + 2)} value={questions} onChange={event => setQuestions(event.target.value)} />
        </FormField>
        <div className="kb-batch-settings">
          <FormField label={t('Test mode')}><select value={retrievalOnly ? 'retrieve' : 'answer'} onChange={event => setRetrievalOnly(event.target.value === 'retrieve')}>
            <option value="retrieve">{t('Retrieve passages')}</option>
            <option value="answer" disabled={!models.length}>{t('Answer with sources')}{!models.length ? ` · ${t('Unavailable')}` : ''}</option>
          </select></FormField>
          <FormField label={t('Maximum retrieved passages')}><input type="number" min={1} max={10} required value={topK} onChange={event => setTopK(event.target.value)} /></FormField>
          {!retrievalOnly && <FormField label={t('Answer model')}><select value={modelKey ?? ''} onChange={event => setSelectedModel(event.target.value)}>
            {!defaultModelKey && <option value="" disabled>{t('Choose an answer model')}</option>}
            {models.map(model => <option key={model.key} value={model.key}>{model.model ?? model.key}{model.managed ? ' · ' + t('Stored key') : ''}</option>)}
          </select></FormField>}
        </div>
        {queries.length > 0 && !queryError && publishedSources.length > 0 && <details ref={expectationPicker} className="cs-disclosure">
          <summary>{t('Expected sources (optional)')}</summary>
          <p className="cs-caption">{t('Choose a published source version for any question you want to check automatically.')}</p>
          <div className="kb-batch-expectations">{queries.map((query, index) => {
            const key = expectationKey(query, index)
            const selected = expectations[key]
            return <FormField key={key} label={`${index + 1}. ${query}`}><select value={sources.has(selected) ? selected : ''} onChange={event => setExpectations(previous => ({ ...previous, [key]: event.target.value }))}>
              <option value="">{t('No expected source')}</option>
              {publishedSources.map(source => <option key={source.id} value={source.id}>{source.title} · {t('Version')} {source.versionNumber}</option>)}
            </select></FormField>
          })}</div>
        </details>}
      </fieldset>
      <div className="cs-actions">
        <Button type="submit" variant="primary" icon={<Play size={16} />} disabled={busy || awaitingResult || !queries.length || Boolean(queryError) || !validTopK || (!retrievalOnly && !modelKey)}>{t('Run batch')}</Button>
        {operation === 'run' && <Button icon={<Square size={15} />} onClick={stop} disabled={Boolean(notice)}>{t('Stop batch')}</Button>}
      </div>
      <p className="cs-caption">{t('Cases run one at a time. Retrieval may use the configured embedding provider.')}</p>
      {awaitingResult && !busy && <p className="cs-caption">{t('Refresh results to check any accepted run before starting another batch.')}</p>}
      {notice && <FeedbackPanel kind="info">{t(notice)}</FeedbackPanel>}
    </form>
    {batch && <section className="cs-surface cs-stack" aria-labelledby={resultsHeading}>
      <div className="cs-section-header kb-batch-results-header">
        <div><h2 id={resultsHeading}>{t('Batch results')}</h2><p className="cs-caption">{t(batch.settings.retrievalOnly ? 'Retrieve passages' : 'Answer with sources')} · {t('Top K')} {batch.settings.topK}{batchModelLabel ? ` · ${batchModelLabel}` : ''}</p></div>
        <div className="cs-actions">
          <FormField label={t('Filter batch results')}><select value={filter} onChange={event => setFilter(event.target.value)}>
            <option value="all">{t('All cases')}</option>
            {Object.entries(qualityLabels).map(([value, [label]]) => <option key={value} value={value}>{t(label)}</option>)}
          </select></FormField>
          <Button icon={<RefreshCw size={16} />} onClick={refresh} disabled={busy || !rows.some(row => row.executionId)}>{t('Refresh results')}</Button>
        </div>
      </div>
      <div className="kb-batch-counts" role="status"><span><strong>{settled}/{rows.length}</strong> {t('Processed or skipped')}</span><span><strong>{found}</strong> {t('Source matches')}</span><span><strong>{needsAttention}</strong> {t('To review')}</span></div>
      <p className="cs-caption">{t('A source match measures retrieval only. Review the passages and answer for relevance and accuracy.')}</p>
      <div className="kb-batch-table" role="region" aria-label={t('Scrollable batch results')} tabIndex={0}>
        <table>
          <thead><tr>{['#', 'Question', 'Execution', 'Retrieval assessment', 'Retrieved passages', 'Latency', 'Diagnostic'].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
          <tbody>{visible.map(row => {
            const [stage, stageTone] = stageLabels[row.stage] ?? [row.stage, 'neutral']
            const [quality, qualityTone] = qualityLabels[row.quality] ?? []
            return <tr key={row.requestId}>
              <td>{row.position}</td>
              <th scope="row"><span>{row.query}</span>{row.expected && <p className="cs-caption">{t('Expected source')} · {row.expected.title} · {t('Version')} {row.expected.number}</p>}</th>
              <td><StatusBadge tone={stageTone}>{t(stage)}</StatusBadge></td>
              <td>{quality ? <StatusBadge tone={qualityTone}>{t(quality)}</StatusBadge> : '—'}</td>
              <td>{row.execution ? <><strong>{row.passages.length}</strong>{row.passages.length > 0 && <p className="cs-caption">#1 · {row.passages[0].title}</p>}{row.match > 0 && <p className="cs-caption">{t('Expected source')} #{row.match + 1}</p>}</> : '—'}</td>
              <td>{row.execution?.latencyMs == null ? '—' : `${row.execution.latencyMs} ms`}</td>
              <td>{row.diagnostic && <p className="cs-caption">{t(row.diagnostic)}</p>}{row.execution && <Button variant="quiet" aria-label={`${t('View case')} ${row.position}`} onClick={() => setDetail(row)}>{t('View details')}</Button>}{!row.diagnostic && !row.execution && '—'}</td>
            </tr>
          })}{!visible.length && <tr><td colSpan={7}>{t('No cases match this filter.')}</td></tr>}</tbody>
        </table>
      </div>
    </section>}
    {detail && <BatchExecutionDialog key={detail.executionId} row={detail} onClose={() => setDetail(null)} />}
  </div>
}
