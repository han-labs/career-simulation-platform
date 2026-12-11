const KNOWN_JD_HEADINGS = new Set([
  'about the role',
  'about this role',
  'why you will love this role',
  "why you'll love this role",
  'role overview',
  'job description',
  'job summary',
  'overview',
  'key responsibilities',
  'job responsibilities',
  'core responsibilities',
  'main responsibilities',
  'responsibilities',
  'what you will do',
  "what you'll do",
  'candidate requirements',
  'job requirements',
  'requirements',
  'qualifications',
  'key qualifications',
  'minimum qualifications',
  'preferred qualifications',
  'knowledge and experience',
  'skill on',
  'skills',
  'technical skills',
  'soft skills',
  'must have',
  'nice to have',
  'skills & experience',
  'tech stack',
  'tech stack & skills',
  'benefits',
  'perks & benefits',
  'compensation & perks',
  'compensation & benefits',
  'what we offer',
  'why join us',
  'working hours',
  'working time',
  'work schedule',
  'working schedule',
  'interview process',
  'how to apply',
  'mô tả công việc',
  'tổng quan vị trí',
  'trách nhiệm chính',
  'nhiệm vụ chính',
  'yêu cầu công việc',
  'yêu cầu ứng viên',
  'kiến thức & kinh nghiệm',
  'kiến thức và kinh nghiệm',
  'kỹ năng chuyên môn',
  'yêu cầu ưu tiên',
  'điểm cộng',
  'quyền lợi',
  'phúc lợi',
  'quyền lợi & đãi ngộ',
  'công nghệ sử dụng',
  'thời gian làm việc',
  'thời gian & địa điểm',
  'địa điểm làm việc',
  'quy trình ứng tuyển',
])

const TITLE_CASE_CONNECTORS = new Set(['and', 'or', 'of', 'for', 'in', 'on', 'to', 'with', '&'])

function isTitleCaseShortHeading(trimmed) {
  if (trimmed.length < 4 || trimmed.length > 55) return false
  if (/[0-9.,;!?()[\]{}]/.test(trimmed)) return false
  const words = trimmed.split(/\s+/).filter(Boolean)
  if (words.length < 2 || words.length > 5) return false
  return words.every((w, i) => {
    if (i > 0 && TITLE_CASE_CONNECTORS.has(w.toLowerCase())) return true
    return /^[A-Z][a-zA-Z&/-]*$/.test(w)
  })
}

function isLikelyHeading(trimmed) {
  if (!trimmed || trimmed.length > 85) return false
  if (/^#{1,4}\s+/.test(trimmed)) return true
  const normalized = trimmed.replace(/:$/, '').trim().toLowerCase()
  if (KNOWN_JD_HEADINGS.has(normalized)) return true
  if (trimmed.endsWith(':') && trimmed.length <= 65 && !/[.;!?]/.test(trimmed.slice(0, -1))) return true
  if (isTitleCaseShortHeading(trimmed)) return true
  if (
    trimmed.length >= 4 &&
    trimmed.length <= 55 &&
    trimmed === trimmed.toUpperCase() &&
    /[A-ZÀ-Ỹ]/.test(trimmed) &&
    !/^[0-9\s.,/-]+$/.test(trimmed)
  ) {
    return true
  }
  return false
}

export function parseJdSections(raw) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const sections = []
  let currentSection = { heading: '', blocks: [] }
  let listBuffer = null
  let listType = null
  let paragraphBuffer = []

  const flushList = () => {
    if (listBuffer && listBuffer.length) {
      currentSection.blocks.push({ type: listType, items: listBuffer })
    }
    listBuffer = null
    listType = null
  }

  const flushParagraph = () => {
    if (paragraphBuffer.length) {
      currentSection.blocks.push({ type: 'p', lines: paragraphBuffer })
      paragraphBuffer = []
    }
  }

  const pushCurrentSection = () => {
    flushList()
    flushParagraph()
    if (currentSection.heading || currentSection.blocks.length) {
      sections.push(currentSection)
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      flushList()
      flushParagraph()
      continue
    }

    const bulletMatch = trimmed.match(/^(?:[-•*+–—✓✔])\s+(.+)$/)
    if (bulletMatch) {
      flushParagraph()
      if (listType !== 'ul') {
        flushList()
        listType = 'ul'
        listBuffer = []
      }
      listBuffer.push(bulletMatch[1].trim())
      continue
    }

    const orderedMatch = trimmed.match(/^(\d{1,2})[.)]\s+(.+)$/)
    if (orderedMatch) {
      flushParagraph()
      if (listType !== 'ol') {
        flushList()
        listType = 'ol'
        listBuffer = []
      }
      listBuffer.push({ num: Number(orderedMatch[1]), text: orderedMatch[2].trim() })
      continue
    }

    if (isLikelyHeading(trimmed)) {
      pushCurrentSection()
      const cleanHeading = trimmed.replace(/^#{1,4}\s+/, '').replace(/:$/, '').trim()
      currentSection = { heading: cleanHeading, blocks: [] }
      continue
    }

    flushList()
    paragraphBuffer.push(trimmed)
  }

  pushCurrentSection()
  return sections
}
