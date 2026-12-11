import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../../../shared/api/httpClient.js'
vi.mock('../../../shared/api/httpClient.js', () => ({ apiRequest: vi.fn() }))
afterEach(() => vi.unstubAllEnvs())
import { normalizeSimulation } from './simulationCatalogApi.js'

describe('normalizeSimulation', () => {
  it('uses the versioned metadata catalog consistently in core mode and preserves recruitment fields', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_CORE_V2_ENABLED', 'true')
    apiRequest.mockResolvedValue([
      {
        id: '8',
        slug: 'fixture',
        scenarioVersionId: '9',
        enterpriseId: '3',
        enterpriseName: 'Original provider',
        industryCode: 'IT',
        media: { companyLogoUrl: '/public-provider.png' },
        skills: ['Java 21', 'Spring Boot'],
        taskOutline: [{ id: '1', position: 1, title: 'Build API', taskType: 'PRACTICAL' }],
        metadata: {
          title: 'Reviewed',
          targetRole: 'Backend Engineer',
          estimatedMinutes: 90,
          location: 'TP. Hồ Chí Minh',
          workMode: 'HYBRID',
          experienceLevel: 'Junior',
          salaryMin: 20000000,
          salaryMax: 30000000,
          salaryCurrency: 'VND',
          salaryNegotiable: false,
          applicationDeadline: '2027-03-01T00:00:00Z',
          experienceMode: 'RECRUITMENT',
        },
      },
    ])
    const { getPublishedSimulations } = await import('./simulationCatalogApi.js')
    expect(await getPublishedSimulations()).toMatchObject([
      {
        id: '8',
        slug: 'fixture',
        enterpriseId: '3',
        title: 'Reviewed',
        targetRole: 'Backend Engineer',
        enterpriseName: 'Original provider',
        location: 'TP. Hồ Chí Minh',
        workMode: 'HYBRID',
        experienceLevel: 'Junior',
        salaryMin: 20000000,
        salaryMax: 30000000,
        salaryCurrency: 'VND',
        salaryNegotiable: false,
        experienceMode: 'RECRUITMENT',
        skills: ['Java 21', 'Spring Boot'],
        media: { companyLogoUrl: '/public-provider.png' },
      },
    ])
    expect(apiRequest).toHaveBeenLastCalledWith('/v2/scenarios')
  })

  it('retains legacy read contract when core mode is off', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_CORE_V2_ENABLED', 'false')
    apiRequest.mockResolvedValue([{ id: 8, slug: 'legacy', title: 'Legacy', estimatedMinutes: 10 }])
    const { getPublishedSimulations } = await import('./simulationCatalogApi.js')
    expect(await getPublishedSimulations()).toMatchObject([{ id: 8, title: 'Legacy' }])
    expect(apiRequest).toHaveBeenLastCalledWith('/v1/simulations')
  })

  it('normalizes the API duration as a number', () => {
    const simulation = normalizeSimulation({
      id: 1,
      slug: 'backend-api-triage',
      title: 'Backend API Triage',
      careerTrack: 'BACKEND_DEVELOPMENT',
      summary: 'Practice backend decisions.',
      difficulty: 'INTRODUCTORY',
      estimatedMinutes: '35',
    })

    expect(simulation.estimatedMinutes).toBe(35)
    expect(simulation.slug).toBe('backend-api-triage')
  })
})
