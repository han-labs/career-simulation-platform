import { useRef, useState } from 'react'
import { command } from '../../shared/api/coreApi.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import Button from '../../shared/ui/Button.jsx'
import { useAnalyticsRead } from './useAnalyticsRead.js'

export default function ApplicationReview({ path }) {
  const { t } = useI18n()
  const result = useAnalyticsRead(path)
  const [saved, setSaved] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const saving = useRef(false)
  const review = saved ?? result.data
  const label = review?.reviewedAt ? 'Review completed' :
    review?.reviewStartedAt ? 'Employer reviewing' : 'Waiting for review'

  async function update() {
    if (saving.current || failed || !review || review.reviewedAt) return
    saving.current = true
    setBusy(true)
    try {
      setSaved(await command(path, { stage: review.reviewStartedAt ? 'REVIEWED' : 'REVIEWING' }, undefined, 'PUT'))
    } catch {
      setFailed(true)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  function refresh() {
    setFailed(false)
    setSaved(null)
    result.refresh()
  }

  return <section className="analytics-application-review" aria-labelledby="analytics-review-heading">
    <h3 id="analytics-review-heading">{t('Employer review')}</h3>
    {result.loading && <p role="status">{t('Loading review progress…')}</p>}
    {result.error && <p role="alert">{t('Review progress could not be loaded.')}</p>}
    {failed && <p role="alert">{t('Review progress could not be saved. Refresh to check the current status.')}</p>}
    {(result.error || failed) && <Button onClick={refresh}>{t('Refresh')}</Button>}
    {review && <>
      <p role="status">{t(label)}</p>
      {!review.reviewedAt && !failed && <Button busy={busy} onClick={update}>
        {t(review.reviewStartedAt ? 'Mark as reviewed' : 'Start review')}
      </Button>}
    </>}
  </section>
}
