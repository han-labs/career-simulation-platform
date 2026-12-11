import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Bell, CheckCheck, ExternalLink, Inbox, MailCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { apiRequest } from '../api/httpClient.js'
import { useI18n } from '../i18n/useI18n.js'
import './NotificationBell.css'

function normalizePayload(data) {
  const items = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : [])
  const unreadCount = typeof data?.unreadCount === 'number'
    ? data.unreadCount
    : items.filter(item => !item.readAt && !item.read).length
  return { items, unreadCount }
}

function decisionTone(item) {
  const raw = `${item?.kind || ''} ${item?.type || ''} ${item?.hrDecision || ''} ${item?.title || ''}`.toUpperCase()
  if (raw.includes('INVIT') || raw.includes('SHORTLIST')) return 'invited'
  if (raw.includes('NOT_SUITABLE') || raw.includes('REJECT')) return 'closed'
  return 'neutral'
}

export default function NotificationBell({ accountId }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const wrapRef = useRef(null)
  const triggerRef = useRef(null)
  const panelId = useId()

  const [open, setOpen] = useState(false)
  const [state, setState] = useState({ status: 'idle', items: [], unreadCount: 0, error: '' })
  const [busyAll, setBusyAll] = useState(false)

  const loadNotifications = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setState(prev => ({ ...prev, status: prev.status === 'ready' ? 'ready' : 'loading', error: '' }))
    }
    try {
      const data = await apiRequest('/v2/me/notifications')
      const normalized = normalizePayload(data)
      setState({ status: 'ready', items: normalized.items, unreadCount: normalized.unreadCount, error: '' })
    } catch {
      setState(prev => ({ ...prev, status: prev.status === 'ready' ? 'ready' : 'error', error: silent ? '' : 'Could not load notifications.' }))
    }
  }, [])

  useEffect(() => {
    let active = true
    apiRequest('/v2/me/notifications')
      .then(data => {
        if (!active) return
        const normalized = normalizePayload(data)
        setState({ status: 'ready', items: normalized.items, unreadCount: normalized.unreadCount, error: '' })
      })
      .catch(() => {
        if (active) setState(prev => ({ ...prev, status: 'idle' }))
      })
    return () => { active = false }
  }, [accountId])

  useEffect(() => {
    if (!open) return undefined
    function onPointerDown(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function toggleOpen() {
    const next = !open
    setOpen(next)
    if (next) loadNotifications({ silent: false })
  }

  async function markRead(item, navigateTarget = false) {
    const alreadyRead = Boolean(item.readAt || item.read)
    if (!alreadyRead) {
      setState(prev => ({
        ...prev,
        items: prev.items.map(row => row.id === item.id ? { ...row, read: true, readAt: new Date().toISOString() } : row),
        unreadCount: Math.max(0, prev.unreadCount - 1),
      }))
      apiRequest(`/v2/me/notifications/${encodeURIComponent(item.id)}/read`, { method: 'POST' }).catch(() => {})
    }
    if (navigateTarget) {
      setOpen(false)
      navigate('/dashboard?tab=applications')
    }
  }

  async function markAllRead() {
    if (busyAll || state.unreadCount === 0) return
    setBusyAll(true)
    const now = new Date().toISOString()
    setState(prev => ({
      ...prev,
      items: prev.items.map(row => ({ ...row, read: true, readAt: row.readAt || now })),
      unreadCount: 0,
    }))
    try {
      await apiRequest('/v2/me/notifications/read-all', { method: 'POST' })
    } catch {
      loadNotifications({ silent: true })
    } finally {
      setBusyAll(false)
    }
  }

  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  })

  return (
    <div className="notif-bell-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="notif-bell-trigger"
        aria-label={t('Notifications')}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={toggleOpen}
      >
        <Bell size={19} aria-hidden="true" />
        {state.unreadCount > 0 && (
          <span className="notif-bell-badge" aria-hidden="true">
            {state.unreadCount > 99 ? '99+' : state.unreadCount}
          </span>
        )}
        <span className="sr-only" role="status" aria-atomic="true">
          {state.unreadCount > 0
            ? `${state.unreadCount} ${t('unread notifications')}`
            : t('No unread notifications')}
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="notif-bell-popover"
          role="dialog"
          aria-label={t('Notifications')}
        >
          <div className="notif-bell-head">
            <h2>{t('Notifications')}</h2>
            {state.unreadCount > 0 && (
              <button
                type="button"
                className="notif-bell-readall"
                disabled={busyAll}
                onClick={markAllRead}
              >
                <CheckCheck size={14} aria-hidden="true" />
                <span>{t('Mark all read')}</span>
              </button>
            )}
          </div>

          <div className="notif-bell-body">
            {state.status === 'loading' && (
              <p className="notif-bell-empty" role="status">{t('Loading notifications…')}</p>
            )}
            {state.status !== 'loading' && state.error && (
              <p className="notif-bell-error" role="alert">{t(state.error)}</p>
            )}
            {state.status !== 'loading' && !state.error && state.items.length === 0 && (
              <div className="notif-bell-empty">
                <Inbox size={20} aria-hidden="true" />
                <p>{t('No notifications yet.')}</p>
              </div>
            )}
            {state.items.length > 0 && (
              <ul className="notif-bell-list">
                {state.items.map(item => {
                  const isUnread = !item.readAt && !item.read
                  const tone = decisionTone(item)
                  const timestamp = item.createdAt ? formatter.format(new Date(item.createdAt)) : ''
                  return (
                    <li
                      key={item.id}
                      className={`notif-bell-item${isUnread ? ' is-unread' : ''}`}
                    >
                      <button
                        type="button"
                        className="notif-bell-item-btn"
                        onClick={() => markRead(item, true)}
                      >
                        <div className="notif-bell-item-top">
                          <span className={`notif-bell-pill notif-bell-pill--${tone}`}>
                            {item.title ? t(item.title) : t(tone === 'invited' ? 'Invited to interview' : tone === 'closed' ? 'Application update' : 'Notification')}
                          </span>
                          {isUnread && <span className="notif-bell-dot" aria-label={t('Unread')} />}
                        </div>
                        {(item.jobTitle || item.companyName) && (
                          <strong className="notif-bell-item-role">
                            {[item.jobTitle, item.companyName].filter(Boolean).join(' · ')}
                          </strong>
                        )}
                        {item.body && <p className="notif-bell-item-body">{item.body}</p>}
                        <div className="notif-bell-item-meta">
                          {timestamp && <time dateTime={item.createdAt}>{timestamp}</time>}
                          {item.emailDeliveryStatus === 'SENT' && (
                            <span className="notif-bell-email-flag">
                              <MailCheck size={12} aria-hidden="true" />
                              <span>{t('Email sent')}</span>
                            </span>
                          )}
                          <span className="notif-bell-open-link">
                            <span>{t('View applications')}</span>
                            <ExternalLink size={12} aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
