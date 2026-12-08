import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Copy, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { apiRequest } from '../../shared/api/httpClient.js'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import './enterpriseHub.css'

function parseScreeningQuestions(task) {
  if (task?.taskType !== 'SCREENING_QUIZ' || typeof task.instructions !== 'string') return []
  try {
    const parsed = JSON.parse(task.instructions)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function ExperienceDetailPage() {
  const { t } = useI18n()
  const { experienceId } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [versions, setVersions] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [tab, setTab] = useState('overview')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/v2/enterprise/scenario-versions', { signal: controller.signal })
      .then(data => {
        if (controller.signal.aborted) return
        const matching = (Array.isArray(data) ? data : [])
          .filter(v => v.scenarioId === experienceId)
          .sort((a, b) => b.versionNumber - a.versionNumber)
        setVersions(matching)
        if (matching.length > 0) setSelectedId(matching[0].id)
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message || t('Could not load experience details.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [experienceId, t])

  const current = useMemo(
    () => versions.find(v => v.id === selectedId) || versions[0] || null,
    [versions, selectedId],
  )

  async function handleCloneVersion() {
    if (!current) return
    setBusy(true)
    setError('')
    try {
      const created = await command(`/v2/enterprise/scenarios/${current.scenarioId}/versions`, {
        sourceVersionId: current.id,
      })
      navigate(`/enterprise/jobs/${current.scenarioId}/edit?version=${encodeURIComponent(created.id)}`)
    } catch (failure) {
      setError(failure.message || t('Could not create a new version.'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="enterprise-hub-panel" role="status" style={{ padding: 24 }}>{t('Loading…')}</div>
  if (!current) {
    return (
      <div className="enterprise-hub-panel enterprise-hub-empty">
        <h2>{t('Experience not found')}</h2>
        <Link className="cs-button cs-button--secondary" to="/enterprise/experiences">{t('Back to experience library')}</Link>
      </div>
    )
  }

  const m = current.metadata || {}
  const practicalTasks = (current.tasks || []).filter(tk => tk.taskType !== 'SCREENING_QUIZ')
  const screeningTask = (current.tasks || []).find(tk => tk.taskType === 'SCREENING_QUIZ')
  const screeningQuestions = parseScreeningQuestions(screeningTask)

  return (
    <section className="cs-ui enterprise-hub" aria-label={m.title}>
      <div>
        <Link className="back-link" to="/enterprise/experiences">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t('Experience library')}</span>
        </Link>
      </div>

      <header className="enterprise-hub-header">
        <div>
          <h1>{m.title}</h1>
          <p>{[m.targetRole, m.careerTrack, `${m.estimatedMinutes || 30} ${t('min')}`].filter(Boolean).join(' · ')}</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Button type="button" icon={<Copy size={16} />} busy={busy} onClick={handleCloneVersion}>
            {t('Create edited version')}
          </Button>
          <Link className="cs-button cs-button--primary" to={`/enterprise/jobs/new?version=${encodeURIComponent(current.id)}`}>
            <Plus size={16} aria-hidden="true" />
            <span>{t('Use for new campaign')}</span>
          </Link>
        </div>
      </header>

      {error && <div role="alert" className="enterprise-hub-banner">{error}</div>}

      <div className="enterprise-hub-panel">
        <div className="enterprise-hub-tabs" role="tablist" aria-label={t('Experience sections')}>
          {[
            { id: 'overview', label: t('Overview') },
            { id: 'tasks', label: t('Tasks & Rubric') },
            { id: 'versions', label: t('Version history') },
            { id: 'campaigns', label: t('Used campaigns') },
          ].map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className="enterprise-hub-tab"
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div style={{ padding: 24, display: 'grid', gap: 16 }}>
          {tab === 'overview' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <strong>{t('Summary')}</strong>
                <select
                  aria-label={t('Select version')}
                  value={current.id}
                  onChange={e => setSelectedId(e.target.value)}
                  className="enterprise-hub-select"
                >
                  {versions.map(v => (
                    <option key={v.id} value={v.id}>V{v.versionNumber} ({v.status})</option>
                  ))}
                </select>
              </div>
              <p style={{ margin: 0 }}>{m.summary}</p>
              <p style={{ margin: 0, color: '#475569' }}>{m.introduction}</p>
              {Array.isArray(m.skills) && m.skills.length > 0 && (
                <div>
                  <strong style={{ fontSize: '0.875rem' }}>{t('Tech stack & skills')}</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    {m.skills.map(skill => (
                      <span
                        key={skill}
                        style={{
                          padding: '4px 12px',
                          borderRadius: 999,
                          background: '#eaf5fd',
                          border: '1px solid #bfe0f8',
                          color: '#005e9f',
                          fontSize: '0.84rem',
                          fontWeight: 600,
                        }}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'tasks' && (
            <>
              {practicalTasks.map((tk, idx) => (
                <div key={tk.id || idx} style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, display: 'grid', gap: 8 }}>
                  <strong>{idx + 1}. {tk.title}</strong>
                  {tk.workplaceContext && (
                    <p style={{ margin: 0, color: '#334155', whiteSpace: 'pre-wrap' }}>
                      <strong>{t('Workplace context')}: </strong>
                      {tk.workplaceContext}
                    </p>
                  )}
                  <p style={{ margin: 0, color: '#475569', whiteSpace: 'pre-wrap' }}>{tk.instructions}</p>
                  {tk.resources?.length > 0 && (
                    <div>
                      <strong style={{ fontSize: '0.875rem' }}>{t('Reference sources')}:</strong>
                      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                        {tk.resources.map((res, rIdx) => (
                          <li key={res.id || rIdx}>
                            {res.externalUrl ? (
                              <a href={res.externalUrl} target="_blank" rel="noreferrer">{res.title}</a>
                            ) : (
                              <span>{res.title}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
              {screeningQuestions.length > 0 && (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: 12, padding: 16, background: '#f8fafc', display: 'grid', gap: 10 }}>
                  <strong>{t('Quick screening quiz for HR')}</strong>
                  <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 8 }}>
                    {screeningQuestions.map((q, qIdx) => (
                      <li key={q.id || qIdx}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                          <span>{q.question}</span>
                          <span className="enterprise-status-pill enterprise-status-pill--draft">
                            {q.required ? t('Required') : t('Optional')}
                          </span>
                        </div>
                        {q.type === 'SINGLE_CHOICE' && Array.isArray(q.options) && q.options.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                            {q.options.map((opt, oIdx) => (
                              <span
                                key={oIdx}
                                style={{
                                  padding: '2px 10px',
                                  borderRadius: 999,
                                  background: '#ffffff',
                                  border: '1px solid #cbd5e1',
                                  fontSize: '0.8rem',
                                  color: '#334155',
                                }}
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {current.experienceRubric?.criteria?.length > 0 && (
                <div>
                  <strong>{t('Evaluation rubric')}</strong>
                  <ul style={{ margin: '8px 0 0', paddingLeft: 20, display: 'grid', gap: 6 }}>
                    {current.experienceRubric.criteria.map((c, idx) => (
                      <li key={idx}>
                        <strong>{c.name}</strong> — {c.weightPercent}%
                        {c.description ? <span style={{ color: '#475569' }}> · {c.description}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {tab === 'versions' && (
            <ul className="activity-list" style={{ margin: 0 }}>
              {versions.map(v => (
                <li key={v.id}>
                  <strong>V{v.versionNumber}</strong> · {v.status} · {v.metadata?.title}
                </li>
              ))}
            </ul>
          )}

          {tab === 'campaigns' && (
            <div>
              <p style={{ margin: '0 0 12px' }}>{m.targetRole || m.title}</p>
              <Link className="cs-button cs-button--secondary" to={`/enterprise/analytics/${current.scenarioId}`}>
                {t('View candidates & evaluation')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
