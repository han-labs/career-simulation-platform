import { apiRequest } from '../../../shared/api/httpClient.js'
import { coreEnabled } from '../../../shared/api/coreApi.js'

export function normalizeSimulation(item) {
  const skills = Array.isArray(item.skills) ? item.skills : []
  const taskOutline = Array.isArray(item.taskOutline) ? item.taskOutline : []
  return {
    id: item.id,
    slug: item.slug,
    scenarioVersionId: item.scenarioVersionId ?? null,
    enterpriseId: item.enterpriseId ?? null,
    enterpriseName: item.enterpriseName ?? '',
    industryCode: item.industryCode ?? null,
    title: item.title,
    targetRole: item.targetRole,
    careerTrack: item.careerTrack,
    summary: item.summary,
    introduction: item.introduction,
    learningObjectives: item.learningObjectives,
    difficulty: item.difficulty,
    estimatedMinutes: Number(item.estimatedMinutes),
    translations: item.translations,
    researchAllowed: item.researchAllowed,
    experienceLevel: item.experienceLevel ?? null,
    workMode: item.workMode ?? null,
    location: item.location ?? null,
    salaryMin: item.salaryMin ?? null,
    salaryMax: item.salaryMax ?? null,
    salaryCurrency: item.salaryCurrency ?? null,
    salaryNegotiable: Boolean(item.salaryNegotiable),
    applicationDeadline: item.applicationDeadline ?? null,
    jobDescription: item.jobDescription ?? null,
    experienceMode: item.experienceMode ?? null,
    skills,
    taskOutline,
    media: item.media,
  }
}

export async function getPublishedSimulations() {
  const data = await apiRequest(coreEnabled ? '/v2/scenarios' : '/v1/simulations')
  const simulations = coreEnabled
    ? data.map(item => ({
        ...item.metadata,
        id: item.id,
        slug: item.slug,
        scenarioVersionId: item.scenarioVersionId,
        enterpriseId: item.enterpriseId,
        enterpriseName: item.enterpriseName,
        industryCode: item.industryCode,
        skills: item.skills?.length ? item.skills : item.metadata?.skills,
        taskOutline: item.taskOutline,
        media: item.media,
      }))
    : data
  return simulations.map(normalizeSimulation)
}
