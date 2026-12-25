import { API_BASE_URL } from '../../shared/api/httpClient.js'

export const recruitmentPath = '/v2/enterprise/recruitment'
export const deliveryFailed = 'The recruitment invitation could not be delivered. Please try again later.'
export const authorizationUnavailable = 'Recruitment invitation cannot be sent because the required participant authorization is not available.'
export const responseLabels = {
  PENDING: 'Awaiting response',
  ACCEPTED: 'Invitation accepted',
  DECLINED: 'Invitation declined',
  INVITED: 'Interview invitation',
  NOT_SUITABLE: 'Polite rejection',
  FEEDBACK: 'HR feedback',
}

export function getResponseCategory(item) {
  const status = String(item?.responseStatus || '').toUpperCase()
  const source = String(item?.source || '').toUpperCase()
  if (status === 'NOT_SUITABLE' || status === 'DECLINED' || source === 'APPLICATION_REJECT') {
    return 'not_suitable'
  }
  if (status === 'FEEDBACK' || source === 'APPLICATION_FEEDBACK') {
    return 'feedback'
  }
  return 'invited'
}

export function getResponseBadgeTone(status) {
  const upper = String(status || 'PENDING').toUpperCase()
  if (upper === 'NOT_SUITABLE' || upper === 'DECLINED') return 'not_suitable'
  if (upper === 'FEEDBACK') return 'feedback'
  if (upper === 'ACCEPTED') return 'accepted'
  if (upper === 'INVITED') return 'invited'
  return 'pending'
}
export const deliveryLabels = { PENDING: 'Waiting for delivery', DELIVERED: 'Delivered to JobVibe', FAILED: 'Delivery failed' }

export function getCandidateCvHref(candidateRow) {
  if (!candidateRow) return null
  if (candidateRow.hasCv && candidateRow.reference) {
    return `${API_BASE_URL}/v2/enterprise/applications/${encodeURIComponent(candidateRow.reference)}/cv`
  }
  if (candidateRow.cvSubmissionId) {
    return `${API_BASE_URL}/v2/enterprise/submissions/${encodeURIComponent(candidateRow.cvSubmissionId)}/cv`
  }
  return null
}

export function getCandidateCvInlineHref(candidateRow) {
  const href = getCandidateCvHref(candidateRow)
  if (!href) return null
  return `${href}${href.includes('?') ? '&' : '?'}inline=true`
}

export function parseUploadedTemplateFile(fileName, rawText) {
  const cleanText = String(rawText || '').trim()
  const baseName = fileName.replace(/\.(txt|html?)$/i, '').replace(/[_-]+/g, ' ').trim()
  let extractedSubject = ''
  let body = cleanText

  if (/\.html?$/i.test(fileName)) {
    const titleMatch = cleanText.match(/<title[^>]*>([^<]+)<\/title>/i)
    if (titleMatch) extractedSubject = titleMatch[1].trim()
    const parsed = new DOMParser().parseFromString(cleanText, 'text/html')
    const plain = parsed.body?.textContent?.replace(/\n{3,}/g, '\n\n').trim()
    if (plain) body = plain
  } else {
    const lines = cleanText.split(/\r?\n/)
    if (/^(?:subject|tiêu đề)\s*:/i.test(lines[0] || '')) {
      extractedSubject = lines[0].replace(/^(?:subject|tiêu đề)\s*:/i, '').trim()
      body = lines.slice(1).join('\n').trim()
    }
  }
  return { name: baseName.slice(0, 120), subject: extractedSubject.slice(0, 240), body }
}

export function sanitizeHttpUrl(raw) {
  if (!raw || typeof raw !== 'string') return null
  try {
    const parsed = new URL(raw.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null
  } catch {
    return null
  }
}

export function flattenQuizQuestions(quizAnswers = []) {
  if (!Array.isArray(quizAnswers)) return []
  const items = []
  quizAnswers.forEach(entry => {
    if (Array.isArray(entry?.questions)) {
      entry.questions.forEach(q => {
        items.push({
          taskTitle: entry.taskTitle || '',
          question: q?.questionText || q?.question || q?.questionId || '',
          answer: q?.selectedAnswer || q?.answer || '',
        })
      })
    } else if (entry && (entry.questionText || entry.question || entry.selectedAnswer || entry.answer)) {
      items.push({
        taskTitle: entry.taskTitle || '',
        question: entry.questionText || entry.question || '',
        answer: entry.selectedAnswer || entry.answer || '',
      })
    }
  })
  return items
}

export function applyTextFormatting(textareaEl, currentValue, setter, kind) {
  const value = String(currentValue || '')
  const start = textareaEl && typeof textareaEl.selectionStart === 'number' ? textareaEl.selectionStart : value.length
  const end = textareaEl && typeof textareaEl.selectionEnd === 'number' ? textareaEl.selectionEnd : value.length
  const selected = value.slice(start, end)

  let inserted
  let nextCaret
  if (kind === 'bold') {
    const inner = selected || 'important text'
    inserted = `**${inner}**`
    nextCaret = start + inserted.length
  } else if (kind === 'bullets') {
    if (selected.trim()) {
      inserted = selected
        .split(/\r?\n/)
        .map(line => (line.trim().startsWith('- ') ? line : `- ${line.trim()}`))
        .join('\n')
    } else {
      const prefix = start > 0 && value[start - 1] !== '\n' ? '\n' : ''
      inserted = `${prefix}- `
    }
    nextCaret = start + inserted.length
  } else {
    inserted = selected
  }

  const next = value.slice(0, start) + inserted + value.slice(end)
  setter(next)
  window.requestAnimationFrame(() => {
    if (!textareaEl) return
    textareaEl.focus()
    textareaEl.setSelectionRange(nextCaret, nextCaret)
  })
}

export function renderInterpolatedSegments(templateText, values = {}) {
  const source = String(templateText || '')
  const pattern = /(\{\{candidateName\}\}|\{\{jobTitle\}\}|\{\{companyName\}\}|\{\{feedback\}\})/g
  const segments = []
  let lastIdx = 0
  let match = pattern.exec(source)
  while (match) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', text: source.slice(lastIdx, match.index) })
    }
    const token = match[0]
    const key = token.slice(2, -2)
    const rawVal = values[key]
    segments.push({
      type: 'var',
      token,
      text: rawVal != null && String(rawVal).trim() !== '' ? String(rawVal) : token,
    })
    lastIdx = match.index + token.length
    match = pattern.exec(source)
  }
  if (lastIdx < source.length) {
    segments.push({ type: 'text', text: source.slice(lastIdx) })
  }
  return segments
}

export function isOpenUnexpiredJob(job, nowMs = Date.now()) {
  if (!job) return false
  if (job.availability === 'ARCHIVED' || job.availability === 'SUSPENDED') return false
  if (!job.applicationDeadline) return true
  const ms = Date.parse(job.applicationDeadline)
  return Number.isNaN(ms) || ms >= nowMs
}

const FINALIZED_REVIEW_STAGES = new Set(['INVITED', 'NOT_SUITABLE', 'SHORTLISTED'])

/**
 * Resolves the safe review stage after fetching evaluation details so opening CV,
 * work sample, or evaluation never overwrites a finalized HR stage back to REVIEWING.
 */
export function resolveEvaluatedStage(currentRow, evaluation) {
  const evalDecision = String(evaluation?.hrDecision || '').toUpperCase()
  if (evalDecision === 'SHORTLISTED') return 'INVITED'
  if (evalDecision === 'NOT_SUITABLE') return 'NOT_SUITABLE'

  const rowDecision = String(currentRow?.hrDecision || '').toUpperCase()
  const rowDecisionStage = rowDecision === 'SHORTLISTED'
    ? 'INVITED'
    : rowDecision === 'NOT_SUITABLE'
      ? 'NOT_SUITABLE'
      : null

  const existingStage = currentRow?.reviewStage || rowDecisionStage
  if (existingStage && FINALIZED_REVIEW_STAGES.has(String(existingStage).toUpperCase())) {
    return existingStage
  }

  const incomingStage = evaluation?.reviewStage
  if (String(existingStage || '').toUpperCase() === 'REVIEWED' && (!incomingStage || incomingStage === 'REVIEWING')) {
    return 'REVIEWED'
  }
  return incomingStage || 'REVIEWING'
}

/**
 * Formats an application deadline consistently as DD/MM/YYYY across EN and VI
 * without UTC+7 day-shift on date-only YYYY-MM-DDT00:00:00Z / T23:59:59Z timestamps.
 */
export function formatDeadlineDate(value, locale = 'en') {
  if (!value) return ''
  const raw = typeof value === 'string' ? value.trim() : ''
  const parsed = value instanceof Date ? value : new Date(raw || value)
  if (Number.isNaN(parsed.getTime())) return ''
  const isDateBoundaryUtc = raw && /^\d{4}-\d{2}-\d{2}(?:$|[T\s](?:00:00:00|23:59:59)(?:\.\d+)?Z$)/.test(raw)
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: isDateBoundaryUtc ? 'UTC' : 'Asia/Ho_Chi_Minh',
  }).format(parsed)
}
