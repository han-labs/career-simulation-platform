import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  CircleDot,
  Eye,
  FileText,
  Info,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react'
import { apiRequest } from '../../shared/api/httpClient.js'
import { useI18n } from '../../shared/i18n/useI18n.js'
import './enterpriseHub.css'

function deriveStatus(version) {
  if (!version) return 'DRAFT'
  if (version.status === 'PUBLISHED' && version.availabilityStatus === 'ARCHIVED') return 'ARCHIVED'
  if (version.status === 'PUBLISHED') return 'APPROVED'
  return 'DRAFT'
}

export default function ExperienceLibraryPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [versions, setVersions] = useState([])
  const [error, setError] = useState('')
  const [tab, setTab] = useState('ALL')
  const [search, setSearch] = useState('')
  const [trackFilter, setTrackFilter] = useState('ALL')
  const [openMenu, setOpenMenu] = useState(null)

  useEffect(() => {
    if (!openMenu) return
    const onKey = event => {
      if (event.key === 'Escape') setOpenMenu(null)
    }
    const onMouseDown = event => {
      if (
        !event.target.closest?.('.enterprise-menu-wrap') &&
        !event.target.closest?.('.enterprise-menu-popover')
      ) {
        setOpenMenu(null)
      }
    }
    const onScroll = () => setOpenMenu(null)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onMouseDown)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [openMenu])

  function toggleRowMenu(expId, event) {
    if (openMenu?.id === expId) {
      setOpenMenu(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const estimatedHeight = 108
    const spaceBelow = window.innerHeight - rect.bottom
    const openUpwards = spaceBelow < estimatedHeight && rect.top > estimatedHeight
    setOpenMenu({
      id: expId,
      top: openUpwards ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    })
  }

  useEffect(() => {
    const controller = new AbortController()
    apiRequest('/v2/enterprise/scenario-versions', { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setVersions(Array.isArray(data) ? data : [])
      })
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.message || t('Could not load experience library.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [t])

  const experiences = useMemo(() => {
    const byScenario = new Map()
    for (const v of versions) {
      const existing = byScenario.get(v.scenarioId)
      if (!existing || v.versionNumber > existing.versionNumber) {
        byScenario.set(v.scenarioId, { ...v, libStatus: deriveStatus(v) })
      }
    }
    return Array.from(byScenario.values())
  }, [versions])

  const tracks = useMemo(
    () => [...new Set(experiences.map(e => e.metadata?.careerTrack).filter(Boolean))].sort(),
    [experiences],
  )

  const counts = useMemo(() => {
    let approved = 0
    let drafts = 0
    let archived = 0
    for (const exp of experiences) {
      if (exp.libStatus === 'APPROVED') approved += 1
      else if (exp.libStatus === 'DRAFT') drafts += 1
      else archived += 1
    }
    return { total: experiences.length, approved, drafts, archived }
  }, [experiences])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return experiences.filter(exp => {
      if (tab !== 'ALL' && exp.libStatus !== tab) return false
      if (trackFilter !== 'ALL' && exp.metadata?.careerTrack !== trackFilter) return false
      if (!q) return true
      const m = exp.metadata || {}
      return [m.title, m.targetRole, m.careerTrack, m.summary]
        .filter(Boolean)
        .some(val => val.toLowerCase().includes(q))
    })
  }, [experiences, tab, trackFilter, search])

  return (
    <section className="cs-ui enterprise-hub" aria-label={t('Experience library')}>
      <header className="enterprise-hub-header">
        <div>
          <h1>{t('Experience library')}</h1>
          <p>{t('Manage reusable practical job experiences and rubrics across recruitment campaigns.')}</p>
        </div>
        <Link className="cs-button cs-button--primary" to="/enterprise/experiences/new">
          <Sparkles size={18} aria-hidden="true" />
          <span>{t('Create with Gemini')}</span>
        </Link>
      </header>

      {error && (
        <div role="alert" className="enterprise-hub-banner">{error}</div>
      )}

      <div className="enterprise-kpi-grid">
        <article className="enterprise-kpi-card">
          <div>
            <span className="enterprise-kpi-label">{t('Total experiences')}</span>
            <strong className="enterprise-kpi-value">{loading ? '—' : counts.total}</strong>
          </div>
          <span className="enterprise-kpi-icon enterprise-kpi-icon--neutral" aria-hidden="true">
            <FileText size={20} />
          </span>
        </article>
        <article className="enterprise-kpi-card">
          <div>
            <span className="enterprise-kpi-label">{t('Approved')}</span>
            <strong className="enterprise-kpi-value">{loading ? '—' : counts.approved}</strong>
          </div>
          <span className="enterprise-kpi-icon enterprise-kpi-icon--open" aria-hidden="true">
            <CheckCircle2 size={20} />
          </span>
        </article>
        <article className="enterprise-kpi-card">
          <div>
            <span className="enterprise-kpi-label">{t('Drafts')}</span>
            <strong className="enterprise-kpi-value">{loading ? '—' : counts.drafts}</strong>
          </div>
          <span className="enterprise-kpi-icon enterprise-kpi-icon--draft" aria-hidden="true">
            <CircleDot size={20} />
          </span>
        </article>
      </div>

      <div className="enterprise-hub-panel">
        <div className="enterprise-hub-tabs" role="tablist" aria-label={t('Filter experiences')}>
          {[
            { id: 'ALL', label: t('All'), count: counts.total },
            { id: 'APPROVED', label: t('Approved'), count: counts.approved },
            { id: 'DRAFT', label: t('Drafts'), count: counts.drafts },
            { id: 'ARCHIVED', label: t('Archived'), count: counts.archived },
          ].map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className="enterprise-hub-tab"
              onClick={() => setTab(item.id)}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>

        <div className="enterprise-hub-filters">
          <label className="enterprise-hub-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('Search by title, role, or track...')}
              aria-label={t('Search by title, role, or track...')}
            />
          </label>
          <select
            className="enterprise-hub-select"
            aria-label={t('Career track')}
            value={trackFilter}
            onChange={e => setTrackFilter(e.target.value)}
          >
            <option value="ALL">{t('All career tracks')}</option>
            {tracks.map(tr => (
              <option key={tr} value={tr}>{tr}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="enterprise-skeleton-list" role="status" aria-label={t('Loading…')}>
            <div className="enterprise-skeleton-row" />
            <div className="enterprise-skeleton-row" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="enterprise-hub-empty">
            <h2>{t('No experiences found')}</h2>
            <Link className="cs-button cs-button--primary" to="/enterprise/experiences/new">
              <Plus size={18} aria-hidden="true" />
              <span>{t('Create with Gemini')}</span>
            </Link>
          </div>
        ) : (
          <div className="enterprise-table-wrap">
            <table className="enterprise-table">
              <thead>
                <tr>
                  <th scope="col">{t('Job experience')}</th>
                  <th scope="col">{t('Role & track')}</th>
                  <th scope="col">{t('Version')}</th>
                  <th scope="col">{t('Duration')}</th>
                  <th scope="col">{t('Status')}</th>
                  <th scope="col" className="enterprise-th-actions">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(exp => {
                  const m = exp.metadata || {}
                  const isDraft = exp.libStatus === 'DRAFT'
                  return (
                    <tr key={exp.id}>
                      <td>
                        <span className="enterprise-cell-title">{m.title}</span>
                        <span className="enterprise-cell-sub">{m.summary}</span>
                      </td>
                      <td>
                        <span className="enterprise-cell-title">{m.targetRole}</span>
                        <span className="enterprise-cell-sub">{m.careerTrack}</span>
                      </td>
                      <td>V{exp.versionNumber}</td>
                      <td>{m.estimatedMinutes || 30} {t('min')}</td>
                      <td>
                        <span className={`enterprise-status-pill ${isDraft ? 'enterprise-status-pill--draft' : 'enterprise-status-pill--open'}`}>
                          <span>{isDraft ? t('Draft') : t('Approved')}</span>
                        </span>
                      </td>
                      <td className="enterprise-cell-nowrap">
                        <div className="enterprise-actions-cell">
                          <div className="enterprise-menu-wrap">
                            <button
                              type="button"
                              className="enterprise-icon-btn enterprise-menu-trigger"
                              aria-label={`${t('More actions for')} ${m.title || m.targetRole}`}
                              aria-expanded={openMenu?.id === exp.id}
                              aria-haspopup="menu"
                              onClick={event => toggleRowMenu(exp.id, event)}
                            >
                              <MoreHorizontal size={16} aria-hidden="true" />
                            </button>
                            {openMenu?.id === exp.id && (
                              <div
                                className="enterprise-menu-popover"
                                role="menu"
                                style={{ top: `${openMenu.top}px`, right: `${openMenu.right}px` }}
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="enterprise-menu-item"
                                  onClick={() => {
                                    setOpenMenu(null)
                                    navigate(`/enterprise/experiences/${exp.scenarioId}`)
                                  }}
                                >
                                  <Eye size={15} aria-hidden="true" />
                                  <span>{t('Details')}</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="enterprise-menu-item"
                                  disabled={isDraft}
                                  onClick={() => {
                                    setOpenMenu(null)
                                    if (!isDraft) navigate(`/enterprise/jobs/new?version=${encodeURIComponent(exp.id)}`)
                                  }}
                                >
                                  <ArrowRight size={15} aria-hidden="true" />
                                  <span>{t('Use for new job')}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="cs-caption" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
        <Info size={16} aria-hidden="true" />
        <span>{t('Editing an approved experience creates a new draft version. Submissions from previous recruitment campaigns remain unchanged.')}</span>
      </p>
    </section>
  )
}
