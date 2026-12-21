import { useState } from 'react'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import { number } from './usageFormat.js'

const SERIES = [
  ['succeeded', 'Succeeded', 'usage-seg--succeeded'],
  ['refused', 'Refused', 'usage-seg--refused'],
  ['failed', 'Failed', 'usage-seg--failed'],
  ['other', 'Other / In progress', 'usage-seg--other'],
]

function normalizeBucket(bucket) {
  const succeeded = Math.max(0, Number(bucket?.succeeded ?? 0))
  const refused = Math.max(0, Number(bucket?.refused ?? 0))
  const failed = Math.max(0, Number(bucket?.failed ?? 0))
  const rawOther = Math.max(0, Number(bucket?.cancelled ?? 0)) + Math.max(0, Number(bucket?.pending ?? 0))
  const sum = succeeded + refused + failed + rawOther
  const requests = Math.max(Number(bucket?.requests ?? 0), sum)
  const other = sum === 0 && requests > 0 ? requests : rawOther
  return {
    startedAt: bucket?.startedAt ?? '',
    requests,
    succeeded,
    refused,
    failed,
    other,
  }
}

export default function UsageTrend({ data, unit = 'day' }) {
  const { t, locale } = useI18n()
  const [activeIndex, setActiveIndex] = useState(null)
  const n = value => number(value, locale)

  const localeCode = locale === 'vi' ? 'vi-VN' : 'en-GB'
  const formatAxis = value => {
    if (!value) return ''
    const opts = unit === 'hour'
      ? { timeZone: 'UTC', month: 'short', day: 'numeric', hour: '2-digit', hour12: false }
      : unit === 'month'
        ? { timeZone: 'UTC', month: 'short', year: 'numeric' }
        : { timeZone: 'UTC', month: 'short', day: 'numeric' }
    const formatted = new Intl.DateTimeFormat(localeCode, opts).format(new Date(value))
    return unit === 'hour' ? `${formatted}h` : formatted
  }

  const formatTooltip = value => {
    if (!value) return ''
    const opts = unit === 'hour'
      ? { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }
      : unit === 'month'
        ? { timeZone: 'UTC', month: 'long', year: 'numeric' }
        : { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }
    const formatted = new Intl.DateTimeFormat(localeCode, opts).format(new Date(value))
    return unit === 'hour' ? `${formatted} UTC` : `${formatted} · UTC`
  }

  const buckets = (Array.isArray(data) ? data : []).map(normalizeBucket)
  const max = Math.max(1, ...buckets.map(b => b.requests))
  const midTick = max > 1 ? Math.round(max / 2) : null
  const activeBucket = activeIndex != null ? buckets[activeIndex] ?? null : null
  const midBucket = buckets.length >= 4 ? buckets[Math.floor(buckets.length / 2)] : null

  const subtitle = unit === 'hour'
    ? 'Hourly buckets, UTC. Hover or focus a bar for outcome details.'
    : unit === 'month'
      ? 'Monthly buckets, UTC. Hover or focus a bar for outcome details.'
      : 'Daily buckets, UTC. Hover or focus a bar for outcome details.'

  return (
    <section className="cs-surface usage-trend">
      <div className="usage-trend-header">
        <div>
          <h2>{t('Request volume over time')}</h2>
          <p className="cs-caption">{t(subtitle)}</p>
        </div>
        <ul className="usage-trend-legend" aria-label={t('Outcome health')}>
          {SERIES.map(([key, label, segClass]) => (
            <li key={key}>
              <span className={`usage-legend-dot ${segClass}`} aria-hidden="true" />
              <span>{t(label)}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="usage-trend-tooltip" aria-live="polite">
        {activeBucket ? (
          <>
            <strong>{formatTooltip(activeBucket.startedAt)}</strong>
            <span>{t('Total')}: {n(activeBucket.requests)}</span>
            <span className="usage-tt-item">
              <i className="usage-legend-dot usage-seg--succeeded" aria-hidden="true" />
              {t('Succeeded')}: {n(activeBucket.succeeded)}
            </span>
            {activeBucket.refused > 0 && (
              <span className="usage-tt-item">
                <i className="usage-legend-dot usage-seg--refused" aria-hidden="true" />
                {t('Refused')}: {n(activeBucket.refused)}
              </span>
            )}
            {activeBucket.failed > 0 && (
              <span className="usage-tt-item">
                <i className="usage-legend-dot usage-seg--failed" aria-hidden="true" />
                {t('Failed')}: {n(activeBucket.failed)}
              </span>
            )}
            {activeBucket.other > 0 && (
              <span className="usage-tt-item">
                <i className="usage-legend-dot usage-seg--other" aria-hidden="true" />
                {t('Other / In progress')}: {n(activeBucket.other)}
              </span>
            )}
          </>
        ) : (
          <span className="cs-caption">
            {buckets.length
              ? `${formatAxis(buckets[0].startedAt)} — ${formatAxis(buckets.at(-1).startedAt)}`
              : t('No AI usage records are available for this period.')}
          </span>
        )}
      </div>

      <figure className="usage-trend-figure">
        <div className="usage-chart-frame">
          <div className="usage-y-axis" aria-hidden="true">
            <span>{n(max)}</span>
            {midTick != null && <span>{n(midTick)}</span>}
            <span>0</span>
          </div>
          <div className="usage-plot-wrap">
            <div className="usage-gridlines" aria-hidden="true">
              <span className="usage-gridline" />
              {midTick != null && <span className="usage-gridline" />}
            </div>
            <div
              className={'usage-bars' + (buckets.length > 40 ? ' usage-bars--dense' : '')}
              role="img"
              aria-label={t('Request volume stacked bar chart')}
            >
              {buckets.map((bucket, index) => {
                const heightPct = bucket.requests > 0 ? Math.max(4, (bucket.requests / max) * 100) : 0
                const summaryTitle = `${formatTooltip(bucket.startedAt)} — ${t('Total')}: ${bucket.requests} (${t('Succeeded')}: ${bucket.succeeded}, ${t('Refused')}: ${bucket.refused}, ${t('Failed')}: ${bucket.failed}, ${t('Other / In progress')}: ${bucket.other})`
                return (
                  <button
                    key={bucket.startedAt || index}
                    type="button"
                    className={'usage-bar-col' + (activeIndex === index ? ' is-active' : '')}
                    title={summaryTitle}
                    aria-label={summaryTitle}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseLeave={() => setActiveIndex(prev => (prev === index ? null : prev))}
                    onFocus={() => setActiveIndex(index)}
                    onBlur={() => setActiveIndex(prev => (prev === index ? null : prev))}
                  >
                    {bucket.requests > 0 && (
                      <span className="usage-bar-stack" style={{ height: `${heightPct}%` }}>
                        {SERIES.map(([key, , segClass]) => {
                          const val = bucket[key]
                          if (!val) return null
                          const pct = (val / bucket.requests) * 100
                          return (
                            <span
                              key={key}
                              className={`usage-bar-seg ${segClass}`}
                              style={{ height: `${pct}%` }}
                            />
                          )
                        })}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <figcaption className="usage-trend-range">
          <span>{buckets.length ? formatAxis(buckets[0].startedAt) : ''}</span>
          {midBucket && <span>{formatAxis(midBucket.startedAt)}</span>}
          <span>{buckets.length ? formatAxis(buckets.at(-1).startedAt) : ''}</span>
        </figcaption>
      </figure>
    </section>
  )
}
