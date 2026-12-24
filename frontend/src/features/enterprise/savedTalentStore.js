export const SAVED_TALENT_EVENT = 'jobvibe:saved-talent-changed'

const STORAGE_PREFIX = 'jobvibe:hr-saved-talent:'

function storageKey(enterpriseKey) {
  const clean = String(enterpriseKey || '').trim()
  return `${STORAGE_PREFIX}${clean || 'default'}`
}

/**
 * Strips any unexpected fields and retains strictly public, non-PII candidate summary data.
 */
export function sanitizeSavedCandidate(candidate) {
  if (!candidate || !candidate.publicKey) return null
  return {
    publicKey: String(candidate.publicKey),
    displayName: String(candidate.displayName || '').trim() || 'Candidate',
    headline: String(candidate.headline || '').trim(),
    location: String(candidate.location || '').trim(),
    skills: Array.isArray(candidate.skills)
      ? candidate.skills.filter(Boolean).map(String).slice(0, 5)
      : [],
    hasAvatar: Boolean(candidate.hasAvatar || candidate.avatar),
    savedAt: candidate.savedAt || new Date().toISOString(),
  }
}

export function readSavedCandidatesRaw(enterpriseKey) {
  try {
    return window.localStorage.getItem(storageKey(enterpriseKey)) || '[]'
  } catch {
    return '[]'
  }
}

export function parseSavedCandidatesRaw(raw) {
  try {
    const parsed = JSON.parse(raw || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.map(sanitizeSavedCandidate).filter(Boolean)
  } catch {
    return []
  }
}

export function loadSavedCandidates(enterpriseKey) {
  return parseSavedCandidatesRaw(readSavedCandidatesRaw(enterpriseKey))
}

export function subscribeSavedTalent(listener) {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(SAVED_TALENT_EVENT, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(SAVED_TALENT_EVENT, listener)
    window.removeEventListener('storage', listener)
  }
}

function writeSavedCandidates(enterpriseKey, items) {
  try {
    window.localStorage.setItem(storageKey(enterpriseKey), JSON.stringify(items))
    window.dispatchEvent(
      new CustomEvent(SAVED_TALENT_EVENT, {
        detail: { enterpriseKey: String(enterpriseKey || '').trim() || 'default', items },
      }),
    )
  } catch {
    // Ignore storage quota or private browsing write failures.
  }
}

export function isCandidateSaved(enterpriseKey, publicKey) {
  if (!publicKey) return false
  const targetKey = String(publicKey)
  return loadSavedCandidates(enterpriseKey).some(item => item.publicKey === targetKey)
}

export function saveCandidate(enterpriseKey, candidate) {
  const entry = sanitizeSavedCandidate(candidate)
  if (!entry) return loadSavedCandidates(enterpriseKey)
  const existing = loadSavedCandidates(enterpriseKey).filter(
    item => item.publicKey !== entry.publicKey,
  )
  const next = [entry, ...existing]
  writeSavedCandidates(enterpriseKey, next)
  return next
}

export function removeSavedCandidate(enterpriseKey, publicKey) {
  const targetKey = String(publicKey || '')
  const next = loadSavedCandidates(enterpriseKey).filter(
    item => item.publicKey !== targetKey,
  )
  writeSavedCandidates(enterpriseKey, next)
  return next
}

export function toggleSavedCandidate(enterpriseKey, candidate) {
  const targetKey = String(candidate?.publicKey || '')
  if (!targetKey) {
    return { saved: false, items: loadSavedCandidates(enterpriseKey) }
  }
  if (isCandidateSaved(enterpriseKey, targetKey)) {
    return { saved: false, items: removeSavedCandidate(enterpriseKey, targetKey) }
  }
  return { saved: true, items: saveCandidate(enterpriseKey, candidate) }
}
