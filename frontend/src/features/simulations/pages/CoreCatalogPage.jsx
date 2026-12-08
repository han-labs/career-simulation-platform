import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import SimulationCatalog from '../components/SimulationCatalog.jsx'
import './jobCatalog.css'

const DEFAULT_SORT = 'ID_ASC'
const EXPERIENCE_LEVELS = ['Intern', 'Fresher', 'Junior', 'Mid-level', 'Senior', 'Lead']

function supportedQuery(searchParams) {
  return {
    q: searchParams.get('q') ?? '',
    careerTrack: searchParams.get('careerTrack') ?? '',
    experienceLevel: searchParams.get('experienceLevel') ?? '',
    workMode: searchParams.get('workMode') ?? '',
    sort: searchParams.get('sort') || DEFAULT_SORT,
    cursor: searchParams.get('cursor') ?? '',
  }
}

export default function CoreCatalogPage() {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryString = searchParams.toString()
  const query = supportedQuery(searchParams)
  const [state, setState] = useState({ requestPath: null, status: 'loading', page: null })
  const [retry, setRetry] = useState(0)
  const [tracks, setTracks] = useState({ status: 'ready', values: [] })

  const requestPath = useMemo(() => {
    const current = supportedQuery(new URLSearchParams(queryString))
    const params = new URLSearchParams({ paged: 'true', limit: '12', industry: 'IT', sort: current.sort })
    for (const key of ['q', 'careerTrack', 'experienceLevel', 'workMode', 'cursor']) {
      if (current[key]) params.set(key, current[key])
    }
    return `/v2/scenarios?${params}`
  }, [queryString])

  useEffect(() => {
    let active = true
    apiRequest(requestPath)
      .then(page => { if (active) setState({ requestPath, status: 'ready', page }) })
      .catch(() => { if (active) setState({ requestPath, status: 'error', page: null }) })
    return () => { active = false }
  }, [requestPath, retry])

  useEffect(() => {
    let active = true
    apiRequest('/v2/scenarios?industry=IT&limit=100')
      .then(items => {
        if (!active || !Array.isArray(items)) return
        const values = [...new Set(items.map(item => item.metadata?.careerTrack).filter(Boolean))]
          .sort((a, b) => a.localeCompare(b))
        setTracks({ status: 'ready', values })
      })
      .catch(() => { if (active) setTracks({ status: 'error', values: [] }) })
    return () => { active = false }
  }, [retry])

  function search(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const next = new URLSearchParams({ industry: 'IT', sort: data.sort || DEFAULT_SORT })
    for (const key of ['q', 'careerTrack', 'experienceLevel', 'workMode']) {
      const value = data[key]?.trim()
      if (value) next.set(key, value)
    }
    setSearchParams(next)
  }

  function clearFilters() {
    setSearchParams({ industry: 'IT', sort: DEFAULT_SORT })
  }

  function moveToCursor(cursor) {
    const next = new URLSearchParams(searchParams)
    if (cursor) next.set('cursor', cursor)
    else next.delete('cursor')
    next.set('industry', 'IT')
    if (!next.get('sort')) next.set('sort', DEFAULT_SORT)
    setSearchParams(next)
  }

  const currentState = state.requestPath === requestPath ? state : { status: 'loading', page: null }
  const jobs = currentState.page?.items?.map(item => ({
    id: item.slug,
    title: item.metadata.title,
    description: item.metadata.summary,
    targetRole: item.metadata.targetRole,
    careerTrack: item.metadata.careerTrack,
    estimatedMinutes: item.metadata.estimatedMinutes,
    difficulty: item.metadata.difficulty,
    experienceLevel: item.metadata.experienceLevel,
    workMode: item.metadata.workMode,
    location: item.metadata.location,
    salaryMin: item.metadata.salaryMin,
    salaryMax: item.metadata.salaryMax,
    salaryCurrency: item.metadata.salaryCurrency,
    salaryNegotiable: item.metadata.salaryNegotiable,
    applicationDeadline: item.metadata.applicationDeadline,
    experienceMode: item.metadata.experienceMode,
    taskOutline: item.taskOutline || [],
    translations: item.metadata.translations,
    enterpriseName: item.enterpriseName,
    industryCode: item.industryCode,
    media: item.media,
  })) ?? []
  const hasSearchCriteria = Boolean(query.q || query.careerTrack || query.experienceLevel || query.workMode)

  return (
    <section className="catalog-page section-shell core-flow core-catalog browse-page">
      <header className="core-catalog__header browse-heading">
        <h1>{t('IT Jobs')}</h1>
        <p>{t('Apply with a short practical job experience to understand the role and show your skills beyond a CV.')}</p>
      </header>

      <form id="core-catalog-filters" className="job-catalog-filters" key={queryString} onSubmit={search}>
        <label>
          <span>{t('Search jobs')}</span>
          <input
            name="q"
            maxLength={200}
            type="search"
            defaultValue={query.q}
            placeholder={t('Search by job title, company, or skill')}
          />
        </label>

        <label>
          <span>{t('Career track')}</span>
          <select name="careerTrack" defaultValue={query.careerTrack}>
            <option value="">{t('All career tracks')}</option>
            {query.careerTrack && !tracks.values.includes(query.careerTrack) && (
              <option value={query.careerTrack}>{t(query.careerTrack)}</option>
            )}
            {tracks.values.map(track => (
              <option key={track} value={track}>{t(track)}</option>
            ))}
          </select>
        </label>

        <label>
          <span>{t('Experience level')}</span>
          <select name="experienceLevel" defaultValue={query.experienceLevel}>
            <option value="">{t('All levels')}</option>
            {EXPERIENCE_LEVELS.map(level => (
              <option key={level} value={level}>{level}</option>
            ))}
          </select>
        </label>

        <label>
          <span>{t('Work mode')}</span>
          <select name="workMode" defaultValue={query.workMode}>
            <option value="">{t('All work modes')}</option>
            <option value="ONSITE">{t('Onsite')}</option>
            <option value="HYBRID">{t('Hybrid')}</option>
            <option value="REMOTE">{t('Remote')}</option>
          </select>
        </label>

        <label>
          <span>{t('Sort by')}</span>
          <select name="sort" defaultValue={query.sort}>
            <option value="ID_ASC">{t('Default order')}</option>
            <option value="NEWEST">{t('Newest')}</option>
            <option value="DEADLINE_ASC">{t('Closing soon')}</option>
            <option value="DURATION_ASC">{t('Duration')}</option>
          </select>
        </label>

        <div className="job-catalog-actions">
          <button className="button" type="submit">{t('Search')}</button>
          {hasSearchCriteria && (
            <button className="button button--secondary" type="button" onClick={clearFilters}>
              {t('Clear filters')}
            </button>
          )}
        </div>
      </form>

      <SimulationCatalog
        variant="core"
        status={currentState.status}
        simulations={jobs}
        emptyState={hasSearchCriteria ? 'no-match' : 'empty'}
        onClear={clearFilters}
        onRetry={() => { setState({ requestPath, status: 'loading', page: null }); setRetry(value => value + 1) }}
      />

      {currentState.status === 'ready' && (currentState.page?.nextCursor || query.cursor) && (
        <nav className="core-catalog__pagination" aria-label={t('Job catalogue pages')}>
          {query.cursor && (
            <button className="button button--secondary" type="button" onClick={() => moveToCursor('')}>
              {t('First page')}
            </button>
          )}
          {currentState.page?.nextCursor && (
            <button className="button" type="button" onClick={() => moveToCursor(currentState.page.nextCursor)}>
              {t('Next page')}
            </button>
          )}
        </nav>
      )}
    </section>
  )
}
