import { API_BASE_URL, apiRequest } from '../../shared/api/httpClient.js'

export const ownCandidate = '/v2/me/candidate-profile'
export const ownCompany = '/v2/enterprises/me/profile'
export const cvLibrary = '/v2/me/cvs'
export const savedExperiences = '/v2/me/saved-scenarios'
export const followedCompanies = '/v2/me/followed-companies'
export const followedCompany = id => followedCompanies + '/' + encodeURIComponent(id)
export const sharedCandidate = key => '/v2/public/candidate-profiles/' + encodeURIComponent(key)
export const sharedCompany = id => '/v2/public/company-profiles/' + encodeURIComponent(id)

export function profileAsset(path, revision) {
  return API_BASE_URL + path + (revision == null ? '' : '?v=' + revision)
}

export async function uploadProfileAsset(file) {
  const body = new FormData()
  body.set('file', file)
  return (await apiRequest('/v2/files', { method: 'POST', body })).id
}

export function saveCandidate(body, revision, educationRevision) {
  return apiRequest(ownCandidate, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'If-Match': String(revision),
      'X-Education-Revision': String(educationRevision),
    },
    body: JSON.stringify(body),
  })
}

export function updateCandidateFields(profile, fields) {
  const { details, education } = profile
  const { revision: educationRevision, ...educationFields } = education
  return saveCandidate({
    displayName: profile.displayName, headline: details.headline, about: details.about,
    skills: details.skills, projects: details.projects, avatarId: details.avatarId, coverId: details.coverId,
    shared: Boolean(details.publicKey), showActivity: details.showActivity, showQuizzes: details.showQuizzes,
    location: details.location ?? '', contactEmail: details.contactEmail ?? '',
    showContactEmail: Boolean(details.showContactEmail), phone: details.phone ?? '',
    extraSections: details.extraSections ?? [],
    ...(details.links !== undefined ? { links: details.links } : {}),
    ...(details.credentials !== undefined ? { credentials: details.credentials } : {}),
    education: educationFields, ...fields,
  }, details.revision, educationRevision)
}

export const CREDENTIAL_KINDS = [
  ['CERTIFICATION', 'Certification'],
  ['AWARD', 'Award'],
  ['SCHOLARSHIP', 'Scholarship'],
  ['HONOR', 'Honor'],
]

export const MAX_PROFILE_CREDENTIALS = 10

export const LINK_PLATFORM_PRESETS = [
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username' },
  { key: 'portfolio', label: 'Portfolio', placeholder: 'https://yourname.dev' },
  { key: 'gitlab', label: 'GitLab', placeholder: 'https://gitlab.com/username' },
  { key: 'kaggle', label: 'Kaggle', placeholder: 'https://kaggle.com/username' },
  { key: 'huggingface', label: 'Hugging Face', placeholder: 'https://huggingface.co/username' },
  { key: 'figma', label: 'Figma', placeholder: 'https://figma.com/@username' },
  { key: 'dribbble', label: 'Dribbble', placeholder: 'https://dribbble.com/username' },
  { key: 'behance', label: 'Behance', placeholder: 'https://behance.net/username' },
  { key: 'leetcode', label: 'LeetCode', placeholder: 'https://leetcode.com/u/username' },
  { key: 'stackoverflow', label: 'Stack Overflow', placeholder: 'https://stackoverflow.com/users/id' },
  { key: 'devto', label: 'Dev.to', placeholder: 'https://dev.to/username' },
  { key: 'medium', label: 'Medium', placeholder: 'https://medium.com/@username' },
  { key: 'other', label: 'Custom link', placeholder: 'https://example.com' },
]

export const MAX_PROFILE_LINKS = 8

export function safeExternalHref(raw) {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed || [...trimmed].some(ch => { const code = ch.charCodeAt(0); return code < 32 || code === 127 })) return null
  try {
    const parsed = new URL(trimmed)
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return null
    }
    return parsed.href
  } catch {
    return null
  }
}

export function formatLinkDisplayHost(rawUrl) {
  const safe = safeExternalHref(rawUrl)
  if (!safe) return ''
  try {
    const parsed = new URL(safe)
    const host = parsed.hostname.replace(/^www\./i, '')
    const path = parsed.pathname.replace(/\/+$/, '')
    if (!path || path === '/') return host
    const compact = `${host}${path}`
    return compact.length > 48 ? `${compact.slice(0, 45)}…` : compact
  } catch {
    return ''
  }
}

export const QUIZ_HIGHLIGHT_META = {
  RIASEC: {
    title: 'Career Interests (RIASEC)',
    headline: 'RIASEC Profile',
    summary: 'Completed Holland 6-dimension IT career interest assessment.',
  },
  INTERESTS: {
    title: 'Career Interests',
    headline: 'IT Interest Focus',
    summary: 'Explored engineering, design, collaboration, and structured delivery preferences.',
  },
  ABILITIES: {
    title: 'Strengths & Abilities',
    headline: 'Ability Confidence',
    summary: 'Reflected on problem solving, communication, workflow quality, and fast tech learning.',
  },
  WORK_ACTIVITIES: {
    title: 'Work Style Preferences',
    headline: 'Work Style',
    summary: 'Clarified preferred balance across systems logic, teamwork, and hands-on tooling.',
  },
  VALUES: {
    title: 'Career Values',
    headline: 'Core Values',
    summary: 'Identified top workplace growth priorities and engineering culture values.',
  },
}

export async function profileImageId(change, saved, upload) {
  if (change === undefined) return saved
  if (change === null) return null
  if (!['image/png', 'image/jpeg'].includes(change.type) || change.size > 10 * 1024 * 1024)
    throw new Error('Use a PNG or JPEG image up to 10 MiB.')
  return upload(change)
}
