import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BriefcaseBusiness, Clock3, Pause, Play, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { localized } from '../../../shared/api/coreApi.js'
import { useI18n } from '../../../shared/i18n/useI18n.js'
import './homeDiscovery.css'

const detailsPath = slug => '/simulations/' + encodeURIComponent(slug)

function ExperiencePreview({ simulations }) {
  const { t, locale } = useI18n()
  const images = simulations.filter(item => item.media?.cardImageUrl).slice(0, 8)
  const [index, setIndex] = useState(0)
  const [motion, setMotion] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const size = images.length
  useEffect(() => {
    if (size < 2 || !motion || hover || focus) return
    const timer = window.setInterval(() => setIndex(current => (current + 1) % size), 6500)
    return () => window.clearInterval(timer)
  }, [size, motion, hover, focus])

  if (!size) return null
  const item = images[index % size]
  const change = step => setIndex(current => (current + size + step) % size)
  return <section className="home-role-preview" aria-label={t('Experience previews')} onPointerEnter={() => setHover(true)}
    onPointerLeave={() => setHover(false)} onFocus={() => setFocus(true)} onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
    }}>
    <Link className="home-role-slide" to={detailsPath(item.slug)}>
      <img src={item.media.cardImageUrl} alt="" />
      <span><small>{item.enterpriseName}</small><strong>{localized(item, locale, 'title')}</strong></span>
    </Link>
    {size > 1 && <>
      <div className="home-role-preview-controls">
        <button type="button" title={t('Previous preview')} aria-label={t('Previous preview')} onClick={() => change(-1)}><ArrowLeft size={15} aria-hidden="true" /></button>
        <button type="button" title={t('Next preview')} aria-label={t('Next preview')} onClick={() => change(1)}><ArrowRight size={15} aria-hidden="true" /></button>
      </div>
      <button className="home-role-motion" type="button" aria-label={t(motion ? 'Pause previews' : 'Play previews')}
        onClick={() => setMotion(value => !value)}>
        {motion ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
      </button>
    </>}
  </section>
}

export default function DiscoverySection({ simulations, catalogStatus, onRetry }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [quickFilter, setQuickFilter] = useState('')
  const tracks = [...new Set(simulations.map(item => item.careerTrack).filter(Boolean))]
  const levels = [...new Set(simulations.map(item => item.difficulty).filter(Boolean))]
  const featured = simulations.filter(item => !quickFilter || item.difficulty === quickFilter).slice(0, 9)
  const catalogLink = quickFilter ? '/simulations?' + new URLSearchParams({ difficulty: quickFilter }) : '/simulations'

  function search(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const params = new URLSearchParams()
    for (const key of ['q', 'careerTrack']) {
      const value = form.get(key).trim()
      if (value) params.set(key, value)
    }
    navigate('/simulations' + (params.size ? '?' + params : ''))
  }

  return <>
    <section className="home-discovery">
      <div className="section-shell home-discovery-inner">
        <div className="home-discovery-heading">
          <h1>{t('Beyond the CV. Experience the role.')}</h1>
          <p>{t('Explore jobs through practical tasks and give recruiters work they can discuss with you.')}</p>
        </div>
        <form className="home-discovery-search" role="search" aria-label={t('Find an experience')} onSubmit={search}>
          <label><Search size={20} aria-hidden="true" /><span className="sr-only">{t('Role or keyword')}</span>
            <input type="search" name="q" maxLength={200} placeholder={t('Role or keyword')} />
          </label>
          <label><span className="sr-only">{t('Career track')}</span><select name="careerTrack">
            <option value="">{t('All career tracks')}</option>
            {tracks.map(track => <option key={track} value={track}>{t(track)}</option>)}
          </select></label>
          <button type="submit">{t('Search')}</button>
        </form>
        <div className="home-discovery-shortcuts">
          <div><h2>{t('Explore by career track')}</h2>
            <ul>{tracks.slice(0, 5).map(track => <li key={track}><Link to={'/simulations?' + new URLSearchParams({ careerTrack: track })}>{t(track)} <ArrowRight size={14} aria-hidden="true" /></Link></li>)}
              <li><Link to="/assessment">{t('Explore career assessments')} <ArrowRight size={14} aria-hidden="true" /></Link></li></ul>
          </div>
          <ExperiencePreview simulations={simulations} />
        </div>
      </div>
    </section>
    <section className="home-featured section-shell" id="starter-catalog" aria-labelledby="home-featured-heading">
      <div className="home-featured-header">
        <h2 id="home-featured-heading">{t('Featured jobs')}</h2>
        <Link to={catalogLink}>{t('View all simulations')} <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      {levels.length > 1 && <label className="home-featured-filter">{t('Difficulty')} <select value={quickFilter} onChange={event => setQuickFilter(event.target.value)}>
        <option value="">{t('All levels')}</option>{levels.map(level => <option key={level} value={level}>{t(level)}</option>)}
      </select></label>}
      {catalogStatus === 'loading' && <p role="status">{t('Loading simulations…')}</p>}
      {catalogStatus === 'error' && <div className="home-featured-state"><h3>{t('Simulations are unavailable')}</h3>
        <button type="button" onClick={onRetry}>{t('Try again')}</button>
      </div>}
      {catalogStatus === 'ready' && !featured.length && <p>{t('No simulations are currently available. Please check back later.')}</p>}
      <ul className="home-featured-grid">{featured.map(item => {
        const title = localized(item, locale, 'title')
        return <li key={item.id}><Link to={detailsPath(item.slug)} aria-label={t('View Simulation') + ': ' + title}>
          <div className="home-featured-title">
            <span className="home-featured-logo">{item.media?.companyLogoUrl ? <img src={item.media.companyLogoUrl} alt="" loading="lazy" /> : <BriefcaseBusiness size={22} aria-hidden="true" />}</span>
            <div><h3>{title}</h3><p>{[item.targetRole && localized(item, locale, 'targetRole'), item.enterpriseName].filter(Boolean).join(' · ')}</p></div>
          </div>
          <ul className="home-featured-tags">
            {item.careerTrack && <li>{t(localized(item, locale, 'careerTrack'))}</li>}
            {item.difficulty && <li>{t(item.difficulty)}</li>}
            {Number.isFinite(item.estimatedMinutes) && <li><Clock3 size={13} aria-hidden="true" /> {t(item.estimatedMinutes + ' minutes')}</li>}
          </ul>
        </Link></li>
      })}</ul>
    </section>
  </>
}
