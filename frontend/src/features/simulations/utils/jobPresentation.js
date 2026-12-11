import { localized } from '../../../shared/api/coreApi.js'

const CANONICAL_LOCATIONS = [
  {
    key: 'hcm',
    value: 'TP. Hồ Chí Minh',
    en: 'Ho Chi Minh City',
    vi: 'TP. Hồ Chí Minh',
    aliases: [
      'tp. ho chi minh',
      'tp ho chi minh',
      'thanh pho ho chi minh',
      'ho chi minh city',
      'ho chi minh',
      'hcm',
      'hcmc',
      'tp hcm',
      'tp. hcm',
      'sai gon',
      'saigon',
    ],
  },
  {
    key: 'hn',
    value: 'Hà Nội',
    en: 'Hanoi',
    vi: 'Hà Nội',
    aliases: ['ha noi', 'hanoi', 'tp ha noi', 'tp. ha noi'],
  },
  {
    key: 'dn',
    value: 'Đà Nẵng',
    en: 'Da Nang',
    vi: 'Đà Nẵng',
    aliases: ['da nang', 'danang', 'tp da nang', 'tp. da nang'],
  },
  {
    key: 'remote',
    value: 'Remote',
    en: 'Remote',
    vi: 'Từ xa (Remote)',
    aliases: ['remote', 'tu xa', 'tu xa (remote)'],
  },
]

const AVATAR_TONES = ['navy', 'teal', 'indigo', 'emerald', 'amber', 'slate']

function normalizeGeoText(value) {
  if (typeof value !== 'string') return ''
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function canonicalLocationKey(value) {
  const normalized = normalizeGeoText(value)
  if (!normalized) return ''
  for (const city of CANONICAL_LOCATIONS) {
    if (city.aliases.some(alias => normalized === alias || normalized.includes(alias))) {
      return city.key
    }
  }
  return normalized
}

export function localizeLocation(rawLocation, locale = 'en') {
  if (typeof rawLocation !== 'string' || !rawLocation.trim()) return ''
  const trimmed = rawLocation.trim()
  const normalized = normalizeGeoText(trimmed)
  for (const city of CANONICAL_LOCATIONS) {
    if (city.aliases.some(alias => normalized === alias || normalized === `${alias} city`)) {
      return locale === 'vi' ? city.vi : city.en
    }
  }
  return trimmed
}

export function extractLocationOptions(jobs = [], locale = 'en') {
  const seen = new Set()
  const options = []

  for (const city of CANONICAL_LOCATIONS) {
    seen.add(city.key)
    options.push({
      key: city.key,
      value: city.value,
      label: locale === 'vi' ? city.vi : city.en,
    })
  }

  for (const job of jobs) {
    const raw = typeof job?.location === 'string' ? job.location.trim() : ''
    if (!raw) continue
    const key = canonicalLocationKey(raw)
    if (!key || seen.has(key)) continue
    seen.add(key)
    options.push({
      key,
      value: raw,
      label: localizeLocation(raw, locale),
    })
  }

  return options
}

export function matchesLocationFilter(job, filterValue) {
  if (!filterValue) return true
  const filterKey = canonicalLocationKey(filterValue)
  if (filterKey === 'remote') {
    return job?.workMode === 'REMOTE' || normalizeGeoText(job?.location).includes('remote')
  }
  const jobLoc = typeof job?.location === 'string' ? job.location : ''
  if (!jobLoc) return false
  const jobKey = canonicalLocationKey(jobLoc)
  if (jobKey && filterKey && jobKey === filterKey) return true
  return normalizeGeoText(jobLoc).includes(normalizeGeoText(filterValue))
}

function parseSalaryBound(value) {
  if (value == null || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? num : null
}

function formatMillionsValue(value, locale) {
  const m = value / 1_000_000
  const rounded = Math.round(m * 10) / 10
  if (Number.isInteger(rounded)) return String(rounded)
  return locale === 'vi' ? rounded.toFixed(1).replace('.', ',') : rounded.toFixed(1)
}

function formatUsdNumber(value) {
  return `$${new Intl.NumberFormat('en-US').format(Math.round(value))}`
}

export function formatSalary(jobOrMeta, t, locale = 'en', { fallbackToNegotiable = true } = {}) {
  if (!jobOrMeta) return ''
  const negotiableText = t ? t('Negotiable') : locale === 'vi' ? 'Thỏa thuận' : 'Negotiable'
  const rawMin = parseSalaryBound(jobOrMeta.salaryMin)
  const rawMax = parseSalaryBound(jobOrMeta.salaryMax)
  const hasPositiveBounds = (rawMin != null && rawMin > 0) || (rawMax != null && rawMax > 0)

  if (jobOrMeta.salaryNegotiable === true || !hasPositiveBounds) {
    return fallbackToNegotiable ? negotiableText : ''
  }

  const min = rawMin != null && rawMin > 0 ? rawMin : null
  const max = rawMax != null && rawMax > 0 ? rawMax : null
  const currency = String(jobOrMeta.salaryCurrency || 'VND').toUpperCase()
  const fromLabel = t ? t('From') : locale === 'vi' ? 'Từ' : 'From'
  const upToLabel = t ? t('Up to') : locale === 'vi' ? 'Tới' : 'Up to'

  if (currency === 'VND') {
    const bothInMillions = (min == null || min >= 1_000_000) && (max == null || max >= 1_000_000)
    if (bothInMillions) {
      if (min != null && max != null) {
        if (min === max) {
          return locale === 'vi'
            ? `${formatMillionsValue(min, 'vi')} triệu`
            : `${formatMillionsValue(min, 'en')}M VND`
        }
        return locale === 'vi'
          ? `${formatMillionsValue(min, 'vi')} – ${formatMillionsValue(max, 'vi')} triệu`
          : `${formatMillionsValue(min, 'en')}M–${formatMillionsValue(max, 'en')}M VND`
      }
      if (min != null) {
        return locale === 'vi'
          ? `${fromLabel} ${formatMillionsValue(min, 'vi')} triệu`
          : `${fromLabel} ${formatMillionsValue(min, 'en')}M VND`
      }
      return locale === 'vi'
        ? `${upToLabel} ${formatMillionsValue(max, 'vi')} triệu`
        : `${upToLabel} ${formatMillionsValue(max, 'en')}M VND`
    }

    const fmtPlainVnd = val => `${new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US').format(Math.round(val))} VND`
    if (min != null && max != null) {
      return min === max ? fmtPlainVnd(min) : `${fmtPlainVnd(min)} – ${fmtPlainVnd(max)}`
    }
    if (min != null) return `${fromLabel} ${fmtPlainVnd(min)}`
    return `${upToLabel} ${fmtPlainVnd(max)}`
  }

  if (currency === 'USD') {
    if (min != null && max != null) {
      return min === max ? formatUsdNumber(min) : `${formatUsdNumber(min)} – ${formatUsdNumber(max)}`
    }
    if (min != null) return `${fromLabel} ${formatUsdNumber(min)}`
    return `${upToLabel} ${formatUsdNumber(max)}`
  }

  const fmtOther = val => `${new Intl.NumberFormat('en-US').format(Math.round(val))} ${currency}`
  if (min != null && max != null) {
    return min === max ? fmtOther(min) : `${new Intl.NumberFormat('en-US').format(Math.round(min))} – ${fmtOther(max)}`
  }
  if (min != null) return `${fromLabel} ${fmtOther(min)}`
  return `${upToLabel} ${fmtOther(max)}`
}

export function formatExploreHours(minutes, _t, locale = 'en') {
  const num = Number(minutes)
  if (!Number.isFinite(num) || num <= 0) return ''
  const hours = Math.max(0.5, Math.round((num / 60) * 2) / 2)
  if (locale === 'vi') {
    const formatted = Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace('.', ',')
    return `~${formatted} giờ`
  }
  const formatted = Number.isInteger(hours) ? String(hours) : hours.toFixed(1)
  return `~${formatted}h`
}

export function getJobRoleTitle(job, locale = 'en') {
  if (!job) return ''
  const role = localized(job, locale, 'targetRole')?.trim()
  if (role) return role
  const title = localized(job, locale, 'title')?.trim()
  return title || job.targetRole || job.title || ''
}

export function getCompanyInitials(name) {
  if (typeof name !== 'string' || !name.trim()) return 'JV'
  const words = name
    .trim()
    .split(/[\s\-_/.,&]+/)
    .filter(w => w && !['jsc', 'ltd', 'inc', 'corp', 'co', 'company', 'vietnam'].includes(w.toLowerCase()))
  const source = words.length ? words : name.trim().split(/\s+/).filter(Boolean)
  if (source.length === 1) {
    return source[0].slice(0, 2).toUpperCase()
  }
  return `${source[0][0]}${source[1][0]}`.toUpperCase()
}

export function getCompanyAvatarTone(name) {
  if (typeof name !== 'string' || !name.trim()) return AVATAR_TONES[0]
  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length]
}

const DIFFICULTY_LABELS = {
  BEGINNER: 'Beginner',
  INTRODUCTORY: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
}

export function formatDifficultyLabel(value, t) {
  if (!value) return ''
  const normalized = DIFFICULTY_LABELS[String(value).trim().toUpperCase()] || String(value).trim()
  return t ? t(normalized) : normalized
}

export function formatExperienceRequirement(jobOrMeta, t) {
  if (!jobOrMeta) return ''
  const raw = String(jobOrMeta.experienceLevel || '').trim()
  const diff = String(jobOrMeta.difficulty || '').trim().toUpperCase()
  const key = (raw || diff).toUpperCase()
  if (!key) return ''

  if (key === 'INTERN' || key === 'FRESHER' || key === 'INTRODUCTORY' || key === 'BEGINNER') {
    return t ? t('No experience required') : 'No experience required'
  }

  let levelLabel = raw
  if (!levelLabel) {
    if (diff === 'INTERMEDIATE') levelLabel = 'Junior'
    else if (diff === 'ADVANCED') levelLabel = 'Senior'
  }
  if (!levelLabel) return ''

  const prefix = t ? t('Experience required') : 'Experience required'
  return `${prefix} · ${levelLabel}`
}

export function formatWorkMode(mode, t) {
  if (mode === 'ONSITE') return t ? t('Onsite') : 'Onsite'
  if (mode === 'HYBRID') return t ? t('Hybrid') : 'Hybrid'
  if (mode === 'REMOTE') return t ? t('Remote') : 'Remote'
  return ''
}

function toTimeZoneDateKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(date)
}

export function isDeadlineExpired(isoString, now = new Date()) {
  if (!isoString) return false
  const raw = typeof isoString === 'string' ? isoString.trim() : ''
  const todayDate = now instanceof Date ? now : new Date(now)
  if (Number.isNaN(todayDate.getTime())) return false
  const todayVn = toTimeZoneDateKey(todayDate, 'Asia/Ho_Chi_Minh')

  // wizardUtils encodes date-only deadlines as YYYY-MM-DDT23:59:59(.000)?Z; keep parity with backend LocalDate VN check.
  if (raw && /^\d{4}-\d{2}-\d{2}(?:$|[T\s](?:00:00:00|23:59:59)(?:\.\d+)?Z?$)/.test(raw)) {
    return raw.slice(0, 10) < todayVn
  }

  const deadlineDate = isoString instanceof Date ? isoString : new Date(raw)
  if (Number.isNaN(deadlineDate.getTime())) return false
  const deadlineVn = toTimeZoneDateKey(deadlineDate, 'Asia/Ho_Chi_Minh')
  if (deadlineVn < todayVn) return true
  const deadlineUtc = toTimeZoneDateKey(deadlineDate, 'UTC')
  if (deadlineUtc < todayVn) {
    return deadlineDate.getTime() < todayDate.getTime() || deadlineDate.getUTCHours() >= 22
  }
  return false
}

export function formatDeadline(isoString, locale = 'en') {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

export function isExploreJob(jobOrMeta) {
  return jobOrMeta?.experienceMode !== 'CV_ONLY'
}

export function getNormalizedMonthlySalaryVnd(job) {
  if (!job || job.salaryNegotiable) return -1
  const min = parseSalaryBound(job.salaryMin)
  const max = parseSalaryBound(job.salaryMax)
  const base = max && max > 0 ? max : min && min > 0 ? min : 0
  if (base <= 0) return -1
  const currency = String(job.salaryCurrency || 'VND').toUpperCase()
  return currency === 'USD' ? base * 25_000 : base
}

export function normalizeJobCardItem(item, defaults = {}) {
  if (!item) return null
  const meta = item.metadata && typeof item.metadata === 'object' ? item.metadata : item
  const slug = item.slug || item.id || defaults.slug || ''
  const scenarioId = String(item.scenarioId ?? item.id ?? slug)
  const mediaLogo = item.media?.companyLogoUrl || item.companyLogoUrl || defaults.companyLogoUrl || null

  return {
    ...meta,
    id: scenarioId,
    scenarioId,
    slug,
    title: meta.title ?? item.title ?? '',
    targetRole: meta.targetRole ?? item.targetRole ?? '',
    careerTrack: meta.careerTrack ?? item.careerTrack ?? '',
    summary: meta.summary ?? item.summary ?? '',
    difficulty: meta.difficulty ?? item.difficulty ?? '',
    estimatedMinutes: meta.estimatedMinutes ?? item.estimatedMinutes,
    experienceLevel: meta.experienceLevel ?? item.experienceLevel ?? '',
    workMode: meta.workMode ?? item.workMode ?? '',
    location: meta.location ?? item.location ?? '',
    salaryMin: meta.salaryMin ?? item.salaryMin,
    salaryMax: meta.salaryMax ?? item.salaryMax,
    salaryCurrency: meta.salaryCurrency ?? item.salaryCurrency ?? 'VND',
    salaryNegotiable: meta.salaryNegotiable ?? item.salaryNegotiable,
    applicationDeadline: meta.applicationDeadline ?? item.applicationDeadline,
    experienceMode: meta.experienceMode ?? item.experienceMode ?? '',
    availabilityStatus: item.availabilityStatus ?? meta.availabilityStatus ?? '',
    translations: meta.translations ?? item.translations,
    skills: item.skills?.length ? item.skills : (meta.skills || []),
    taskOutline: item.taskOutline || [],
    enterpriseId: item.enterpriseId ?? defaults.enterpriseId ?? null,
    enterpriseName: item.enterpriseName || defaults.enterpriseName || '',
    industryCode: item.industryCode || defaults.industryCode || 'IT',
    media: {
      ...(item.media || {}),
      companyLogoUrl: mediaLogo,
    },
  }
}
