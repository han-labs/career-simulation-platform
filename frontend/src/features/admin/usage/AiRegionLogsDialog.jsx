import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import Button from '../../../shared/ui/Button.jsx'
import Dialog from '../../../shared/ui/Dialog.jsx'
import FeedbackPanel from '../../../shared/ui/FeedbackPanel.jsx'
import { money, number } from './usageFormat.js'

const OUTCOME_FILTERS = [
  ['ALL', 'All outcomes'],
  ['SUCCEEDED', 'Succeeded'],
  ['FALLBACK', 'Fallback'],
  ['FAILED', 'Failed'],
  ['REFUSED', 'Refused'],
]

export default function AiRegionLogsDialog({ region, onClose }) {
  const { t, locale } = useI18n()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [outcomeFilter, setOutcomeFilter] = useState('ALL')
  const [reloadTick, setReloadTick] = useState(0)

  const regionKey = region?.regionKey

  useEffect(() => {
    if (!regionKey) return undefined
    const controller = new AbortController()
    let active = true
    const outcomeParam = outcomeFilter && outcomeFilter !== 'ALL' ? `&outcome=${encodeURIComponent(outcomeFilter)}` : ''
    apiRequest(`/v2/admin/ai-regions/${encodeURIComponent(regionKey)}/logs?limit=25${outcomeParam}`, {
      signal: controller.signal,
    })
      .then(data => {
        if (!active) return
        setItems(Array.isArray(data?.items) ? data.items : [])
        setError('')
      })
      .catch(failure => {
        if (!active) return
        setError(failure.message || t('Could not load region logs.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [regionKey, outcomeFilter, reloadTick, t])

  const dateFmt = new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    dateStyle: 'short',
    timeStyle: 'medium',
  })

  return (
    <Dialog
      className="ai-region-dialog ai-region-dialog--wide"
      title={`${t('Execution logs')} · ${region?.displayName || regionKey}`}
      description={region?.description || undefined}
      closeLabel={t('Close')}
      onRequestClose={onClose}
    >
      <div className="ai-region-modal-body">
        <dl className="ai-region-stats ai-region-modal-kpis">
          <div>
            <dt>{t('Requests')}</dt>
            <dd>{number(region?.requests ?? 0, locale)}</dd>
          </div>
          <div>
            <dt>{t('Succeeded')}</dt>
            <dd>{number(region?.succeeded ?? 0, locale)}</dd>
          </div>
          <div>
            <dt>{t('Fallback')}</dt>
            <dd>{number(region?.fallback ?? 0, locale)}</dd>
          </div>
          <div>
            <dt>{t('Failed')}</dt>
            <dd>{number(region?.failed ?? 0, locale)}</dd>
          </div>
          <div>
            <dt>{t('Avg latency')}</dt>
            <dd>{region?.avgLatencyMs != null ? `${number(region.avgLatencyMs, locale)} ms` : '—'}</dd>
          </div>
          <div>
            <dt>{t('Estimated Cost')}</dt>
            <dd>{region?.estimatedCostUsd == null ? '—' : money(region.estimatedCostUsd, locale, t)}</dd>
          </div>
        </dl>
        <div className="ai-region-modal-toolbar">
          <div className="ai-region-modal-meta">
            <span className="cs-caption">
              {regionKey} · {region?.provider || 'SYSTEM_DEFAULT'}
            </span>
            <div className="ai-region-filter-pills" role="group" aria-label={t('Outcome filter')}>
              {OUTCOME_FILTERS.map(([val, label]) => (
                <Button
                  key={val}
                  type="button"
                  variant={outcomeFilter === val ? 'primary' : 'quiet'}
                  aria-pressed={outcomeFilter === val}
                  disabled={loading}
                  onClick={() => {
                    if (outcomeFilter === val) return
                    setLoading(true)
                    setError('')
                    setOutcomeFilter(val)
                  }}
                >
                  {t(label)}
                </Button>
              ))}
            </div>
          </div>
          <Button
            type="button"
            variant="quiet"
            icon={<RefreshCw size={15} />}
            disabled={loading}
            onClick={() => {
              setLoading(true)
              setError('')
              setReloadTick(n => n + 1)
            }}
          >
            {t('Refresh')}
          </Button>
        </div>

        {loading && <FeedbackPanel kind="loading">{t('Loading region logs…')}</FeedbackPanel>}
        {!loading && error && (
          <FeedbackPanel
            kind="error"
            action={
              <Button
                type="button"
                onClick={() => {
                  setLoading(true)
                  setError('')
                  setReloadTick(n => n + 1)
                }}
              >
                {t('Retry')}
              </Button>
            }
          >
            {t(error)}
          </FeedbackPanel>
        )}

        {!loading && !error && items.length === 0 && (
          <FeedbackPanel kind="empty">{t('No recent executions recorded for this AI region.')}</FeedbackPanel>
        )}

        {!loading && !error && items.length > 0 && (
          <div className="ai-region-logs-scroll">
            <table className="usage-table ai-region-logs-table">
              <thead>
                <tr>
                  <th scope="col">{t('Time')}</th>
                  <th scope="col">{t('Outcome')}</th>
                  <th scope="col">{t('Provider')}</th>
                  <th scope="col">{t('Model')}</th>
                  <th scope="col">{t('Latency')}</th>
                  <th scope="col">{t('Summary')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map(row => (
                  <tr key={row.id}>
                    <td data-label={t('Time')}>
                      {row.createdAt ? dateFmt.format(new Date(row.createdAt)) : '—'}
                    </td>
                    <td data-label={t('Outcome')}>
                      <span className={`ai-region-outcome ai-region-outcome--${String(row.outcome || '').toLowerCase()}`}>
                        {row.outcome || '—'}
                      </span>
                    </td>
                    <td data-label={t('Provider')}>{row.provider || '—'}</td>
                    <td data-label={t('Model')}>{row.modelName || '—'}</td>
                    <td data-label={t('Latency')}>
                      {row.latencyMs != null ? `${row.latencyMs} ms` : '—'}
                    </td>
                    <td data-label={t('Summary')}>
                      <span>{row.summary || '—'}</span>
                      {row.referenceId && <small>{row.referenceId}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Dialog>
  )
}
