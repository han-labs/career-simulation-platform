import { localized } from '../../../shared/api/coreApi.js'
import { formatSalary, formatWorkMode, localizeLocation } from './jobPresentation.js'

export const FIT_TIER_CONFIG = {
  STRONG_FIT: {
    label: 'Strong match',
    tone: 'strong',
  },
  GOOD_FIT: {
    label: 'Good fit',
    tone: 'good',
  },
  EXPLORE: {
    label: 'Worth exploring',
    tone: 'explore',
  },
}

export const BREAKDOWN_FACTORS = [
  ['skill', 'Skills match'],
  ['roleLevel', 'Experience level'],
  ['location', 'Location & mode'],
  ['affinity', 'Quiz & career affinity'],
  ['freshness', 'Recency'],
]

export function getFitTierMeta(tier) {
  return FIT_TIER_CONFIG[tier] ?? FIT_TIER_CONFIG.EXPLORE
}

export function normalizeScore(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return 0
  if (!Number.isInteger(num) && num <= 1) return Math.min(100, Math.round(num * 100))
  return Math.max(0, Math.min(100, Math.round(num)))
}

export function normalizeBreakdownValue(raw, allValues = []) {
  const num = Number(raw)
  if (!Number.isFinite(num) || num <= 0) return 0
  const decimalScale = allValues.some(item => {
    const val = Number(item)
    return Number.isFinite(val) && val > 0 && val < 1
  })
  if (decimalScale && num <= 1) return Math.min(100, Math.round(num * 100))
  return Math.max(0, Math.min(100, Math.round(num)))
}

export function formatRecommendationMeta(item, t, locale) {
  if (!item) return { title: '', company: '', location: '', workMode: '', salary: '' }
  const title = localized(item, locale, 'title') || item.title || ''
  const rawLocation = localized(item, locale, 'location') || item.location || ''
  const location = localizeLocation(rawLocation, locale)
  const workMode = formatWorkMode(item.workMode, t)
  const salary = formatSalary({
    salaryMin: item.salaryMin,
    salaryMax: item.salaryMax,
    salaryCurrency: item.salaryCurrency,
    salaryNegotiable: item.salaryNegotiable,
  }, t, locale)

  return {
    title,
    company: item.company || '',
    location,
    workMode,
    salary,
  }
}
