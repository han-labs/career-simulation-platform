import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../../shared/api/httpClient.js'

export default function useProfileRead(path) {
  const [state, setState] = useState(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    if (path) apiRequest(path).then(data => {
      if (active) setState({ path, data })
    }).catch(error => {
      if (active) setState({ path, error })
    })
    return () => { active = false }
  }, [path, revision])
  const reload = useCallback(() => setRevision(value => value + 1), [])
  const update = useCallback(data => setState({ path, data }), [path])
  return { ...(state?.path === path ? state : {}), reload, update }
}
