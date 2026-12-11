export function getJdTemplate(locale = 'en') {
  if (locale === 'vi') {
    return [
      '## Mô tả công việc',
      'Tham gia xây dựng và phát triển các tính năng sản phẩm cốt lõi cùng đội ngũ kỹ sư, đảm bảo chất lượng mã nguồn, trải nghiệm người dùng và tiến độ phát hành.',
      '',
      '## Trách nhiệm chính',
      '- Phân tích yêu cầu nghiệp vụ, đề xuất phương án kỹ thuật rõ ràng trước khi triển khai.',
      '- Phát triển, kiểm thử và rà soát chéo mã nguồn theo tiêu chuẩn của nhóm.',
      '- Phối hợp với Product, QA và các bộ phận liên quan để xử lý sự cố và tối ưu hiệu năng.',
      '',
      '## Yêu cầu ứng viên',
      '- Nền tảng vững về cấu trúc dữ liệu, hệ thống web/API và cơ sở dữ liệu quan hệ.',
      '- Có kinh nghiệm làm việc thực tế hoặc đồ án chuyên sâu với tech stack của vị trí.',
      '- Tư duy giải quyết vấn đề rõ ràng, chủ động giao tiếp và ham học hỏi.',
      '',
      '## Quyền lợi & đãi ngộ',
      '- Thu nhập cạnh tranh, xét tăng lương định kỳ và thưởng theo hiệu quả công việc.',
      '- Bảo hiểm sức khỏe toàn diện, ngân sách đào tạo và môi trường làm việc linh hoạt.',
    ].join('\n')
  }
  return [
    '## About the Role',
    'Collaborate with product and engineering teammates to design, build, and maintain reliable software services and user-facing features.',
    '',
    '## Key Responsibilities',
    '- Analyze product requirements, clarify edge cases, and propose pragmatic technical solutions.',
    '- Write clean, well-tested code and participate in constructive peer code reviews.',
    '- Debug production issues, monitor reliability metrics, and continuously improve engineering workflows.',
    '',
    '## Requirements',
    '- Solid foundation in data structures, RESTful web APIs, and relational databases.',
    '- Hands-on project or industry experience with the core technology stack listed below.',
    '- Clear technical communication and ownership mindset.',
    '',
    '## Benefits & Perks',
    '- Competitive compensation package with regular performance reviews and 13th-month bonus.',
    '- Comprehensive healthcare coverage, learning budget, and flexible hybrid working policy.',
  ].join('\n')
}

export function getQuizPresets(locale = 'en') {
  if (locale === 'vi') {
    return [
      {
        key: 'start_date',
        chipLabel: 'Thời gian nhận việc',
        question: 'Thời gian bạn có thể bắt đầu làm việc nếu trúng tuyển?',
        type: 'SINGLE_CHOICE',
        options: ['Ngay lập tức', 'Trong 2 tuần', 'Trong 1 tháng', 'Linh hoạt'],
        required: true,
      },
      {
        key: 'expected_salary',
        chipLabel: 'Mức lương mong muốn',
        question: 'Mức lương mong muốn của bạn cho vị trí này?',
        type: 'SINGLE_CHOICE',
        options: ['Phù hợp khung lương JD', 'Thỏa thuận khi phỏng vấn', 'Khác'],
        required: true,
      },
      {
        key: 'work_mode',
        chipLabel: 'Hình thức làm việc',
        question: 'Hình thức làm việc bạn ưu tiên nhất?',
        type: 'SINGLE_CHOICE',
        options: ['Tại văn phòng (Onsite)', 'Kết hợp (Hybrid)', 'Từ xa (Remote)'],
        required: true,
      },
      {
        key: 'experience_years',
        chipLabel: 'Kinh nghiệm tech stack',
        question: 'Số năm kinh nghiệm thực tế của bạn với tech stack chính của vị trí?',
        type: 'SINGLE_CHOICE',
        options: ['Chưa có / Sinh viên', 'Dưới 1 năm', '1–3 năm', 'Trên 3 năm'],
        required: true,
      },
      {
        key: 'hr_note',
        chipLabel: 'Câu hỏi gửi HR',
        question: 'Bạn có câu hỏi hoặc ghi chú nào muốn gửi tới đội ngũ tuyển dụng không?',
        type: 'TEXT',
        options: [],
        required: false,
      },
    ]
  }
  return [
    {
      key: 'start_date',
      chipLabel: 'Available start date',
      question: 'When are you available to start if selected?',
      type: 'SINGLE_CHOICE',
      options: ['Immediately', 'Within 2 weeks', 'Within 1 month', 'Flexible'],
      required: true,
    },
    {
      key: 'expected_salary',
      chipLabel: 'Salary expectation',
      question: 'What is your expected compensation for this role?',
      type: 'SINGLE_CHOICE',
      options: ['Matches JD salary range', 'Negotiable during interview', 'Other'],
      required: true,
    },
    {
      key: 'work_mode',
      chipLabel: 'Preferred work mode',
      question: 'Which work arrangement do you prefer?',
      type: 'SINGLE_CHOICE',
      options: ['Onsite', 'Hybrid', 'Remote'],
      required: true,
    },
    {
      key: 'experience_years',
      chipLabel: 'Stack experience',
      question: 'How many years of hands-on experience do you have with our core tech stack?',
      type: 'SINGLE_CHOICE',
      options: ['Student / No experience', '< 1 year', '1–3 years', '3+ years'],
      required: true,
    },
    {
      key: 'hr_note',
      chipLabel: 'Note for HR',
      question: 'Do you have any questions or additional notes for HR?',
      type: 'TEXT',
      options: [],
      required: false,
    },
  ]
}

const FRAMEWORKS_EN = [
  {
    id: 'backend-api',
    name: 'Backend API & Code Review',
    track: 'Backend',
    badge: 'Backend · 2 tasks · 45m',
    description: 'Debug an idempotent REST API bug and design safe schema + SQL indexing.',
    experienceTitle: 'Backend API Design & Reliability Review',
    summary: 'Investigate duplicate webhook processing and propose a safe REST & PostgreSQL fix.',
    introduction:
      'Our platform payments service occasionally receives duplicate webhook callbacks during network retries. Step into the backend team to trace the failure mode and design an idempotent fix.',
    learningObjectives: 'REST API design, PostgreSQL transactions, and defensive error handling.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 45,
    skills: ['Java', 'Spring Boot', 'PostgreSQL', 'REST API'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Diagnose duplicate webhook processing',
        workplaceContext:
          'POST /v1/payments/webhook processed the same payment_ref twice within 120ms, creating two ledger entries.',
        instructions:
          '1. Identify the concurrency race condition in a read-then-insert flow.\n2. Propose an HTTP + PostgreSQL unique-constraint idempotency design.\n3. List two edge cases and how your endpoint responds safely.',
        deliverableName: 'Root cause & idempotency proposal',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Review API contract & SQL index plan',
        workplaceContext:
          'The reporting query filters by status and created_at descending over 2M ledger rows.',
        instructions:
          'Recommend the exact composite PostgreSQL index and HTTP status codes for validation vs conflict errors.',
        deliverableName: 'SQL & API review note',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Concurrency & correctness', description: 'Eliminates race conditions with DB-level guarantees.', weightPercent: 45 },
        { name: 'API & SQL trade-offs', description: 'Clean status codes, composite index, and schema safety.', weightPercent: 35 },
        { name: 'Clarity & test cases', description: 'Clear failure recovery and verification scenarios.', weightPercent: 20 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'frontend-ui',
    name: 'Frontend UI & Debugging',
    track: 'Frontend',
    badge: 'Frontend · 2 tasks · 40m',
    description: 'Fix stale async search state and elevate accessibility + responsive table UX.',
    experienceTitle: 'Frontend State & Accessible UI Debugging',
    summary: 'Resolve out-of-order filter responses and propose accessible React UI improvements.',
    introduction:
      'Candidates reported flickering job results when typing quickly in the search bar and keyboard focus traps inside a slide-over filter drawer.',
    learningObjectives: 'React async state safety, keyboard accessibility, and responsive layout.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 40,
    skills: ['React', 'TypeScript', 'JavaScript'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Fix race condition in live search requests',
        workplaceContext:
          'Typing "Rea" then "React" sometimes displays the slower "Rea" response last.',
        instructions:
          '1. Explain how to prevent stale responses using AbortController or request versioning.\n2. Show clean loading, empty, and retry states.',
        deliverableName: 'React async state fix',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Accessibility & mobile overflow audit',
        workplaceContext:
          'A wide data table overflows 390px screens and Escape fails to restore focus.',
        instructions:
          'Describe CSS changes to remove horizontal viewport overflow and ARIA/focus restoration fixes.',
        deliverableName: 'UI & a11y fix plan',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Async state correctness', description: 'Handles abort signals cleanly without stale state.', weightPercent: 40 },
        { name: 'Accessibility & responsive UI', description: 'Fixes focus management, ARIA, and mobile layout.', weightPercent: 35 },
        { name: 'Code clarity', description: 'Concise, maintainable component design.', weightPercent: 25 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'ai-data',
    name: 'AI / Data Analysis Case',
    track: 'Data',
    badge: 'AI & Data · 2 tasks · 45m',
    description: 'Evaluate prompt/RAG retrieval accuracy and diagnose conversion funnel drops.',
    experienceTitle: 'AI Output Quality & Product Funnel Case',
    summary: 'Analyze hallucination risks in document Q&A and interpret hiring funnel conversion metrics.',
    introduction:
      'Your AI engineering squad is tuning a resume-to-JD assistant while investigating why candidate completion rates dropped on Step 2.',
    learningObjectives: 'Grounding checks, SQL cohort metrics, and pragmatic evaluation design.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 45,
    skills: ['Python', 'SQL', 'Data Analysis'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Design grounding & schema validation guardrails',
        workplaceContext:
          'An LLM evaluator occasionally cites skills absent from the candidate CV.',
        instructions:
          'Propose prompt constraints, JSON output schema checks, and a deterministic fallback policy when extraction fails.',
        deliverableName: 'AI evaluation guardrails',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Diagnose Step-2 funnel drop-off',
        workplaceContext:
          'Start rate is 72% on mobile and 88% on desktop, but completion falls to 41% when file uploads fail.',
        instructions:
          'List 3 hypotheses, SQL/analytics queries you would run, and the highest-impact product fix.',
        deliverableName: 'Funnel analysis summary',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Grounding & validation rigor', description: 'Concrete schema/citation checks and safe fallback.', weightPercent: 40 },
        { name: 'Analytical depth', description: 'Actionable metrics and clear segmentation.', weightPercent: 35 },
        { name: 'Communication clarity', description: 'Structured executive takeaways.', weightPercent: 25 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'qa-automation',
    name: 'QA Automation & Test Plan',
    track: 'QA / Testing',
    badge: 'QA · 2 tasks · 35m',
    description: 'Write a risk-based test matrix and debug flaky end-to-end assertions.',
    experienceTitle: 'QA Release Test Plan & E2E Triage',
    summary: 'Prioritize critical regression checks and stabilize flaky browser test assertions.',
    introduction:
      'Before Friday release, you need a lean verification plan covering authentication, file upload, and bulk HR actions without blocking CI.',
    learningObjectives: 'Boundary testing, permission test matrices, and Playwright stability.',
    difficulty: 'INTRODUCTORY',
    estimatedMinutes: 35,
    skills: ['QA Testing', 'Playwright', 'REST API'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Create boundary & role-security test matrix',
        workplaceContext:
          'HR can send bulk invitations up to 50 applicants; candidates can re-apply only after completion.',
        instructions:
          'Write 6 high-signal test cases covering valid flows, boundary limits (0, 50, 51), and cross-tenant 403 isolation.',
        deliverableName: 'Test matrix',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Stabilize flaky Playwright locator',
        workplaceContext:
          'A test asserts badge visibility immediately after login before /v2/me resolves.',
        instructions:
          'Explain why fixed timeouts fail and show reliable Playwright wait/assertion patterns.',
        deliverableName: 'E2E debugging note',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Risk & security coverage', description: 'Covers boundaries, negative cases, and authorization.', weightPercent: 45 },
        { name: 'Test determinism', description: 'Eliminates sleeps and race conditions cleanly.', weightPercent: 35 },
        { name: 'Actionable bug reporting', description: 'Clear repro steps and expected/actual format.', weightPercent: 20 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'product-system',
    name: 'IT Product & System Design',
    track: 'Product',
    badge: 'Product · 2 tasks · 40m',
    description: 'Prioritize recruitment workflow improvements and define clean notification specs.',
    experienceTitle: 'IT Product Discovery & Workflow Architecture',
    summary: 'Scope an MVP HR-to-Candidate decision loop with clear edge cases and metrics.',
    introduction:
      'Employers want faster candidate triage without losing visibility into actual technical work. candidates need timely status updates even without external SMTP configured.',
    learningObjectives: 'User journey scoping, edge-case specs, and success metrics.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 40,
    skills: ['Product Management', 'System Design', 'SQL'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Prioritize HR evaluation workflow friction',
        workplaceContext:
          'Recruiters currently click 4 screens to check CV match, work sample, and email a candidate.',
        instructions:
          'Outline the consolidated workflow, 3 acceptance criteria, and two metrics to measure review speed without hurting fairness.',
        deliverableName: 'Product spec outline',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Specify email fallback & in-app sync rules',
        workplaceContext:
          'Some SME employers have not configured SMTP yet.',
        instructions:
          'Define expected behavior for web notifications, audit status honesty, and retry handling.',
        deliverableName: 'Notification edge-case spec',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Problem framing & scope', description: 'Targets real friction with clear non-goals.', weightPercent: 40 },
        { name: 'Edge-case completeness', description: 'Honest fallback states, privacy, and UX clarity.', weightPercent: 35 },
        { name: 'Metrics & structure', description: 'Clear success measures and acceptance criteria.', weightPercent: 25 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
]

const FRAMEWORKS_VI = [
  {
    id: 'backend-api',
    name: 'Backend API & Code Review',
    track: 'Backend',
    badge: 'Backend · 2 bài tập · 45 phút',
    description: 'Gỡ lỗi API trùng lặp (idempotency) và thiết kế index PostgreSQL tối ưu.',
    experienceTitle: 'Thiết kế Backend API & Xử lý lỗi hệ thống',
    summary: 'Phân tích lỗi xử lý webhook trùng lặp và đề xuất giải pháp REST + PostgreSQL an toàn.',
    introduction:
      'Dịch vụ thanh toán thỉnh thoảng nhận cùng một webhook khi mạng retry. Bạn hãy vào vai kỹ sư Backend tìm nguyên nhân gốc rễ và thiết kế bản vá chuẩn idempotent.',
    learningObjectives: 'Thiết kế REST API, transaction PostgreSQL và xử lý ngoại lệ an toàn.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 45,
    skills: ['Java', 'Spring Boot', 'PostgreSQL', 'REST API'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Phân tích lỗi xử lý trùng lặp giao dịch',
        workplaceContext:
          'POST /v1/payments/webhook xử lý cùng mã payment_ref hai lần trong 120ms, tạo ra 2 bản ghi đối soát.',
        instructions:
          '1. Chỉ ra race condition trong luồng đọc-rồi-ghi.\n2. Đề xuất thiết kế idempotency kết hợp khóa UNIQUE ở PostgreSQL.\n3. Nêu 2 edge case và mã HTTP phản hồi phù hợp.',
        deliverableName: 'Phân tích nguyên nhân & phương án xử lý',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Tối ưu truy vấn & HTTP status contract',
        workplaceContext:
          'Truy vấn báo cáo lọc theo status và sắp xếp created_at DESC trên bảng 2 triệu dòng.',
        instructions:
          'Đề xuất composite index chính xác và cách phân biệt mã lỗi 400 vs 409.',
        deliverableName: 'Ghi chú tối ưu SQL & API',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Tính đúng đắn & xử lý đồng thời', description: 'Loại bỏ hoàn toàn race condition ở tầng DB.', weightPercent: 45 },
        { name: 'Đánh đổi kỹ thuật API & SQL', description: 'Chọn đúng HTTP status và composite index.', weightPercent: 35 },
        { name: 'Diễn đạt & kịch bản kiểm thử', description: 'Trình bày mạch lạc, đủ case biên.', weightPercent: 20 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'frontend-ui',
    name: 'Frontend UI & Debugging',
    track: 'Frontend',
    badge: 'Frontend · 2 bài tập · 40 phút',
    description: 'Sửa lỗi race condition khi tìm kiếm và tối ưu bảng dữ liệu responsive + a11y.',
    experienceTitle: 'Frontend State & Tối ưu giao diện React',
    summary: 'Khắc phục phản hồi tìm kiếm sai thứ tự và sửa lỗi tràn màn hình mobile.',
    introduction:
      'Người dùng phản ánh danh sách việc làm bị nhấp nháy khi gõ tìm kiếm nhanh và bảng ứng viên bị tràn ngang trên màn hình 390px.',
    learningObjectives: 'Quản lý state bất đồng bộ trong React, keyboard accessibility và responsive CSS.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 40,
    skills: ['React', 'TypeScript', 'JavaScript'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Xử lý race condition ở thanh tìm kiếm',
        workplaceContext:
          'Khi gõ "Rea" rồi "React", response của request cũ đôi khi trả về sau và ghi đè dữ liệu mới.',
        instructions:
          '1. Trình bày cách hủy request cũ bằng AbortController hoặc request token.\n2. Thiết kế đủ trạng thái loading, empty và retry.',
        deliverableName: 'Giải pháp xử lý async state',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Rà soát Accessibility & Mobile layout',
        workplaceContext:
          'Bảng nhiều cột bị tràn ngang ở 390px và nhấn Escape trong modal chưa trả focus về nút mở.',
        instructions:
          'Nêu các quy tắc CSS kiểm soát tràn ngang và cơ chế khôi phục focus chuẩn WCAG.',
        deliverableName: 'Phương án sửa UI & Accessibility',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Độ chính xác quản lý state', description: 'Loại bỏ stale response bằng AbortController/version.', weightPercent: 40 },
        { name: 'Accessibility & Responsive', description: 'Sửa triệt để focus ring, Escape và tràn ngang.', weightPercent: 35 },
        { name: 'Chất lượng tổ chức component', description: 'Mã gọn, tách bạch rõ ràng.', weightPercent: 25 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'ai-data',
    name: 'AI / Data Analysis Case',
    track: 'Data',
    badge: 'AI & Data · 2 bài tập · 45 phút',
    description: 'Kiểm soát chất lượng đầu ra AI theo dữ liệu thực và phân tích tỷ lệ hoàn thành phễu.',
    experienceTitle: 'Kiểm định chất lượng AI & Phân tích phễu dữ liệu',
    summary: 'Ngăn ảo giác (hallucination) khi đối chiếu CV–JD và xác định điểm nghẽn chuyển đổi.',
    introduction:
      'Nhóm AI Product cần giảm sai lệch khi AI tóm tắt hồ sơ ứng viên, đồng thời tìm hiểu nguyên nhân tỷ lệ nộp bài giảm tại bước 2.',
    learningObjectives: 'Validate schema JSON đầu ra AI, grounding bằng chứng và phân tích cohort.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 45,
    skills: ['Python', 'SQL', 'Data Analysis'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Thiết kế lớp kiểm định đầu ra & fallback AI',
        workplaceContext:
          'Đôi khi mô hình liệt kê kỹ năng không hề tồn tại trong văn bản CV gốc.',
        instructions:
          'Đề xuất ràng buộc prompt, kiểm tra JSON schema và cơ chế fallback định tính minh bạch khi AI timeout hoặc sai định dạng.',
        deliverableName: 'Thiết kế kiểm định AI',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Phân tích nguyên nhân rớt bước nộp bài',
        workplaceContext:
          'Tỷ lệ bắt đầu đạt 88% trên desktop nhưng tỷ lệ hoàn tất chỉ còn 41% khi upload PDF dung lượng lớn.',
        instructions:
          'Nêu 3 giả thuyết, câu truy vấn dữ liệu cần chạy và đề xuất cải tiến ưu tiên nhất.',
        deliverableName: 'Báo cáo phân tích phễu',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Độ chặt kiểm định & fallback', description: 'Có xác thực schema, trích bằng chứng và fallback rõ ràng.', weightPercent: 40 },
        { name: 'Chiều sâu phân tích dữ liệu', description: 'Đề xuất chỉ số đo và phân khúc đúng trọng tâm.', weightPercent: 35 },
        { name: 'Cấu trúc trình bày', description: 'Kết luận ngắn gọn, hành động cụ thể.', weightPercent: 25 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'qa-automation',
    name: 'QA Automation & Test Plan',
    track: 'QA / Testing',
    badge: 'QA · 2 bài tập · 35 phút',
    description: 'Lập ma trận kiểm thử theo rủi ro (boundary/role) và ổn định kịch bản E2E.',
    experienceTitle: 'Kế hoạch kiểm thử phát hành & Gỡ lỗi E2E',
    summary: 'Thiết kế test case bao phủ quyền truy cập và khắc phục test Playwright chập chờn.',
    introduction:
      'Trước ngày release, đội ngũ cần bộ kiểm thử gọn nhưng chắc cho luồng gửi email hàng loạt và phân quyền HR/Ứng viên.',
    learningObjectives: 'Kiểm thử giá trị biên, phân quyền đa đối tượng và ổn định hóa Playwright.',
    difficulty: 'INTRODUCTORY',
    estimatedMinutes: 35,
    skills: ['QA Testing', 'Playwright', 'REST API'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Lập ma trận test giá trị biên & bảo mật',
        workplaceContext:
          'HR chỉ được gửi tối đa 50 ứng viên mỗi lần và không xem được ứng viên của doanh nghiệp khác.',
        instructions:
          'Viết 6 test case trọng tâm gồm happy path, biên (0, 50, 51), và kiểm tra chặn 403/404 chéo tenant.',
        deliverableName: 'Ma trận test case',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Khắc phục test Playwright bị flaky',
        workplaceContext:
          'Test kiểm tra badge ngay sau khi đăng nhập trước khi request /v2/me hoàn tất.',
        instructions:
          'Giải thích vì sao sleep cố định gây lỗi và viết lại chiến lược wait ổn định trong Playwright.',
        deliverableName: 'Ghi chú xử lý flaky test',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Bao phủ rủi ro & bảo mật', description: 'Kiểm tra đủ case âm, giá trị biên và phân quyền.', weightPercent: 45 },
        { name: 'Tính ổn định kiểm thử', description: 'Dùng wait theo trạng thái UI/network thay vì sleep.', weightPercent: 35 },
        { name: 'Mô tả tái hiện rõ ràng', description: 'Các bước tái hiện và expected/actual mạch lạc.', weightPercent: 20 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
  {
    id: 'product-system',
    name: 'IT Product & System Design',
    track: 'Product',
    badge: 'Product · 2 bài tập · 40 phút',
    description: 'Tối ưu quy trình sàng lọc cho HR và thiết kế luồng thông báo đồng bộ cho ứng viên.',
    experienceTitle: 'Thiết kế luồng sản phẩm Tuyển dụng & Thông báo',
    summary: 'Cải tiến trải nghiệm đánh giá 3 trụ cột và xử lý fallback khi chưa cấu hình SMTP.',
    introduction:
      'HR muốn xem nhanh mức độ khớp CV, bài làm thật và câu trả lời nhanh tại một màn hình duy nhất; ứng viên cần nhận phản hồi ngay trên web dù doanh nghiệp chưa gắn SMTP.',
    learningObjectives: 'Tối giản thao tác nghiệp vụ, thiết kế trạng thái fallback và KPI sản phẩm.',
    difficulty: 'INTERMEDIATE',
    estimatedMinutes: 40,
    skills: ['Product Management', 'System Design', 'SQL'],
    tasks: [
      {
        id: null,
        position: 1,
        title: 'Tinh gọn luồng đánh giá ứng viên cho HR',
        workplaceContext:
          'Hiện HR phải mở 4 màn hình rời rạc để xem CV, bài làm và gửi lời mời phỏng vấn.',
        instructions:
          'Mô tả bố cục thống nhất, 3 tiêu chí nghiệm thu và 2 chỉ số đo lường tốc độ đánh giá.',
        deliverableName: 'Đặc tả cải tiến luồng HR',
        deliverableFormat: 'TEXT',
        resources: [],
      },
      {
        id: null,
        position: 2,
        title: 'Quy định fallback email & thông báo in-app',
        workplaceContext:
          'Nhiều doanh nghiệp mới chưa cấu hình SMTP/Resend khi dùng tính năng mời phỏng vấn.',
        instructions:
          'Đề xuất cách hệ thống ghi nhận thông báo web, hiển thị trạng thái trung thực (IN_APP_ONLY / SENT / FAILED) và hướng dẫn HR.',
        deliverableName: 'Đặc tả xử lý gửi thông báo',
        deliverableFormat: 'TEXT',
        resources: [],
      },
    ],
    experienceRubric: {
      criteria: [
        { name: 'Xác định đúng bài toán & phạm vi', description: 'Tập trung điểm nghẽn thật và giới hạn rõ ràng.', weightPercent: 40 },
        { name: 'Xử lý tình huống biên & trung thực', description: 'Thể hiện rõ trạng thái fallback và bảo mật.', weightPercent: 35 },
        { name: 'Tiêu chí nghiệm thu & đo lường', description: 'AC cụ thể, có số liệu kiểm chứng.', weightPercent: 25 },
      ],
      jdMapping: [],
      assumptions: [],
      source: 'MANUAL',
    },
  },
]

export function getExploreFrameworks(locale = 'en') {
  return locale === 'vi' ? FRAMEWORKS_VI : FRAMEWORKS_EN
}
