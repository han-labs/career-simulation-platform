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
    education: educationFields, ...fields,
  }, details.revision, educationRevision)
}

export async function profileImageId(change, saved, upload) {
  if (change === undefined) return saved
  if (change === null) return null
  if (!['image/png', 'image/jpeg'].includes(change.type) || change.size > 10 * 1024 * 1024)
    throw new Error('Use a PNG or JPEG image up to 10 MiB.')
  return upload(change)
}
