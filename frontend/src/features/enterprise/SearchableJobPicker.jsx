import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Calendar, Check, ChevronDown, Search, Sparkles, X } from 'lucide-react'
import { useI18n } from '../../shared/i18n/useI18n.js'

function formatShortDeadline(deadline, locale, t) {
  if (!deadline) return t('Open deadline')
  const parsed = new Date(deadline)
  if (Number.isNaN(parsed.getTime())) return t('Open deadline')
  return `${t('Deadline')}: ${new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed)}`
}

/**
 * Accessible searchable combobox/popover selector for open, unexpired enterprise jobs.
 */
export default function SearchableJobPicker({
  jobs = [],
  value = '',
  onChange,
  label = 'Select Job Post',
  placeholder = 'Search open job title, track, or ID…',
  disabled = false,
  className = '',
}) {
  const { t, locale } = useI18n()
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const listboxId = useId()
  const controlId = useId()
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const selectedJob = useMemo(
    () => jobs.find(job => String(job.scenarioId) === String(value)) || null,
    [jobs, value],
  )

  const filteredJobs = useMemo(() => {
    const needle = keyword.trim().toLocaleLowerCase(locale)
    if (!needle) return jobs
    return jobs.filter(job =>
      [job.title, job.targetRole, job.careerTrack, job.scenarioId]
        .filter(Boolean)
        .some(part => String(part).toLocaleLowerCase(locale).includes(needle)),
    )
  }, [jobs, keyword, locale])

  useEffect(() => {
    if (!open) return undefined
    const handleOutside = event => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  function openMenu() {
    if (disabled || !jobs.length) return
    setOpen(true)
    setActiveIndex(0)
    window.requestAnimationFrame(() => searchRef.current?.focus())
  }

  function selectJob(job) {
    if (!job) return
    onChange?.(String(job.scenarioId))
    setOpen(false)
    setKeyword('')
  }

  function handleKeyDown(event) {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openMenu()
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex(idx => (filteredJobs.length ? (idx + 1) % filteredJobs.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(idx =>
        filteredJobs.length ? (idx - 1 + filteredJobs.length) % filteredJobs.length : 0,
      )
    } else if (event.key === 'Enter' && filteredJobs[activeIndex]) {
      event.preventDefault()
      selectJob(filteredJobs[activeIndex])
    }
  }

  const displayTitle = selectedJob
    ? selectedJob.title || selectedJob.targetRole
    : t('Choose an open job post')

  return (
    <div
      ref={rootRef}
      className={`talent-job-picker${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
    >
      <label className="talent-job-picker-label" htmlFor={controlId}>
        {t(label)}
      </label>

      <button
        id={controlId}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-label={`${t(label)}: ${displayTitle}`}
        disabled={disabled || !jobs.length}
        className="talent-job-picker-trigger"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="talent-job-picker-summary">
          <span className="talent-job-picker-title">{displayTitle}</span>
          {selectedJob && (
            <span className="talent-job-picker-meta">
              {selectedJob.careerTrack && (
                <span className="talent-job-picker-track">{selectedJob.careerTrack}</span>
              )}
              <span>{formatShortDeadline(selectedJob.applicationDeadline, locale, t)}</span>
              {Number(selectedJob.requiredSkillCount) > 0 && (
                <span>
                  · {selectedJob.requiredSkillCount} {t('skills')}
                </span>
              )}
            </span>
          )}
        </span>
        <ChevronDown size={16} className="talent-job-picker-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="talent-job-picker-popover">
          <div className="talent-job-picker-search">
            <Search size={14} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              aria-label={t('Filter open jobs')}
              placeholder={t(placeholder)}
              value={keyword}
              onChange={event => {
                setKeyword(event.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleKeyDown}
            />
            {keyword && (
              <button
                type="button"
                className="talent-clear-input"
                aria-label={t('Clear search')}
                onClick={() => {
                  setKeyword('')
                  setActiveIndex(0)
                  searchRef.current?.focus()
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <ul id={listboxId} role="listbox" className="talent-job-picker-list" aria-label={t(label)}>
            {filteredJobs.length ? (
              filteredJobs.map((job, idx) => {
                const isSelected = String(job.scenarioId) === String(value)
                const isActive = idx === activeIndex
                const title = job.title || job.targetRole
                return (
                  <li
                    key={job.scenarioId}
                    role="option"
                    aria-selected={isSelected}
                    className={`talent-job-picker-option${isSelected ? ' is-selected' : ''}${isActive ? ' is-highlighted' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectJob(job)}
                  >
                    <div className="talent-job-picker-opt-main">
                      <span className="talent-job-picker-opt-title">{title}</span>
                      {job.careerTrack && (
                        <span className="talent-job-picker-track">{job.careerTrack}</span>
                      )}
                    </div>
                    <div className="talent-job-picker-opt-sub">
                      <span>
                        <Calendar size={12} aria-hidden="true" />
                        <span>{formatShortDeadline(job.applicationDeadline, locale, t)}</span>
                      </span>
                      {Number(job.requiredSkillCount) > 0 && (
                        <span>
                          <Sparkles size={12} aria-hidden="true" />
                          <span>
                            {job.requiredSkillCount} {t('skills')}
                          </span>
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <Check size={15} className="talent-job-picker-check" aria-hidden="true" />
                    )}
                  </li>
                )
              })
            ) : (
              <li className="talent-job-picker-empty">
                <span>{t('No open matching jobs found.')}</span>
                {keyword && (
                  <button
                    type="button"
                    className="talent-job-picker-reset"
                    onClick={() => {
                      setKeyword('')
                      searchRef.current?.focus()
                    }}
                  >
                    {t('Clear filter')}
                  </button>
                )}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
