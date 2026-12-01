import { useEffect, useState } from 'react'
import { apiRequest } from '../../shared/api/httpClient.js'

export function useAnalyticsRead(path) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    apiRequest(path, { signal: controller.signal }).then(
      data => { if (!controller.signal.aborted) setResult({ path, revision, data }) },
      error => { if (!controller.signal.aborted) setResult({ path, revision, error }) },
    )
    return () => controller.abort()
  }, [path, revision])
  const current = result?.path === path && result.revision === revision ? result : null
  return { ...current, loading: Boolean(path && !current), refresh: () => setRevision(value => value + 1) }
}
