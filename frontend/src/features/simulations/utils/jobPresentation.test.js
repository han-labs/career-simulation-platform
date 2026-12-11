import { describe, expect, it } from 'vitest'
import { createTranslator } from '../../../shared/i18n/translate.js'
import {
  canonicalLocationKey,
  extractLocationOptions,
  formatDeadline,
  formatExploreHours,
  formatSalary,
  formatWorkMode,
  getCompanyAvatarTone,
  getCompanyInitials,
  getJobRoleTitle,
  getNormalizedMonthlySalaryVnd,
  isDeadlineExpired,
  isExploreJob,
  localizeLocation,
  matchesLocationFilter,
} from './jobPresentation.js'

const tEn = s => s
const tViMap = { Negotiable: 'Thỏa thuận', From: 'Từ', 'Up to': 'Tối đa', Hybrid: 'Kết hợp (Hybrid)', Onsite: 'Tại văn phòng', Remote: 'Từ xa (Remote)' }
const tVi = s => tViMap[s] || s

describe('jobPresentation utilities', () => {
  it('formats salaries cleanly in EN and VI for VND, USD, bounds, and negotiable', () => {
    expect(formatSalary({ salaryNegotiable: true }, tEn, 'en')).toBe('Negotiable')
    expect(formatSalary({ salaryNegotiable: true }, tVi, 'vi')).toBe('Thỏa thuận')
    expect(formatSalary({}, tEn, 'en')).toBe('Negotiable')
    expect(formatSalary({}, tEn, 'en', { fallbackToNegotiable: false })).toBe('')

    const vndRange = { salaryMin: 18000000, salaryMax: 28000000, salaryCurrency: 'VND' }
    expect(formatSalary(vndRange, tEn, 'en')).toBe('18M–28M VND')
    expect(formatSalary(vndRange, tVi, 'vi')).toBe('18 – 28 triệu')

    expect(formatSalary({ salaryMin: 15000000, salaryCurrency: 'VND' }, tEn, 'en')).toBe('From 15M VND')
    expect(formatSalary({ salaryMin: 15000000, salaryCurrency: 'VND' }, tVi, 'vi')).toBe('Từ 15 triệu')
    expect(formatSalary({ salaryMax: 30000000, salaryCurrency: 'VND' }, tVi, 'vi')).toBe('Tối đa 30 triệu')

    const usdRange = { salaryMin: 1000, salaryMax: 1600, salaryCurrency: 'USD' }
    expect(formatSalary(usdRange, tEn, 'en')).toBe('$1,000 – $1,600')
    expect(formatSalary(usdRange, tVi, 'vi')).toBe('$1,000 – $1,600')
    expect(formatSalary({ salaryMin: 1500, salaryCurrency: 'USD' }, tEn, 'en')).toBe('From $1,500')
    expect(formatSalary({ salaryMin: 1500, salaryCurrency: 'USD' }, tVi, 'vi')).toBe('Từ $1,500')
  })

  it('converts minutes to rounded 0.5h explore hours without raw minutes', () => {
    expect(formatExploreHours(30, tEn, 'en')).toBe('~0.5h')
    expect(formatExploreHours(30, tVi, 'vi')).toBe('~0,5 giờ')
    expect(formatExploreHours(60, tEn, 'en')).toBe('~1h')
    expect(formatExploreHours(60, tVi, 'vi')).toBe('~1 giờ')
    expect(formatExploreHours(90, tEn, 'en')).toBe('~1.5h')
    expect(formatExploreHours(90, tVi, 'vi')).toBe('~1,5 giờ')
    expect(formatExploreHours(120, tEn, 'en')).toBe('~2h')
    expect(formatExploreHours(390, tEn, 'en')).toBe('~6.5h')
    expect(formatExploreHours(0, tEn, 'en')).toBe('')
    expect(formatExploreHours(null, tEn, 'en')).toBe('')
  })

  it('derives deterministic company initials and brand tones', () => {
    expect(getCompanyInitials('VietCloud Systems')).toBe('VS')
    expect(getCompanyInitials('FinPulse Tech Vietnam')).toBe('FT')
    expect(getCompanyInitials('Datacom')).toBe('DA')
    expect(getCompanyInitials('')).toBe('JV')
    expect(getCompanyAvatarTone('VietCloud Systems')).toBe(getCompanyAvatarTone('VietCloud Systems'))
  })

  it('prefers localized targetRole for role title and handles location matching & deduplication', () => {
    const job = {
      title: 'Software Engineering',
      targetRole: 'Backend Engineer',
      translations: { vi: { targetRole: 'Kỹ sư Backend' } },
    }
    expect(getJobRoleTitle(job, 'en')).toBe('Backend Engineer')
    expect(getJobRoleTitle(job, 'vi')).toBe('Kỹ sư Backend')

    expect(canonicalLocationKey('Ho Chi Minh City')).toBe('hcm')
    expect(canonicalLocationKey('TP. Hồ Chí Minh')).toBe('hcm')
    expect(localizeLocation('TP. Hồ Chí Minh', 'en')).toBe('Ho Chi Minh City')
    expect(localizeLocation('Ho Chi Minh City', 'vi')).toBe('TP. Hồ Chí Minh')
    expect(matchesLocationFilter({ location: 'TP. Hồ Chí Minh' }, 'Ho Chi Minh City')).toBe(true)
    expect(matchesLocationFilter({ workMode: 'REMOTE', location: 'Hà Nội' }, 'Remote')).toBe(true)

    const options = extractLocationOptions([
      { location: 'Ho Chi Minh City' },
      { location: 'TP. Hồ Chí Minh' },
      { location: 'Cần Thơ' },
    ], 'en')
    expect(options.filter(o => o.key === 'hcm')).toHaveLength(1)
    expect(options.some(o => o.value === 'Cần Thơ')).toBe(true)
  })

  it('normalizes monthly VND salary for sorting and distinguishes CV_ONLY jobs', () => {
    expect(getNormalizedMonthlySalaryVnd({ salaryMin: 1000, salaryMax: 1600, salaryCurrency: 'USD' })).toBe(40_000_000)
    expect(getNormalizedMonthlySalaryVnd({ salaryMin: 20_000_000, salaryMax: 30_000_000, salaryCurrency: 'VND' })).toBe(30_000_000)
    expect(getNormalizedMonthlySalaryVnd({ salaryNegotiable: true })).toBe(-1)
    expect(isExploreJob({ experienceMode: 'RECRUITMENT' })).toBe(true)
    expect(isExploreJob({ experienceMode: 'CV_ONLY' })).toBe(false)
    expect(formatWorkMode('HYBRID', tVi)).toBe('Kết hợp (Hybrid)')
    expect(formatDeadline('2027-03-15T10:00:00Z', 'en')).toContain('2027')
  })

  it('translates all 13 V49 career tracks cleanly into Vietnamese', () => {
    const t = createTranslator('vi')
    const tracks = [
      'Backend Engineering',
      'Software Engineering',
      'Cloud & DevOps',
      'Cybersecurity',
      'AI & Automation',
      'Artificial Intelligence',
      'IT Support',
      'Technology Presales',
      'Digital Technology Sales',
      'Frontend Engineering',
      'Quality Assurance',
      'Data Analytics',
      'Product Management',
    ]
    for (const track of tracks) {
      expect(t(track)).not.toBe(track)
    }
  })

  it('detects expired deadlines consistently with wizardUtils T23:59:59.000Z in Asia/Ho_Chi_Minh', () => {
    const vnMorningOnDec11 = new Date('2026-12-11T01:00:00+07:00')
    expect(isDeadlineExpired('2026-12-10T23:59:59.000Z', vnMorningOnDec11)).toBe(true)
    expect(isDeadlineExpired('2026-12-10T23:59:59Z', vnMorningOnDec11)).toBe(true)
    expect(isDeadlineExpired('2026-12-10', vnMorningOnDec11)).toBe(true)
    expect(isDeadlineExpired('2026-12-11T23:59:59.000Z', vnMorningOnDec11)).toBe(false)
    expect(isDeadlineExpired('2026-12-11', vnMorningOnDec11)).toBe(false)
    expect(isDeadlineExpired('', vnMorningOnDec11)).toBe(false)
  })
})
