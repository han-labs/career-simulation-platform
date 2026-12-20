import { Fragment, useEffect, useRef, useState } from 'react'
import { BarChart3, Bot, ChevronDown, ChevronRight, Cpu, Settings2 } from 'lucide-react'
import { apiRequest, getAccountGeneration } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import FormField from '../../../shared/ui/FormField.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import AiRegionConfigDialog from '../usage/AiRegionConfigDialog.jsx'
import AiRegionLogsDialog from '../usage/AiRegionLogsDialog.jsx'
import UsageTrend from '../usage/UsageTrend.jsx'
import UsageExecutions from '../usage/UsageExecutions.jsx'
import { money, number } from '../usage/usageFormat.js'
import { buildPlatformRegionSummary, groupEnterpriseUsage, initialFilters, usageRequest, usageUrl } from '../usage/usageDashboard.js'
import '../usage/usageDashboard.css'

const outcomes = { SUCCEEDED: 'Succeeded', FAILED: 'Failed', REFUSED: 'Refused', CANCELLED: 'Cancelled', ACCEPTED: 'Accepted', RUNNING: 'Running' }
const rangeChoices = [
  ['24h', 'Last 24 hours'],
  ['7d', 'Last 7 days'],
  ['30d', 'Last 30 days'],
  ['366d', 'Last 366 days'],
]

export default function AgentUsagePage() {
  const { t, locale } = useI18n()
  const [filters, setFilters] = useState(initialFilters)
  const [request, setRequest] = useState(() => usageRequest(initialFilters))
  const [history, setHistory] = useState([null]), [reload, setReload] = useState(0)
  const [data, setData] = useState(null), [options, setOptions] = useState({ agents: [], models: [] })
  const [regions, setRegions] = useState([]), [regionServerSummary, setRegionServerSummary] = useState(null), [enterpriseUsage, setEnterpriseUsage] = useState([]), [regionsError, setRegionsError] = useState('')
  const [expandedEnterprises, setExpandedEnterprises] = useState({})
  const [logsRegion, setLogsRegion] = useState(null), [configRegion, setConfigRegion] = useState(null)
  const [busy, setBusy] = useState(true), [error, setError] = useState('')
  const sequence = useRef(0)
  const cursor = history.at(-1)
  useEffect(() => {
    const id = ++sequence.current, generation = getAccountGeneration(), controller = new AbortController()
    let active = true
    const usagePromise = apiRequest(usageUrl(request, cursor), { signal: controller.signal })
    const regionsPromise = apiRequest(`/v2/admin/ai-regions?range=${encodeURIComponent(request.range)}`, { signal: controller.signal })
      .then(result => ({ ok: true, result }))
      .catch(failure => ({ ok: false, failure }))

    Promise.all([usagePromise, regionsPromise]).then(([result, regOutcome]) => {
      if (!active || id !== sequence.current || generation !== getAccountGeneration()) return
      setData(result)
      setOptions(result.options || { agents: [], models: [] })
      setError('')
      if (regOutcome.ok) {
        setRegions(Array.isArray(regOutcome.result?.items) ? regOutcome.result.items : [])
        setRegionServerSummary(regOutcome.result?.summary ?? null)
        setEnterpriseUsage(Array.isArray(regOutcome.result?.enterpriseUsage) ? regOutcome.result.enterpriseUsage : [])
        setRegionsError('')
      } else {
        setRegionServerSummary(null)
        setEnterpriseUsage([])
        setRegionsError(regOutcome.failure?.message || 'AI functional regions could not be loaded.')
      }
    }).catch(failure => {
      if (active && id === sequence.current && generation === getAccountGeneration()) setError([401, 403].includes(failure.status) ? 'Administrator access is required. Sign in with an authorized account.' : 'AI usage data could not be loaded. Please try again.')
    }).finally(() => { if (active && id === sequence.current && generation === getAccountGeneration()) setBusy(false) })
    return () => { active = false; controller.abort() }
  }, [request, cursor, reload])
  function start() { setBusy(true); setError(''); setData(null) }
  function apply(event) { event.preventDefault(); start(); setHistory([null]); setRequest(usageRequest(filters)) }
  function selectGlobalRange(nextRange) {
    const nextFilters = { ...filters, range: nextRange }
    setFilters(nextFilters)
    start()
    setHistory([null])
    setRequest(usageRequest(nextFilters))
  }
  function toggleEnterprise(key) {
    setExpandedEnterprises(prev => ({ ...prev, [key]: !prev[key] }))
  }
  function edit(key, value) { setFilters(current => ({ ...current, [key]: value, ...(key === 'provider' ? { model: '' } : {}) })) }
  function page(next) { start(); setHistory(current => next ? [...current, data.nextCursor] : current.slice(0, -1)) }
  const n = value => number(value, locale)
  const summary = data?.summary
  const platformSummary = buildPlatformRegionSummary(regionServerSummary, regions)
  const enterpriseGroups = groupEnterpriseUsage(enterpriseUsage)
  const providers = [...new Set(options.models.map(model => model.provider).filter(Boolean))]
  const dirty = Object.keys(initialFilters).some(key => filters[key] !== request[key])
  const date = value => new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value))
  const filterForm = <form className="cs-surface usage-filters" onSubmit={apply} aria-label={t('AI usage filters')}>
      <FormField label={t('Time range')}><select value={filters.range} onChange={e => edit('range', e.target.value)}>
        <option value="24h">{t('Last 24 hours')}</option><option value="7d">{t('Last 7 days')}</option><option value="30d">{t('Last 30 days')}</option><option value="366d">{t('Last 366 days')}</option>
      </select></FormField>
      <FormField label={t('Agent')}><select value={filters.agent} onChange={e => edit('agent', e.target.value)}><option value="">{t('All Agents')}</option>{options.agents.map(agent => <option value={agent.id} key={agent.id}>{agent.name}</option>)}</select></FormField>
      <FormField label={t('Provider')}><select value={filters.provider} onChange={e => edit('provider', e.target.value)}><option value="">{t('All providers')}</option>{providers.map(provider => <option key={provider}>{provider}</option>)}</select></FormField>
      <FormField label={t('Model')}><select value={filters.model} onChange={e => edit('model', e.target.value)}><option value="">{t('All models')}</option>{options.models.filter(model => !filters.provider || model.provider === filters.provider).map(model => <option value={model.model} key={model.model}>{model.model}</option>)}</select></FormField>
      <FormField label={t('Outcome')}><select value={filters.outcome} onChange={e => edit('outcome', e.target.value)}><option value="">{t('All outcomes')}</option>{Object.entries(outcomes).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></FormField>
      <Button type="submit" variant="primary" busy={busy}>{t('Apply filters')}</Button>
      <p className="cs-caption usage-filter-note">{t('Filters apply to the entire dashboard.')}</p>
      {dirty && <p className="cs-caption usage-filter-note">{t('Apply filters to update results.')}</p>}
      {options.truncated && <p className="cs-caption usage-filter-note">{t('Filter choices are limited to 100. Narrow the time range for other choices.')}</p>}
    </form>
  return <section className="cs-ui ai-usage core-flow">
    <header className="cs-page-header">
      <div><h1>{t('AI Usage')}</h1><p>{t('Monitor AI request volume, runtime health, latency and cost.')}</p></div>
      <div className="usage-range-bar" role="group" aria-label={t('Global reporting window')}>
        {rangeChoices.map(([value, label]) => (
          <Button
            key={value}
            type="button"
            variant={request.range === value ? 'primary' : 'quiet'}
            aria-pressed={request.range === value}
            onClick={() => selectGlobalRange(value)}
          >
            {t(label)}
          </Button>
        ))}
      </div>
    </header>

    {busy && <FeedbackPanel kind="loading">{t('Loading AI usage...')}</FeedbackPanel>}
    {error && <FeedbackPanel kind="error" title={t('AI usage unavailable')} action={<Button onClick={() => { start(); setReload(value => value + 1) }}>{t('Retry')}</Button>}>{t(error)}</FeedbackPanel>}
    {!busy && !error && data && <div className="cs-stack">
      {platformSummary && (() => {
        const totalReq = Number(platformSummary.totalRequests ?? 0)
        const okPct = totalReq > 0 ? Math.round((Number(platformSummary.succeeded ?? 0) / totalReq) * 100) : null
        const fallbackPct = totalReq > 0 ? Math.round((Number(platformSummary.fallback ?? 0) / totalReq) * 100) : null
        return (
          <section className="ai-regions-section ai-platform-strip" aria-label={t('Platform-wide AI metrics (all 5 regions)')}>
            <div className="ai-regions-header">
              <h2>{t('Platform-wide AI metrics (all 5 regions)')}</h2>
            </div>
            <dl className="usage-platform-kpis">
              <div className="cs-surface usage-kpi">
                <dt>{t('Total AI requests')}</dt>
                <dd className="usage-kpi-value">{n(platformSummary.totalRequests)}</dd>
                {okPct != null && <dd className="usage-kpi-sub">{okPct}% {t('succeeded')}</dd>}
              </div>
              <div className="cs-surface usage-kpi">
                <dt>{t('Succeeded / Fallback / Failed')}</dt>
                <dd className="usage-kpi-value">{n(platformSummary.succeeded)} / {n(platformSummary.fallback)} / {n(platformSummary.failed)}</dd>
                {fallbackPct != null && <dd className="usage-kpi-sub">{fallbackPct}% {t('fallback')}</dd>}
              </div>
              <div className="cs-surface usage-kpi">
                <dt>{t('Total tokens')}</dt>
                <dd className="usage-kpi-value">{n(platformSummary.totalTokens)}</dd>
              </div>
              <div className="cs-surface usage-kpi">
                <dt>{t('Estimated Cost')}</dt>
                <dd className="usage-kpi-value">{platformSummary.estimatedCostUsd == null ? '—' : money(platformSummary.estimatedCostUsd, locale, t)}</dd>
              </div>
              <div className="cs-surface usage-kpi">
                <dt>{t('Avg latency')}</dt>
                <dd className="usage-kpi-value">{platformSummary.avgLatencyMs == null ? '—' : `${n(platformSummary.avgLatencyMs)} ms`}</dd>
              </div>
            </dl>
          </section>
        )
      })()}
      <section className="ai-regions-section" aria-labelledby="ai-regions-heading">
        <div className="ai-regions-header">
          <h2 id="ai-regions-heading">{t('AI Functional Regions')}</h2>
        </div>
        {regionsError && (
          <FeedbackPanel kind="warning">{t(regionsError)}</FeedbackPanel>
        )}
        {regions.length > 0 && (
          <div className="ai-regions-grid">
            {regions.map(region => {
              const disabled = region.enabled === false || region.provider === 'DISABLED'
              const reqCount = Number(region.requests ?? 0)
              const fallbackCount = Number(region.fallback ?? 0)
              const failedCount = Number(region.failed ?? 0)
              return (
                <article key={region.regionKey} className="cs-surface ai-region-card">
                  <div className="ai-region-card-top">
                    <div className="ai-region-identity">
                      <span className="ai-region-icon" aria-hidden="true">
                        {region.managedBy === 'AGENT_BUILDER' ? <Bot size={17} /> : <Cpu size={17} />}
                      </span>
                      <div className="ai-region-title-wrap">
                        <h3>{region.displayName}</h3>
                        <span className="ai-region-provider-line">
                          {region.provider} · {region.modelName || t('Default model')}
                          {region.hasApiKey ? ` · ${t('Key saved')}` : ''}
                        </span>
                      </div>
                    </div>
                    <span className={`ai-region-status${disabled ? ' is-disabled' : ''}`}>
                      {t(disabled ? 'Disabled' : 'Active')}
                    </span>
                  </div>

                  <dl className="ai-region-stats ai-region-stats--compact">
                    <div>
                      <dt>{t('Requests')}</dt>
                      <dd>{n(reqCount)}</dd>
                    </div>
                    <div>
                      <dt>{t('Total tokens')}</dt>
                      <dd>{n(region.totalTokens ?? 0)}</dd>
                    </div>
                    <div>
                      <dt>{t('Estimated Cost')}</dt>
                      <dd>{region.estimatedCostUsd == null ? '—' : money(region.estimatedCostUsd, locale, t)}</dd>
                    </div>
                  </dl>

                  <div className="ai-region-card-footer">
                    {(fallbackCount > 0 || failedCount > 0) ? (
                      <span className="ai-region-health-note">
                        {fallbackCount > 0 && <span>{n(fallbackCount)} {t('fallback')}</span>}
                        {failedCount > 0 && <span className="ai-region-health-warn">{n(failedCount)} {t('failed')}</span>}
                      </span>
                    ) : (
                      <span className="ai-region-health-note">
                        {region.avgLatencyMs != null ? `${n(region.avgLatencyMs)} ms` : '—'}
                      </span>
                    )}
                    <div className="ai-region-card-actions">
                      <Button type="button" variant="secondary" icon={<BarChart3 size={14} />} onClick={() => setLogsRegion(region)}>
                        {t('Details')}
                      </Button>
                      <Button type="button" variant="quiet" icon={<Settings2 size={14} />} onClick={() => setConfigRegion(region)}>
                        {t('Configure API / Model')}
                      </Button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
      <section className="cs-surface ai-enterprise-usage-section" aria-labelledby="ai-enterprise-usage-heading">
        <div className="ai-regions-header">
          <h2 id="ai-enterprise-usage-heading">{t('Enterprise AI Consumption (Billing Readiness)')}</h2>
        </div>
        {enterpriseGroups.length > 0 ? (
          <div className="ai-region-logs-scroll">
            <table className="cs-table ai-enterprise-usage-table">
              <thead>
                <tr>
                  <th scope="col">{t('Enterprise')}</th>
                  <th scope="col">{t('AI Region')}</th>
                  <th scope="col" className="ai-usage-num">{t('Total requests')}</th>
                  <th scope="col" className="ai-usage-num">{t('AI requests')}</th>
                  <th scope="col" className="ai-usage-num">{t('Fallback')}</th>
                  <th scope="col" className="ai-usage-num">{t('Total tokens')}</th>
                  <th scope="col" className="ai-usage-num">{t('Estimated Cost')}</th>
                </tr>
              </thead>
              <tbody>
                {enterpriseGroups.map(group => {
                  const isExpanded = Boolean(expandedEnterprises[group.key])
                  return (
                    <Fragment key={group.key}>
                      <tr className="ai-enterprise-summary-row">
                        <th scope="row">
                          <button
                            type="button"
                            className="ai-enterprise-expand-btn"
                            aria-expanded={isExpanded}
                            onClick={() => toggleEnterprise(group.key)}
                          >
                            {isExpanded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                            <span>{group.enterpriseName || (group.enterpriseId != null ? `#${group.enterpriseId}` : t('Unknown enterprise'))}</span>
                          </button>
                        </th>
                        <td>
                          <span className="ai-region-meta-chip">
                            {group.regions.length === 1
                              ? (group.regions[0].regionKey || '—')
                              : `${group.regions.length} ${t('regions')}`}
                          </span>
                        </td>
                        <td className="ai-usage-num">{n(group.totalRequests)}</td>
                        <td className="ai-usage-num">{n(group.aiRequests)}</td>
                        <td className="ai-usage-num">{n(group.fallbackRequests)}</td>
                        <td className="ai-usage-num">{n(group.totalTokens)}</td>
                        <td className="ai-usage-num">
                          {group.estimatedCostUsd == null ? '—' : money(group.estimatedCostUsd, locale, t)}
                        </td>
                      </tr>
                      {isExpanded && group.regions.map((row, idx) => (
                        <tr key={`${group.key}-${row.regionKey ?? idx}`} className="ai-enterprise-detail-row">
                          <td className="ai-enterprise-detail-indent">{t('Region breakdown')}</td>
                          <td>
                            <span className="ai-region-meta-chip">{row.regionKey || '—'}</span>
                          </td>
                          <td className="ai-usage-num">{n(row.totalRequests ?? 0)}</td>
                          <td className="ai-usage-num">{n(row.aiRequests ?? 0)}</td>
                          <td className="ai-usage-num">{n(row.fallbackRequests ?? 0)}</td>
                          <td className="ai-usage-num">{n(row.totalTokens ?? 0)}</td>
                          <td className="ai-usage-num">
                            {row.estimatedCostUsd == null ? '—' : money(row.estimatedCostUsd, locale, t)}
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="cs-caption" role="status">
            {t('No enterprise AI consumption recorded for this reporting period.')}
          </p>
        )}
      </section>
      <p className="cs-caption" aria-label={t('Applied reporting interval')}>{date(data.from)} — {date(data.to)} · UTC{request.agent && <> · {options.agents.find(a => a.id === request.agent)?.name ?? t('Historical Agent')}</>}{request.provider && <> · {request.provider}</>}{request.model && <> · {request.model}</>}{request.outcome && <> · {t(outcomes[request.outcome])}</>}</p>
      <div className="usage-kpis" aria-label={t('AI usage key metrics')}>
        <section className="cs-surface usage-kpi"><h2>{t('Requests')}</h2><p className="usage-kpi-value">{n(summary.requests)}</p></section>
        <section className="cs-surface usage-kpi"><h2>{t('Estimated Cost')}</h2><p className="usage-kpi-value">{money(summary.recordedEstimatedCostUsd, locale, t)}</p><p className="cs-caption">{t(summary.recordedEstimatedCostUsd == null ? 'No recorded estimate' : summary.unknownCostExecutions || summary.partialCostExecutions ? 'Incomplete cost coverage' : 'Recorded estimate')}</p><details className="usage-coverage"><summary>{t('Coverage')}</summary><p className="cs-caption">{n(summary.estimatedCostExecutions)} {t('estimated')} · {n(summary.unknownCostExecutions)} {t('unavailable')} · {n(summary.partialCostExecutions)} {t('partial')} · {n(summary.notApplicableCostExecutions)} {t('not applicable')}</p><p>{t('Recorded generation subtotal in USD; not provider billing.')}</p></details></section>
        <section className="cs-surface usage-kpi"><h2>{t('Average Latency')}</h2><p className="usage-kpi-value">{summary.averageLatencyMs == null ? t('Not available') : n(summary.averageLatencyMs) + ' ms'}</p><p className="cs-caption">{n(summary.latencySamples)} {t('measured')} · {n(summary.missingLatencyExecutions)} {t('missing')}</p></section>
        <section className="cs-surface usage-kpi"><h2>{t('Failed / Refused')}</h2><p className="usage-kpi-value">{n(summary.failed)} / {n(summary.refused)}</p></section>
      </div>
      {!summary.requests ? <FeedbackPanel kind="empty" title={t('No AI usage records are available for this period.')}>{t('No executions match the selected filters. Change the filters or reporting interval.')}</FeedbackPanel> : <>
        <div className="usage-overview"><UsageTrend data={data.trend} unit={data.bucketUnit} />
          <section className="cs-surface"><h2>{t('Outcome health')}</h2><dl className="usage-outcomes">{[['succeeded', 'Succeeded'], ['failed', 'Failed'], ['refused', 'Refused'], ['cancelled', 'Cancelled'], ['pending', 'In progress']].map(([key, label]) => <div key={key} className={'usage-outcome usage-outcome--' + key}><dt>{t(label)}</dt><dd>{n(summary[key])}</dd></div>)}</dl></section>
        </div>
      </>}
    </div>}
    {filterForm}
    {!busy && !error && data && Boolean(summary.requests) && <div className="cs-stack">
        <UsageExecutions rows={data.executions} />
        <nav className="cs-actions usage-pagination" aria-label={t('Execution pagination')}><Button disabled={history.length === 1} onClick={() => page(false)}>{t('Previous page')}</Button><span>{t('Page')} {history.length}</span><Button disabled={!data.nextCursor} onClick={() => page(true)}>{t('Next page')}</Button></nav>
      <details className="cs-disclosure"><summary>{t('Metric definitions')}</summary><p className="cs-caption">{t('Agent Platform executions only: Student Chat, Admin Preview and KB Test. Legacy Syn and ingestion are excluded.')}</p><p className="cs-caption">{t('Latency is full execution latency in milliseconds, measured for finished executions only. Unknown cost is never zero; partial cost is not a complete total. Embedding costs are excluded.')}</p><p className="cs-caption">{t('Model identifies the selected model. Recorded model attempts describe actual calls; a selection alone does not imply a provider call.')}</p></details>
    </div>}
    {logsRegion && (
      <AiRegionLogsDialog region={logsRegion} onClose={() => setLogsRegion(null)} />
    )}
    {configRegion && (
      <AiRegionConfigDialog
        region={configRegion}
        onClose={() => setConfigRegion(null)}
        onSaved={updated => {
          if (updated?.regionKey) {
            setRegions(list => list.map(item => (item.regionKey === updated.regionKey ? { ...item, ...updated } : item)))
            setConfigRegion(updated)
          }
        }}
      />
    )}
  </section>
}
