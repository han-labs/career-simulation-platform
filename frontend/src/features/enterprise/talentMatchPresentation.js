export const FIT_TIER_CONFIG = {
  STRONG_MATCH: { label: 'Strong match', cls: 'strong' },
  GOOD_FIT: { label: 'Good fit', cls: 'good' },
  EXPLORING: { label: 'Exploring', cls: 'exploring' },
}

export function isCandidateInvitedForJob(candidate, effectiveJobId, sessionInvited) {
  if (!candidate) return false
  return Boolean(
    candidate.invitedForSelectedJob
    || sessionInvited?.has(`${candidate.publicKey}:${effectiveJobId}`),
  )
}

/**
 * Resolves CV-first provenance and 1-line highlight text cleanly across TASK-29 payloads
 * and legacy fixture shapes without double-counting skills.
 */
export function resolveMatchProvenance(candidate, match, selectedJob, t) {
  if (!match) {
    return {
      cvAnalyzed: false,
      matchedFromCv: [],
      matchedFromProfileOnly: [],
      missingSkills: [],
      summaryLine: '',
    }
  }
  const hasExplicitCv = typeof match.cvAnalyzed === 'boolean'
  const cvAnalyzed = hasExplicitCv ? match.cvAnalyzed : Boolean(candidate?.sharedCvs?.length)
  const matchedSkills = Array.isArray(match.matchedSkills) ? match.matchedSkills : []
  const hasExplicitProvenance =
    Array.isArray(match.matchedFromCv) || Array.isArray(match.matchedFromProfileOnly)

  const matchedFromCv = hasExplicitProvenance
    ? (Array.isArray(match.matchedFromCv) ? match.matchedFromCv : [])
    : (cvAnalyzed ? matchedSkills : [])

  const matchedFromProfileOnly = hasExplicitProvenance
    ? (Array.isArray(match.matchedFromProfileOnly) ? match.matchedFromProfileOnly : [])
    : (!cvAnalyzed ? matchedSkills : [])

  const missingSkills = Array.isArray(match.missingSkills) ? match.missingSkills : []
  const totalReq = Array.isArray(selectedJob?.requiredSkills) ? selectedJob.requiredSkills.length : 0
  const fallbackLine = totalReq > 0
    ? `${t(cvAnalyzed ? 'CV matches' : 'Profile matches')} ${matchedSkills.length}/${totalReq} ${t('JD skills')}`
    : (match.reasons?.[0] || '')

  return {
    cvAnalyzed,
    matchedFromCv,
    matchedFromProfileOnly,
    missingSkills,
    summaryLine: match.summaryLine || fallbackLine,
  }
}
