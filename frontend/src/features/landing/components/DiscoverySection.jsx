import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Compass,
  MapPin,
  Pause,
  Play,
  Search,
  Sparkles,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import CompanyAvatar from '../../simulations/components/CompanyAvatar.jsx'
import {
  canonicalLocationKey,
  extractLocationOptions,
  formatSalary,
  formatWorkMode,
  getJobRoleTitle,
  getNormalizedMonthlySalaryVnd,
  isExploreJob,
  localizeLocation,
  matchesLocationFilter,
} from '../../simulations/utils/jobPresentation.js'
import './homeDiscovery.css'

const detailsPath = slug => '/simulations/' + encodeURIComponent(slug)

function ExperiencePreview({ simulations }) {
  const { t, locale } = useI18n()
  const slides = useMemo(() => {
    const withImages = simulations.filter(item => item.media?.cardImageUrl)
    const withoutImages = simulations.filter(item => !item.media?.cardImageUrl)
    return [...withImages, ...withoutImages].slice(0, 6)
  }, [simulations])

  const [index, setIndex] = useState(0)
  const [motion, setMotion] = useState(
    () => typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [failedMedia, setFailedMedia] = useState({})

  const size = slides.length
  useEffect(() => {
    if (size < 2 || !motion || hover || focus) return undefined
    const timer = window.setInterval(() => setIndex(current => (current + 1) % size), 6500)
    return () => window.clearInterval(timer)
  }, [size, motion, hover, focus])

  if (!size) return null

  const activeIndex = index % size
  const item = slides[activeIndex]
  const change = step => setIndex(current => (current + size + step) % size)
  const roleTitle = getJobRoleTitle(item, locale)
  const salaryText = formatSalary(item, t, locale)
  const locationText = localizeLocation(localized(item, locale, 'location') || item.location, locale)
  const workModeText = formatWorkMode(item.workMode, t)
  const locationLine = [locationText, workModeText].filter(Boolean).join(' · ')
  const rawCardImage = item.media?.cardImageUrl
  const cardImageUrl = typeof rawCardImage === 'string' && !['null', 'undefined'].includes(rawCardImage.trim().toLowerCase())
    ? rawCardImage.trim()
    : ''
  const hasImage = Boolean(cardImageUrl) && !failedMedia[item.slug]

  return (
    <section
      className="home-role-preview"
      aria-label={t('Featured active roles')}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
      }}
    >
      <Link className={`home-role-slide${hasImage ? '' : ' home-role-slide--backdrop'}`} to={detailsPath(item.slug)}>
        {hasImage && (
          <img
            src={cardImageUrl}
            alt=""
            onError={() => setFailedMedia(prev => ({ ...prev, [item.slug]: true }))}
          />
        )}

        <div className="home-role-slide-top">
          <span className="home-slide-hiring-pill">
            <Sparkles size={13} aria-hidden="true" />
            <span>{t('Hiring now')}</span>
          </span>
          {isExploreJob(item) && (
            <span className="home-slide-explore-pill">
              <Compass size={13} aria-hidden="true" />
              <span>{t('Includes Job Explore')}</span>
            </span>
          )}
        </div>

        <div className="home-role-slide-body">
          <div className="home-role-slide-company">
            <CompanyAvatar name={item.enterpriseName} logoUrl={item.media?.companyLogoUrl} size="sm" />
            <span>{item.enterpriseName || t('Verified employer')}</span>
          </div>
          <strong>{roleTitle}</strong>
          <div className="home-role-slide-meta">
            {salaryText && <span className="home-slide-salary">{salaryText}</span>}
            {locationLine && (
              <span className="home-slide-loc">
                <MapPin size={13} aria-hidden="true" />
                <span>{locationLine}</span>
              </span>
            )}
            <span className="home-slide-cta">
              <span>{t('View job')}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </span>
          </div>
        </div>
      </Link>

      {size > 1 && (
        <>
          <div className="home-role-preview-controls">
            <button
              type="button"
              title={t('Previous role')}
              aria-label={t('Previous role')}
              onClick={() => change(-1)}
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              title={t('Next role')}
              aria-label={t('Next role')}
              onClick={() => change(1)}
            >
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="home-role-preview-footer">
            <div className="home-role-dots" role="group" aria-label={t('Slide selection')}>
              {slides.map((slide, slideIdx) => (
                <button
                  key={slide.slug || slide.id || slideIdx}
                  type="button"
                  className={slideIdx === activeIndex ? 'is-active' : undefined}
                  aria-label={`${t('Slide')} ${slideIdx + 1} / ${size}: ${getJobRoleTitle(slide, locale)}`}
                  aria-current={slideIdx === activeIndex ? 'true' : undefined}
                  onClick={() => setIndex(slideIdx)}
                >
                  <span aria-hidden="true" />
                </button>
              ))}
            </div>
            <button
              className="home-role-motion"
              type="button"
              title={t(motion ? 'Pause slideshow' : 'Play slideshow')}
              aria-label={t(motion ? 'Pause slideshow' : 'Play slideshow')}
              onClick={() => setMotion(value => !value)}
            >
              {motion ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export default function DiscoverySection({ simulations, catalogStatus, onRetry }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [locationFilter, setLocationFilter] = useState('')
  const [featuredSort, setFeaturedSort] = useState('DEFAULT')
  const [specialtyOpen, setSpecialtyOpen] = useState(false)

  const tracks = useMemo(
    () => [...new Set(simulations.map(item => item.careerTrack).filter(Boolean))],
    [simulations],
  )

  const locationOptions = useMemo(
    () => extractLocationOptions(simulations, locale),
    [simulations, locale],
  )

  const quickLocationChips = useMemo(
    () => locationOptions.slice(0, 5),
    [locationOptions],
  )

  const featured = useMemo(() => {
    const filtered = simulations.filter(item => matchesLocationFilter(item, locationFilter))
    const ordered = featuredSort === 'SALARY_DESC'
      ? [...filtered].sort((a, b) => getNormalizedMonthlySalaryVnd(b) - getNormalizedMonthlySalaryVnd(a))
      : filtered
    return ordered.slice(0, 9)
  }, [simulations, locationFilter, featuredSort])

  const catalogParams = new URLSearchParams()
  if (locationFilter) catalogParams.set('location', locationFilter)
  if (featuredSort === 'SALARY_DESC') catalogParams.set('sort', 'SALARY_DESC')
  const catalogLink = '/simulations' + (catalogParams.size ? '?' + catalogParams : '')

  function search(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const params = new URLSearchParams()
    for (const key of ['q', 'location', 'careerTrack']) {
      const value = String(form.get(key) || '').trim()
      if (value) params.set(key, value)
    }
    navigate('/simulations' + (params.size ? '?' + params : ''))
  }

  return (
    <>
      <section className="home-discovery">
        <div className="section-shell home-discovery-inner">
          <div className="home-discovery-heading">
            <h1>{t('Find IT Jobs — Explore the Real Work')}</h1>
            <p>{t('Apply to verified IT roles, preview real tasks, and stand out beyond a CV.')}</p>
          </div>

          <form className="home-discovery-search" role="search" aria-label={t('Find IT jobs')} onSubmit={search}>
            <label className="home-search-field home-search-field--keyword">
              <Search size={19} aria-hidden="true" />
              <span className="sr-only">{t('Role, skill, or company')}</span>
              <input
                type="search"
                name="q"
                maxLength={200}
                placeholder={t('Job title, skill, or company...')}
              />
            </label>

            <label className="home-search-field home-search-field--location">
              <MapPin size={18} aria-hidden="true" />
              <span className="sr-only">{t('Location')}</span>
              <select name="location" defaultValue="">
                <option value="">{t('All locations')}</option>
                {locationOptions.map(opt => (
                  <option key={opt.key} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </label>

            <label className="home-search-field home-search-field--track">
              <Compass size={18} aria-hidden="true" />
              <span className="sr-only">{t('Career track')}</span>
              <select name="careerTrack" defaultValue="">
                <option value="">{t('All career tracks')}</option>
                {tracks.map(track => (
                  <option key={track} value={track}>{t(track)}</option>
                ))}
              </select>
            </label>

            <button type="submit">{t('Search')}</button>
          </form>

          <div className="home-discovery-shortcuts">
            <div className={`home-discovery-tracks${specialtyOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="home-discovery-tracks__toggle"
                aria-expanded={specialtyOpen}
                aria-controls="home-specialty-list"
                onClick={() => setSpecialtyOpen(open => !open)}
              >
                <h2>{t('Explore by specialty')}</h2>
                <ChevronDown size={16} className="home-discovery-tracks__chevron" aria-hidden="true" />
              </button>
              <ul id="home-specialty-list">
                {tracks.slice(0, 5).map(track => (
                  <li key={track}>
                    <Link to={'/simulations?' + new URLSearchParams({ careerTrack: track })}>
                      <span>{t(track)}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
                <li className="home-shortcut-quiz">
                  <Link to="/assessment">
                    <span>{t('Career quizzes (optional)')}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              </ul>
            </div>

            <ExperiencePreview simulations={simulations} />
          </div>
        </div>
      </section>

      <section className="home-featured-band" id="starter-catalog" aria-labelledby="home-featured-heading">
        <div className="home-featured section-shell">
          <div className="home-featured-header">
            <div>
              <h2 id="home-featured-heading">{t('Featured Jobs')}</h2>
              <p className="home-featured-subtitle">
                {t('Curated IT openings with transparent compensation and clear role details.')}
              </p>
            </div>
            <Link className="home-featured-all-link" to={catalogLink}>
              <span>{t('All Jobs')}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <div className="home-featured-toolbar">
            <div className="home-location-pills" role="group" aria-label={t('Filter featured jobs by location')}>
              <button
                type="button"
                className={`home-loc-pill${locationFilter === '' ? ' is-active' : ''}`}
                aria-pressed={locationFilter === ''}
                onClick={() => setLocationFilter('')}
              >
                {t('All')}
              </button>
              {quickLocationChips.map(loc => {
                const active = canonicalLocationKey(locationFilter) === loc.key
                return (
                  <button
                    key={loc.key}
                    type="button"
                    className={`home-loc-pill${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setLocationFilter(loc.value)}
                  >
                    {loc.label}
                  </button>
                )
              })}
            </div>

            <label className="home-featured-sort">
              <span>{t('Sort by')}</span>
              <select value={featuredSort} onChange={e => setFeaturedSort(e.target.value)}>
                <option value="DEFAULT">{t('Newest')}</option>
                <option value="SALARY_DESC">{t('Highest salary')}</option>
              </select>
            </label>
          </div>

          {catalogStatus === 'loading' && (
            <div className="home-featured-grid home-featured-grid--skeleton" aria-label={t('Loading IT jobs...')} aria-busy="true">
              {[1, 2, 3, 4, 5, 6].map(item => (
                <div className="home-featured-skeleton" key={item} aria-hidden="true" />
              ))}
            </div>
          )}

          {catalogStatus === 'error' && (
            <div className="home-featured-state" role="alert">
              <h3>{t('IT jobs are temporarily unavailable')}</h3>
              <p>{t('Please check your connection and try loading the jobs again.')}</p>
              <button type="button" onClick={onRetry}>{t('Try again')}</button>
            </div>
          )}

          {catalogStatus === 'ready' && simulations.length === 0 && (
            <div className="home-featured-state">
              <p>{t('No IT jobs are currently available. Please check back later.')}</p>
            </div>
          )}

          {catalogStatus === 'ready' && simulations.length > 0 && featured.length === 0 && (
            <div className="home-featured-state">
              <p>{t('No featured jobs in this location yet.')}</p>
              <button type="button" onClick={() => setLocationFilter('')}>
                {t('Show all locations')}
              </button>
            </div>
          )}

          {featured.length > 0 && (
            <ul className="home-featured-grid">
              {featured.map((item, idx) => {
                const roleTitle = getJobRoleTitle(item, locale)
                const salaryText = formatSalary(item, t, locale)
                const locLabel = localizeLocation(localized(item, locale, 'location') || item.location, locale)
                const workModeText = formatWorkMode(item.workMode, t)
                const showWorkModePill = Boolean(workModeText) && workModeText !== locLabel
                const highlightTag = idx < 2 ? t('Featured') : idx < 4 ? t('New') : ''

                return (
                  <li key={item.id || item.slug}>
                    <Link
                      className="home-job-card"
                      to={detailsPath(item.slug)}
                      aria-label={`${t('View job')}: ${roleTitle}${item.enterpriseName ? ` - ${item.enterpriseName}` : ''}`}
                    >
                      <div className="home-job-card-head">
                        <CompanyAvatar
                          name={item.enterpriseName}
                          logoUrl={item.media?.companyLogoUrl}
                          size="md"
                        />
                        <div className="home-job-card-title-wrap">
                          <div className="home-job-card-toprow">
                            <h3>{roleTitle}</h3>
                            {highlightTag && (
                              <span className={`home-job-signal${idx < 2 ? ' is-hot' : ''}`}>
                                {highlightTag}
                              </span>
                            )}
                          </div>
                          <p className="home-job-card-company">
                            {item.enterpriseName || t('Verified employer')}
                          </p>
                        </div>
                      </div>

                      <div className="home-job-card-meta">
                        {salaryText && <span className="home-job-pill home-job-pill--salary">{salaryText}</span>}
                        {locLabel && (
                          <span className="home-job-pill home-job-pill--loc">
                            <MapPin size={12} aria-hidden="true" />
                            <span>{locLabel}</span>
                          </span>
                        )}
                        {showWorkModePill && (
                          <span className="home-job-pill home-job-pill--mode">{workModeText}</span>
                        )}
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  )
}
