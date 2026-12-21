import { useI18n } from '../../../shared/i18n/useI18n.js'
import FormField from '../../../shared/ui/FormField.jsx'
import StatusBadge from '../../../shared/ui/StatusBadge.jsx'
import { executionCost, number } from './usageFormat.js'

const labels = {
  SUCCEEDED: 'Succeeded',
  FAILED: 'Failed',
  REFUSED: 'Refused',
  CANCELLED: 'Cancelled',
  ACCEPTED: 'Accepted',
  RUNNING: 'Running',
}

const categories = new Set([
  'TIMEOUT_OR_TRANSPORT',
  'PROVIDER_REJECTED',
  'PROVIDER_RATE_LIMITED',
  'PROVIDER_UNAVAILABLE',
  'PROVIDER_NOT_CONFIGURED',
  'PROVIDER_CLIENT_UNAVAILABLE',
  'PROVIDER_AUTH_REJECTED',
  'PROVIDER_PERMISSION_REJECTED',
  'PROVIDER_PAYMENT_REQUIRED',
  'PROVIDER_MODEL_UNAVAILABLE',
  'PROVIDER_DISABLED',
  'PROVIDER_HTTP_UNAVAILABLE',
  'PROVIDER_NETWORK_UNAVAILABLE',
  'PROVIDER_TRANSPORT_DEADLINE',
  'MALFORMED_OUTPUT',
  'UNAVAILABLE_TOOL',
  'EMPTY_EVIDENCE',
  'CONSENT_REVOKED',
  'ITERATION_LIMIT',
  'EXECUTION_FAILED',
  'EXTERNAL_AI_CONSENT_REQUIRED',
  'INSUFFICIENT_EVIDENCE',
  'REFUSED',
  'OTHER',
])

const ALLOWED_NATIVE_TOOLS = ['kb.search', 'assessment.lookup', 'simulation.explore', 'simulation.myEvidence', 'profile.me', 'jobs.recommend', 'UNKNOWN']

export default function UsageExecutions({ rows, sort = 'newest', onSortChange }) {
  const { t, locale } = useI18n()
  const n = value => value == null ? t('Not available') : number(value, locale)
  const date = value => new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value))

  return (
    <section className="cs-surface usage-executions">
      <div className="usage-executions-header">
        <div>
          <h2>{t('Jobi Agent Execution Audit')}</h2>
          <p className="cs-caption">
            {t('Token, model and outcome audit log for Jobi Agent conversations and Admin Preview. Operational metadata only.')}
          </p>
        </div>
        {onSortChange && (
          <div className="usage-sort-wrap">
            <FormField label={t('Sort')}>
              <select value={sort} onChange={e => onSortChange(e.target.value)}>
                <option value="newest">{t('Newest first')}</option>
                <option value="oldest">{t('Oldest first')}</option>
                <option value="latency_desc">{t('Highest latency')}</option>
                <option value="cost_desc">{t('Highest cost')}</option>
              </select>
            </FormField>
          </div>
        )}
      </div>
      {!rows.length && <p>{t('No executions remain on this page. Return to the previous page or apply filters again.')}</p>}
      <table className="usage-table" role="table">
        <caption>{t('Agent Platform execution audit (UTC)')}</caption>
        <thead>
          <tr>
            {['Time', 'Agent', 'Model', 'Tools', 'Latency', 'Tokens', 'Cost', 'Outcome'].map(label => (
              <th key={label} scope="col">{t(label)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const cost = executionCost(row.costStatus, row.estimatedCostUsd, locale, t)
            return (
              <tr key={row.id}>
                <td data-label={t('Time')}><time dateTime={row.startedAt}>{date(row.startedAt)}</time></td>
                <td data-label={t('Agent')}>
                  {row.agentName ?? t(row.mode === 'KB_TEST' ? 'Knowledge Base test' : 'Historical Agent')}
                  <details className="usage-details">
                    <summary>{t('Details')}</summary>
                    <dl className="cs-metadata">
                      <div><dt>{t('Execution ID')}</dt><dd><code>{row.id}</code></dd></div>
                      <div><dt>{t('Execution mode')}</dt><dd>{row.mode}</dd></div>
                      <div><dt>{t('Configuration ID')}</dt><dd><code>{row.configurationId ?? t('Not applicable')}</code></dd></div>
                      <div><dt>{t('Configuration version')}</dt><dd>{row.configurationVersion ?? t('Not available')}</dd></div>
                      <div><dt>{t('Prompt fingerprint')}</dt><dd><code>{row.promptHash ?? t('Not available')}</code></dd></div>
                      <div><dt>{t('Recorded model attempts')}</dt><dd>{n(row.modelAttempts)}</dd></div>
                      {row.effectiveModel && <div><dt>{t('Effective model')}</dt><dd>{row.effectiveModel}</dd></div>}
                      {row.fallbackReasons?.length > 0 && (
                        <div>
                          <dt>{t('Fallback reason')}</dt>
                          <dd>
                            {row.fallbackReasons
                              .filter(reason => ['PROVIDER_MODEL_UNAVAILABLE', 'PROVIDER_HTTP_UNAVAILABLE', 'PROVIDER_RATE_LIMITED', 'PROVIDER_TRANSPORT_DEADLINE', 'PROVIDER_NETWORK_UNAVAILABLE', 'PROVIDER_REJECTED', 'STRUCTURED_OUTPUT_INVALID'].includes(reason))
                              .join(' · ')}
                          </dd>
                        </div>
                      )}
                      <div><dt>{t('Server retrieval calls')}</dt><dd>{n(row.serverRetrievalCount)}</dd></div>
                      <div><dt>{t('Native tools')}</dt><dd>{row.tools?.filter(tool => ALLOWED_NATIVE_TOOLS.includes(tool)).join(' · ') || t('None')}</dd></div>
                      <div><dt>{t('Provider')}</dt><dd>{row.provider ?? t('Not available')}</dd></div>
                      {row.failureCategory && (
                        <div>
                          <dt>{t('Failure or refusal category')}</dt>
                          <dd>{categories.has(row.failureCategory) ? row.failureCategory : t('Other')}</dd>
                        </div>
                      )}
                    </dl>
                  </details>
                </td>
                <td data-label={t('Model')}><span>{row.model ?? t(row.costStatus === 'NOT_APPLICABLE' ? 'No answer model' : 'Not available')}</span></td>
                <td data-label={t('Tools')}>{n(row.nativeToolCount)}</td>
                <td data-label={t('Latency')}>{row.finishedAt && row.latencyMs != null ? `${n(row.latencyMs)} ms` : t('Not available')}</td>
                <td data-label={t('Tokens')}>{row.costStatus === 'NOT_APPLICABLE' ? t('Not applicable') : <>{t('In')}: {n(row.inputTokens)}<small>{t('Out')}: {n(row.outputTokens)}</small></>}</td>
                <td data-label={t('Cost')}>{cost.value}{cost.label && <small>{cost.label}</small>}</td>
                <td data-label={t('Outcome')}>
                  <StatusBadge tone={row.outcome === 'SUCCEEDED' ? 'success' : row.outcome === 'FAILED' ? 'danger' : row.outcome === 'REFUSED' ? 'warning' : 'info'}>
                    {t(labels[row.outcome] ?? 'Unknown')}
                  </StatusBadge>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
