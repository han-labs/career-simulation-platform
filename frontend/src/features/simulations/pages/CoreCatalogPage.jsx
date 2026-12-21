import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Compass, Layers, MapPin, Search, SlidersHorizontal, X } from 'lucide-react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { apiRequest } from '../../../shared/api/httpClient.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import AuthPromptDialog from '../../../shared/ui/AuthPromptDialog.jsx'
import { savedExperiences } from '../../profiles/profileApi.js'
import useProfileRead from '../../profiles/useProfileRead.js'
import RecommendedJobsSection from '../components/RecommendedJobsSection.jsx'
import SimulationCatalog from '../components/SimulationCatalog.jsx'
import {
  canonicalLocationKey,
  extractLocationOptions,
  formatExploreHours,
  localizeLocation,
  normalizeJobCardItem,
} from '../utils/jobPresentation.js'
import './jobCatalog.css'

const DEFAULT_SORT = 'NEWEST'
const EXPERIENCE_LEVELS = ['Intern', 'Fresher', 'Junior', 'Mid-level', 'Senior', 'Lead']
const EXPLORE_DURATION_OPTIONS = [
  { value: '', labelKey: 'Any duration' },
  { value: '60', minutes: 60 },
  { value: '90', minutes: 90 },
  { value: '120', minutes: 120 },
  { value: '180', minutes: 180 },
]

function supportedQuery(searchParams) {
  const hasExplore = searchParams.get('hasExplore') ?? ''
  return {
    q: searchParams.get('q') ?? '',
    location: searchParams.get('location') ?? '',
    careerTrack: searchParams.get('careerTrack') ?? '',
    experienceLevel: searchParams.get('experienceLevel') ?? '',
    workMode: searchParams.get('workMode') ?? '',
    hasExplore,
    maxMinutes: hasExplore === 'false' ? '' : (searchParams.get('maxMinutes') ?? ''),
    sort: searchParams.get('sort') || DEFAULT_SORT,
    cursor: searchParams.get('cursor') ?? '',
  }
}

export default function CoreCatalogPage() {
  const { t, locale } = useI18n()
  const outlet = useOutletContext()
  const role = outlet?.role
  const [searchParams, setSearchParams] = useSearchParams()
  const queryString = searchParams.toString()
  const query = supportedQuery(searchParams)
  const [state, setState] = useState({ requestPath: null, status: 'loading', page: null })
  const [retry, setRetry] = useState(0)
  const [catalogMeta, setCatalogMeta] = useState({ status: 'ready', tracks: [], jobs: [] })
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [showAllTracks, setShowAllTracks] = useState(false)
  const [saveBusyId, setSaveBusyId] = useState('')
  const [saveError, setSaveError] = useState('')
  const [authDialogOpen, setAuthDialogOpen] = useState(false)
  const pendingPageScroll = useRef(false)

  const savedList = useProfileRead(role === 'STUDENT' ? savedExperiences : null)
  const savedIds = useMemo(
    () => new Set((savedList.data || []).map(item => String(item.id))),
    [savedList.data],
  )

  const requestPath = useMemo(() => {
    const current = supportedQuery(new URLSearchParams(queryString))
    const params = new URLSearchParams({ paged: 'true', limit: '12', industry: 'IT', sort: current.sort })
    for (const key of ['q', 'location', 'careerTrack', 'experienceLevel', 'workMode', 'hasExplore', 'maxMinutes', 'cursor']) {
      if (current[key]) params.set(key, current[key])
    }
    return `/v2/scenarios?${params}`
  }, [queryString])

  useEffect(() => {
    let active = true
    apiRequest(requestPath)
      .then(page => {
        if (active) setState({ requestPath, status: 'ready', page })
      })
      .catch(() => {
        if (active) setState({ requestPath, status: 'error', page: null })
      })
    return () => {
      active = false
    }
  }, [requestPath, retry])

  useEffect(() => {
    let active = true
    apiRequest('/v2/scenarios?industry=IT&limit=100')
      .then(items => {
        if (!active || !Array.isArray(items)) return
        const normalizedJobs = items.map(item => ({
          ...item.metadata,
          location: item.metadata?.location,
          workMode: item.metadata?.workMode,
          careerTrack: item.metadata?.careerTrack,
        }))
        const tracks = [...new Set(normalizedJobs.map(item => item.careerTrack).filter(Boolean))]
          .sort((a, b) => a.localeCompare(b))
        setCatalogMeta({ status: 'ready', tracks, jobs: normalizedJobs })
      })
      .catch(() => {
        if (active) setCatalogMeta({ status: 'error', tracks: [], jobs: [] })
      })
    return () => {
      active = false
    }
  }, [retry])

  const locationOptions = useMemo(
    () => extractLocationOptions(catalogMeta.jobs, locale),
    [catalogMeta.jobs, locale],
  )
  const activeLocationKey = canonicalLocationKey(query.location)

  const visibleTracks = useMemo(() => {
    if (showAllTracks || catalogMeta.tracks.length <= 5) return catalogMeta.tracks
    const top = catalogMeta.tracks.slice(0, 5)
    if (query.careerTrack && catalogMeta.tracks.includes(query.careerTrack) && !top.includes(query.careerTrack)) {
      return [query.careerTrack, ...top.slice(0, 4)]
    }
    return top
  }, [catalogMeta.tracks, showAllTracks, query.careerTrack])

  function updateFilters(patch) {
    const next = new URLSearchParams(searchParams)
    next.set('industry', 'IT')
    if (!next.get('sort')) next.set('sort', DEFAULT_SORT)
    next.delete('cursor')

    for (const [key, raw] of Object.entries(patch)) {
      const value = typeof raw === 'string' ? raw.trim() : raw
      if (value) next.set(key, value)
      else next.delete(key)
    }

    if (next.get('hasExplore') === 'false') {
      next.delete('maxMinutes')
    }
    setSearchParams(next)
  }

  function search(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    updateFilters({
      q: data.q ?? '',
      location: data.location ?? '',
      careerTrack: data.careerTrack ?? '',
    })
  }

  function clearFilters() {
    setSearchParams({ industry: 'IT', sort: DEFAULT_SORT })
  }

  useEffect(() => {
    if (!pendingPageScroll.current || state.requestPath !== requestPath || state.status === 'loading') return
    pendingPageScroll.current = false
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      } catch {
        window.scrollTo(0, 0)
      }
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.scrollTop = 0
      if (document.body) document.body.scrollTop = 0
    }
  }, [state.status, state.requestPath, requestPath])

  function moveToCursor(cursor) {
    const next = new URLSearchParams(searchParams)
    if (cursor) next.set('cursor', cursor)
    else next.delete('cursor')
    next.set('industry', 'IT')
    if (!next.get('sort')) next.set('sort', DEFAULT_SORT)
    pendingPageScroll.current = true
    setSearchParams(next)
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
      try {
        window.scrollTo({ top: 0, left: 0, behavior: reduced ? 'auto' : 'smooth' })
      } catch {
        window.scrollTo(0, 0)
      }
    }
  }

  async function handleToggleSave(card) {
    if (role !== 'STUDENT') {
      setAuthDialogOpen(true)
      return
    }
    const targetId = String(card.scenarioId ?? card.id)
    const currentlySaved = savedIds.has(targetId)
    setSaveBusyId(targetId)
    setSaveError('')
    try {
      await apiRequest(`${savedExperiences}/${encodeURIComponent(targetId)}`, {
        method: currentlySaved ? 'DELETE' : 'PUT',
      })
      const current = Array.isArray(savedList.data) ? savedList.data : []
      savedList.update(
        currentlySaved
          ? current.filter(item => String(item.id) !== targetId)
          : [...current, { id: targetId, slug: card.slug, metadata: card, media: card.media }],
      )
    } catch (err) {
      if (err?.status === 401) {
        setAuthDialogOpen(true)
      } else {
        setSaveError(err?.message || t('Could not update saved job.'))
      }
    } finally {
      setSaveBusyId('')
    }
  }

  const currentState = state.requestPath === requestPath ? state : { status: 'loading', page: null }
  const jobs = (currentState.page?.items ?? []).map(item => normalizeJobCardItem(item)).filter(Boolean)

  const totalCount = currentState.page?.totalCount ?? jobs.length
  const hasMoreWithoutTotal = currentState.page?.totalCount == null && Boolean(currentState.page?.nextCursor)
  const totalDisplay = hasMoreWithoutTotal ? `${totalCount}+` : String(totalCount)
  const isSingleJob = !hasMoreWithoutTotal && totalCount === 1

  const activeFilterChips = []
  if (query.q) activeFilterChips.push({ key: 'q', label: `${t('Keyword')}: "${query.q}"` })
  if (query.location) {
    activeFilterChips.push({
      key: 'location',
      label: `${t('Location')}: ${localizeLocation(query.location, locale) || query.location}`,
    })
  }
  if (query.careerTrack) activeFilterChips.push({ key: 'careerTrack', label: `${t('Career track')}: ${t(query.careerTrack)}` })
  if (query.experienceLevel) activeFilterChips.push({ key: 'experienceLevel', label: `${t('Experience level')}: ${query.experienceLevel}` })
  if (query.workMode) {
    const modeLabel = query.workMode === 'ONSITE' ? t('Onsite') : query.workMode === 'HYBRID' ? t('Hybrid') : t('Remote')
    activeFilterChips.push({ key: 'workMode', label: `${t('Work mode')}: ${modeLabel}` })
  }
  if (query.hasExplore === 'true') {
    activeFilterChips.push({ key: 'hasExplore', label: t('Includes Job Explore') })
  } else if (query.hasExplore === 'false') {
    activeFilterChips.push({ key: 'hasExplore', label: t('CV only') })
  }
  if (query.maxMinutes) {
    activeFilterChips.push({
      key: 'maxMinutes',
      label: `${t('Explore duration')}: ≤ ${formatExploreHours(Number(query.maxMinutes), t, locale).replace('~', '')}`,
    })
  }

  const hasSearchCriteria = activeFilterChips.length > 0
  const sidebarFilterCount = [
    query.location,
    query.experienceLevel,
    query.workMode,
    query.careerTrack,
    query.hasExplore,
    query.maxMinutes,
  ].filter(Boolean).length

  const locationSelectValue = activeLocationKey
    ? (locationOptions.find(opt => opt.key === activeLocationKey)?.value || query.location)
    : query.location

  const canSaveJobs = !role || role === 'STUDENT'

  return (
    <div className="job-catalog-shell">
      <header className="job-catalog-banner">
        <div className="section-shell job-catalog-banner-inner">
          <h1 className="sr-only">{t('IT Jobs')}</h1>
          <form
            id="core-catalog-filters"
            className="job-catalog-searchbar"
            role="search"
            aria-label={t('Find IT jobs')}
            key={queryString}
            onSubmit={search}
          >
            <label className="job-search-slot job-search-slot--track">
              <Layers size={17} aria-hidden="true" />
              <span className="sr-only">{t('Career track')}</span>
              <select name="careerTrack" aria-label={t('Career track')} defaultValue={query.careerTrack}>
                <option value="">{t('All specialties')}</option>
                {query.careerTrack && !catalogMeta.tracks.includes(query.careerTrack) && (
                  <option value={query.careerTrack}>{t(query.careerTrack)}</option>
                )}
                {catalogMeta.tracks.map(track => (
                  <option key={track} value={track}>{t(track)}</option>
                ))}
              </select>
            </label>

            <label className="job-search-slot job-search-slot--keyword">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">{t('Search jobs')}</span>
              <input
                name="q"
                maxLength={200}
                type="search"
                aria-label={t('Search jobs')}
                defaultValue={query.q}
                placeholder={t('Search by job title, company, or skill')}
              />
            </label>

            <label className="job-search-slot job-search-slot--location">
              <MapPin size={17} aria-hidden="true" />
              <span className="sr-only">{t('Location')}</span>
              <select name="location" aria-label={t('Location')} defaultValue={locationSelectValue}>
                <option value="">{t('All locations')}</option>
                {query.location && !locationOptions.some(opt => opt.value === locationSelectValue) && (
                  <option value={query.location}>{localizeLocation(query.location, locale)}</option>
                )}
                {locationOptions.map(opt => (
                  <option key={opt.key} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>

            <button className="job-search-submit" type="submit">{t('Search')}</button>
          </form>
        </div>
      </header>

      <section className="catalog-page section-shell core-catalog browse-page">
        <RecommendedJobsSection enabled={role === 'STUDENT'} limit={4} variant="horizontal" />
        <div className="job-catalog-mobile-toggle">
          <button
            type="button"
            className="job-filter-drawer-btn"
            aria-expanded={mobileFiltersOpen}
            aria-controls="catalog-filter-sidebar"
            onClick={() => setMobileFiltersOpen(open => !open)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span>{t('Advanced filters')}</span>
            {sidebarFilterCount > 0 && <span className="job-filter-count">{sidebarFilterCount}</span>}
          </button>
        </div>

        <div className="job-catalog-layout">
          <aside
            id="catalog-filter-sidebar"
            className={`job-catalog-sidebar${mobileFiltersOpen ? ' is-open' : ''}`}
            aria-label={t('Job filters')}
          >
            <section className="job-filter-card">
              <div className="job-filter-card-head">
                <h2>{t('Job Filters')}</h2>
                {hasSearchCriteria && (
                  <button type="button" className="job-filter-reset-link" onClick={clearFilters}>
                    {t('Clear filters')}
                  </button>
                )}
              </div>

              <div className="job-filter-group">
                <span className="job-filter-label">{t('Location')}</span>
                <div className="job-filter-radio-list" role="radiogroup" aria-label={t('Filter by location')}>
                  <label className={`job-compact-option${query.location === '' ? ' is-active' : ''}`}>
                    <input
                      type="radio"
                      name="sidebarLocation"
                      value=""
                      checked={query.location === ''}
                      onChange={() => updateFilters({ location: '' })}
                    />
                    <span>{t('All')}</span>
                  </label>
                  {locationOptions.slice(0, 5).map(opt => {
                    const checked = activeLocationKey
                      ? activeLocationKey === opt.key
                      : query.location === opt.value
                    return (
                      <label key={opt.key} className={`job-compact-option${checked ? ' is-active' : ''}`}>
                        <input
                          type="radio"
                          name="sidebarLocation"
                          value={opt.value}
                          checked={checked}
                          onChange={() => updateFilters({ location: opt.value })}
                        />
                        <span>{opt.label}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              {catalogMeta.tracks.length > 0 && (
                <div className="job-filter-group">
                  <span className="job-filter-label">{t('By specialty')}</span>
                  <div className="job-filter-check-list" role="group" aria-label={t('Filter by specialty')}>
                    {visibleTracks.map(track => {
                      const checked = query.careerTrack === track
                      return (
                        <label key={track} className={`job-compact-option${checked ? ' is-active' : ''}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => updateFilters({ careerTrack: checked ? '' : track })}
                          />
                          <span>{t(track)}</span>
                        </label>
                      )
                    })}
                  </div>
                  {catalogMeta.tracks.length > 5 && (
                    <button
                      type="button"
                      className="job-filter-more-btn"
                      aria-expanded={showAllTracks}
                      onClick={() => setShowAllTracks(value => !value)}
                    >
                      <span>{t(showAllTracks ? 'Show less' : 'Show more')}</span>
                      {showAllTracks ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                    </button>
                  )}
                </div>
              )}

              <div className="job-filter-group">
                <span className="job-filter-label">{t('Experience level')}</span>
                <div className="job-filter-check-grid" role="group" aria-label={t('Experience level')}>
                  {EXPERIENCE_LEVELS.map(level => {
                    const checked = query.experienceLevel === level
                    return (
                      <label key={level} className={`job-compact-option${checked ? ' is-active' : ''}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => updateFilters({ experienceLevel: checked ? '' : level })}
                        />
                        <span>{level}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <label className="job-filter-field">
                <span>{t('Work mode')}</span>
                <select
                  aria-label={t('Work mode')}
                  value={query.workMode}
                  onChange={e => updateFilters({ workMode: e.target.value })}
                >
                  <option value="">{t('All work modes')}</option>
                  <option value="ONSITE">{t('Onsite')}</option>
                  <option value="HYBRID">{t('Hybrid')}</option>
                  <option value="REMOTE">{t('Remote')}</option>
                </select>
              </label>
            </section>

            <section className="job-filter-card job-filter-card--explore">
              <div className="job-explore-card-head">
                <span className="job-explore-card-icon" aria-hidden="true">
                  <Compass size={17} />
                </span>
                <div>
                  <h2>{t('Job Explore')}</h2>
                  <p>{t('Filter by practical role preview')}</p>
                </div>
              </div>

              <div className="job-filter-group">
                <span className="job-filter-label">{t('Hiring format')}</span>
                <div className="job-explore-options" role="radiogroup" aria-label={t('Hiring format')}>
                  {[
                    { value: '', label: t('All jobs') },
                    { value: 'true', label: t('Includes Job Explore') },
                    { value: 'false', label: t('CV only') },
                  ].map(option => (
                    <label
                      key={option.value || 'all'}
                      className={`job-compact-option job-explore-radio${query.hasExplore === option.value ? ' is-active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="hasExplore"
                        value={option.value}
                        checked={query.hasExplore === option.value}
                        onChange={() => updateFilters({ hasExplore: option.value })}
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="job-filter-group">
                <span className="job-filter-label">{t('Explore duration')}</span>
                <div className="job-filter-pills" role="group" aria-label={t('Explore duration')}>
                  {EXPLORE_DURATION_OPTIONS.map(option => {
                    const label = option.minutes
                      ? `≤ ${formatExploreHours(option.minutes, t, locale).replace('~', '')}`
                      : t(option.labelKey)
                    const disabled = query.hasExplore === 'false'
                    return (
                      <button
                        key={option.value || 'any'}
                        type="button"
                        disabled={disabled}
                        className={`job-filter-pill${query.maxMinutes === option.value && !disabled ? ' is-active' : ''}`}
                        aria-pressed={!disabled && query.maxMinutes === option.value}
                        onClick={() => updateFilters({ maxMinutes: option.value })}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
                {query.hasExplore === 'false' && (
                  <p className="job-filter-disabled-note">
                    {t('Applies only to jobs that include Job Explore.')}
                  </p>
                )}
              </div>
            </section>
          </aside>

          <div className="job-catalog-main">
            <div className="job-catalog-resultbar">
              <div className="job-catalog-count" role="status" aria-live="polite" aria-atomic="true">
                {currentState.status === 'loading' ? (
                  <span>{t('Searching IT jobs...')}</span>
                ) : (
                  <span>
                    {locale === 'vi'
                      ? <>Tuyển dụng <strong>{totalDisplay}</strong> việc làm IT</>
                      : <><strong>{totalDisplay}</strong> {t(isSingleJob ? 'IT Job available' : 'IT Jobs available')}</>}
                  </span>
                )}
              </div>

              <label className="job-catalog-sort">
                <span>{t('Sort by')}</span>
                <select
                  aria-label={t('Sort by')}
                  value={query.sort}
                  onChange={e => updateFilters({ sort: e.target.value })}
                >
                  <option value="NEWEST">{t('Newest')}</option>
                  <option value="SALARY_DESC">{t('Highest salary')}</option>
                  <option value="DEADLINE_ASC">{t('Closing soon')}</option>
                  <option value="ID_ASC">{t('Default order')}</option>
                </select>
              </label>
            </div>

            {saveError && (
              <p className="job-catalog-save-error" role="alert">
                {saveError}
              </p>
            )}

            {hasSearchCriteria && (
              <div className="job-active-chips" aria-label={t('Active filters')}>
                {activeFilterChips.map(chip => (
                  <button
                    key={chip.key}
                    type="button"
                    className="job-active-chip"
                    aria-label={`${t('Remove filter')}: ${chip.label}`}
                    onClick={() => updateFilters({ [chip.key]: '' })}
                  >
                    <span>{chip.label}</span>
                    <X size={13} aria-hidden="true" />
                  </button>
                ))}
                <button type="button" className="job-active-clear" onClick={clearFilters}>
                  {t('Clear filters')}
                </button>
              </div>
            )}

            <SimulationCatalog
              variant="core"
              status={currentState.status}
              simulations={jobs}
              emptyState={hasSearchCriteria ? 'no-match' : 'empty'}
              savedIds={savedIds}
              saveBusyId={saveBusyId}
              onToggleSave={canSaveJobs ? handleToggleSave : undefined}
              onClear={clearFilters}
              onRetry={() => {
                setState({ requestPath, status: 'loading', page: null })
                setRetry(value => value + 1)
              }}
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
          </div>
        </div>
      </section>

      <AuthPromptDialog
        open={authDialogOpen}
        title={t('Sign in to save jobs')}
        description={t('Sign in or create a free candidate account to save your favorite IT positions and revisit them anytime.')}
        onClose={() => setAuthDialogOpen(false)}
      />
    </div>
  )
}
