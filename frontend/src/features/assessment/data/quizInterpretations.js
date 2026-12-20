const QUIZ_NAMES = {
  RIASEC: { en: 'RIASEC Career Interests', vi: 'Trắc nghiệm sở thích RIASEC' },
  INTERESTS: { en: 'Interests Quiz', vi: 'Trắc nghiệm Sở thích công việc' },
  ABILITIES: { en: 'Abilities Quiz', vi: 'Trắc nghiệm Tự đánh giá Năng lực' },
  WORK_ACTIVITIES: { en: 'Work Activities Test', vi: 'Trắc nghiệm Hoạt động Công việc' },
}

const RIASEC_PROFILES = {
  R: {
    label: { en: 'Realistic (Hands-on Builder)', vi: 'Thực tế (Thực hành & Hạ tầng)' },
    style: {
      en: 'You gravitate toward concrete, hands-on engineering where you can configure tools, inspect systems directly, and verify tangible outputs.',
      vi: 'Bạn có xu hướng yêu thích công việc thực hành trực tiếp, thao tác với công cụ, hạ tầng kỹ thuật và kiểm chứng kết quả rõ ràng.',
    },
    strength: {
      en: 'Strong affinity for troubleshooting live environments, automation scripts, and hardware-or-cloud setups.',
      vi: 'Phù hợp với việc vận hành môi trường thực tế, viết script tự động hóa và xử lý sự cố hệ thống.',
    },
    roles: [
      { label: { en: 'Cloud & Infrastructure', vi: 'Hạ tầng Cloud & DevOps' }, query: 'DevOps' },
      { label: { en: 'Backend Systems', vi: 'Kỹ thuật Hệ thống Backend' }, query: 'Backend' },
    ],
  },
  I: {
    label: { en: 'Investigative (Analytical Explorer)', vi: 'Nghiên cứu (Phân tích & Giải pháp)' },
    style: {
      en: 'You enjoy dissecting complex technical puzzles, testing hypotheses, and understanding how software or data architectures behave under the hood.',
      vi: 'Bạn hứng thú với việc đào sâu nguyên nhân gốc rễ, phân tích dữ liệu và tìm lời giải cho các bài toán kỹ thuật phức tạp.',
    },
    strength: {
      en: 'Naturally drawn to root-cause debugging, algorithm design, data modeling, and evidence-based technical decisions.',
      vi: 'Có thiên hướng mạnh về phân tích logic, thiết kế thuật toán, mô hình dữ liệu và kiểm chứng bảo mật.',
    },
    roles: [
      { label: { en: 'Backend & Architecture', vi: 'Phát triển Backend' }, query: 'Backend' },
      { label: { en: 'Data & Analytics', vi: 'Kỹ thuật & Phân tích Dữ liệu' }, query: 'Data' },
      { label: { en: 'Cybersecurity', vi: 'An toàn Thông tin' }, query: 'Security' },
    ],
  },
  A: {
    label: { en: 'Artistic (Creative Designer)', vi: 'Sáng tạo (Thiết kế & Trải nghiệm)' },
    style: {
      en: 'You thrive when turning abstract product concepts into expressive interfaces, clear visual hierarchy, and thoughtful user interactions.',
      vi: 'Bạn phát huy tốt khi biến ý tưởng trừu tượng thành giao diện trực quan, mạch lạc và trải nghiệm người dùng tinh tế.',
    },
    strength: {
      en: 'Brings sensitivity to aesthetics, micro-interactions, storytelling, and creative problem framing.',
      vi: 'Nhạy bén về thẩm mỹ, bố cục giao diện, luồng tương tác và cách tiếp cận vấn đề mới mẻ.',
    },
    roles: [
      { label: { en: 'UI/UX Design', vi: 'Thiết kế UI/UX' }, query: 'Frontend' },
      { label: { en: 'Frontend Engineering', vi: 'Lập trình Frontend' }, query: 'Frontend' },
    ],
  },
  S: {
    label: { en: 'Social (Collaborative Enabler)', vi: 'Xã hội (Kết nối & Hỗ trợ)' },
    style: {
      en: 'You gain energy from mentoring teammates, understanding user pain points, and helping diverse groups align on shared outcomes.',
      vi: 'Bạn có nhiều động lực khi lắng nghe nhu cầu người dùng, hỗ trợ đồng đội và kết nối các bên hướng tới mục tiêu chung.',
    },
    strength: {
      en: 'Excels at empathy, clear technical communication, workshop facilitation, and user-centered discovery.',
      vi: 'Thế mạnh ở sự thấu cảm, giao tiếp rõ ràng, nghiên cứu người dùng và hỗ trợ kỹ thuật hiệu quả.',
    },
    roles: [
      { label: { en: 'Business Analysis', vi: 'Phân tích Nghiệp vụ (BA)' }, query: 'Product' },
      { label: { en: 'Developer Relations', vi: 'Hỗ trợ & Kết nối Cộng đồng IT' }, query: 'Support' },
    ],
  },
  E: {
    label: { en: 'Enterprising (Product & Delivery Leader)', vi: 'Quản lý (Định hướng & Dẫn dắt)' },
    style: {
      en: 'You enjoy driving momentum, prioritizing features that create user value, and rallying people around clear milestones.',
      vi: 'Bạn hứng thú với việc thúc đẩy tiến độ, ưu tiên tính năng mang lại giá trị và dẫn dắt đội nhóm đạt cột mốc.',
    },
    strength: {
      en: 'Balances outcome focus with persuasive communication, ownership, and practical tradeoff decisions.',
      vi: 'Nổi bật ở tư duy mục tiêu, khả năng thuyết phục, chủ động và cân bằng các phương án sản phẩm.',
    },
    roles: [
      { label: { en: 'Product Management', vi: 'Quản lý Sản phẩm (PM/PO)' }, query: 'Product' },
      { label: { en: 'Solutions Consulting', vi: 'Tư vấn Giải pháp Công nghệ' }, query: 'Presales' },
    ],
  },
  C: {
    label: { en: 'Conventional (Structured Quality Steward)', vi: 'Nghiệp vụ (Quy chuẩn & Chất lượng)' },
    style: {
      en: 'You value clarity, predictable processes, thorough test coverage, and keeping data and systems accurate and dependable.',
      vi: 'Bạn đề cao tính chính xác, quy trình rõ ràng, kiểm thử kỹ lưỡng và đảm bảo hệ thống vận hành ổn định.',
    },
    strength: {
      en: 'Strong eye for edge cases, structured documentation, compliance checks, and disciplined execution.',
      vi: 'Rất cẩn trọng với các trường hợp biên, tài liệu hóa chuẩn mực và đảm bảo chất lượng sản phẩm.',
    },
    roles: [
      { label: { en: 'Quality Assurance (QA)', vi: 'Kiểm thử Phần mềm (QA)' }, query: 'QA' },
      { label: { en: 'Data Operations', vi: 'Quản trị Dữ liệu & Hệ thống' }, query: 'Data' },
    ],
  },
}

const CATEGORY_PROFILES = {
  INTERESTS: {
    ANALYTICAL: {
      headline: { en: 'Curious Analytical Explorer', vi: 'Thiên hướng Phân tích & Khám phá Hệ thống' },
      narrative: {
        en: 'You enjoy uncovering patterns in data, debugging unfamiliar code, and understanding why systems succeed or fail.',
        vi: 'Bạn yêu thích việc lần theo dữ liệu, gỡ lỗi hệ thống và hiểu sâu cách kiến trúc phần mềm vận hành bên trong.',
      },
      summary: {
        en: 'Energized by investigation, technical logic, and solving unfamiliar system puzzles.',
        vi: 'Hứng thú với phân tích logic, tìm nguyên nhân gốc rễ và giải quyết bài toán kỹ thuật.',
      },
      roles: [
        { label: { en: 'Backend Developer', vi: 'Lập trình viên Backend' }, query: 'Backend' },
        { label: { en: 'Data Analyst / Engineer', vi: 'Chuyên viên Dữ liệu' }, query: 'Data' },
      ],
    },
    CREATIVE: {
      headline: { en: 'Product & Interface Creator', vi: 'Thiên hướng Sáng tạo & Thiết kế Sản phẩm' },
      narrative: {
        en: 'You feel engaged when prototyping fresh ideas, shaping user flows, and crafting polished visual experiences.',
        vi: 'Bạn tìm thấy nhiều cảm hứng khi phác thảo ý tưởng mới, thiết kế luồng người dùng và hoàn thiện giao diện.',
      },
      summary: {
        en: 'Drawn to designing interfaces, prototyping new concepts, and crafting user experiences.',
        vi: 'Yêu thích thiết kế giao diện, thử nghiệm giải pháp mới và tối ưu trải nghiệm người dùng.',
      },
      roles: [
        { label: { en: 'Frontend Developer', vi: 'Lập trình viên Frontend' }, query: 'Frontend' },
        { label: { en: 'UI/UX Designer', vi: 'Thiết kế UI/UX' }, query: 'Frontend' },
      ],
    },
    COLLABORATIVE: {
      headline: { en: 'People-Centered Collaborator', vi: 'Thiên hướng Kết nối & Cộng tác Đội nhóm' },
      narrative: {
        en: 'You enjoy gathering user feedback, facilitating team discussions, and translating requirements across engineering and business.',
        vi: 'Bạn hào hứng khi trao đổi với người dùng, kết nối đa phòng ban và chuyển hóa nhu cầu thực tế thành yêu cầu rõ ràng.',
      },
      summary: {
        en: 'Motivated by teamwork, stakeholder alignment, and solving problems together.',
        vi: 'Có động lực mạnh khi làm việc nhóm, thu thập phản hồi và giải quyết vấn đề cùng mọi người.',
      },
      roles: [
        { label: { en: 'Business Analyst', vi: 'Phân tích Nghiệp vụ (BA)' }, query: 'Product' },
        { label: { en: 'Product Coordinator', vi: 'Điều phối Sản phẩm IT' }, query: 'Product' },
      ],
    },
    ORGANIZING: {
      headline: { en: 'Structured Delivery Planner', vi: 'Thiên hướng Tổ chức & Chuẩn hóa Quy trình' },
      narrative: {
        en: 'You like breaking goals into reliable steps, keeping specifications accurate, and ensuring smooth releases.',
        vi: 'Bạn thích chia nhỏ mục tiêu thành các bước rõ ràng, giữ tài liệu chính xác và đảm bảo mỗi lần phát hành trơn tru.',
      },
      summary: {
        en: 'Values structured planning, repeatable quality standards, and dependable workflows.',
        vi: 'Phù hợp với lập kế hoạch rõ ràng, tiêu chuẩn chất lượng và quy trình triển khai ổn định.',
      },
      roles: [
        { label: { en: 'QA / Test Engineer', vi: 'Kỹ sư Kiểm thử (QA)' }, query: 'QA' },
        { label: { en: 'DevOps & Release', vi: 'Vận hành & Triển khai DevOps' }, query: 'DevOps' },
      ],
    },
  },
  ABILITIES: {
    PROBLEM_SOLVING: {
      headline: { en: 'Confident Structured Problem Solver', vi: 'Tự tin Giải quyết Vấn đề Phức tạp' },
      narrative: {
        en: 'You currently feel most assured breaking tricky problems into clear hypotheses, weighing tradeoffs, and testing solutions systematically.',
        vi: 'Bạn hiện tự tin nhất khi bóc tách vấn đề khó thành các giả thuyết nhỏ, cân nhắc phương án và kiểm chứng từng bước.',
      },
      summary: {
        en: 'Highest self-reported confidence in structured problem decomposition and evaluation.',
        vi: 'Tự tin cao nhất ở khả năng phân tích vấn đề, so sánh phương án và xử lý tình huống.',
      },
      roles: [
        { label: { en: 'Backend Engineering', vi: 'Kỹ thuật Backend' }, query: 'Backend' },
        { label: { en: 'Security & Testing', vi: 'Bảo mật & Kiểm thử' }, query: 'Security' },
      ],
    },
    COMMUNICATION: {
      headline: { en: 'Confident Technical Communicator', vi: 'Tự tin Giao tiếp & Trình bày Giải pháp' },
      narrative: {
        en: 'You feel confident articulating ideas, asking clarifying questions, and helping teammates stay aligned during delivery.',
        vi: 'Bạn cảm thấy vững vàng khi diễn đạt ý tưởng kỹ thuật, đặt câu hỏi đúng trọng tâm và giữ nhịp phối hợp trong nhóm.',
      },
      summary: {
        en: 'Highest self-reported confidence in aligning stakeholders and explaining concepts.',
        vi: 'Tự tin cao nhất ở kỹ năng giao tiếp, làm rõ yêu cầu và chia sẻ tiến độ công việc.',
      },
      roles: [
        { label: { en: 'Business Analyst (BA)', vi: 'Phân tích Nghiệp vụ (BA)' }, query: 'Product' },
        { label: { en: 'Technical Support / Advisory', vi: 'Hỗ trợ & Tư vấn Giải pháp' }, query: 'Support' },
      ],
    },
    ORGANIZATION: {
      headline: { en: 'Confident Execution & Quality Organizer', vi: 'Tự tin Quản lý Tiến độ & Quy chuẩn' },
      narrative: {
        en: 'You currently feel strongest tracking multi-step tasks, spotting gaps early, and keeping project details reliable.',
        vi: 'Bạn hiện tự tin nhất ở việc theo dõi nhiều đầu việc, phát hiện sớm sai sót và giữ thông tin dự án mạch lạc.',
      },
      summary: {
        en: 'Highest self-reported confidence in organizing checklists, test cases, and workflows.',
        vi: 'Tự tin cao nhất trong tổ chức đầu việc, bám sát quy trình và kiểm soát chất lượng.',
      },
      roles: [
        { label: { en: 'QA Automation / Testing', vi: 'Kiểm thử Phần mềm (QA)' }, query: 'QA' },
        { label: { en: 'Project / Scrum Ops', vi: 'Điều phối Dự án IT' }, query: 'Product' },
      ],
    },
    TECHNICAL_LEARNING: {
      headline: { en: 'Confident Fast Technical Learner', vi: 'Tự tin Tiếp cận Công cụ & Công nghệ Mới' },
      narrative: {
        en: 'You feel comfortable picking up unfamiliar frameworks, trying documentation examples hands-on, and turning feedback into rapid progress.',
        vi: 'Bạn thoải mái tiếp cận framework mới, tự thực hành qua ví dụ tài liệu và nhanh chóng cải thiện dựa trên góp ý.',
      },
      summary: {
        en: 'Highest self-reported confidence in picking up new frameworks and applying feedback.',
        vi: 'Tự tin cao nhất trong tự học công cụ mới và áp dụng phản hồi vào sản phẩm.',
      },
      roles: [
        { label: { en: 'Fullstack / Frontend', vi: 'Phát triển Fullstack / Frontend' }, query: 'Frontend' },
        { label: { en: 'Cloud & AI Tooling', vi: 'Cloud & Ứng dụng AI' }, query: 'Backend' },
      ],
    },
  },
  WORK_ACTIVITIES: {
    INFORMATION: {
      headline: { en: 'Information & Systems Thinker', vi: 'Ưu tiên Làm việc với Dữ liệu & Tri thức' },
      narrative: {
        en: 'On a typical workday, you prefer researching specifications, structuring data flows, and crafting digital logic over routine manual tasks.',
        vi: 'Trong ngày làm việc, bạn thích phân tích tài liệu kỹ thuật, thiết kế luồng dữ liệu và xử lý logic thông tin hơn là thao tác lặp lại.',
      },
      summary: {
        en: 'Prefers daily tasks centered on analyzing facts, logic, and digital information.',
        vi: 'Ưu tiên các hoạt động hàng ngày xoay quanh phân tích thông tin, dữ liệu và logic.',
      },
      roles: [
        { label: { en: 'Data & Analytics', vi: 'Dữ liệu & Phân tích' }, query: 'Data' },
        { label: { en: 'Software Architecture', vi: 'Phát triển Phần mềm' }, query: 'Backend' },
      ],
    },
    PEOPLE: {
      headline: { en: 'People & Collaborative Coordinator', vi: 'Ưu tiên Con người & Phối hợp Đa vai trò' },
      narrative: {
        en: 'You prefer a workday rich in collaboration — interviewing users, unblocking teammates, and presenting ideas clearly.',
        vi: 'Bạn thích một ngày làm việc gắn với sự tương tác — trao đổi nhu cầu người dùng, gỡ vướng cho nhóm và trình bày giải pháp.',
      },
      summary: {
        en: 'Prefers daily tasks centered on communication, alignment, and supporting users.',
        vi: 'Ưu tiên hoạt động hàng ngày gắn với giao tiếp, kết nối đội nhóm và hỗ trợ người dùng.',
      },
      roles: [
        { label: { en: 'Product & BA', vi: 'Sản phẩm & Nghiệp vụ' }, query: 'Product' },
        { label: { en: 'Customer Solutions', vi: 'Giải pháp Khách hàng IT' }, query: 'Support' },
      ],
    },
    THINGS: {
      headline: { en: 'Practical Builder & Operator', vi: 'Ưu tiên Thực hành, Công cụ & Vận hành Thực tế' },
      narrative: {
        en: 'You prefer rolling up your sleeves to assemble, configure, monitor, and optimize tangible tools, environments, and deployments.',
        vi: 'Bạn thích bắt tay cấu hình trực tiếp, lắp ghép công cụ, giám sát và tinh chỉnh các hệ thống vận hành thực tế.',
      },
      summary: {
        en: 'Prefers daily hands-on building, configuring, and improving live technical tools.',
        vi: 'Ưu tiên thực hành trực tiếp, cài đặt công cụ và tối ưu hệ thống chạy thực tế.',
      },
      roles: [
        { label: { en: 'DevOps & Infrastructure', vi: 'DevOps & Hạ tầng' }, query: 'DevOps' },
        { label: { en: 'QA & Systems Engineering', vi: 'Kỹ thuật Kiểm thử & Hệ thống' }, query: 'QA' },
      ],
    },
  },
}

function lang(locale) {
  return locale === 'vi' ? 'vi' : 'en'
}

function normalizeEntries(input) {
  if (!input) return { type: 'UNKNOWN', entries: [], topCodes: [] }
  const type = input.assessmentTypeCode || input.quizType || (Array.isArray(input.scores) && input.scores[0]?.dimension ? 'RIASEC' : 'UNKNOWN')
  const data = input.resultData ?? input

  if (type === 'RIASEC') {
    const rawList = Array.isArray(data.dimensions)
      ? data.dimensions.map(d => ({ code: d.code, raw: d.raw, min: d.min ?? 7, max: d.max ?? 35 }))
      : Array.isArray(data.scores)
        ? data.scores.map(s => ({ code: s.dimension, raw: s.score, min: s.min ?? 7, max: s.max ?? 35 }))
        : []
    const entries = rawList
      .filter(e => RIASEC_PROFILES[e.code] && Number.isFinite(e.raw) && e.max > e.min)
      .map(e => ({ ...e, pct: (e.raw - e.min) / (e.max - e.min) }))
    const sorted = [...entries].sort((a, b) => b.pct - a.pct || b.raw - a.raw)
    const explicitTop = Array.isArray(data.topDimensions) && data.topDimensions.length ? data.topDimensions : null
    const topCodes = explicitTop ?? (sorted.length ? sorted.filter(s => s.raw === sorted[0].raw).map(s => s.code) : [])
    return { type: 'RIASEC', entries, sorted, topCodes }
  }

  const dict = CATEGORY_PROFILES[type]
  if (!dict) return { type, entries: [], sorted: [], topCodes: [] }

  const rawList = Array.isArray(data.categories)
    ? data.categories.map(c => ({ code: c.code, raw: c.raw, min: c.min ?? 3, max: c.max ?? 15 }))
    : Array.isArray(data.scores)
      ? data.scores.map(s => ({ code: s.category, raw: s.score, min: s.min ?? 3, max: s.max ?? 15 }))
      : []
  const entries = rawList
    .filter(e => dict[e.code] && Number.isFinite(e.raw) && e.max > e.min)
    .map(e => ({ ...e, pct: (e.raw - e.min) / (e.max - e.min) }))
  const sorted = [...entries].sort((a, b) => b.pct - a.pct || b.raw - a.raw)
  const explicitTop = Array.isArray(data.topCategories) && data.topCategories.length ? data.topCategories : null
  const topCodes = explicitTop ?? (sorted.length ? sorted.filter(s => s.raw === sorted[0].raw).map(s => s.code) : [])
  return { type, entries, sorted, topCodes }
}

export function buildQuizNarrative(input, locale = 'en') {
  const l = lang(locale)
  const parsed = normalizeEntries(input)
  const quizTitle = QUIZ_NAMES[parsed.type]?.[l] ?? (parsed.type || '')

  if (!parsed.sorted?.length) return null

  if (parsed.type === 'RIASEC') {
    const topThree = parsed.sorted.slice(0, 3)
    const primary = RIASEC_PROFILES[topThree[0].code]
    const secondary = topThree[1] ? RIASEC_PROFILES[topThree[1].code] : null
    const secondStrong = secondary && topThree[1].pct >= 0.55

    const hollandCode = topThree.map(t => t.code).join('·')
    const headline = secondStrong
      ? (l === 'vi'
        ? `Nhóm nổi bật ${hollandCode}: ${primary.label.vi} kết hợp ${secondary.label.vi}`
        : `${hollandCode} Profile: ${primary.label.en} + ${secondary.label.en}`)
      : (l === 'vi'
        ? `Nhóm nổi bật ${hollandCode}: ${primary.label.vi}`
        : `${hollandCode} Profile: ${primary.label.en}`)

    const narrative = secondStrong
      ? `${primary.style[l]} ${secondary.style[l]}`
      : primary.style[l]

    const strengthsNote = secondStrong
      ? `${primary.strength[l]} ${secondary.strength[l]}`
      : primary.strength[l]

    const roleMap = new Map()
    for (const item of topThree.slice(0, secondStrong ? 2 : 1)) {
      const prof = RIASEC_PROFILES[item.code]
      for (const r of prof.roles) {
        if (!roleMap.has(r.label.en)) roleMap.set(r.label.en, { label: r.label[l], query: r.query })
      }
    }
    const suggestedRoles = [...roleMap.values()].slice(0, 4)
    const primaryQuery = suggestedRoles[0]?.query || 'Software'
    const nextStep = l === 'vi'
      ? `Thử một nhiệm vụ Khám phá công việc gợi ý (${suggestedRoles.map(r => r.label).slice(0, 2).join(' hoặc ')}) để kiểm chứng cảm nhận làm việc thực tế trước khi chọn hướng sâu hơn.`
      : `Try a sample Job Explore task in ${suggestedRoles.map(r => r.label).slice(0, 2).join(' or ')} to validate what feels energizing in practice.`

    return {
      quizTitle,
      badgeLabel: `${l === 'vi' ? 'Mã Holland' : 'Holland'}: ${hollandCode}`,
      headline,
      narrative,
      strengthsNote,
      suggestedRoles,
      nextStep,
      exploreHref: `/simulations?q=${encodeURIComponent(primaryQuery)}`,
      isConfidenceDisclaimer: false,
    }
  }

  const dict = CATEGORY_PROFILES[parsed.type]
  const topCode = parsed.topCodes[0] ?? parsed.sorted[0].code
  const primary = dict?.[topCode]
  if (!primary) return null

  const secondCode = parsed.sorted[1]?.code
  const second = secondCode && parsed.sorted[1].pct >= 0.6 && secondCode !== topCode ? dict[secondCode] : null
  const topBadge = parsed.topCodes.map(c => dict[c]?.headline?.[l]).filter(Boolean)

  const headline = topBadge.length > 1
    ? `${topBadge.slice(0, 2).join(' · ')}`
    : primary.headline[l]

  const narrative = second
    ? `${primary.narrative[l]} ${second.narrative[l]}`
    : primary.narrative[l]

  const roleMap = new Map()
  for (const r of [...primary.roles, ...(second?.roles ?? [])]) {
    if (!roleMap.has(r.label.en)) roleMap.set(r.label.en, { label: r.label[l], query: r.query })
  }
  const suggestedRoles = [...roleMap.values()].slice(0, 4)
  const primaryQuery = suggestedRoles[0]?.query || 'Software'
  const isAbilities = parsed.type === 'ABILITIES'

  const nextStep = isAbilities
    ? (l === 'vi'
      ? `Đây là mức độ tự tin bạn tự cảm nhận hôm nay, chưa phải chứng nhận kỹ năng. Hãy chọn một nhiệm vụ thực tế (${suggestedRoles.map(r => r.label).slice(0, 2).join(', ')}) để kiểm chứng năng lực qua bài làm thật.`
      : `This reflects your current self-reported confidence rather than a verified skill credential. Try a practical ${suggestedRoles.map(r => r.label).slice(0, 2).join(' or ')} task to turn confidence into real portfolio proof.`)
    : (l === 'vi'
      ? `Khám phá ngay các công việc IT liên quan (${suggestedRoles.map(r => r.label).slice(0, 2).join(', ')}) để trải nghiệm thực tế và đối chiếu với sở thích của bạn.`
      : `Browse matching IT roles (${suggestedRoles.map(r => r.label).slice(0, 2).join(' or ')}) and test a real task to confirm this direction fits you.`)

  return {
    quizTitle,
    badgeLabel: headline,
    headline,
    narrative,
    strengthsNote: primary.summary[l],
    suggestedRoles,
    nextStep,
    exploreHref: `/simulations?q=${encodeURIComponent(primaryQuery)}`,
    isConfidenceDisclaimer: isAbilities,
  }
}

export function getQuizActivitySummary(input, locale = 'en') {
  const l = lang(locale)
  const parsed = normalizeEntries(input)
  const quizTitle = QUIZ_NAMES[parsed.type]?.[l] ?? (parsed.type || '')
  const built = buildQuizNarrative(input, l)
  if (!built) {
    return {
      quizTitle,
      headline: quizTitle,
      badgeLabel: '',
      summaryLine: l === 'vi'
        ? 'Đã lưu kết quả tự khám phá. Mở lại để xem chi tiết.'
        : 'Self-discovery result saved. Reopen anytime to review details.',
      rolesText: '',
    }
  }
  const rolesText = built.suggestedRoles.slice(0, 2).map(r => r.label).join(', ')
  return {
    quizTitle,
    headline: built.headline,
    badgeLabel: built.badgeLabel,
    summaryLine: built.strengthsNote,
    rolesText: rolesText
      ? `${l === 'vi' ? 'Gợi ý khám phá' : 'Suggested directions'}: ${rolesText}`
      : '',
  }
}
