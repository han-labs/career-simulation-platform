-- Enrich existing 9 published IT scenarios with realistic Vietnam IT recruitment metadata + bilingual EN/VI JDs,
-- and idempotently seed 4 synthetic Vietnamese tech companies + 6 new Vietnam IT positions (4 RECRUITMENT + 2 CV_ONLY).

-- ---------------------------------------------------------------------------
-- 1. Enrich existing publisher enterprises & company profiles (non-destructive)
-- ---------------------------------------------------------------------------
UPDATE public.enterprise
SET description = 'Global enterprise technology employer offering hybrid cloud, infrastructure, and backend software engineering opportunities on JobVibe.',
    updated_at = CURRENT_TIMESTAMP,
    row_version = row_version + 1
WHERE name = 'Hewlett Packard Enterprise'
  AND description = 'Source-attributed simulation publisher used in the local academic test catalogue.';

UPDATE public.enterprise
SET description = 'Technology services, software engineering, cloud infrastructure, and cybersecurity employer partner on JobVibe.',
    updated_at = CURRENT_TIMESTAMP,
    row_version = row_version + 1
WHERE name = 'Datacom'
  AND description = 'Source-attributed simulation publisher used in the local academic test catalogue.';

INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
SELECT e.id,
       'Hewlett Packard Enterprise delivers edge-to-cloud platforms, enterprise infrastructure, and scalable backend services across global delivery hubs.',
       'Enterprise Cloud & IT Infrastructure',
       'TP. Hồ Chí Minh & Hà Nội, Vietnam',
       'https://www.hpe.com/',
       '50,000+ employees globally'
FROM public.enterprise e
WHERE e.name = 'Hewlett Packard Enterprise'
ON CONFLICT (enterprise_id) DO NOTHING;

INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
SELECT e.id,
       'Datacom builds cloud platforms, enterprise software, cybersecurity operations, and AI-enabled workplace solutions across APAC.',
       'IT Services & Software Engineering',
       'TP. Hồ Chí Minh, Hà Nội & Đà Nẵng, Vietnam',
       'https://datacom.com/nz/en',
       '5,900+ employees across APAC'
FROM public.enterprise e
WHERE e.name = 'Datacom'
ON CONFLICT (enterprise_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Part A: Enrich the 9 existing published scenarios' current active versions
-- ---------------------------------------------------------------------------
ALTER TABLE public.scenario_version DISABLE TRIGGER guard_scenario_version;

WITH updates (
    slug,
    title,
    target_role,
    career_track,
    summary,
    introduction,
    learning_objectives,
    difficulty,
    estimated_minutes,
    experience_level,
    work_mode,
    location,
    salary_min,
    salary_max,
    salary_currency,
    salary_negotiable,
    application_deadline,
    experience_mode,
    skills_json,
    job_description,
    translations
) AS (
    VALUES
        (
            'hpe-software-engineering',
            'Backend Software Engineer (Java / Spring Boot)',
            'Backend Software Engineer',
            'Backend Engineering',
            'Build and test resilient RESTful microservices in Java 17 and Spring Boot for hybrid-cloud enterprise platforms in TP. Hồ Chí Minh.',
            'Join the Enterprise Platform Engineering team to design clean REST APIs, handle JSON payloads safely, and ship production-tested Spring Boot services.',
            '<ul><li>Design RESTful endpoints and service boundaries in Java 17 and Spring Boot</li><li>Implement validated JSON ingestion and clean error contracts</li><li>Write reliable unit and integration tests using JUnit 5 and Mockito</li></ul>',
            'INTERMEDIATE',
            120,
            'Junior',
            'HYBRID',
            'TP. Hồ Chí Minh',
            20000000::bigint,
            32000000::bigint,
            'VND',
            false,
            timestamptz '2027-03-15T16:59:59Z',
            'RECRUITMENT',
            '["Java", "Spring Boot", "REST API", "PostgreSQL", "JUnit & Mockito", "Docker"]'::jsonb,
            E'## About the Role\nWe are looking for a Backend Software Engineer (Java / Spring Boot) to join our engineering hub in TP. Hồ Chí Minh. You will collaborate with platform architects and frontend engineers to build scalable RESTful services powering enterprise cloud management.\n\n## Key Responsibilities\n- Design and implement clean RESTful APIs using Java 17, Spring Boot, and PostgreSQL.\n- Structure JSON data contracts, input validation, and backward-compatible schema updates.\n- Write thorough unit and controller tests with JUnit 5 and Mockito before code review.\n- Participate in sprint planning, API reviews, and production observability improvements.\n\n## Requirements\n- 1–2 years of hands-on Java and Spring Boot development experience (strong Freshers welcome).\n- Solid grasp of HTTP semantics, REST design, relational modeling, and SQL optimization.\n- Practical familiarity with Git, Maven, Docker, and automated unit testing.\n- Good technical reading and written communication skills in English and Vietnamese.\n\n## Benefits & Perks\n- Competitive monthly salary (20M–32M VND gross) plus 13th-month salary and performance bonus.\n- Premium healthcare package for employees and annual health check-ups.\n- Hybrid schedule (3 days in District 1 office, 2 days remote) with MacBook Pro provided.\n\n## Working Schedule & Location\n- Monday–Friday, 09:00–18:00 (flexible core hours).\n- District 1, TP. Hồ Chí Minh (Hybrid).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư Backend (Java / Spring Boot)',
                    'targetRole', 'Kỹ sư Phần mềm Backend',
                    'careerTrack', 'Kỹ thuật Backend',
                    'summary', 'Xây dựng và kiểm thử các dịch vụ RESTful bằng Java 17 và Spring Boot cho nền tảng doanh nghiệp tại TP. Hồ Chí Minh.',
                    'introduction', 'Tham gia đội ngũ Kỹ thuật Nền tảng để thiết kế REST API chuẩn mực, xử lý dữ liệu JSON an toàn và đảm bảo chất lượng dịch vụ Spring Boot.',
                    'learningObjectives', '<ul><li>Thiết kế endpoint RESTful và phân tầng service với Java 17 & Spring Boot</li><li>Xử lý dữ liệu JSON và kiểm tra hợp lệ đầu vào</li><li>Viết unit test tin cậy bằng JUnit 5 và Mockito</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi đang tìm kiếm Kỹ sư Backend (Java / Spring Boot) làm việc tại văn phòng TP. Hồ Chí Minh. Bạn sẽ phối hợp cùng đội kiến trúc hệ thống và frontend để phát triển các dịch vụ RESTful ổn định cho nền tảng quản trị đám mây doanh nghiệp.\n\n## Trách nhiệm chính\n- Thiết kế và triển khai RESTful API bằng Java 17, Spring Boot và PostgreSQL.\n- Chuẩn hóa contract JSON, kiểm tra hợp lệ dữ liệu và đảm bảo tương thích ngược.\n- Viết unit test và controller test đầy đủ với JUnit 5 và Mockito trước khi review code.\n- Tham gia lập kế hoạch sprint, review API và tối ưu hiệu năng truy vấn.\n\n## Yêu cầu ứng viên\n- Có 1–2 năm kinh nghiệm phát triển Java và Spring Boot (chào đón Fresher nền tảng vững).\n- Nắm chắc giao thức HTTP, thiết kế REST API, mô hình dữ liệu quan hệ và SQL.\n- Quen thuộc với Git, Maven, Docker và kiểm thử tự động.\n- Đọc hiểu tài liệu kỹ thuật tiếng Anh tốt và giao tiếp rõ ràng.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương hấp dẫn 20 – 32 triệu VND/tháng, thưởng tháng 13 và thưởng hiệu suất.\n- Gói bảo hiểm sức khỏe cao cấp và khám sức khỏe định kỳ hằng năm.\n- Làm việc kết hợp (3 ngày tại văn phòng Quận 1, 2 ngày từ xa), cấp MacBook Pro.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 09:00 – 18:00 (linh hoạt giờ cốt lõi).\n- Quận 1, TP. Hồ Chí Minh (Hybrid).'
                )
            )
        ),
        (
            'datacom-software-development',
            'Junior Software Developer (Web & Bug Triage)',
            'Junior Software Developer',
            'Software Engineering',
            'Maintain client web applications, reproduce defects systematically, and ship clean fixes in an agile product team in TP. Hồ Chí Minh.',
            'Work alongside senior developers to audit user-reported defects, isolate root causes in web codebases, and propose structured product improvements.',
            '<ul><li>Review web application feedback and prioritize bugs vs enhancements</li><li>Trace root causes across frontend and backend modules</li><li>Implement clean, testable bug fixes with clear regression notes</li></ul>',
            'INTRODUCTORY',
            90,
            'Fresher',
            'HYBRID',
            'TP. Hồ Chí Minh',
            14000000::bigint,
            22000000::bigint,
            'VND',
            false,
            timestamptz '2027-02-28T16:59:59Z',
            'RECRUITMENT',
            '["JavaScript", "HTML/CSS", "REST API", "Root Cause Analysis", "Git", "Unit Testing"]'::jsonb,
            E'## About the Role\nOur Product Engineering team in TP. Hồ Chí Minh is hiring a Junior Software Developer (Web & Bug Triage) to strengthen product stability and deliver iterative web improvements for enterprise clients.\n\n## Key Responsibilities\n- Triage incoming customer bug reports and separate defects from feature requests.\n- Reproduce issues locally, trace root causes, and implement clean code patches.\n- Collaborate with QA engineers on regression verification and release notes.\n- Maintain clear technical documentation for recurring troubleshooting patterns.\n\n## Requirements\n- Final-year IT student, Fresh graduate, or up to 1 year of web development experience.\n- Working knowledge of JavaScript, HTML/CSS, HTTP APIs, and browser DevTools.\n- Methodical debugging mindset and familiarity with Git pull-request workflows.\n\n## Benefits & Perks\n- Competitive Fresher/Junior package: 14M–22M VND/month with annual salary review.\n- Dedicated senior mentorship and structured engineering onboarding.\n- Hybrid working model with modern office space in Binh Thanh District.\n\n## Working Schedule & Location\n- Monday–Friday, 08:30–17:30.\n- Binh Thanh District, TP. Hồ Chí Minh (Hybrid).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Lập trình viên Phần mềm Junior (Web & Xử lý lỗi)',
                    'targetRole', 'Lập trình viên Phần mềm Junior',
                    'careerTrack', 'Kỹ thuật phần mềm',
                    'summary', 'Bảo trì ứng dụng web cho khách hàng doanh nghiệp, phân tích nguyên nhân gốc rễ và triển khai bản vá sạch tại TP. Hồ Chí Minh.',
                    'introduction', 'Đồng hành cùng kỹ sư giàu kinh nghiệm để rà soát phản hồi người dùng, khoanh vùng nguyên nhân lỗi và nâng cấp chất lượng ứng dụng web.',
                    'learningObjectives', '<ul><li>Tổng hợp phản hồi người dùng và phân loại lỗi phần mềm</li><li>Truy vết nguyên nhân gốc rễ trong mã nguồn ứng dụng web</li><li>Triển khai bản sửa lỗi sạch kèm ghi chú kiểm thử</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nĐội ngũ Kỹ thuật Sản phẩm tại TP. Hồ Chí Minh đang tuyển dụng Lập trình viên Phần mềm Junior (Web & Xử lý lỗi) nhằm nâng cao độ ổn định sản phẩm và cải tiến trải nghiệm web cho khách hàng.\n\n## Trách nhiệm chính\n- Tiếp nhận và phân loại phản hồi từ người dùng thành lỗi kỹ thuật hoặc đề xuất tính năng.\n- Tái hiện lỗi trên môi trường cục bộ, xác định nguyên nhân gốc rễ và viết bản sửa lỗi.\n- Phối hợp với QA kiểm tra hồi quy và cập nhật ghi chú phát hành.\n- Ghi chép tài liệu kỹ thuật rõ ràng cho các tình huống xử lý sự cố.\n\n## Yêu cầu ứng viên\n- Sinh viên năm cuối CNTT, mới tốt nghiệp hoặc có đến 1 năm kinh nghiệm phát triển web.\n- Nắm vững JavaScript, HTML/CSS, REST API và công cụ debug trình duyệt.\n- Tư duy phân tích lỗi có hệ thống, sử dụng thành thạo quy trình Git.\n\n## Quyền lợi & Đãi ngộ\n- Thu nhập 14 – 22 triệu VND/tháng, xét tăng lương định kỳ hằng năm.\n- Được mentor 1-1 bởi Senior Developer trong 3 tháng đầu.\n- Làm việc kết hợp linh hoạt tại văn phòng Quận Bình Thạnh.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 08:30 – 17:30.\n- Quận Bình Thạnh, TP. Hồ Chí Minh (Hybrid).'
                )
            )
        ),
        (
            'datacom-introduction-to-cloud',
            'Cloud Support & DevOps Engineer',
            'Cloud & DevOps Engineer',
            'Cloud & DevOps',
            'Support cloud workload migrations, automate CI/CD pipelines with GitHub Actions, and troubleshoot cloud infrastructure in Hà Nội.',
            'Step into our Cloud Solutions team to onboard enterprise workloads to the cloud and automate build-and-deployment pipelines reliably.',
            '<ul><li>Provision and register cloud application components securely</li><li>Author repeatable CI/CD workflows using GitHub Actions and YAML</li><li>Support cloud migration readiness checks for enterprise teams</li></ul>',
            'INTRODUCTORY',
            90,
            'Fresher',
            'HYBRID',
            'Hà Nội',
            15000000::bigint,
            24000000::bigint,
            'VND',
            false,
            timestamptz '2027-03-05T16:59:59Z',
            'RECRUITMENT',
            '["Linux", "GitHub Actions", "CI/CD", "Cloud Infrastructure", "Docker", "YAML"]'::jsonb,
            E'## About the Role\nWe are seeking a Cloud Support & DevOps Engineer in Hà Nội to assist client teams migrating legacy applications to modern cloud infrastructure and maintaining reliable CI/CD delivery pipelines.\n\n## Key Responsibilities\n- Configure cloud application registrations, IAM permissions, and staging environments.\n- Build and maintain CI/CD automation pipelines using GitHub Actions, Docker, and YAML.\n- Monitor deployment health, inspect container logs, and escalate infrastructure anomalies.\n- Document operational runbooks and cloud onboarding checklists.\n\n## Requirements\n- Bachelor degree in Computer Science, Information Systems, or equivalent practical projects.\n- Familiarity with Linux CLI, Git workflows, Docker containers, and YAML configuration.\n- Understanding of basic networking (DNS, TLS, HTTP/HTTPS) and cloud fundamentals.\n\n## Benefits & Perks\n- Salary range 15M–24M VND/month plus certification sponsorship (AWS / Azure).\n- Hands-on guidance from Cloud Architects on real production migration projects.\n- Hybrid policy with modern workspace in Cau Giay District, Hà Nội.\n\n## Working Schedule & Location\n- Monday–Friday, 09:00–18:00.\n- Cau Giay District, Hà Nội (Hybrid).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư Hỗ trợ Cloud & DevOps',
                    'targetRole', 'Kỹ sư Cloud & DevOps',
                    'careerTrack', 'Cloud & DevOps',
                    'summary', 'Hỗ trợ chuyển đổi hệ thống lên đám mây, tự động hóa pipeline CI/CD với GitHub Actions và vận hành hạ tầng tại Hà Nội.',
                    'introduction', 'Tham gia nhóm Giải pháp Đám mây để cấu hình dịch vụ cloud và chuẩn hóa quy trình triển khai tự động cho khách hàng doanh nghiệp.',
                    'learningObjectives', '<ul><li>Cấu hình và đăng ký thành phần ứng dụng trên nền tảng đám mây</li><li>Xây dựng quy trình CI/CD tự động với GitHub Actions và YAML</li><li>Phối hợp kiểm tra tính sẵn sàng hạ tầng khi chuyển dịch hệ thống</li></ul>',
                    'location', 'Hà Nội',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi tuyển dụng Kỹ sư Hỗ trợ Cloud & DevOps tại Hà Nội để hỗ trợ khách hàng chuyển dịch ứng dụng truyền thống lên hạ tầng đám mây hiện đại và duy trì pipeline CI/CD ổn định.\n\n## Trách nhiệm chính\n- Cấu hình đăng ký ứng dụng đám mây, phân quyền IAM và môi trường staging.\n- Xây dựng, duy trì luồng tự động hóa CI/CD bằng GitHub Actions, Docker và YAML.\n- Theo dõi trạng thái triển khai, kiểm tra log container và xử lý sự cố hạ tầng.\n- Viết tài liệu hướng dẫn vận hành và checklist bàn giao hệ thống.\n\n## Yêu cầu ứng viên\n- Tốt nghiệp ngành CNTT hoặc có dự án thực tế về Linux, Docker và Cloud.\n- Sử dụng thành thạo dòng lệnh Linux, Git và cấu hình YAML.\n- Hiểu biết cơ bản về mạng (DNS, TLS, HTTP/HTTPS) và kiến trúc đám mây.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương 15 – 24 triệu VND/tháng và tài trợ chi phí thi chứng chỉ AWS/Azure.\n- Được Cloud Architect hướng dẫn trực tiếp trên dự án chuyển đổi thực tế.\n- Mô hình Hybrid linh hoạt tại văn phòng Cầu Giấy, Hà Nội.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 09:00 – 18:00.\n- Quận Cầu Giấy, Hà Nội (Hybrid).'
                )
            )
        ),
        (
            'datacom-cyber-security-operations',
            'SOC & Cybersecurity Analyst',
            'SOC & Cybersecurity Analyst',
            'Cybersecurity',
            'Investigate security incidents, conduct structured risk assessments, and strengthen defensive posture for enterprise systems in Hà Nội.',
            'Join our Security Operations team to analyze breach indicators, evaluate organizational risk exposure, and recommend practical remediation controls.',
            '<ul><li>Analyze security breach vectors and assess impacted assets</li><li>Prioritize cybersecurity risks using a structured risk framework</li><li>Deliver actionable mitigation guidance for technical and business stakeholders</li></ul>',
            'INTERMEDIATE',
            120,
            'Junior',
            'ONSITE',
            'Hà Nội',
            1000::bigint,
            1600::bigint,
            'USD',
            false,
            timestamptz '2027-03-25T16:59:59Z',
            'RECRUITMENT',
            '["SOC Monitoring", "Incident Triage", "Risk Assessment", "Threat Analysis", "SIEM", "Vulnerability Management"]'::jsonb,
            E'## About the Role\nWe are hiring a SOC & Cybersecurity Analyst (Onsite, Hà Nội) to monitor enterprise security telemetry, triage suspected incidents, and produce actionable risk assessment reports.\n\n## Key Responsibilities\n- Investigate alerts, trace attack vectors, and assess compromised systems and data impact.\n- Perform structured cybersecurity risk assessments across web, cloud, and identity assets.\n- Prepare incident findings and prioritized remediation roadmaps for engineering teams.\n- Partner with infrastructure owners to verify vulnerability closure.\n\n## Requirements\n- 1–2 years in SOC operations, blue-team security analysis, or IT security auditing.\n- Strong understanding of OWASP Top 10, identity/access controls, and incident triage.\n- Ability to document forensic findings clearly and communicate risks concisely.\n\n## Benefits & Perks\n- USD-indexed compensation ($1,000–$1,600/month) plus on-call allowances.\n- Sponsored training toward CompTIA Security+, CySA+, or Blue Team certifications.\n- Comprehensive medical insurance and annual team retreat.\n\n## Working Schedule & Location\n- Monday–Friday, 08:30–17:30.\n- Ba Dinh District, Hà Nội (Onsite security operations center).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Chuyên viên Vận hành An ninh mạng (SOC Analyst)',
                    'targetRole', 'Chuyên viên An ninh mạng SOC',
                    'careerTrack', 'An ninh mạng',
                    'summary', 'Điều tra sự cố an toàn thông tin, đánh giá rủi ro bảo mật có hệ thống và củng cố phòng thủ cho hệ thống doanh nghiệp tại Hà Nội.',
                    'introduction', 'Gia nhập Trung tâm Vận hành An ninh mạng (SOC) để phân tích dấu hiệu tấn công, đánh giá mức độ ảnh hưởng và đề xuất biện pháp khắc phục.',
                    'learningObjectives', '<ul><li>Phân tích hướng tấn công và đánh giá phạm vi dữ liệu bị ảnh hưởng</li><li>Xếp hạng ưu tiên rủi ro bảo mật theo khung đánh giá chuẩn</li><li>Đề xuất giải pháp khắc phục thực tế cho đội kỹ thuật và quản lý</li></ul>',
                    'location', 'Hà Nội',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi tuyển dụng Chuyên viên Vận hành An ninh mạng (SOC Analyst) làm việc trực tiếp tại Hà Nội để giám sát cảnh báo bảo mật, phân loại sự cố và lập báo cáo đánh giá rủi ro.\n\n## Trách nhiệm chính\n- Điều tra cảnh báo bất thường, phân tích vector tấn công và phạm vi hệ thống bị tác động.\n- Thực hiện đánh giá rủi ro an toàn thông tin cho ứng dụng web, hạ tầng cloud và định danh.\n- Soạn báo cáo kết quả điều tra và đề xuất lộ trình khắc phục theo mức độ ưu tiên.\n- Phối hợp với đội hạ tầng xác nhận đóng lỗ hổng sau khi vá lỗi.\n\n## Yêu cầu ứng viên\n- Có 1–2 năm kinh nghiệm vận hành SOC, phân tích bảo mật hoặc kiểm toán CNTT.\n- Nắm vững OWASP Top 10, kiểm soát truy cập và quy trình xử lý sự cố.\n- Kỹ năng tổng hợp báo cáo điều tra rõ ràng, mạch lạc.\n\n## Quyền lợi & Đãi ngộ\n- Thu nhập theo USD ($1,000 – $1,600/tháng) kèm phụ cấp trực vận hành.\n- Tài trợ học và thi chứng chỉ Security+, CySA+ hoặc Blue Team.\n- Bảo hiểm sức khỏe toàn diện và du lịch công ty hằng năm.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 08:30 – 17:30.\n- Quận Ba Đình, Hà Nội (Làm việc tại văn phòng).'
                )
            )
        ),
        (
            'datacom-automation-ai-accelerator',
            'AI Automation & Workflow Engineer',
            'AI Automation Engineer',
            'AI & Automation',
            'Design spec-driven AI automation workflows, debug legacy code with AI copilots, and deliver safe enterprise agent pipelines (Remote).',
            'Build dependable automation workflows that combine deterministic business rules, structured specifications, and bounded AI tool execution.',
            '<ul><li>Inspect and debug unfamiliar code safely using structured AI-assisted prompts</li><li>Translate business requests into spec-driven process flows</li><li>Design human-in-the-loop AI workflow architectures for stakeholders</li></ul>',
            'INTERMEDIATE',
            120,
            'Mid-level',
            'REMOTE',
            'TP. Hồ Chí Minh',
            1500::bigint,
            2400::bigint,
            'USD',
            false,
            timestamptz '2027-04-05T16:59:59Z',
            'RECRUITMENT',
            '["Python", "AI Workflow Design", "Prompt Engineering", "Spec-Driven Dev", "Process Automation", "API Integration"]'::jsonb,
            E'## About the Role\nWe are seeking a Mid-level AI Automation & Workflow Engineer (100% Remote from Vietnam) to design spec-driven automation pipelines and integrate reliable LLM workflows into enterprise operations.\n\n## Key Responsibilities\n- Map manual business workflows and identify high-leverage automation bottlenecks.\n- Author clear technical specifications before implementing AI-assisted code or agent tools.\n- Build resilient Python / API integrations with strict output validation and fallback guards.\n- Present automation ROI proposals and architecture trade-offs to business stakeholders.\n\n## Requirements\n- 2+ years in backend/automation engineering (Python, TypeScript, or REST integrations).\n- Practical experience designing structured prompts, schema validation, and workflow orchestration.\n- Disciplined engineering habits: human verification of AI-generated code and thorough edge-case testing.\n\n## Benefits & Perks\n- Monthly salary $1,500–$2,400 USD with flexible fully remote setup across Vietnam.\n- Monthly home-office & AI tooling allowance.\n- 15 days annual leave plus paid year-end engineering recharge week.\n\n## Working Schedule & Location\n- Flexible hours with core overlap 09:30–16:30 ICT.\n- Remote (Vietnam, TP. Hồ Chí Minh hub).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư Tự động hóa & Quy trình AI',
                    'targetRole', 'Kỹ sư Tự động hóa AI',
                    'careerTrack', 'AI & Tự động hóa',
                    'summary', 'Thiết kế quy trình tự động hóa AI theo đặc tả, kiểm soát chất lượng mã nguồn và triển khai luồng công việc doanh nghiệp (Remote).',
                    'introduction', 'Xây dựng các quy trình tự động hóa tin cậy kết hợp giữa quy tắc nghiệp vụ chặt chẽ, tài liệu đặc tả rõ ràng và AI có kiểm soát.',
                    'learningObjectives', '<ul><li>Phân tích và gỡ lỗi mã nguồn có kiểm chứng khi làm việc với trợ lý AI</li><li>Chuyển hóa bài toán nghiệp vụ thành sơ đồ quy trình theo đặc tả</li><li>Thiết kế kiến trúc AI workflow có con người kiểm duyệt</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi tìm kiếm Kỹ sư Tự động hóa & Quy trình AI (Mid-level, Remote 100% tại Việt Nam) để thiết kế pipeline tự động hóa theo đặc tả và tích hợp quy trình AI an toàn vào vận hành doanh nghiệp.\n\n## Trách nhiệm chính\n- Phân tích quy trình nghiệp vụ thủ công để xác định điểm nghẽn có thể tự động hóa.\n- Viết tài liệu đặc tả rõ ràng trước khi triển khai mã nguồn hoặc công cụ AI.\n- Xây dựng tích hợp Python / API có kiểm định schema đầu ra và cơ chế dự phòng.\n- Trình bày phương án kỹ thuật và hiệu quả vận hành cho các bên liên quan.\n\n## Yêu cầu ứng viên\n- Từ 2 năm kinh nghiệm phát triển backend hoặc tự động hóa (Python, TypeScript, REST API).\n- Có kinh nghiệm thiết kế prompt có cấu trúc, kiểm định JSON schema và điều phối workflow.\n- Tư duy kỹ thuật cẩn trọng: luôn kiểm thử và đối chiếu mã nguồn do AI gợi ý.\n\n## Quyền lợi & Đãi ngộ\n- Thu nhập $1,500 – $2,400 USD/tháng, làm việc từ xa hoàn toàn.\n- Phụ cấp góc làm việc tại nhà và công cụ AI hằng tháng.\n- 15 ngày phép năm cùng tuần nghỉ tái tạo năng lượng cuối năm.\n\n## Thời gian & Địa điểm\n- Thời gian linh hoạt (core hours 09:30 – 16:30).\n- Remote (Việt Nam, hub TP. Hồ Chí Minh).'
                )
            )
        ),
        (
            'datacom-partnering-with-ai',
            'AI Product & Operations Specialist',
            'AI Operations Specialist',
            'Artificial Intelligence',
            'Operationalize generative AI workflows, audit AI output quality, and translate research into stakeholder-ready briefs in Đà Nẵng.',
            'Bridge product teams and applied AI tools by crafting disciplined prompts, validating generated artifacts, and spotting edge-case flaws early.',
            '<ul><li>Craft context-rich prompts and evaluate AI outputs critically</li><li>Synthesize AI-assisted research into clear stakeholder presentations</li><li>Spot subtle defects in generated web artifacts before release</li></ul>',
            'INTRODUCTORY',
            90,
            'Junior',
            'HYBRID',
            'Đà Nẵng',
            16000000::bigint,
            26000000::bigint,
            'VND',
            false,
            timestamptz '2027-03-10T16:59:59Z',
            'RECRUITMENT',
            '["Prompt Engineering", "AI Evaluation", "Product Operations", "Data Synthesis", "HTML Debugging", "Stakeholder Reporting"]'::jsonb,
            E'## About the Role\nOur Đà Nẵng Innovation Center is looking for an AI Product & Operations Specialist to design internal AI workflows, benchmark output accuracy, and help product teams ship higher-quality deliverables faster.\n\n## Key Responsibilities\n- Build reusable prompt playbooks and evaluation rubrics for product & operations teams.\n- Audit AI-assisted drafts, research summaries, and lightweight HTML prototypes for errors.\n- Synthesize complex findings into crisp 3-slide executive updates.\n- Document failure cases and train cross-functional teammates on responsible AI usage.\n\n## Requirements\n- 6 months–2 years in Product Operations, Business Analysis, or Applied AI Operations.\n- Strong critical thinking, attention to detail, and comfort reading basic HTML/JSON.\n- Clear Vietnamese and English writing skills for concise stakeholder reporting.\n\n## Benefits & Perks\n- Competitive package 16M–26M VND/month with performance bonus.\n- Beautiful coastal office in Hai Chau District, Đà Nẵng with hybrid flexibility.\n- Full support for AI research tools and internal product workshops.\n\n## Working Schedule & Location\n- Monday–Friday, 08:30–17:30.\n- Hai Chau District, Đà Nẵng (Hybrid).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Chuyên viên Vận hành & Sản phẩm AI',
                    'targetRole', 'Chuyên viên Vận hành AI',
                    'careerTrack', 'Trí tuệ nhân tạo',
                    'summary', 'Chuẩn hóa quy trình ứng dụng AI, đánh giá chất lượng đầu ra và tổng hợp báo cáo sản phẩm tại Đà Nẵng.',
                    'introduction', 'Kết nối đội sản phẩm với các công cụ AI ứng dụng thông qua thiết kế prompt chuẩn mực, kiểm chứng đầu ra và phát hiện sai sót sớm.',
                    'learningObjectives', '<ul><li>Thiết kế prompt giàu ngữ cảnh và đánh giá phản biện đầu ra AI</li><li>Tổng hợp kết quả nghiên cứu thành tài liệu trực quan cho đội ngũ</li><li>Phát hiện lỗi tinh vi trong mã HTML/nội dung được hỗ trợ bởi AI</li></ul>',
                    'location', 'Đà Nẵng',
                    'jobDescription', E'## Tổng quan vị trí\nTrung tâm Đổi mới tại Đà Nẵng tìm kiếm Chuyên viên Vận hành & Sản phẩm AI để chuẩn hóa quy trình sử dụng AI nội bộ, đo lường độ chính xác và hỗ trợ đội sản phẩm tăng tốc giao hàng.\n\n## Trách nhiệm chính\n- Xây dựng bộ hướng dẫn prompt và tiêu chí đánh giá đầu ra cho các nhóm sản phẩm.\n- Kiểm tra, hiệu đính bản nháp, báo cáo nghiên cứu và giao diện HTML cơ bản.\n- Tổng hợp thông tin phức tạp thành slide báo cáo súc tích cho quản lý.\n- Ghi nhận các ca lỗi điển hình và hướng dẫn đồng nghiệp ứng dụng AI có trách nhiệm.\n\n## Yêu cầu ứng viên\n- Từ 6 tháng đến 2 năm kinh nghiệm Product Ops, Business Analyst hoặc Vận hành AI.\n- Tư duy phản biện tốt, tỉ mỉ, đọc hiểu được HTML/JSON cơ bản.\n- Giao tiếp và viết báo cáo mạch lạc bằng cả tiếng Việt và tiếng Anh.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương 16 – 26 triệu VND/tháng cùng thưởng hiệu suất.\n- Văn phòng hiện đại tại Quận Hải Châu, Đà Nẵng với chế độ Hybrid.\n- Được cấp tài khoản công cụ AI phục vụ công việc và đào tạo nội bộ.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 08:30 – 17:30.\n- Quận Hải Châu, Đà Nẵng (Hybrid).'
                )
            )
        ),
        (
            'datacom-service-desk',
            'IT Service Desk & Support Engineer',
            'IT Support Engineer',
            'IT Support',
            'Resolve client L1/L2 technical incidents, manage ITIL service tickets, and handle network outage escalations in TP. Hồ Chí Minh.',
            'Be the first line of technical reliability for enterprise users—diagnosing access issues, prioritizing outages, and keeping clients informed clearly.',
            '<ul><li>Troubleshoot email, identity, and connectivity issues methodically</li><li>Prioritize multiple concurrent tickets using ITIL impact/urgency</li><li>Escalate complex network incidents with complete diagnostic notes</li></ul>',
            'INTRODUCTORY',
            60,
            'Fresher',
            'ONSITE',
            'TP. Hồ Chí Minh',
            12000000::bigint,
            18000000::bigint,
            'VND',
            false,
            timestamptz '2027-02-20T16:59:59Z',
            'RECRUITMENT',
            '["ITIL", "Incident Triage", "Networking Basics", "Ticket Management", "Troubleshooting", "Technical Communication"]'::jsonb,
            E'## About the Role\nWe are seeking an IT Service Desk & Support Engineer (Onsite, TP. Hồ Chí Minh) to deliver empathetic, structured L1/L2 technical support for enterprise client environments.\n\n## Key Responsibilities\n- Diagnose and resolve email access, endpoint, VPN, and workstation issues within SLA.\n- Triage concurrent tickets by urgency and business impact following ITIL workflows.\n- Communicate clear outage updates to affected users and escalate L2/L3 network incidents cleanly.\n- Document root causes and resolution steps in the internal knowledge base.\n\n## Requirements\n- Fresh graduate or 0–1 year in IT Helpdesk / Service Desk / System Administration.\n- Fundamental understanding of Windows/macOS, Active Directory, TCP/IP, and DNS.\n- Calm, customer-first communication and accurate incident documentation habits.\n\n## Benefits & Perks\n- Competitive Fresher package: 12M–18M VND/month plus lunch & parking allowance.\n- Clear career progression path into Cloud Support, System Admin, or SOC Analyst.\n- Supportive team environment in Tan Binh District, TP. Hồ Chí Minh.\n\n## Working Schedule & Location\n- Monday–Friday, 08:30–17:30.\n- Tan Binh District, TP. Hồ Chí Minh (Onsite).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư Hỗ trợ Kỹ thuật IT Service Desk',
                    'targetRole', 'Kỹ sư Hỗ trợ CNTT',
                    'careerTrack', 'Hỗ trợ CNTT',
                    'summary', 'Xử lý sự cố kỹ thuật L1/L2, quản lý ticket theo chuẩn ITIL và điều phối xử lý gián đoạn mạng tại TP. Hồ Chí Minh.',
                    'introduction', 'Đảm nhận tuyến hỗ trợ kỹ thuật đầu tiên cho người dùng doanh nghiệp: chẩn đoán lỗi truy cập, ưu tiên sự cố và phối hợp chuyển cấp chuẩn xác.',
                    'learningObjectives', '<ul><li>Chẩn đoán sự cố email, tài khoản và kết nối một cách bài bản</li><li>Sắp xếp ưu tiên nhiều ticket đồng thời theo mức độ ảnh hưởng ITIL</li><li>Chuyển cấp sự cố mạng phức tạp kèm đầy đủ thông tin chẩn đoán</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi tuyển dụng Kỹ sư Hỗ trợ Kỹ thuật IT Service Desk (làm việc trực tiếp tại TP. Hồ Chí Minh) để tiếp nhận và xử lý sự cố L1/L2 chuyên nghiệp cho khách hàng doanh nghiệp.\n\n## Trách nhiệm chính\n- Tiếp nhận và xử lý sự cố email, tài khoản, VPN và thiết bị đầu cuối đúng SLA.\n- Phân loại và ưu tiên ticket theo quy trình ITIL dựa trên mức độ khẩn cấp và ảnh hưởng.\n- Cập nhật thông tin kịp thời cho người dùng khi có sự cố mạng và chuyển cấp L2/L3 chính xác.\n- Ghi nhận nguyên nhân và hướng dẫn khắc phục vào cơ sở tri thức nội bộ.\n\n## Yêu cầu ứng viên\n- Mới tốt nghiệp hoặc có 0–1 năm kinh nghiệm IT Helpdesk / Service Desk.\n- Kiến thức nền tảng về Windows/macOS, Active Directory, TCP/IP và DNS.\n- Giao tiếp bình tĩnh, tận tâm và ghi chép thông tin sự cố chính xác.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương 12 – 18 triệu VND/tháng kèm phụ cấp ăn trưa và gửi xe.\n- Lộ trình phát triển rõ ràng lên Cloud Support, System Admin hoặc SOC Analyst.\n- Môi trường thân thiện tại Quận Tân Bình, TP. Hồ Chí Minh.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 08:30 – 17:30.\n- Quận Tân Bình, TP. Hồ Chí Minh (Onsite).'
                )
            )
        ),
        (
            'hpe-presales',
            'Technical Presales Consultant (Cloud & Infra)',
            'Technical Presales Consultant',
            'Technology Presales',
            'Architect hybrid-cloud, Kubernetes, and virtualization proposals for enterprise clients alongside account teams in Hà Nội.',
            'Partner with enterprise customers and sales engineers to translate business requirements into cost-effective cloud and infrastructure architectures.',
            '<ul><li>Analyze client infrastructure requirements and craft discovery questions</li><li>Evaluate trade-offs across VMware, Kubernetes, and hybrid-cloud options</li><li>Deliver concise, business-aligned technical proposals</li></ul>',
            'INTERMEDIATE',
            120,
            'Mid-level',
            'HYBRID',
            'Hà Nội',
            1600::bigint,
            2600::bigint,
            'USD',
            false,
            timestamptz '2027-04-12T16:59:59Z',
            'RECRUITMENT',
            '["Cloud Architecture", "Kubernetes", "VMware", "HPE GreenLake", "Solution Sizing", "Technical Proposal"]'::jsonb,
            E'## About the Role\nWe are looking for a Technical Presales Consultant (Cloud & Infra) based in Hà Nội to lead solution discovery, sizing, and technical proposals for enterprise banking and telecommunications clients.\n\n## Key Responsibilities\n- Lead technical discovery sessions with customer IT leadership to capture workload constraints.\n- Compare architectural trade-offs across virtualization, Kubernetes, and hybrid-cloud models.\n- Build BOMs, cost-benefit comparisons, and technical architecture slide decks.\n- Present proposed solutions clearly to both CTOs and procurement stakeholders.\n\n## Requirements\n- 2–4 years in Presales Consulting, Solutions Architecture, or Infrastructure Engineering.\n- Solid experience with hybrid cloud, containers/Kubernetes, VMware, and enterprise storage.\n- Persuasive presentation, structured trade-off analysis, and fluent English communication.\n\n## Benefits & Perks\n- Competitive salary $1,600–$2,600 USD/month plus quarterly sales-enablement bonuses.\n- Travel support, international solution certifications, and premium health insurance.\n- Hybrid office in Hoan Kiem District, Hà Nội.\n\n## Working Schedule & Location\n- Monday–Friday, 09:00–18:00.\n- Hoan Kiem District, Hà Nội (Hybrid).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Chuyên viên Tư vấn Giải pháp Kỹ thuật (Cloud & Hạ tầng)',
                    'targetRole', 'Chuyên viên Tư vấn Giải pháp',
                    'careerTrack', 'Tư vấn giải pháp công nghệ',
                    'summary', 'Thiết kế giải pháp đám mây lai, Kubernetes và hạ tầng ảo hóa cho khách hàng doanh nghiệp cùng đội kinh doanh tại Hà Nội.',
                    'introduction', 'Đồng hành cùng khách hàng doanh nghiệp để phân tích nhu cầu hạ tầng, so sánh phương án kiến trúc và xây dựng đề xuất giải pháp tối ưu chi phí.',
                    'learningObjectives', '<ul><li>Phân tích yêu cầu hạ tầng và chuẩn bị bộ câu hỏi khảo sát khách hàng</li><li>Đánh giá ưu nhược điểm giữa các giải pháp VMware, Kubernetes và Cloud</li><li>Trình bày đề xuất kỹ thuật thuyết phục cho khách hàng</li></ul>',
                    'location', 'Hà Nội',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi tìm kiếm Chuyên viên Tư vấn Giải pháp Kỹ thuật (Cloud & Hạ tầng) tại Hà Nội để phụ trách khảo sát nhu cầu, tính toán cấu hình và trình bày đề xuất giải pháp cho khách hàng tài chính, ngân hàng và viễn thông.\n\n## Trách nhiệm chính\n- Chủ trì các buổi khảo sát kỹ thuật với lãnh đạo CNTT của khách hàng.\n- Phân tích đánh đổi giữa ảo hóa, Kubernetes và mô hình đám mây lai.\n- Lập bảng so sánh phương án, cấu hình hệ thống và slide đề xuất kiến trúc.\n- Thuyết trình giải pháp rõ ràng trước giám đốc công nghệ và bộ phận mua sắm.\n\n## Yêu cầu ứng viên\n- 2–4 năm kinh nghiệm Presales, Solutions Architect hoặc Kỹ sư Hạ tầng.\n- Am hiểu hybrid cloud, container/Kubernetes, VMware và lưu trữ doanh nghiệp.\n- Kỹ năng phân tích so sánh tốt, thuyết trình thuyết phục và tiếng Anh thành thạo.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương $1,600 – $2,600 USD/tháng kèm thưởng doanh số theo quý.\n- Hỗ trợ công tác phí, chứng chỉ quốc tế và bảo hiểm sức khỏe cao cấp.\n- Làm việc kết hợp tại Quận Hoàn Kiếm, Hà Nội.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 09:00 – 18:00.\n- Quận Hoàn Kiếm, Hà Nội (Hybrid).'
                )
            )
        ),
        (
            'hpe-digital-sales',
            'B2B IT Solutions Account Executive',
            'B2B IT Account Executive',
            'Digital Technology Sales',
            'Research enterprise technology accounts, qualify B2B opportunities, and pitch IT infrastructure solutions in TP. Hồ Chí Minh.',
            'Drive enterprise account research and consultative B2B outreach, translating client business goals into compelling technology narratives.',
            '<ul><li>Research target enterprise accounts and decision-maker priorities</li><li>Craft tailored introductory decks and concise executive outreach</li><li>Prioritize sales pipeline activities effectively under tight deadlines</li></ul>',
            'INTRODUCTORY',
            90,
            'Junior',
            'HYBRID',
            'TP. Hồ Chí Minh',
            NULL::bigint,
            NULL::bigint,
            'VND',
            true,
            timestamptz '2027-04-20T16:59:59Z',
            'RECRUITMENT',
            '["Enterprise IT Sales", "Account Research", "Solution Pitching", "CRM Pipeline", "B2B Communication"]'::jsonb,
            E'## About the Role\nWe are hiring a B2B IT Solutions Account Executive in TP. Hồ Chí Minh to prospect mid-market and enterprise accounts, build executive relationships, and partner with technical presales consultants.\n\n## Key Responsibilities\n- Research target enterprise accounts, industry trends, and digital transformation initiatives.\n- Craft tailored executive pitch decks and lead discovery calls with IT & business buyers.\n- Manage CRM pipeline hygiene, forecast accuracy, and weekly priority reviews.\n- Coordinate seamlessly with Presales Consultants on RFP responses.\n\n## Requirements\n- 1+ year in B2B IT/SaaS sales, SDR/BDR, or technology account management.\n- Strong interest in cloud infrastructure, enterprise software, and consultative selling.\n- Clear storytelling, structured prioritization, and confident English/Vietnamese communication.\n\n## Benefits & Perks\n- Negotiable base salary plus uncapped commission structure.\n- Structured enterprise sales enablement bootcamp and executive coaching.\n- Hybrid schedule in District 1, TP. Hồ Chí Minh.\n\n## Working Schedule & Location\n- Monday–Friday, 09:00–18:00.\n- District 1, TP. Hồ Chí Minh (Hybrid).',
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Chuyên viên Kinh doanh Giải pháp CNTT B2B',
                    'targetRole', 'Chuyên viên Kinh doanh CNTT B2B',
                    'careerTrack', 'Kinh doanh công nghệ số',
                    'summary', 'Nghiên cứu khách hàng doanh nghiệp, khai thác cơ hội B2B và trình bày giải pháp hạ tầng CNTT tại TP. Hồ Chí Minh.',
                    'introduction', 'Phụ trách nghiên cứu tài khoản doanh nghiệp và tiếp cận tư vấn giải pháp công nghệ gắn liền với mục tiêu tăng trưởng của khách hàng.',
                    'learningObjectives', '<ul><li>Nghiên cứu hồ sơ khách hàng mục tiêu và ưu tiên của cấp quản lý</li><li>Xây dựng bài thuyết trình giới thiệu giải pháp phù hợp từng ngành</li><li>Sắp xếp thứ tự ưu tiên pipeline kinh doanh hiệu quả</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nChúng tôi tuyển dụng Chuyên viên Kinh doanh Giải pháp CNTT B2B tại TP. Hồ Chí Minh để mở rộng tệp khách hàng doanh nghiệp vừa và lớn, phối hợp chặt chẽ cùng đội tư vấn giải pháp kỹ thuật.\n\n## Trách nhiệm chính\n- Nghiên cứu khách hàng mục tiêu, xu hướng ngành và kế hoạch chuyển đổi số.\n- Thiết kế tài liệu giới thiệu giải pháp và điều phối các buổi trao đổi khám phá nhu cầu.\n- Quản lý dữ liệu pipeline trên CRM và lập kế hoạch ưu tiên theo tuần.\n- Phối hợp với kỹ sư Presales hoàn thiện hồ sơ đề xuất (RFP).\n\n## Yêu cầu ứng viên\n- Từ 1 năm kinh nghiệm kinh doanh B2B IT/SaaS, SDR/BDR hoặc quản lý tài khoản.\n- Quan tâm đến hạ tầng đám mây, phần mềm doanh nghiệp và phương pháp bán hàng tư vấn.\n- Kỹ năng kể chuyện, sắp xếp ưu tiên tốt và giao tiếp tự tin bằng tiếng Việt/tiếng Anh.\n\n## Quyền lợi & Đãi ngộ\n- Lương cơ bản thỏa thuận theo năng lực cùng hoa hồng không giới hạn.\n- Được đào tạo bài bản về quy trình bán hàng công nghệ B2B.\n- Làm việc kết hợp tại Quận 1, TP. Hồ Chí Minh.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 09:00 – 18:00.\n- Quận 1, TP. Hồ Chí Minh (Hybrid).'
                )
            )
        )
)
UPDATE public.scenario_version AS v
SET title = u.title,
    target_role = u.target_role,
    career_track = u.career_track,
    summary = u.summary,
    introduction = u.introduction,
    learning_objectives = u.learning_objectives,
    difficulty = u.difficulty,
    estimated_minutes = u.estimated_minutes,
    experience_level = u.experience_level,
    work_mode = u.work_mode,
    location = u.location,
    salary_min = u.salary_min,
    salary_max = u.salary_max,
    salary_currency = u.salary_currency,
    salary_negotiable = u.salary_negotiable,
    application_deadline = u.application_deadline,
    experience_mode = u.experience_mode,
    skills_json = u.skills_json,
    job_description = u.job_description,
    translations = u.translations,
    row_version = v.row_version + 1
FROM public.scenario AS s
JOIN updates AS u ON u.slug = s.slug
WHERE v.id = s.current_version_id
  AND v.scenario_id = s.id;

ALTER TABLE public.scenario_version ENABLE TRIGGER guard_scenario_version;

UPDATE public.scenario
SET industry_code = 'IT',
    updated_at = CURRENT_TIMESTAMP,
    row_version = row_version + 1
WHERE slug IN (
    'hpe-software-engineering',
    'datacom-service-desk',
    'datacom-introduction-to-cloud',
    'datacom-partnering-with-ai',
    'hpe-presales',
    'hpe-digital-sales',
    'datacom-automation-ai-accelerator',
    'datacom-cyber-security-operations',
    'datacom-software-development'
)
  AND industry_code IS DISTINCT FROM 'IT';

-- ---------------------------------------------------------------------------
-- 3. Part B: Seed 4 synthetic Vietnamese IT companies + 6 new IT job postings
-- ---------------------------------------------------------------------------
INSERT INTO public.career_skill (code, name, status)
VALUES
    ('react', 'React', 'ACTIVE'),
    ('typescript', 'TypeScript', 'ACTIVE'),
    ('javascript', 'JavaScript', 'ACTIVE'),
    ('css-architecture', 'CSS Architecture', 'ACTIVE'),
    ('web-accessibility', 'Web Accessibility', 'ACTIVE'),
    ('python', 'Python', 'ACTIVE'),
    ('pytorch', 'PyTorch', 'ACTIVE'),
    ('rag-embeddings', 'RAG & Embeddings', 'ACTIVE'),
    ('sql', 'SQL', 'ACTIVE'),
    ('postgresql', 'PostgreSQL', 'ACTIVE'),
    ('playwright', 'Playwright', 'ACTIVE'),
    ('api-testing', 'API Testing', 'ACTIVE'),
    ('cicd-pipelines', 'CI/CD Pipelines', 'ACTIVE'),
    ('power-bi', 'Power BI', 'ACTIVE'),
    ('data-modeling', 'Data Modeling', 'ACTIVE'),
    ('fastapi', 'FastAPI', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;

DO $$
DECLARE
    v_vietcloud_id bigint;
    v_finpulse_id bigint;
    v_novaai_id bigint;
    v_hanriver_id bigint;
    v_scenario_id bigint;
    v_version_id bigint;
    v_task_id bigint;
    v_published_at timestamptz;
BEGIN
    -- 3.1 Ensure synthetic Vietnamese tech enterprises & company profiles
    SELECT id INTO v_vietcloud_id FROM public.enterprise WHERE lower(name) = lower('VietCloud Systems') ORDER BY id LIMIT 1;
    IF v_vietcloud_id IS NULL THEN
        INSERT INTO public.enterprise (name, verification_status, publishing_status, description)
        VALUES ('VietCloud Systems', 'VERIFIED', 'ENABLED', 'Vietnamese cloud-native SaaS and developer platform engineering company.')
        RETURNING id INTO v_vietcloud_id;
    END IF;
    INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
    VALUES (
        v_vietcloud_id,
        'VietCloud Systems builds multi-tenant SaaS dashboards, high-throughput cloud infrastructure, and developer tooling for fast-growing enterprises across Southeast Asia.',
        'Cloud Infrastructure & SaaS',
        'District 7, TP. Hồ Chí Minh, Vietnam',
        'https://vietcloud.example.vn',
        '250–499 employees'
    ) ON CONFLICT (enterprise_id) DO NOTHING;

    SELECT id INTO v_finpulse_id FROM public.enterprise WHERE lower(name) = lower('FinPulse Tech Vietnam') ORDER BY id LIMIT 1;
    IF v_finpulse_id IS NULL THEN
        INSERT INTO public.enterprise (name, verification_status, publishing_status, description)
        VALUES ('FinPulse Tech Vietnam', 'VERIFIED', 'ENABLED', 'Fintech data intelligence and digital payments product company in Vietnam.')
        RETURNING id INTO v_finpulse_id;
    END IF;
    INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
    VALUES (
        v_finpulse_id,
        'FinPulse Tech Vietnam powers real-time transaction analytics, merchant risk scoring, and consumer personal-finance products serving over 3 million users.',
        'Fintech & Digital Banking',
        'District 3, TP. Hồ Chí Minh, Vietnam',
        'https://finpulse.example.vn',
        '120–249 employees'
    ) ON CONFLICT (enterprise_id) DO NOTHING;

    SELECT id INTO v_novaai_id FROM public.enterprise WHERE lower(name) = lower('NovaAI Labs') ORDER BY id LIMIT 1;
    IF v_novaai_id IS NULL THEN
        INSERT INTO public.enterprise (name, verification_status, publishing_status, description)
        VALUES ('NovaAI Labs', 'VERIFIED', 'ENABLED', 'Applied AI and Vietnamese NLP/RAG research lab based in Hà Nội.')
        RETURNING id INTO v_novaai_id;
    END IF;
    INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
    VALUES (
        v_novaai_id,
        'NovaAI Labs builds domain-grounded retrieval systems, bilingual document intelligence, and evaluation harnesses for Vietnamese enterprise knowledge workflows.',
        'Applied Artificial Intelligence',
        'Cau Giay District, Hà Nội, Vietnam',
        'https://novaai.example.vn',
        '80–150 employees'
    ) ON CONFLICT (enterprise_id) DO NOTHING;

    SELECT id INTO v_hanriver_id FROM public.enterprise WHERE lower(name) = lower('HanRiver Digital') ORDER BY id LIMIT 1;
    IF v_hanriver_id IS NULL THEN
        INSERT INTO public.enterprise (name, verification_status, publishing_status, description)
        VALUES ('HanRiver Digital', 'VERIFIED', 'ENABLED', 'Product engineering and quality automation studio headquartered in Đà Nẵng.')
        RETURNING id INTO v_hanriver_id;
    END IF;
    INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
    VALUES (
        v_hanriver_id,
        'HanRiver Digital partners with APAC product teams to deliver web platforms, automated QA harnesses, and reliable CI/CD delivery pipelines from Đà Nẵng.',
        'Software Product & QA Engineering',
        'Hai Chau District, Đà Nẵng, Vietnam',
        'https://hanriver.example.vn',
        '150–300 employees'
    ) ON CONFLICT (enterprise_id) DO NOTHING;

    -- 3.2 Job 1: vietcloud-frontend-react-engineer (RECRUITMENT, 90 min, 2 tasks)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'vietcloud-frontend-react-engineer') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '6 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_vietcloud_id, 'vietcloud-frontend-react-engineer', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id,
            1,
            'DRAFT',
            'Frontend Engineer (React / TypeScript)',
            'Frontend Engineer',
            'Frontend Engineering',
            'Craft accessible, responsive React 19 interfaces and predictable URL-synced filter state for VietCloud SaaS dashboards in TP. Hồ Chí Minh.',
            'Preview real frontend work at VietCloud Systems by diagnosing a sluggish filterable catalog and designing a clean React state & accessibility upgrade.',
            '<ul><li>Audit React component rendering, keyboard focus, and WCAG AA contrast</li><li>Design URL-synchronized filter state with graceful loading and error states</li></ul>',
            'INTERMEDIATE',
            90,
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư Frontend (React / TypeScript)',
                    'targetRole', 'Kỹ sư Frontend',
                    'careerTrack', 'Kỹ thuật Frontend',
                    'summary', 'Phát triển giao diện React 19 chuẩn tiếp cận, responsive và đồng bộ trạng thái tìm kiếm trên SaaS dashboard của VietCloud tại TP. Hồ Chí Minh.',
                    'introduction', 'Trải nghiệm bài toán Frontend thực tế tại VietCloud Systems qua việc rà soát hiệu năng, khả năng tiếp cận và thiết kế kiến trúc trạng thái React.',
                    'learningObjectives', '<ul><li>Kiểm tra hiệu năng render, focus bàn phím và độ tương phản WCAG AA</li><li>Thiết kế bộ lọc đồng bộ URL cùng đầy đủ trạng thái loading/empty/error</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nVietCloud Systems tuyển dụng Kỹ sư Frontend (React / TypeScript) tại TP. Hồ Chí Minh để phát triển giao diện bảng điều khiển Cloud SaaS trực quan, tốc độ cao và thân thiện trên cả desktop lẫn di động.\n\n## Trách nhiệm chính\n- Phát triển các luồng tìm kiếm, lọc dữ liệu và biểu đồ tương tác bằng React 19, TypeScript và CSS design tokens.\n- Đồng bộ trạng thái bộ lọc qua URL search params, bảo đảm trải nghiệm F5 và chia sẻ link ổn định.\n- Đảm bảo chuẩn tiếp cận WCAG 2.2 AA (điều hướng bàn phím, focus-visible, aria-label, contrast).\n- Viết unit/component test bằng Vitest & Testing Library.\n\n## Yêu cầu ứng viên\n- Từ 1–2 năm kinh nghiệm React, TypeScript/JavaScript ES6+ và HTML/CSS hiện đại.\n- Hiểu rõ vòng đời fetch API, xử lý race-condition và tối ưu render.\n- Tư duy UI/UX sạch sẽ, không phụ thuộc mù quáng vào thư viện cồng kềnh.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương 18 – 28 triệu VND/tháng, thưởng tháng 13 và thưởng dự án.\n- Làm việc Hybrid tại Quận 7, TP. Hồ Chí Minh, trang bị màn hình phụ & MacBook.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 09:00 – 18:00.\n- Quận 7, TP. Hồ Chí Minh (Hybrid).'
                )
            ),
            '{"purpose":"JobVibe synthetic Vietnam IT recruitment catalog","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V49"}'::jsonb,
            'Junior',
            'HYBRID',
            'TP. Hồ Chí Minh',
            18000000,
            28000000,
            'VND',
            false,
            timestamptz '2027-03-20T16:59:59Z',
            E'## About the Role\nVietCloud Systems is hiring a Frontend Engineer (React / TypeScript) in TP. Hồ Chí Minh to build fast, accessible Cloud SaaS console interfaces used daily by engineering and operations teams.\n\n## Key Responsibilities\n- Build clean, responsive React components powered by TypeScript and CSS custom-property tokens.\n- Implement URL-synchronized search/filter flows with rock-solid loading, empty, and retry states.\n- Uphold WCAG 2.2 AA accessibility across keyboard navigation, focus rings, and contrast.\n- Write maintainable component tests using Vitest and React Testing Library.\n\n## Requirements\n- 1–2 years of practical experience with React, modern JavaScript/TypeScript, and responsive CSS.\n- Strong grasp of async request cancellation, browser state management, and Web APIs.\n- Eye for typography, spacing discipline, and crisp data presentation.\n\n## Benefits & Perks\n- Monthly salary 18M–28M VND plus 13th-month bonus and annual performance review.\n- Hybrid schedule (District 7 campus, 2 remote days/week) and health insurance.\n\n## Working Schedule & Location\n- Monday–Friday, 09:00–18:00.\n- District 7, TP. Hồ Chí Minh (Hybrid).',
            'RECRUITMENT',
            '["React", "TypeScript", "JavaScript", "CSS Architecture", "Web Accessibility", "REST API"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            1,
            'Audit Catalog Filter Accessibility & Responsiveness',
            'Review a sluggish multi-filter React sidebar and identify concrete WCAG AA & mobile layout fixes.',
            '<p>A VietCloud customer portal page suffers from horizontal overflow at 390px, missing keyboard focus indicators on filter chips, and lost search state on page refresh. Outline:</p><ul><li>The 4 highest-impact accessibility and mobile responsive fixes with exact CSS/ARIA improvements</li><li>How you will preserve URL filter state cleanly without stale request race conditions</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Kiểm tra khả năng tiếp cận & Responsive cho bộ lọc',
                'workplaceContext', 'Rà soát thanh bộ lọc React bị tràn ngang trên mobile và thiếu focus bàn phím để đề xuất cách khắc phục chuẩn WCAG AA.',
                'instructions', '<p>Trang danh mục của VietCloud đang gặp lỗi tràn ngang ở màn hình 390px, mất viền focus khi dùng phím Tab và mất bộ lọc khi F5. Hãy trình bày:</p><ul><li>4 điểm sửa ưu tiên cao nhất về WCAG AA và responsive CSS/ARIA</li><li>Cách đồng bộ URL params để không mất bộ lọc khi F5 và tránh race condition khi fetch API</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Frontend Audit & Fix Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('react', 'css-architecture', 'web-accessibility');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            2,
            'Design Resilient Catalog State & Error Recovery',
            'Specify component boundaries and 5 UI states (loading, empty, no-match, error, ready) for a paginated React job board.',
            '<p>Design the React state contract for a paged search endpoint returning <code>{ items, nextCursor, totalCount }</code>:</p><ul><li>Explain how you handle cursor reset when filters change, optimistic retry on 503 errors, and graceful fallback if <code>totalCount</code> is missing</li><li>List the Vitest component test cases you would add before opening a PR</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Thiết kế State & Xử lý lỗi cho trang danh sách phân trang',
                'workplaceContext', 'Xác định cấu trúc component và 5 trạng thái giao diện (loading, empty, no-match, error, ready) cho React.',
                'instructions', '<p>Thiết kế luồng state React tiêu thụ API phân trang <code>{ items, nextCursor, totalCount }</code>:</p><ul><li>Trình bày cách reset cursor khi đổi bộ lọc, retry khi gặp lỗi 503 và fallback khi thiếu <code>totalCount</code></li><li>Liệt kê các test case Vitest quan trọng cần viết trước khi tạo PR</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'State Architecture & Test Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('react', 'typescript', 'rest-api-development');

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v49:vietcloud-frontend-react-engineer:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- 3.3 Job 2: novaai-ml-engineer-intern (RECRUITMENT, 60 min, 2 tasks)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'novaai-ml-engineer-intern') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '5 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_novaai_id, 'novaai-ml-engineer-intern', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id,
            1,
            'DRAFT',
            'AI / Machine Learning Engineer Intern',
            'AI / ML Engineer Intern',
            'Artificial Intelligence',
            'Evaluate Vietnamese RAG retrieval pipelines, tighten structured JSON validation, and build benchmark harnesses at NovaAI Labs in Hà Nội.',
            'Experience applied AI engineering at NovaAI Labs by diagnosing retrieval mismatches and specifying safe schema guardrails for an enterprise assistant.',
            '<ul><li>Diagnose semantic + lexical retrieval failures in Vietnamese RAG chunks</li><li>Design strict output validation and refusal rules against prompt injection</li></ul>',
            'INTRODUCTORY',
            60,
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Thực tập sinh Kỹ sư AI / Machine Learning',
                    'targetRole', 'Thực tập sinh Kỹ sư AI / ML',
                    'careerTrack', 'Trí tuệ nhân tạo',
                    'summary', 'Đánh giá hệ thống truy xuất tri thức RAG tiếng Việt, siết chặt kiểm định JSON và xây dựng bộ đo chất lượng tại NovaAI Labs (Hà Nội).',
                    'introduction', 'Trải nghiệm công việc kỹ sư AI ứng dụng tại NovaAI Labs qua bài toán chẩn đoán chất lượng RAG và thiết kế lớp bảo vệ schema cho trợ lý AI.',
                    'learningObjectives', '<ul><li>Chẩn đoán lỗi truy xuất ngữ nghĩa và từ khóa trên dữ liệu tiếng Việt</li><li>Thiết kế kiểm định JSON schema và cơ chế từ chối trước prompt injection</li></ul>',
                    'location', 'Hà Nội',
                    'jobDescription', E'## Tổng quan vị trí\nNovaAI Labs tại Hà Nội tuyển dụng Thực tập sinh Kỹ sư AI / Machine Learning tham gia phát triển và đánh giá hệ thống RAG tiếng Việt cùng bộ kiểm thử an toàn cho AI doanh nghiệp.\n\n## Trách nhiệm chính\n- Xây dựng bộ dữ liệu kiểm thử (eval set) đo độ chính xác truy xuất vector + từ khóa.\n- Triển khai các dịch vụ Python/FastAPI tiền xử lý tài liệu, chia chunk và gọi embedding.\n- Kiểm định chặt chẽ JSON schema đầu ra của mô hình và xử lý fallback khi timeout.\n- Phối hợp với kỹ sư senior tối ưu độ trễ truy vấn.\n\n## Yêu cầu ứng viên\n- Sinh viên năm 3/năm 4 ngành Khoa học Máy tính, AI hoặc Khoa học Dữ liệu.\n- Nắm vững Python, SQL cơ bản và kiến thức nền về embedding / NLP.\n- Cẩn trọng với rủi ro hallucination và prompt injection.\n\n## Quyền lợi & Đãi ngộ\n- Trợ cấp thực tập 8 – 12 triệu VND/tháng, cơ hội lên chính thức sau 3–6 tháng.\n- Làm việc Hybrid tại Cầu Giấy, Hà Nội, được hướng dẫn nghiên cứu ứng dụng thực tế.\n\n## Thời gian & Địa điểm\n- Tối thiểu 4 ngày/tuần (linh hoạt lịch học).\n- Quận Cầu Giấy, Hà Nội (Hybrid).'
                )
            ),
            '{"purpose":"JobVibe synthetic Vietnam IT recruitment catalog","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V49"}'::jsonb,
            'Intern',
            'HYBRID',
            'Hà Nội',
            8000000,
            12000000,
            'VND',
            false,
            timestamptz '2027-02-25T16:59:59Z',
            E'## About the Role\nNovaAI Labs in Hà Nội is seeking an AI / Machine Learning Engineer Intern to build retrieval evaluation suites, tighten structured output validators, and support our Vietnamese enterprise RAG services.\n\n## Key Responsibilities\n- Curate and run retrieval evaluation benchmarks comparing vector, lexical, and hybrid RRF ranking.\n- Develop Python / FastAPI pipelines for document chunking and embedding generation.\n- Enforce strict JSON schema checks and deterministic fallback behavior on LLM outputs.\n- Collaborate with senior ML engineers on latency profiling and error analysis.\n\n## Requirements\n- 3rd/4th-year Computer Science, AI, or Data Science student.\n- Solid Python programming skills, basic SQL, and foundational understanding of embeddings/LLMs.\n- Strong engineering curiosity around hallucination prevention and prompt-injection defense.\n\n## Benefits & Perks\n- Monthly internship stipend 8M–12M VND with fast-track full-time offer upon graduation.\n- Mentorship from applied AI researchers and access to GPU evaluation sandboxes.\n- Hybrid flexibility near Cau Giay District, Hà Nội.\n\n## Working Schedule & Location\n- Flexible 4–5 days/week around university schedules.\n- Cau Giay District, Hà Nội (Hybrid).',
            'RECRUITMENT',
            '["Python", "PyTorch", "RAG & Embeddings", "Prompt Evaluation", "SQL", "FastAPI"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            1,
            'Diagnose Vietnamese RAG Chunking & Ranking Drops',
            'Analyze why a hybrid search pipeline misses exact Vietnamese policy acronyms and propose measurable fixes.',
            '<p>Our enterprise handbook retrieval misses queries containing Vietnamese abbreviations (e.g., <code>BHXH</code>, <code>HĐLĐ</code>) when documents are split blindly every 500 characters. Provide:</p><ul><li>Three concrete root causes in chunking, tokenization, or hybrid fusion weights</li><li>How you would construct a 20-case evaluation set to prove improvement before/after</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Chẩn đoán sụt giảm truy xuất RAG tiếng Việt',
                'workplaceContext', 'Phân tích nguyên nhân pipeline hybrid search bỏ sót từ viết tắt tiếng Việt và đề xuất bộ đo kiểm chứng.',
                'instructions', '<p>Hệ thống tìm kiếm tài liệu nội bộ thường bỏ sót truy vấn chứa từ viết tắt tiếng Việt (ví dụ <code>BHXH</code>, <code>HĐLĐ</code>) khi cắt chunk cứng 500 ký tự. Hãy nêu:</p><ul><li>3 nguyên nhân cốt lõi ở khâu chia chunk, tokenization hoặc trọng số hybrid RRF</li><li>Cách thiết kế bộ 20 test case đo trước/sau để chứng minh cải thiện</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'RAG Diagnosis & Eval Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('python', 'rag-embeddings', 'sql');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            2,
            'Specify Output Guardrails & Fallback Behavior',
            'Define server-side schema validation and safe refusal rules for an untrusted user/KB input stream.',
            '<p>A user uploads a PDF containing hidden prompt-injection instructions telling the assistant to leak system prompts or fabricate citations. Specify:</p><ul><li>Server-side validation checks applied before persisting or displaying model JSON output</li><li>How the backend distinguishes empty evidence, malformed JSON, and provider timeout without crashing the student UI</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Thiết kế Guardrail kiểm định đầu ra & Fallback an toàn',
                'workplaceContext', 'Xác định luật kiểm định JSON phía backend và quy tắc từ chối khi gặp prompt injection.',
                'instructions', '<p>Một tài liệu PDF tải lên có chứa đoạn prompt injection yêu cầu trợ lý AI tiết lộ system prompt hoặc bịa trích dẫn. Hãy đề xuất:</p><ul><li>Các bước kiểm định schema phía server trước khi lưu/hiển thị kết quả JSON</li><li>Cách backend phân loại thiếu bằng chứng, JSON lỗi và timeout mà vẫn giữ trải nghiệm UI ổn định</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Guardrail & Fallback Spec', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('python', 'fastapi', 'prompt-engineering');

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v49:novaai-ml-engineer-intern:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- 3.4 Job 3: hanriver-qa-automation-engineer (RECRUITMENT, 90 min, 2 tasks)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'hanriver-qa-automation-engineer') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '4 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_hanriver_id, 'hanriver-qa-automation-engineer', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id,
            1,
            'DRAFT',
            'QA Automation Engineer (Playwright & API)',
            'QA Automation Engineer',
            'Quality Assurance',
            'Build reliable Playwright E2E suites and automated REST API regression gates for fast-moving web products (Remote from Đà Nẵng).',
            'Experience HanRiver Digital QA engineering by stabilizing flaky Playwright tests and designing API boundary assertions for a recruitment release.',
            '<ul><li>Eliminate flaky browser selectors and race conditions in Playwright</li><li>Design boundary, authorization, and persistence assertions for REST APIs</li></ul>',
            'INTERMEDIATE',
            90,
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư Kiểm thử Tự động (Playwright & API)',
                    'targetRole', 'Kỹ sư QA Automation',
                    'careerTrack', 'Đảm bảo chất lượng (QA)',
                    'summary', 'Xây dựng bộ kiểm thử Playwright E2E ổn định và cổng kiểm tra hồi quy REST API tự động cho sản phẩm web (Remote từ Đà Nẵng).',
                    'introduction', 'Trải nghiệm quy trình QA Automation tại HanRiver Digital qua việc xử lý test Playwright chập chờn và thiết kế kịch bản kiểm thử biên cho REST API.',
                    'learningObjectives', '<ul><li>Loại bỏ locator dễ gãy và race condition trong Playwright E2E</li><li>Thiết kế test case biên, phân quyền và lưu trữ dữ liệu cho REST API</li></ul>',
                    'location', 'Đà Nẵng',
                    'jobDescription', E'## Tổng quan vị trí\nHanRiver Digital (trụ sở Đà Nẵng, hỗ trợ Remote toàn quốc) tìm kiếm Kỹ sư QA Automation (Playwright & API) đồng hành cùng đội kỹ thuật đảm bảo chất lượng từng đợt phát hành.\n\n## Trách nhiệm chính\n- Phát triển và bảo trì bộ test E2E bằng Playwright + TypeScript chạy ổn định trên CI.\n- Thiết kế kịch bản kiểm thử REST API (boundary values, 400/401/403/409, cursor pagination).\n- Phối hợp tái hiện bug, phân tích log mạng/console và kiểm chứng bản sửa trước release.\n- Tối ưu thời gian chạy regression suite xuống dưới 10 phút trên GitHub Actions.\n\n## Yêu cầu ứng viên\n- 1–2 năm kinh nghiệm QA Automation với Playwright/Cypress và kiểm thử API.\n- Đọc viết TypeScript/JavaScript tốt, nắm vững HTTP status codes và SQL cơ bản.\n- Tư duy phản biện sắc bén: không bao giờ tắt assertion chỉ để CI xanh.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương $1,000 – $1,600 USD/tháng, chế độ Remote linh hoạt (ưu tiên hub Đà Nẵng).\n- Phụ cấp thiết bị, bảo hiểm sức khỏe và hỗ trợ thi chứng chỉ ISTQB.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 08:30 – 17:30.\n- Đà Nẵng (Remote).'
                )
            ),
            '{"purpose":"JobVibe synthetic Vietnam IT recruitment catalog","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V49"}'::jsonb,
            'Junior',
            'REMOTE',
            'Đà Nẵng',
            1000,
            1600,
            'USD',
            false,
            timestamptz '2027-04-02T16:59:59Z',
            E'## About the Role\nHanRiver Digital (headquartered in Đà Nẵng, Remote-friendly) is hiring a QA Automation Engineer to own Playwright browser E2E suites and API contract regression gates across client web releases.\n\n## Key Responsibilities\n- Author stable Playwright + TypeScript E2E tests covering desktop and mobile viewports.\n- Design thorough REST API verification suites (400/401/403/409 boundaries, pagination, persistence).\n- Triage CI failures, isolate flaky timing bugs, and capture clean repro evidence.\n- Partner with backend/frontend engineers to keep CI regression suites fast and trustworthy.\n\n## Requirements\n- 1–2 years of QA automation experience using Playwright (or Cypress) and API testing tools.\n- Comfortable writing TypeScript/JavaScript tests, inspecting browser Network/Console logs, and querying SQL.\n- Strict quality mindset: never weaken assertions to hide real defects.\n\n## Benefits & Perks\n- Competitive USD salary ($1,000–$1,600/month) with remote flexibility and Đà Nẵng office access.\n- Equipment stipend, private healthcare, and ISTQB certification sponsorship.\n\n## Working Schedule & Location\n- Monday–Friday, 08:30–17:30 ICT.\n- Đà Nẵng (Remote).',
            'RECRUITMENT',
            '["Playwright", "TypeScript", "API Testing", "CI/CD Pipelines", "Test Strategy", "Bug Triage"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            1,
            'Stabilize Flaky Playwright Filter & Reload Flows',
            'Diagnose why an E2E job-search test passes locally yet fails intermittently in CI.',
            '<p>A Playwright test clicks a Location pill, immediately checks the first job title, reloads with <code>page.reload()</code>, and intermittently fails in CI due to hardcoded <code>waitForTimeout(500)</code> and brittle CSS nth-child selectors. Outline:</p><ul><li>How to refactor locators to accessible roles/labels and deterministic network/UI assertions</li><li>Exact E2E assertions needed to verify F5 reload persistence and responsive mobile drawer filters</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Ổn định kịch bản Playwright lọc dữ liệu & F5 reload',
                'workplaceContext', 'Tìm nguyên nhân bài test E2E chạy lúc đậu lúc rớt trên CI và chuẩn hóa locator + assertion.',
                'instructions', '<p>Một bài test Playwright click filter Địa điểm rồi gọi ngay <code>waitForTimeout(500)</code> và selector CSS nth-child khiến CI hay fail chập chờn. Hãy trình bày:</p><ul><li>Cách chuyển sang accessible locator (getByRole/getByLabel) và assertion chờ đồng bộ ổn định</li><li>Các bước kiểm chứng sau khi F5 reload và trên màn hình mobile 390px</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Playwright Stabilization Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('playwright', 'typescript', 'cicd-pipelines');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            2,
            'Design API Contract & Boundary Regression Suite',
            'Write a structured test matrix for a paginated IT Jobs search API (`location`, `hasExplore`, `maxMinutes`, `SALARY_DESC`).',
            '<p>Given <code>GET /api/v2/scenarios?paged=true</code> with filters <code>location</code>, <code>hasExplore</code>, <code>maxMinutes</code>, and <code>sort=SALARY_DESC</code>:</p><ul><li>List at least 6 high-value test cases covering happy paths, invalid bounds (<code>maxMinutes=0</code>, <code>1441</code>), tampered cursors, and mixed VND/USD + Negotiable sorting</li><li>Specify how you verify <code>totalCount</code> stays consistent across page 1 and page 2</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Thiết kế bộ test biên & hợp đồng API tìm việc',
                'workplaceContext', 'Lập ma trận kiểm thử cho API phân trang có lọc location, hasExplore, maxMinutes và sort SALARY_DESC.',
                'instructions', '<p>Với endpoint <code>GET /api/v2/scenarios?paged=true</code> hỗ trợ <code>location</code>, <code>hasExplore</code>, <code>maxMinutes</code> và <code>sort=SALARY_DESC</code>:</p><ul><li>Liệt kê ít nhất 6 test case trọng tâm (happy path, giá trị biên <code>maxMinutes=0</code> / <code>1441</code>, sai cursor, sắp xếp lương VND/USD/Thỏa thuận)</li><li>Nêu cách kiểm chứng <code>totalCount</code> nhất quán giữa trang 1 và trang 2</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'API Regression Matrix', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('api-testing', 'cicd-pipelines', 'unit-testing');

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v49:hanriver-qa-automation-engineer:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- 3.5 Job 4: finpulse-data-bi-analyst (RECRUITMENT, 60 min, 2 tasks)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'finpulse-data-bi-analyst') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '3 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_finpulse_id, 'finpulse-data-bi-analyst', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id,
            1,
            'DRAFT',
            'Data & BI Analyst (SQL / Fintech)',
            'Data & BI Analyst',
            'Data Analytics',
            'Write clean PostgreSQL analytical queries, track merchant retention cohorts, and build executive BI dashboards at FinPulse in TP. Hồ Chí Minh.',
            'Step into FinPulse Tech Vietnam analytics team by writing cohort retention SQL logic and defining clear, bias-free KPI metrics for fintech leadership.',
            '<ul><li>Write accurate SQL cohort queries without double-counting transactions</li><li>Define unambiguous fintech KPIs and executive dashboard layouts</li></ul>',
            'INTRODUCTORY',
            60,
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Chuyên viên Phân tích Dữ liệu & BI (SQL / Fintech)',
                    'targetRole', 'Chuyên viên Phân tích Dữ liệu & BI',
                    'careerTrack', 'Phân tích dữ liệu',
                    'summary', 'Viết truy vấn phân tích PostgreSQL, theo dõi tỷ lệ giữ chân merchant và xây dựng dashboard BI tại FinPulse (TP. Hồ Chí Minh).',
                    'introduction', 'Trải nghiệm công việc Data & BI Analyst trong lĩnh vực Fintech thông qua bài toán phân tích dữ liệu giao dịch bằng SQL và thiết kế KPI điều hành.',
                    'learningObjectives', '<ul><li>Viết truy vấn SQL phân tích cohort chính xác, không đếm trùng giao dịch</li><li>Định nghĩa chỉ số KPI minh bạch và bố cục dashboard cho ban điều hành</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nFinPulse Tech Vietnam tại TP. Hồ Chí Minh tuyển dụng Chuyên viên Phân tích Dữ liệu & BI (Fresher) để biến dữ liệu thanh toán thành chỉ số kinh doanh rõ ràng phục vụ sản phẩm và vận hành.\n\n## Trách nhiệm chính\n- Viết truy vấn PostgreSQL/SQL tổng hợp hành vi giao dịch, tỷ lệ chuyển đổi và cohort giữ chân người dùng.\n- Xây dựng và chuẩn hóa dashboard Power BI / Metabase phục vụ bộ phận sản phẩm và tài chính.\n- Kiểm tra chất lượng dữ liệu, phát hiện số liệu bất thường hoặc bị đếm trùng.\n- Trình bày phát hiện phân tích ngắn gọn, nêu rõ giới hạn dữ liệu.\n\n## Yêu cầu ứng viên\n- Tốt nghiệp ngành Hệ thống Thông tin, Khoa học Dữ liệu, Kinh tế lượng hoặc tương đương.\n- Thành thạo SQL (JOIN, CTE, Window Functions) và công cụ BI (Power BI / Tableau).\n- Biết Python (pandas) là điểm cộng lớn.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương 15 – 23 triệu VND/tháng, hỗ trợ ăn trưa và bảo hiểm đầy đủ.\n- Làm việc trực tiếp tại Quận 3, TP. Hồ Chí Minh với đội ngũ Data giàu kinh nghiệm.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 08:30 – 17:30.\n- Quận 3, TP. Hồ Chí Minh (Onsite).'
                )
            ),
            '{"purpose":"JobVibe synthetic Vietnam IT recruitment catalog","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V49"}'::jsonb,
            'Fresher',
            'ONSITE',
            'TP. Hồ Chí Minh',
            15000000,
            23000000,
            'VND',
            false,
            timestamptz '2027-03-01T16:59:59Z',
            E'## About the Role\nFinPulse Tech Vietnam is hiring a Fresher Data & BI Analyst (Onsite, TP. Hồ Chí Minh) to turn high-volume payment telemetry into clear product insights and reliable executive dashboards.\n\n## Key Responsibilities\n- Write clean PostgreSQL queries (CTEs, window functions) for funnel conversion and merchant cohort retention.\n- Build and maintain Power BI / Metabase dashboards for Product, Risk, and Finance teams.\n- Audit data anomalies, prevent metric double-counting, and document metric definitions.\n- Communicate data findings concisely alongside explicit caveats.\n\n## Requirements\n- Graduate in Information Systems, Data Science, Computer Science, or Quantitative Finance.\n- Strong SQL proficiency (GROUP BY, window functions, date bucketing) and BI visualization experience.\n- Familiarity with Python (pandas) and fintech domain metrics is a strong plus.\n\n## Benefits & Perks\n- Competitive Fresher salary (15M–23M VND/month) plus meal allowance and full healthcare.\n- Structured analytics mentorship in our District 3, TP. Hồ Chí Minh office.\n\n## Working Schedule & Location\n- Monday–Friday, 08:30–17:30.\n- District 3, TP. Hồ Chí Minh (Onsite).',
            'RECRUITMENT',
            '["SQL", "PostgreSQL", "Python", "Power BI", "Data Modeling", "Fintech Metrics"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            1,
            'Write Monthly Merchant Retention Cohort SQL',
            'Formulate a PostgreSQL query measuring active repeat merchants without counting failed or refunded retries.',
            '<p>Table <code>merchant_tx(tx_id, merchant_id, status, amount_vnd, created_at)</code> stores all payment attempts (<code>SUCCEEDED</code>, <code>FAILED</code>, <code>REFUNDED</code>). Outline:</p><ul><li>A clean PostgreSQL CTE query calculating monthly active merchants (at least 1 <code>SUCCEEDED</code> transaction) and 30-day repeat rate by onboarding month</li><li>Two data-quality edge cases you would verify before sharing the numbers with Finance</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Viết truy vấn SQL phân tích Cohort giữ chân Merchant',
                'workplaceContext', 'Viết câu truy vấn PostgreSQL đo tỷ lệ merchant quay lại theo tháng mà không tính nhầm giao dịch lỗi/hoàn tiền.',
                'instructions', '<p>Bảng <code>merchant_tx(tx_id, merchant_id, status, amount_vnd, created_at)</code> lưu toàn bộ giao dịch (<code>SUCCEEDED</code>, <code>FAILED</code>, <code>REFUNDED</code>). Hãy trình bày:</p><ul><li>Truy vấn PostgreSQL dùng CTE tính số merchant hoạt động theo tháng và tỷ lệ quay lại sau 30 ngày</li><li>2 lỗi dữ liệu tiềm ẩn cần kiểm tra trước khi gửi số liệu cho bộ phận Tài chính</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Cohort SQL & QA Notes', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('sql', 'postgresql', 'data-modeling');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id,
            2,
            'Design Weekly Fintech Operations KPI Dashboard',
            'Propose 4 core metrics, chart types, and alert thresholds for an executive payment health view.',
            '<p>Product leadership asks for a single weekly BI view to monitor payment reliability and growth. Specify:</p><ul><li>4 distinct KPIs (exact numerator/denominator formulas) and the best chart type for each</li><li>How you avoid misleading visuals (e.g., truncated Y-axes or blended VND/USD averages)</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Thiết kế Dashboard KPI vận hành Fintech hằng tuần',
                'workplaceContext', 'Đề xuất 4 chỉ số cốt lõi, loại biểu đồ và ngưỡng cảnh báo cho ban điều hành.',
                'instructions', '<p>Ban lãnh đạo cần một màn hình BI theo tuần để giám sát tăng trưởng và độ ổn định thanh toán. Hãy trình bày:</p><ul><li>4 KPI cốt lõi (công thức tử/mẫu rõ ràng) và loại biểu đồ phù hợp nhất</li><li>Cách tránh sai lệch trực quan (như cắt trục Y hoặc gộp trung bình VND/USD)</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'BI KPI Specification', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('power-bi', 'data-modeling', 'analytical-thinking');

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v49:finpulse-data-bi-analyst:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- 3.6 Job 5: vietcloud-senior-devops-engineer (CV_ONLY, Senior, Remote, $2,200-$3,400 USD)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'vietcloud-senior-devops-engineer') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '2 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_vietcloud_id, 'vietcloud-senior-devops-engineer', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id,
            1,
            'DRAFT',
            'Senior DevOps & Platform Engineer (Kubernetes / AWS)',
            'Senior DevOps Engineer',
            'Cloud & DevOps',
            'Lead multi-region Kubernetes reliability, Terraform IaC governance, and zero-downtime PostgreSQL HA operations (Remote from TP. Hồ Chí Minh).',
            'Direct CV application for Senior Platform Engineers designing resilient cloud infrastructure at VietCloud Systems.',
            '<ul><li>Lead Terraform IaC modules and multi-AZ Kubernetes cluster reliability</li><li>Maintain high-availability PostgreSQL and observability SLOs</li></ul>',
            'ADVANCED',
            60,
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Kỹ sư DevOps / Platform Cấp cao (Kubernetes / AWS)',
                    'targetRole', 'Kỹ sư DevOps Senior',
                    'careerTrack', 'Cloud & DevOps',
                    'summary', 'Chủ trì hạ tầng Kubernetes đa vùng, chuẩn hóa Terraform IaC và vận hành PostgreSQL HA không gián đoạn (Remote từ TP. Hồ Chí Minh).',
                    'introduction', 'Ứng tuyển trực tiếp bằng CV dành cho Kỹ sư Platform Senior dẫn dắt hạ tầng cloud tại VietCloud Systems.',
                    'learningObjectives', '<ul><li>Chuẩn hóa module Terraform IaC và độ sẵn sàng cụm Kubernetes đa vùng</li><li>Vận hành PostgreSQL HA và hệ thống giám sát SLO</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nVietCloud Systems tuyển dụng Kỹ sư DevOps / Platform Cấp cao (100% Remote tại Việt Nam) để kiến trúc và vận hành hạ tầng Kubernetes, AWS và cụm cơ sở dữ liệu PostgreSQL quy mô lớn.\n\n## Trách nhiệm chính\n- Thiết kế và quản trị các cụm EKS/Kubernetes multi-AZ với chính sách bảo mật zero-trust.\n- Chuẩn hóa Terraform Infrastructure-as-Code và quy trình GitOps tự động.\n- Vận hành PostgreSQL High Availability, kiểm thử sao lưu/khôi phục định kỳ và tối ưu chi phí cloud.\n- Dẫn dắt xử lý sự cố mức độ cao (SEV-1/SEV-2) và viết postmortem không đổ lỗi.\n\n## Yêu cầu ứng viên\n- Tối thiểu 4 năm kinh nghiệm DevOps/SRE với AWS, Kubernetes, Terraform và Linux.\n- Kinh nghiệm thực chiến vận hành PostgreSQL, Prometheus/Grafana và OpenTelemetry.\n- Khả năng cố vấn kỹ sư trẻ và giao tiếp kỹ thuật rõ ràng.\n\n## Quyền lợi & Đãi ngộ\n- Thu nhập $2,200 – $3,400 USD/tháng, làm việc từ xa hoàn toàn tại Việt Nam.\n- Gói bảo hiểm sức khỏe cho gia đình và ngân sách hội thảo/chứng chỉ hằng năm.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6 (linh hoạt giờ làm việc).\n- Remote (Việt Nam, hub TP. Hồ Chí Minh).'
                )
            ),
            '{"purpose":"JobVibe synthetic Vietnam IT recruitment catalog","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V49"}'::jsonb,
            'Senior',
            'REMOTE',
            'TP. Hồ Chí Minh',
            2200,
            3400,
            'USD',
            false,
            timestamptz '2027-04-15T16:59:59Z',
            E'## About the Role\nVietCloud Systems is seeking a Senior DevOps & Platform Engineer (100% Remote across Vietnam) to architect multi-AZ Kubernetes clusters, standardize Terraform IaC, and safeguard PostgreSQL high availability.\n\n## Key Responsibilities\n- Architect and operate production AWS EKS / Kubernetes workloads with strict network & IAM isolation.\n- Maintain modular Terraform IaC libraries and automated GitOps deployment guardrails.\n- Own PostgreSQL HA clusters, point-in-time recovery drills, and FinOps cost efficiency.\n- Lead incident response, observability SLOs (Prometheus/Grafana), and blameless postmortems.\n\n## Requirements\n- 4+ years of production DevOps / SRE experience with AWS, Kubernetes, Terraform, and Linux.\n- Deep operational familiarity with PostgreSQL replication, container security, and CI/CD pipelines.\n- Strong architectural judgment and mentorship mindset.\n\n## Benefits & Perks\n- Salary $2,200–$3,400 USD/month with full remote flexibility across Vietnam.\n- Family healthcare coverage and annual learning & certification budget.\n\n## Working Schedule & Location\n- Monday–Friday, flexible schedule.\n- Remote (TP. Hồ Chí Minh hub).',
            'CV_ONLY',
            '["Kubernetes", "Terraform", "AWS", "PostgreSQL HA", "Prometheus & Grafana", "Security Hardening"]'::jsonb
        ) RETURNING id INTO v_version_id;

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v49:vietcloud-senior-devops-engineer:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- 3.7 Job 6: finpulse-product-manager-fintech (CV_ONLY, Mid-level, Hybrid Hà Nội, Negotiable)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'finpulse-product-manager-fintech') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '1 minute';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_finpulse_id, 'finpulse-product-manager-fintech', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id,
            1,
            'DRAFT',
            'Fintech Product Manager (Digital Payments)',
            'Product Manager',
            'Product Management',
            'Own payment onboarding and merchant checkout product roadmap, collaborating closely with engineering, compliance, and risk teams in Hà Nội.',
            'Direct CV application for Mid-level Product Managers driving regulated digital payment journeys at FinPulse Tech Vietnam.',
            '<ul><li>Define payment product roadmaps grounded in user telemetry and compliance rules</li><li>Write crisp PRDs and align cross-functional engineering squads</li></ul>',
            'INTERMEDIATE',
            60,
            jsonb_build_object(
                'vi',
                jsonb_build_object(
                    'title', 'Quản lý Sản phẩm Fintech (Thanh toán số)',
                    'targetRole', 'Quản lý Sản phẩm (PM)',
                    'careerTrack', 'Quản trị sản phẩm',
                    'summary', 'Chủ trì lộ trình sản phẩm thanh toán số và luồng onboarding merchant, phối hợp chặt chẽ cùng đội kỹ thuật & pháp chế tại Hà Nội.',
                    'introduction', 'Ứng tuyển trực tiếp bằng CV dành cho Product Manager phụ trách các sản phẩm thanh toán số tại FinPulse Tech Vietnam.',
                    'learningObjectives', '<ul><li>Xây dựng lộ trình sản phẩm dựa trên dữ liệu người dùng và quy định tuân thủ</li><li>Soạn PRD sắc nét và điều phối các nhóm kỹ thuật đa chức năng</li></ul>',
                    'location', 'Hà Nội',
                    'jobDescription', E'## Tổng quan vị trí\nFinPulse Tech Vietnam tuyển dụng Quản lý Sản phẩm Fintech (Mid-level) tại Hà Nội để dẫn dắt trải nghiệm thanh toán số và công cụ quản trị cho hàng trăm nghìn đối tác kinh doanh.\n\n## Trách nhiệm chính\n- Xây dựng chiến lược và roadmap quý cho luồng thanh toán và đối soát merchant.\n- Phỏng vấn khách hàng, phân tích dữ liệu phễu và chuyển hóa thành tài liệu PRD rõ ràng.\n- Phối hợp sát sao với Engineering, Design, Risk và Legal để phát hành an toàn.\n- Theo dõi các chỉ số sau phát hành và tinh chỉnh trải nghiệm liên tục.\n\n## Yêu cầu ứng viên\n- Từ 2–4 năm kinh nghiệm Product Management trong lĩnh vực Fintech, E-commerce hoặc SaaS.\n- Tư duy sản phẩm lấy người dùng làm trung tâm, đọc hiểu tốt luồng API và dữ liệu SQL.\n- Kỹ năng giao tiếp, thương lượng và ra quyết định dựa trên bằng chứng.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương thỏa thuận cạnh tranh kèm thưởng hiệu suất sản phẩm và ESOP.\n- Mô hình Hybrid tại văn phòng Hoàn Kiếm, Hà Nội.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, 09:00 – 18:00.\n- Quận Hoàn Kiếm, Hà Nội (Hybrid).'
                )
            ),
            '{"purpose":"JobVibe synthetic Vietnam IT recruitment catalog","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V49"}'::jsonb,
            'Mid-level',
            'HYBRID',
            'Hà Nội',
            NULL,
            NULL,
            'VND',
            true,
            timestamptz '2027-04-28T16:59:59Z',
            E'## About the Role\nFinPulse Tech Vietnam is hiring a Mid-level Fintech Product Manager in Hà Nội to shape our digital payment checkout and merchant settlement products.\n\n## Key Responsibilities\n- Own the quarterly product roadmap for merchant onboarding, QR/wallet checkout, and settlement reporting.\n- Conduct merchant discovery interviews, analyze funnel drop-offs, and author clear PRDs.\n- Partner daily with Engineering, UX Design, Risk, and Compliance squads to ship safely.\n- Track post-launch adoption, conversion lift, and operational support volume.\n\n## Requirements\n- 2–4 years of Product Management experience in Fintech, E-commerce, or B2B SaaS.\n- Analytical fluency with funnel telemetry, API integration constraints, and prioritization trade-offs.\n- Clear stakeholder communication in Vietnamese and English.\n\n## Benefits & Perks\n- Competitive negotiable compensation package plus performance bonus and ESOP eligibility.\n- Hybrid schedule in Hoan Kiem District, Hà Nội.\n\n## Working Schedule & Location\n- Monday–Friday, 09:00–18:00.\n- Hoan Kiem District, Hà Nội (Hybrid).',
            'CV_ONLY',
            '["Product Strategy", "Fintech Compliance", "PRD & User Stories", "Data-Driven Discovery", "Stakeholder Alignment"]'::jsonb
        ) RETURNING id INTO v_version_id;

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v49:finpulse-product-manager-fintech:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- 3.8 Sync identity sequences to safe watermarks
    PERFORM pg_catalog.setval('public.enterprise_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.enterprise), 1), true);
    PERFORM pg_catalog.setval('public.scenario_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.scenario), 1), true);
    PERFORM pg_catalog.setval('public.scenario_version_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.scenario_version), 1), true);
    PERFORM pg_catalog.setval('public.simulation_task_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.simulation_task), 1), true);
    PERFORM pg_catalog.setval('public.task_deliverable_definition_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.task_deliverable_definition), 1), true);
    PERFORM pg_catalog.setval('public.career_skill_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.career_skill), 1), true);
END $$;
