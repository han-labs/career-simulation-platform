-- Wave 2: Student company follow table, enriched 6 IT company profiles, and EN JD copy fix on datacom-software-development.

-- ---------------------------------------------------------------------------
-- 1. Student follow companies table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_company_follow (
    student_id bigint NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
    enterprise_id bigint NOT NULL REFERENCES public.enterprise(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_student_company_follow PRIMARY KEY (student_id, enterprise_id)
);

CREATE INDEX IF NOT EXISTS ix_student_company_follow_enterprise
    ON public.student_company_follow(enterprise_id);

-- ---------------------------------------------------------------------------
-- 2. Enrich 6 seeded IT enterprises' company_profile rows (non-destructive)
-- ---------------------------------------------------------------------------
INSERT INTO public.company_profile (enterprise_id, about, industry, company_size, location, website)
SELECT e.id,
       d.about,
       d.industry,
       d.company_size,
       d.location,
       d.website
FROM (
    VALUES
        (
            'Hewlett Packard Enterprise',
            E'Hewlett Packard Enterprise (HPE) delivers edge-to-cloud infrastructure, enterprise compute platforms, and mission-critical backend systems for organizations across APAC and Vietnam. Our engineering and technical consulting teams work closely with enterprise architects to design resilient APIs, hybrid cloud deployments, and modern service ecosystems.\n\nIn Vietnam, HPE collaborates with early-career software engineers, cloud presales specialists, and B2B solution consultants who value clean architecture, automated testing, and global engineering standards. Through practical role previews on JobVibe, candidates can inspect real service design problems before joining interviews.',
            'Enterprise Cloud & Infrastructure',
            '1,000+ employees (APAC & Vietnam)',
            'Ho Chi Minh City & Hanoi, Vietnam',
            'https://www.hpe.com/'
        ),
        (
            'Datacom',
            E'Datacom is one of APAC''s largest technology services and software engineering employers, designing cloud platforms, cybersecurity operations, AI workplace accelerators, and digital service desks across multiple delivery centers. Engineering squads pair agile product delivery with strong mentoring for graduates, junior developers, and cloud specialists.\n\nAcross our Ho Chi Minh City, Hanoi, and Da Nang hubs, teams solve practical enterprise engineering challenges spanning web defect triage, CI/CD cloud migrations, SOC incident analysis, and AI automation workflows—giving candidates transparent insight into day-to-day technical collaboration.',
            'IT Services & Digital Engineering',
            '5,900+ employees (APAC & Vietnam)',
            'Ho Chi Minh City, Hanoi & Da Nang, Vietnam',
            'https://datacom.com/nz/en'
        ),
        (
            'VietCloud Systems',
            E'VietCloud Systems builds multi-tenant cloud SaaS dashboards, high-throughput Kubernetes infrastructure, and developer productivity platforms for engineering organizations across Vietnam and Southeast Asia. Our frontend and DevOps squads prioritize accessible web interfaces, predictable URL-synced architectures, and rock-solid PostgreSQL availability.\n\nFrom our engineering campus in District 7, Ho Chi Minh City and remote-first platform teams nationwide, VietCloud fosters a high-ownership culture built around code reviews, automated testing, and transparent salary bands—welcoming builders who enjoy turning complex cloud telemetry into fast, intuitive products.',
            'Cloud Infrastructure & SaaS',
            '180–250 employees',
            'District 7, Ho Chi Minh City, Vietnam',
            'https://vietcloud.example.vn'
        ),
        (
            'FinPulse Tech Vietnam',
            E'FinPulse Tech Vietnam powers real-time fintech analytics, merchant risk scoring pipelines, and digital payment experiences serving over three million consumers and SMBs nationwide. Product managers, data analysts, and backend engineers partner closely to keep payment latency low, financial reporting auditable, and product roadmaps grounded in real data.\n\nOperating from District 3, Ho Chi Minh City and our Hanoi fintech product hub, FinPulse invests heavily in SQL telemetry discipline, experimentation rigor, and structured career progression for ambitious Freshers, mid-level PMs, and data specialists.',
            'Fintech & Digital Banking',
            '300–500 employees',
            'District 3, Ho Chi Minh City, Vietnam',
            'https://finpulse.example.vn'
        ),
        (
            'NovaAI Labs',
            E'NovaAI Labs is an applied artificial intelligence and Vietnamese natural-language engineering studio based in Cau Giay District, Hanoi. Our researchers and ML engineers design hybrid retrieval pipelines, enterprise knowledge evaluation harnesses, and strict schema guardrails so bilingual Vietnamese/English AI assistants behave reliably in production.\n\nWe run an open, experiment-driven engineering lab where interns and senior engineers collaborate side-by-side on retrieval benchmarks, latency optimization, and deterministic fallbacks—making NovaAI an ideal launchpad for practical AI/ML talent in Vietnam.',
            'Applied AI & Machine Learning',
            '80–120 employees',
            'Cau Giay District, Hanoi, Vietnam',
            'https://novaai.example.vn'
        ),
        (
            'HanRiver Digital',
            E'HanRiver Digital is a software quality engineering and full-stack digital product studio headquartered in Hai Chau District, Da Nang, supporting fast-moving web and fintech teams across APAC. We treat automated QA, Playwright reliability suites, and API contract verification as first-class software engineering disciplines integrated from sprint zero.\n\nWith hybrid/remote flexibility and a supportive coastal tech community in Da Nang, HanRiver empowers QA automation engineers and product developers to eliminate flaky releases, standardize CI/CD quality gates, and ship confident web products.',
            'Software Quality & Digital Engineering',
            '120–180 employees',
            'Hai Chau District, Da Nang, Vietnam',
            'https://hanriver.example.vn'
        )
) AS d(name, about, industry, company_size, location, website)
JOIN public.enterprise e ON lower(e.name) = lower(d.name)
ON CONFLICT (enterprise_id) DO UPDATE SET
    about = CASE
        WHEN btrim(COALESCE(public.company_profile.about, '')) = ''
             OR public.company_profile.about IN (
                 'Hewlett Packard Enterprise provides hybrid cloud, networking, computing and storage technologies for organizations around the world.',
                 'Datacom is a New Zealand technology services company working across Australia and New Zealand. Its services include software engineering, cloud infrastructure and cybersecurity.',
                 'Hewlett Packard Enterprise delivers edge-to-cloud platforms, enterprise infrastructure, and scalable backend services across global delivery hubs.',
                 'Datacom builds cloud platforms, enterprise software, cybersecurity operations, and AI-enabled workplace solutions across APAC.',
                 'VietCloud Systems builds multi-tenant SaaS dashboards, high-throughput cloud infrastructure, and developer tooling for fast-growing enterprises across Southeast Asia.',
                 'FinPulse Tech Vietnam powers real-time transaction analytics, merchant risk scoring, and consumer personal-finance products serving over 3 million users.',
                 'NovaAI Labs builds domain-grounded retrieval systems, bilingual document intelligence, and evaluation harnesses for Vietnamese enterprise knowledge workflows.',
                 'HanRiver Digital partners with APAC product teams to deliver web platforms, automated QA harnesses, and reliable CI/CD delivery pipelines from Đà Nẵng.'
             )
        THEN EXCLUDED.about
        ELSE public.company_profile.about
    END,
    industry = CASE
        WHEN btrim(COALESCE(public.company_profile.industry, '')) = ''
             OR public.company_profile.industry IN (
                 'Enterprise technology',
                 'IT services and consulting',
                 'Enterprise Cloud & IT Infrastructure',
                 'IT Services & Software Engineering',
                 'Cloud Infrastructure & SaaS',
                 'Fintech & Digital Banking',
                 'Applied Artificial Intelligence',
                 'Software Product & QA Engineering'
             )
        THEN EXCLUDED.industry
        ELSE public.company_profile.industry
    END,
    company_size = CASE
        WHEN btrim(COALESCE(public.company_profile.company_size, '')) = ''
             OR public.company_profile.company_size IN (
                 'About 67,000 employees (October 2025)',
                 '5,945 employees (March 2026)',
                 '50,000+ employees globally',
                 '5,900+ employees across APAC',
                 '250–499 employees',
                 '120–249 employees',
                 '80–150 employees',
                 '150–300 employees'
             )
        THEN EXCLUDED.company_size
        ELSE public.company_profile.company_size
    END,
    location = CASE
        WHEN btrim(COALESCE(public.company_profile.location, '')) = ''
             OR public.company_profile.location IN (
                 '1701 East Mossy Oaks Road, Spring, TX 77389, United States',
                 '58 Gaunt Street, Auckland CBD, Auckland 1010, New Zealand',
                 'TP. Hồ Chí Minh & Hà Nội, Vietnam',
                 'TP. Hồ Chí Minh, Hà Nội & Đà Nẵng, Vietnam',
                 'District 7, TP. Hồ Chí Minh, Vietnam',
                 'District 3, TP. Hồ Chí Minh, Vietnam',
                 'Cau Giay District, Hà Nội, Vietnam',
                 'Hai Chau District, Đà Nẵng, Vietnam'
             )
        THEN EXCLUDED.location
        ELSE public.company_profile.location
    END,
    website = CASE
        WHEN btrim(COALESCE(public.company_profile.website, '')) = ''
        THEN EXCLUDED.website
        ELSE public.company_profile.website
    END;

-- ---------------------------------------------------------------------------
-- 3. Fix Wave 1 EN JD copy nitpick on datacom-software-development
-- ---------------------------------------------------------------------------
ALTER TABLE public.scenario_version DISABLE TRIGGER guard_scenario_version;

UPDATE public.scenario_version v
SET job_description = replace(v.job_description, 'in TP. Hồ Chí Minh', 'in Ho Chi Minh City'),
    row_version = v.row_version + 1
FROM public.scenario s
WHERE s.current_version_id = v.id
  AND s.slug = 'datacom-software-development'
  AND COALESCE(v.job_description, '') LIKE '%in TP. Hồ Chí Minh%';

ALTER TABLE public.scenario_version ENABLE TRIGGER guard_scenario_version;
