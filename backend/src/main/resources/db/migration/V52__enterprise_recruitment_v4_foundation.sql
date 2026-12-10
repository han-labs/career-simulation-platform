-- Wave 4: Enterprise Evaluation Depth, Email Config & Templates, In-App Notifications, Re-apply, Delete Empty Job, Demo Company Data.

-- ---------------------------------------------------------------------------
-- 1. Candidate Profile phone + Student enrollment reapply & snapshot columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.candidate_profile
    ADD COLUMN IF NOT EXISTS phone varchar(40) NOT NULL DEFAULT '';

ALTER TABLE public.simulation_enrollment
    DROP CONSTRAINT IF EXISTS uq_simulation_enrollment_student_version;

DROP INDEX IF EXISTS public.uq_simulation_enrollment_student_version;

CREATE UNIQUE INDEX IF NOT EXISTS uq_simulation_enrollment_active_student_version
    ON public.simulation_enrollment (student_id, scenario_version_id)
    WHERE status <> 'COMPLETED';

ALTER TABLE public.simulation_enrollment
    ADD COLUMN IF NOT EXISTS attempt_number integer NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
    ADD COLUMN IF NOT EXISTS resubmitted_after_review boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS applicant_name varchar(160),
    ADD COLUMN IF NOT EXISTS applicant_email varchar(255),
    ADD COLUMN IF NOT EXISTS applicant_phone varchar(40),
    ADD COLUMN IF NOT EXISTS applicant_note text;

-- ---------------------------------------------------------------------------
-- 2. Expand application_review_event.stage CHECK constraint
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    v_conname text;
BEGIN
    FOR v_conname IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_class rel ON rel.oid = c.conrelid
        JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
        WHERE nsp.nspname = 'public'
          AND rel.relname = 'application_review_event'
          AND c.contype = 'c'
          AND pg_get_constraintdef(c.oid) ILIKE '%stage%'
    LOOP
        EXECUTE format('ALTER TABLE public.application_review_event DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;
END $$;

ALTER TABLE public.application_review_event
    ADD CONSTRAINT application_review_event_stage_check
    CHECK (stage IN ('REVIEWING', 'REVIEWED', 'INVITED', 'NOT_SUITABLE'));

-- ---------------------------------------------------------------------------
-- 3. Extend application_ai_evaluation for 3-pillar evaluation & email delivery
-- ---------------------------------------------------------------------------
ALTER TABLE public.application_ai_evaluation
    ADD COLUMN IF NOT EXISTS fit_signal varchar(24),
    ADD COLUMN IF NOT EXISTS fit_summary text,
    ADD COLUMN IF NOT EXISTS work_takeaway text,
    ADD COLUMN IF NOT EXISTS quiz_takeaway text,
    ADD COLUMN IF NOT EXISTS quiz_summary_json jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS email_delivery_status varchar(24),
    ADD COLUMN IF NOT EXISTS email_delivery_error text;

ALTER TABLE public.application_ai_evaluation
    DROP CONSTRAINT IF EXISTS ck_application_ai_eval_fit_signal,
    DROP CONSTRAINT IF EXISTS ck_application_ai_eval_email_status;

ALTER TABLE public.application_ai_evaluation
    ADD CONSTRAINT ck_application_ai_eval_fit_signal
        CHECK (fit_signal IS NULL OR fit_signal IN ('HIGH_FIT', 'MODERATE_FIT', 'NEEDS_REVIEW')),
    ADD CONSTRAINT ck_application_ai_eval_email_status
        CHECK (email_delivery_status IS NULL OR email_delivery_status IN ('SENT', 'IN_APP_ONLY', 'FAILED'));

-- ---------------------------------------------------------------------------
-- 4. Safe trigger guards for transactional deletion of 0-enrollment jobs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.core_version_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_TABLE_NAME = 'scenario_version'
       AND TG_OP = 'DELETE'
       AND current_setting('careersim.allow_empty_delete', true) = 'on'
       AND NOT EXISTS (SELECT 1 FROM public.simulation_enrollment WHERE scenario_version_id = OLD.id) THEN
        RETURN OLD;
    END IF;
    IF OLD.status = 'PUBLISHED' THEN
        RAISE EXCEPTION 'PUBLISHED_CONTENT_IMMUTABLE: %', TG_TABLE_NAME USING ERRCODE = '23514';
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

CREATE OR REPLACE FUNCTION public.core_guard_scenario_content() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    o jsonb;
    n jsonb;
    p bigint;
    s text;
    versions bigint[];
BEGIN
    o = CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
    n = CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) ELSE '{}'::jsonb END;
    IF TG_TABLE_NAME = 'simulation_task' THEN
        versions = ARRAY[(o->>'scenario_version_id')::bigint, (n->>'scenario_version_id')::bigint];
    ELSE
        SELECT array_agg(DISTINCT scenario_version_id ORDER BY scenario_version_id) INTO versions
        FROM public.simulation_task
        WHERE id IN ((o->>'task_id')::bigint, (n->>'task_id')::bigint);
    END IF;
    FOR p IN SELECT DISTINCT x FROM unnest(versions) x WHERE x IS NOT NULL ORDER BY x LOOP
        IF TG_OP = 'DELETE'
           AND current_setting('careersim.allow_empty_delete', true) = 'on'
           AND NOT EXISTS (SELECT 1 FROM public.simulation_enrollment WHERE scenario_version_id = p) THEN
            CONTINUE;
        END IF;
        SELECT status INTO s FROM public.scenario_version WHERE id = p FOR UPDATE;
        IF s = 'PUBLISHED' THEN
            RAISE EXCEPTION 'PUBLISHED_SCENARIO_CONTENT_IMMUTABLE' USING ERRCODE = '23514';
        END IF;
    END LOOP;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

CREATE OR REPLACE FUNCTION public.guard_learning_content() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    vid bigint;
    st text;
    tid bigint;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF TG_TABLE_NAME = 'scenario_learning_policy' THEN
            IF NEW.scenario_version_id <> OLD.scenario_version_id THEN
                RAISE EXCEPTION 'LEARNING_PARENT_IMMUTABLE';
            END IF;
        ELSE
            IF NEW.task_id <> OLD.task_id THEN
                RAISE EXCEPTION 'LEARNING_PARENT_IMMUTABLE';
            END IF;
        END IF;
    END IF;
    IF TG_TABLE_NAME = 'scenario_learning_policy' THEN
        vid := CASE WHEN TG_OP = 'DELETE' THEN OLD.scenario_version_id ELSE NEW.scenario_version_id END;
    ELSE
        tid := CASE WHEN TG_OP = 'DELETE' THEN OLD.task_id ELSE NEW.task_id END;
        SELECT scenario_version_id INTO vid FROM public.simulation_task WHERE id = tid;
    END IF;
    IF TG_OP = 'DELETE'
       AND current_setting('careersim.allow_empty_delete', true) = 'on'
       AND NOT EXISTS (SELECT 1 FROM public.simulation_enrollment WHERE scenario_version_id = vid) THEN
        RETURN OLD;
    END IF;
    SELECT status INTO st FROM public.scenario_version WHERE id = vid FOR UPDATE;
    IF st IS DISTINCT FROM 'DRAFT' THEN
        RAISE EXCEPTION 'LEARNING_CONTENT_IMMUTABLE';
    END IF;
    IF TG_OP <> 'DELETE' AND TG_TABLE_NAME <> 'scenario_learning_policy'
       AND NOT EXISTS (SELECT 1 FROM public.scenario_learning_policy WHERE scenario_version_id = vid) THEN
        RAISE EXCEPTION 'LEARNING_POLICY_REQUIRED';
    END IF;
    IF TG_OP <> 'DELETE' AND TG_TABLE_NAME = 'task_rubric'
       AND NOT EXISTS (SELECT 1 FROM public.task_learning_policy WHERE task_id = tid AND task_type = 'QUIZ') THEN
        RAISE EXCEPTION 'QUIZ_RUBRIC_ONLY';
    END IF;
    IF TG_TABLE_NAME = 'task_learning_policy' AND TG_OP <> 'DELETE' THEN
        IF NEW.task_type <> 'QUIZ' AND EXISTS (SELECT 1 FROM public.task_rubric WHERE task_id = tid) THEN
            RAISE EXCEPTION 'QUIZ_RUBRIC_ONLY';
        END IF;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Enterprise Email Configuration & Templates + Candidate Notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enterprise_email_config (
    enterprise_id bigint PRIMARY KEY REFERENCES public.enterprise(id) ON DELETE CASCADE,
    provider varchar(20) NOT NULL DEFAULT 'DISABLED'
        CHECK (provider IN ('DISABLED', 'SMTP', 'RESEND')),
    from_name varchar(160) NOT NULL DEFAULT '',
    from_email varchar(255) NOT NULL DEFAULT '',
    reply_to varchar(255) NOT NULL DEFAULT '',
    smtp_host varchar(255),
    smtp_port integer NOT NULL DEFAULT 587 CHECK (smtp_port > 0 AND smtp_port <= 65535),
    smtp_username varchar(255),
    smtp_password_enc text,
    smtp_tls boolean NOT NULL DEFAULT true,
    resend_api_key_enc text,
    updated_by bigint REFERENCES public.app_users(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.enterprise_email_template (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    enterprise_id bigint NOT NULL REFERENCES public.enterprise(id) ON DELETE CASCADE,
    template_type varchar(32) NOT NULL CHECK (template_type IN ('INVITE', 'REJECT')),
    name varchar(160) NOT NULL,
    subject_template varchar(300) NOT NULL,
    body_template text NOT NULL,
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_enterprise_email_template_enterprise_type
    ON public.enterprise_email_template (enterprise_id, template_type, is_default DESC, id ASC);

CREATE TABLE IF NOT EXISTS public.candidate_notification (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    student_id bigint NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
    enterprise_id bigint REFERENCES public.enterprise(id) ON DELETE SET NULL,
    enrollment_id bigint REFERENCES public.simulation_enrollment(id) ON DELETE CASCADE,
    kind varchar(40) NOT NULL CHECK (kind IN ('APPLICATION_INVITE', 'APPLICATION_REJECT', 'APPLICATION_REVIEW')),
    title varchar(220) NOT NULL,
    body text NOT NULL,
    company_name varchar(200) NOT NULL DEFAULT '',
    job_title varchar(220) NOT NULL DEFAULT '',
    email_delivery_status varchar(24) NOT NULL DEFAULT 'IN_APP_ONLY'
        CHECK (email_delivery_status IN ('SENT', 'IN_APP_ONLY', 'FAILED')),
    read_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ix_candidate_notification_student_created
    ON public.candidate_notification (student_id, created_at DESC, id DESC);

-- ---------------------------------------------------------------------------
-- 6. Seed Career Skills + Demo Student phone + Approved Demo Company & 3 Jobs
-- ---------------------------------------------------------------------------
INSERT INTO public.career_skill (code, name, status)
VALUES
    ('java', 'Java', 'ACTIVE'),
    ('spring-boot', 'Spring Boot', 'ACTIVE'),
    ('postgresql', 'PostgreSQL', 'ACTIVE'),
    ('rest-api-development', 'REST API', 'ACTIVE'),
    ('git', 'Git', 'ACTIVE'),
    ('python', 'Python', 'ACTIVE'),
    ('llm-prompting', 'LLM & Prompting', 'ACTIVE'),
    ('rag-embeddings', 'RAG', 'ACTIVE'),
    ('fastapi', 'FastAPI', 'ACTIVE'),
    ('ai-evaluation', 'Evaluation', 'ACTIVE'),
    ('agentic-systems', 'Agentic Systems', 'ACTIVE'),
    ('rag-vector-db', 'RAG & Vector DB', 'ACTIVE'),
    ('mlops', 'MLOps', 'ACTIVE'),
    ('system-design', 'System Design', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;

UPDATE public.candidate_profile cp
SET phone = '0908 123 456',
    revision = cp.revision + 1
FROM public.app_users u
WHERE cp.student_id = u.id
  AND lower(btrim(u.email)) IN ('student@jobvibe.test', 'student01@gmail.com')
  AND u.role = 'STUDENT'
  AND btrim(COALESCE(cp.phone, '')) = '';

DO $$
DECLARE
    v_demo_ent_id bigint;
    v_scenario_id bigint;
    v_version_id bigint;
    v_task_id bigint;
    v_published_at timestamptz;
BEGIN
    SELECT id INTO v_demo_ent_id
    FROM public.enterprise
    WHERE lower(btrim(name)) = lower('JobVibe Demo Company')
    ORDER BY id LIMIT 1;

    IF v_demo_ent_id IS NULL THEN
        RETURN;
    END IF;

    UPDATE public.enterprise
    SET verification_status = 'VERIFIED',
        publishing_status = 'ENABLED'
    WHERE id = v_demo_ent_id;

    UPDATE public.enterprise_representative m
    SET membership_status = 'ACTIVE',
        publishing_permission = true
    FROM public.app_users u
    WHERE m.user_id = u.id
      AND m.enterprise_id = v_demo_ent_id
      AND lower(btrim(u.email)) = 'hr@jobvibe.test';

    -- Default EN Invite + Reject email templates when none exist
    IF NOT EXISTS (SELECT 1 FROM public.enterprise_email_template WHERE enterprise_id = v_demo_ent_id) THEN
        INSERT INTO public.enterprise_email_template (enterprise_id, template_type, name, subject_template, body_template, is_default)
        VALUES
            (
                v_demo_ent_id,
                'INVITE',
                'Standard Interview Invitation',
                'Interview Invitation: {{jobTitle}} at {{companyName}}',
                E'Hi {{candidateName}},\n\nThank you for submitting your application and Job Explore work sample for the {{jobTitle}} role at {{companyName}}.\n\nOur engineering and HR team reviewed your submission and would love to invite you to the next interview round.\n\nHR Feedback:\n{{feedback}}\n\nPlease reply with your preferred interview slots this week.\n\nBest regards,\n{{companyName}} Talent Team',
                true
            ),
            (
                v_demo_ent_id,
                'REJECT',
                'Thoughtful Application Update',
                'Update on your {{jobTitle}} application at {{companyName}}',
                E'Hi {{candidateName}},\n\nThank you very much for taking the time to apply and complete the Job Explore tasks for {{jobTitle}} at {{companyName}}.\n\nAfter careful review, we will not be moving forward with your candidacy for this opening right now.\n\nConstructive Feedback:\n{{feedback}}\n\nWe genuinely appreciate your effort and encourage you to explore future openings at {{companyName}}.\n\nWarm regards,\n{{companyName}} Talent Team',
                true
            );
    END IF;

    -- Job 1: Backend Developer Intern
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'jobvibe-demo-backend-developer-intern') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '3 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_demo_ent_id, 'jobvibe-demo-backend-developer-intern', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id, 1, 'DRAFT',
            'Backend Developer Intern',
            'Backend Developer Intern',
            'Backend Engineering',
            'Build clean Java & Spring Boot REST APIs, model PostgreSQL schemas, and investigate realistic query bottlenecks with JobVibe Demo Company in TP. Hồ Chí Minh.',
            'Step into our backend engineering squad by designing an order-processing REST API, resolving a PostgreSQL N+1 query bottleneck, and answering 3 quick backend fundamentals questions.',
            '<ul><li>Design clean REST endpoints and Flyway-friendly relational schemas</li><li>Diagnose N+1 query overhead and safe transaction boundaries</li></ul>',
            'INTRODUCTORY', 90,
            jsonb_build_object(
                'vi', jsonb_build_object(
                    'title', 'Thực tập sinh Lập trình Backend',
                    'targetRole', 'Thực tập sinh Backend Developer',
                    'careerTrack', 'Kỹ thuật Backend',
                    'summary', 'Xây dựng REST API với Java & Spring Boot, thiết kế schema PostgreSQL và tối ưu truy vấn N+1 cùng đội ngũ JobVibe Demo Company tại TP. Hồ Chí Minh.',
                    'introduction', 'Trải nghiệm công việc thực tập sinh Backend tại JobVibe Demo Company qua bài toán thiết kế API đặt hàng, tối ưu hiệu năng truy vấn SQL và 3 câu hỏi nền tảng.',
                    'learningObjectives', '<ul><li>Thiết kế REST API sạch và lược đồ PostgreSQL chuẩn chuẩn hóa</li><li>Phân tích nút cổ chai truy vấn N+1 và ranh giới transaction an toàn</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nJobVibe Demo Company tuyển dụng Thực tập sinh Lập trình Backend (Java / Spring Boot / PostgreSQL) làm việc Hybrid tại TP. Hồ Chí Minh.\n\n## Trách nhiệm chính\n- Phát triển và kiểm thử các RESTful API bằng Java 17, Spring Boot và JDBC/PostgreSQL.\n- Tham gia thiết kế bảng dữ liệu, đánh index và viết migration an toàn.\n- Phối hợp với mentor rà soát code, sửa lỗi truy vấn chậm và viết test tích hợp.\n\n## Yêu cầu ứng viên\n- Sinh viên năm 3/năm 4 ngành CNTT, Kỹ thuật Phần mềm hoặc tương đương.\n- Có kiến thức nền về Java, Spring Boot, SQL/PostgreSQL, REST API và Git.\n\n## Quyền lợi & Đãi ngộ\n- Trợ cấp thực tập 8 – 12 triệu VND/tháng, mentor 1-1 hàng tuần và lộ trình lên Junior.\n- Làm việc Hybrid linh hoạt 4 ngày/tuần tại Thủ Đức, TP. Hồ Chí Minh.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6 (linh hoạt tối thiểu 4 ngày/tuần).\n- Khu Công nghệ cao / Thủ Đức, TP. Hồ Chí Minh (Hybrid).'
                )
            ),
            '{"purpose":"JobVibe Demo Company Wave 4 IT recruitment showcase","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V52"}'::jsonb,
            'Intern', 'HYBRID', 'TP. Hồ Chí Minh',
            8000000, 12000000, 'VND', false,
            timestamptz '2027-06-30T16:59:59Z',
            E'## About the Role\nJobVibe Demo Company is looking for a Backend Developer Intern to join our platform squad in Ho Chi Minh City and build reliable Java/Spring Boot microservices backed by PostgreSQL.\n\n## Key Responsibilities\n- Design and implement clean RESTful APIs with Java 17, Spring Boot, and PostgreSQL.\n- Model relational tables, indexes, and append-only database migrations.\n- Investigate slow SQL queries, write unit/integration tests, and participate in code reviews.\n\n## Requirements\n- 3rd/4th-year Computer Science or Software Engineering student (or fresh graduate).\n- Solid foundation in Java, Spring Boot, PostgreSQL, REST API conventions, and Git.\n\n## Benefits & Perks\n- Monthly internship stipend 8M–12M VND with dedicated 1-on-1 engineering mentorship.\n- Hybrid schedule (2 remote days/week) and direct conversion path to Junior Backend Engineer.\n\n## Working Schedule & Location\n- Minimum 4 days/week (student-friendly schedule).\n- Thu Duc Campus, Ho Chi Minh City (Hybrid).',
            'RECRUITMENT',
            '["Java", "Spring Boot", "PostgreSQL", "REST API", "Git"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 1,
            'Design Order Processing REST API & Schema',
            'Our marketplace checkout service needs an idempotent order creation endpoint and normalized PostgreSQL schema.',
            '<p>Outline the REST contract and PostgreSQL tables for creating and listing customer orders:</p><ul><li>HTTP endpoints, request/response DTO fields, and status codes (<code>201</code>, <code>409</code>, <code>422</code>)</li><li>Core tables, foreign keys, indexes, and idempotency key constraint</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Thiết kế REST API & Schema xử lý đơn hàng',
                'workplaceContext', 'Dịch vụ thanh toán cần endpoint tạo đơn hàng đảm bảo idempotent và lược đồ PostgreSQL chuẩn hóa.',
                'instructions', '<p>Hãy trình bày hợp đồng REST và cấu trúc bảng PostgreSQL cho chức năng tạo và liệt kê đơn hàng:</p><ul><li>Endpoint HTTP, JSON request/response và mã lỗi (<code>201</code>, <code>409</code>, <code>422</code>)</li><li>Các bảng chính, khóa ngoại, index và ràng buộc chống trùng lặp (idempotency key)</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'API & Schema Design Proposal', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('java', 'spring-boot', 'postgresql', 'rest-api-development');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 2,
            'Debug N+1 Query & Transaction Locking',
            'Order history latency spiked to 1.4s under 50 concurrent requests because line items trigger per-order queries.',
            '<p>Diagnose why latency degraded and propose concrete Spring Boot / SQL improvements:</p><ul><li>Explain how you identify N+1 queries and replace them with a single <code>JOIN</code> or batched <code>IN</code> lookup</li><li>Describe safe pessimistic or optimistic concurrency handling for inventory deduction</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Chẩn đoán lỗi truy vấn N+1 & Khóa giao dịch',
                'workplaceContext', 'API lịch sử đơn hàng tăng độ trễ lên 1.4 giây do mỗi đơn phát sinh thêm truy vấn con.',
                'instructions', '<p>Phân tích nguyên nhân giảm hiệu năng và đề xuất giải pháp SQL / Spring Boot:</p><ul><li>Cách phát hiện truy vấn N+1 và tối ưu bằng <code>JOIN</code> hoặc truy vấn theo lô</li><li>Cơ chế kiểm soát xung đột đồng thời khi trừ tồn kho an toàn</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Optimization & Concurrency Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('postgresql', 'spring-boot', 'git');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 3,
            'Backend Fundamentals Screening Quiz',
            'Answer 3 concise HR technical screening questions covering HTTP semantics, SQL indexing, and transactions.',
            '[{"id":"q1","type":"SINGLE_CHOICE","question":"Which HTTP status code is most appropriate when an idempotent POST conflicts with an existing unique key?","options":["409 Conflict","200 OK","500 Internal Server Error","302 Found"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"Which PostgreSQL clause guarantees row-level exclusive locking inside an active transaction until COMMIT?","options":["SELECT ... FOR UPDATE","GROUP BY","DISTINCT ON","ORDER BY NULLS LAST"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"In Spring Boot, where should business authorization and cross-table invariants live?","options":["Service implementation layer","Jackson DTO record","Database SQL mapper only","Thymeleaf / React view"],"required":true}]',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Câu hỏi sàng lọc nền tảng Backend',
                'workplaceContext', 'Hoàn thành 3 câu hỏi ngắn về giao thức HTTP, chỉ mục SQL và transaction.'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'SCREENING_QUIZ');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (
            v_task_id, 1, 'Backend Screening Answers', 'JSON', true,
            '{"schemaVersion":1,"jsonSchema":{"type":"object","properties":{"q1":{"type":"string","enum":["409 Conflict","200 OK","500 Internal Server Error","302 Found"]},"q2":{"type":"string","enum":["SELECT ... FOR UPDATE","GROUP BY","DISTINCT ON","ORDER BY NULLS LAST"]},"q3":{"type":"string","enum":["Service implementation layer","Jackson DTO record","Database SQL mapper only","Thymeleaf / React view"]}},"required":["q1","q2","q3"],"additionalProperties":false}}'::jsonb
        );

        INSERT INTO public.scenario_experience_rubric (scenario_version_id, criteria_json, jd_mapping_json, assumptions_json, source)
        VALUES (
            v_version_id,
            '[
              {"name":"REST API & Schema Hygiene","description":"Clear endpoint semantics, proper HTTP status codes, and normalized PostgreSQL constraints.","weightPercent":40},
              {"name":"SQL Performance & Concurrency Thinking","description":"Accurate identification of N+1 query root causes and safe transaction isolation.","weightPercent":35},
              {"name":"Backend Engineering Fundamentals","description":"Sound understanding of layering, HTTP conflict semantics, and row locking.","weightPercent":25}
            ]'::jsonb,
            '[
              {"jdRequirement":"Java/Spring Boot REST APIs","taskOrDeliverable":"Design Order Processing REST API & Schema"},
              {"jdRequirement":"PostgreSQL performance optimization","taskOrDeliverable":"Debug N+1 Query & Transaction Locking"}
            ]'::jsonb,
            '["Candidates answer based on core coursework or internship project experience."]'::jsonb,
            'MANUAL'
        );

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v52:jobvibe-demo-backend-developer-intern:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- Job 2: AI Engineer Intern (0 submissions)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'jobvibe-demo-ai-engineer-intern') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '2 minutes';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_demo_ent_id, 'jobvibe-demo-ai-engineer-intern', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id, 1, 'DRAFT',
            'AI Engineer Intern',
            'AI Engineer Intern',
            'Applied Artificial Intelligence',
            'Prototype Python RAG workflows, build structured LLM JSON guardrails, and benchmark retrieval precision at JobVibe Demo Company in TP. Hồ Chí Minh.',
            'Experience applied AI engineering at JobVibe Demo Company by improving retrieval grounding, specifying structured schema validation, and completing 3 quick AI fundamentals checks.',
            '<ul><li>Design clean document chunking and metadata filtering for RAG pipelines</li><li>Validate LLM outputs strictly with deterministic fallback behavior</li></ul>',
            'INTRODUCTORY', 90,
            jsonb_build_object(
                'vi', jsonb_build_object(
                    'title', 'Thực tập sinh Kỹ sư AI',
                    'targetRole', 'Thực tập sinh AI Engineer',
                    'careerTrack', 'Trí tuệ nhân tạo ứng dụng',
                    'summary', 'Xây dựng quy trình RAG bằng Python, siết chặt kiểm định JSON cho LLM và đo lường độ chính xác truy xuất tại JobVibe Demo Company (TP. Hồ Chí Minh).',
                    'introduction', 'Trải nghiệm công việc kỹ sư AI ứng dụng qua bài toán tối ưu chia chunk RAG, thiết kế lớp kiểm định schema an toàn và 3 câu hỏi sàng lọc nền tảng.',
                    'learningObjectives', '<ul><li>Thiết kế chiến lược chia chunk và lọc metadata cho hệ thống RAG</li><li>Kiểm định chặt chẽ JSON đầu ra LLM kèm fallback tất định khi lỗi</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nJobVibe Demo Company tuyển dụng Thực tập sinh Kỹ sư AI làm việc Hybrid tại TP. Hồ Chí Minh, tham gia xây dựng tính năng gợi ý nghề nghiệp và đánh giá năng lực có kiểm soát.\n\n## Trách nhiệm chính\n- Phát triển dịch vụ Python / FastAPI cho pipeline tiền xử lý văn bản và RAG.\n- Viết bộ benchmark đánh giá độ chính xác câu trả lời và phát hiện hallucination.\n- Phối hợp thiết kế cơ chế fallback an toàn khi nhà cung cấp mô hình gặp sự cố.\n\n## Yêu cầu ứng viên\n- Sinh viên năm 3/năm 4 ngành Khoa học Máy tính, AI hoặc Khoa học Dữ liệu.\n- Nắm vững Python, kiến thức nền tảng về LLM prompting, RAG và đánh giá mô hình.\n\n## Quyền lợi & Đãi ngộ\n- Trợ cấp thực tập 10 – 15 triệu VND/tháng, cấp tài khoản sandbox API và mentor hướng dẫn.\n- Làm việc Hybrid tại TP. Hồ Chí Minh.\n\n## Thời gian & Địa điểm\n- Tối thiểu 4 ngày/tuần, linh hoạt lịch học.\n- Thủ Đức, TP. Hồ Chí Minh (Hybrid).'
                )
            ),
            '{"purpose":"JobVibe Demo Company Wave 4 IT recruitment showcase","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V52"}'::jsonb,
            'Intern', 'HYBRID', 'TP. Hồ Chí Minh',
            10000000, 15000000, 'VND', false,
            timestamptz '2027-06-30T16:59:59Z',
            E'## About the Role\nJobVibe Demo Company is seeking an AI Engineer Intern in Ho Chi Minh City to help engineer grounded RAG pipelines, evaluation harnesses, and safe FastAPI AI services.\n\n## Key Responsibilities\n- Implement Python/FastAPI endpoints for document parsing, chunking, and semantic+lexical retrieval.\n- Build automated evaluation test suites measuring citation precision and structured JSON validity.\n- Implement strict schema checks, timeouts, and deterministic fallbacks around external LLM calls.\n\n## Requirements\n- 3rd/4th-year Computer Science, AI, or Data Science student.\n- Hands-on familiarity with Python, LLM prompting, RAG architectures, FastAPI, and offline evaluation.\n\n## Benefits & Perks\n- Monthly stipend 10M–15M VND with research compute credits and direct mentorship.\n- Hybrid schedule in Ho Chi Minh City (3 onsite / 2 remote days).\n\n## Working Schedule & Location\n- Flexible 4–5 days/week around classes.\n- Thu Duc Campus, Ho Chi Minh City (Hybrid).',
            'RECRUITMENT',
            '["Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 1,
            'Improve RAG Grounding & Citation Reliability',
            'Users occasionally receive unsupported skill claims when JD documents exceed 4,000 characters.',
            '<p>Propose a practical Python RAG architecture fix to enforce grounded outputs:</p><ul><li>Specify chunk size/overlap, hybrid retrieval scoring, and metadata tags</li><li>Describe prompt & JSON output constraints that reject ungrounded claims</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Cải thiện độ bám ngữ cảnh RAG & Trích dẫn nguồn',
                'workplaceContext', 'Hệ thống thỉnh thoảng suy diễn kỹ năng không có trong CV khi văn bản dài hơn 4.000 ký tự.',
                'instructions', '<p>Đề xuất cải tiến kiến trúc RAG bằng Python nhằm bảo đảm trích dẫn trung thực:</p><ul><li>Chiến lược kích thước chunk, tìm kiếm hybrid và metadata lọc dữ liệu</li><li>Ràng buộc prompt và kiểm định JSON đầu ra chống bịa đặt thông tin</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'RAG Grounding Design', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('python', 'llm-prompting', 'rag-embeddings');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 2,
            'Design a 20-Case LLM Evaluation & Fallback Suite',
            'Before deploying prompt changes, the team needs automated precision checks and timeout recovery.',
            '<p>Outline your FastAPI + evaluation pipeline plan:</p><ul><li>Define at least 3 automated assertion metrics (schema validity, hallucination rate, latency/fallback)</li><li>Explain how deterministic fallback works when Gemini times out or returns malformed JSON</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Thiết kế bộ kiểm thử 20 kịch bản & Cơ chế Fallback',
                'workplaceContext', 'Trước khi triển khai thay đổi prompt, đội ngũ cần bộ đo lường tự động và fallback khi timeout.',
                'instructions', '<p>Trình bày kế hoạch kiểm thử và xử lý lỗi cho dịch vụ FastAPI:</p><ul><li>3 chỉ số kiểm định tự động (schema, hallucination, độ trễ/fallback)</li><li>Cơ chế fallback tất định khi mô hình AI timeout hoặc trả JSON lỗi</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Evaluation & Fallback Spec', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('python', 'fastapi', 'ai-evaluation');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 3,
            'Applied AI Engineering Screening Quiz',
            'Complete 3 screening questions on RAG retrieval, structured outputs, and AI safety.',
            '[{"id":"q1","type":"SINGLE_CHOICE","question":"Why is combining BM25/FTS lexical matching with vector similarity valuable in IT CV/JD RAG?","options":["Exact acronyms and framework names (e.g., RAG, FastAPI, C#) are preserved alongside semantic meaning","It deletes the need for chunking completely","It bypasses embedding dimensionality mismatch automatically","It removes the need for database indexes"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"What should happen when an external LLM call returns malformed JSON or times out?","options":["Validate against schema, record provenance as FALLBACK, and serve deterministic rules cleanly","Trust partial unparsed text as an official score","Retry infinitely in an HTTP request thread","Expose raw stack trace to the candidate"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"Before sending candidate evidence to an external LLM, which step protects user privacy?","options":["Strip unnecessary PII/contact strings and send minimized task context only","Embed database passwords in the prompt for verification","Log full raw PDF bytes to stdout","Disable TLS verification"],"required":true}]',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Câu hỏi sàng lọc Kỹ thuật AI',
                'workplaceContext', 'Trả lời 3 câu hỏi về truy xuất hybrid RAG, kiểm định đầu ra có cấu trúc và bảo mật dữ liệu.'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'SCREENING_QUIZ');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (
            v_task_id, 1, 'AI Engineering Screening Answers', 'JSON', true,
            '{"schemaVersion":1,"jsonSchema":{"type":"object","properties":{"q1":{"type":"string","enum":["Exact acronyms and framework names (e.g., RAG, FastAPI, C#) are preserved alongside semantic meaning","It deletes the need for chunking completely","It bypasses embedding dimensionality mismatch automatically","It removes the need for database indexes"]},"q2":{"type":"string","enum":["Validate against schema, record provenance as FALLBACK, and serve deterministic rules cleanly","Trust partial unparsed text as an official score","Retry infinitely in an HTTP request thread","Expose raw stack trace to the candidate"]},"q3":{"type":"string","enum":["Strip unnecessary PII/contact strings and send minimized task context only","Embed database passwords in the prompt for verification","Log full raw PDF bytes to stdout","Disable TLS verification"]}},"required":["q1","q2","q3"],"additionalProperties":false}}'::jsonb
        );

        INSERT INTO public.scenario_experience_rubric (scenario_version_id, criteria_json, jd_mapping_json, assumptions_json, source)
        VALUES (
            v_version_id,
            '[
              {"name":"RAG Grounding & Chunking Strategy","description":"Concrete plan balancing chunk continuity, metadata filtering, and hybrid search.","weightPercent":40},
              {"name":"Evaluation & Deterministic Fallback Discipline","description":"Actionable benchmark metrics plus safe timeout/parse failure recovery.","weightPercent":35},
              {"name":"AI Safety & Privacy Awareness","description":"PII minimization and strict separation between deterministic facts and AI advice.","weightPercent":25}
            ]'::jsonb,
            '[
              {"jdRequirement":"Python/RAG retrieval pipelines","taskOrDeliverable":"Improve RAG Grounding & Citation Reliability"},
              {"jdRequirement":"Evaluation benchmarks & fallback","taskOrDeliverable":"Design a 20-Case LLM Evaluation & Fallback Suite"}
            ]'::jsonb,
            '["Evaluated based on clarity of engineering tradeoffs rather than vendor lock-in."]'::jsonb,
            'MANUAL'
        );

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v52:jobvibe-demo-ai-engineer-intern:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;

    -- Job 3: AI Engineer Senior (0 submissions)
    IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'jobvibe-demo-ai-engineer-senior') THEN
        v_published_at := CURRENT_TIMESTAMP - interval '1 minute';
        INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
        VALUES (v_demo_ent_id, 'jobvibe-demo-ai-engineer-senior', 'AVAILABLE', 'IT')
        RETURNING id INTO v_scenario_id;

        INSERT INTO public.scenario_version (
            scenario_id, version_number, status, title, target_role, career_track, summary,
            introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
            experience_level, work_mode, location, salary_min, salary_max, salary_currency,
            salary_negotiable, application_deadline, job_description, experience_mode, skills_json
        ) VALUES (
            v_scenario_id, 1, 'DRAFT',
            'AI Engineer Senior',
            'Senior AI Engineer',
            'Applied Artificial Intelligence',
            'Architect production agentic tool-use pipelines, pgvector RAG infrastructure, and cost-controlled MLOps observability in TP. Hồ Chí Minh.',
            'Lead production AI architecture at JobVibe Demo Company by designing an agentic orchestration system with strict policy guardrails and multi-region MLOps observability.',
            '<ul><li>Architect bounded tool-calling agentic workflows with deterministic circuit breakers</li><li>Design scalable vector + lexical retrieval and end-to-end MLOps telemetry</li></ul>',
            'ADVANCED', 120,
            jsonb_build_object(
                'vi', jsonb_build_object(
                    'title', 'Kỹ sư AI Cấp cao (Senior)',
                    'targetRole', 'Senior AI Engineer',
                    'careerTrack', 'Kiến trúc Trí tuệ nhân tạo',
                    'summary', 'Thiết kế kiến trúc agentic tool-use, hạ tầng RAG & Vector DB và quan trắc MLOps kiểm soát chi phí ở quy mô sản xuất tại TP. Hồ Chí Minh.',
                    'introduction', 'Đảm nhiệm vai trò kiến trúc sư AI cấp cao qua bài toán điều phối đa công cụ có kiểm soát rủi ro, mở rộng pgvector RAG và 3 câu hỏi kiến trúc hệ thống.',
                    'learningObjectives', '<ul><li>Kiến trúc luồng agentic gọi tool có giới hạn ngân sách và circuit breaker</li><li>Thiết kế hệ thống RAG & Vector DB mở rộng kèm telemetry MLOps</li></ul>',
                    'location', 'TP. Hồ Chí Minh',
                    'jobDescription', E'## Tổng quan vị trí\nJobVibe Demo Company tìm kiếm Kỹ sư AI Cấp cao (Senior AI Engineer) dẫn dắt kiến trúc Agentic Systems, hạ tầng RAG & Vector DB và quy trình MLOps tại TP. Hồ Chí Minh.\n\n## Trách nhiệm chính\n- Thiết kế hệ thống điều phối AI đa tác nhân có kiểm soát bảo mật, budget token và schema audit.\n- Tối ưu hạ tầng truy xuất hybrid (PostgreSQL pgvector + FTS) đạt độ trễ p95 < 180ms.\n- Xây dựng hệ thống MLOps: quản lý phiên bản prompt, shadow traffic, eval regression tự động.\n\n## Yêu cầu ứng viên\n- Từ 4+ năm kinh nghiệm Python production, hệ thống phân tán và 2+ năm triển khai LLM/RAG/Agentic Systems.\n- Kinh nghiệm sâu về Vector DB, đánh giá hệ thống, bảo mật prompt injection và thiết kế hệ thống chịu tải.\n\n## Quyền lợi & Đãi ngộ\n- Mức lương 2.500 – 4.000 USD/tháng, gói cổ phần/thưởng hiệu suất và ngân sách hội thảo quốc tế.\n- Làm việc Hybrid linh hoạt tại TP. Hồ Chí Minh.\n\n## Thời gian & Địa điểm\n- Thứ 2 – Thứ 6, linh hoạt Hybrid.\n- TP. Hồ Chí Minh (Hybrid).'
                )
            ),
            '{"purpose":"JobVibe Demo Company Wave 4 IT recruitment showcase","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V52"}'::jsonb,
            'Senior', 'HYBRID', 'TP. Hồ Chí Minh',
            2500, 4000, 'USD', false,
            timestamptz '2027-06-30T16:59:59Z',
            E'## About the Role\nJobVibe Demo Company is hiring a Senior AI Engineer in Ho Chi Minh City to architect resilient Agentic Systems, high-throughput RAG & Vector DB infrastructure, and production MLOps governance.\n\n## Key Responsibilities\n- Architect bounded tool-calling agent workflows with policy gates, audit logs, and deterministic circuit breakers.\n- Scale PostgreSQL pgvector + lexical hybrid search pipelines under strict p95 latency and multi-tenant isolation.\n- Own production MLOps: versioned prompt/model registries, automated eval regression gates, and cost/latency observability.\n\n## Requirements\n- 4+ years building production Python & distributed backend systems, including 2+ years shipping LLM/RAG/Agentic Systems.\n- Deep expertise in RAG & Vector DB tuning, evaluation frameworks, security defense against prompt injection, and System Design.\n\n## Benefits & Perks\n- Competitive compensation of $2,500–$4,000 USD/month plus performance bonus and conference stipend.\n- Hybrid engineering culture in Ho Chi Minh City.\n\n## Working Schedule & Location\n- Monday–Friday, flexible Hybrid (2 remote days/week).\n- Ho Chi Minh City (Hybrid).',
            'RECRUITMENT',
            '["Python", "Agentic Systems", "RAG & Vector DB", "MLOps", "System Design"]'::jsonb
        ) RETURNING id INTO v_version_id;

        INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
        VALUES (v_version_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 1,
            'Architect Multi-Tenant Agentic Orchestration & Policy Gates',
            'Enterprise tenants require zero cross-tenant leakage, strict budget caps, and full execution auditability.',
            '<p>Design the production architecture for a multi-tenant tool-calling agent:</p><ul><li>Detail tenant isolation across retrieval, tool execution, and prompt memory</li><li>Specify token/iteration circuit breakers, schema contracts, and immutable audit snapshots</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Kiến trúc điều phối Agentic đa khách hàng & Cổng kiểm soát chính sách',
                'workplaceContext', 'Các doanh nghiệp yêu cầu cách ly dữ liệu tuyệt đối giữa các tenant, kiểm soát chi phí và nhật ký audit toàn diện.',
                'instructions', '<p>Thiết kế kiến trúc hệ thống agentic gọi công cụ ở quy mô production:</p><ul><li>Cơ chế cô lập tenant ở tầng truy xuất vector, thực thi tool và bộ nhớ phiên</li><li>Giới hạn vòng lặp/ngân sách, ràng buộc schema và nhật ký audit bất biến</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Agentic System Architecture Doc', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('python', 'agentic-systems', 'system-design');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 2,
            'Scale Hybrid Vector DB Indexing & MLOps Rollout Gates',
            'Index size grows 10x to 15M chunks; p95 latency and regression accuracy must stay predictable during model upgrades.',
            '<p>Specify your scaling & MLOps deployment blueprint:</p><ul><li>Compare HNSW indexing tuning, filtered tenant pre/post-filtering, and cache invalidation</li><li>Define canary/shadow evaluation gates and automated rollback triggers</li></ul>',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Mở rộng Vector DB & Cổng kiểm định MLOps khi nâng cấp mô hình',
                'workplaceContext', 'Dữ liệu tăng gấp 10 lần lên 15 triệu chunks; cần giữ độ trễ p95 ổn định và không tụt chất lượng khi đổi model.',
                'instructions', '<p>Trình bày bản thiết kế mở rộng Vector DB và MLOps:</p><ul><li>Tinh chỉnh chỉ mục HNSW, lọc theo tenant hiệu quả và chiến lược cache</li><li>Quy trình shadow/canary eval tự động kèm điều kiện rollback</li></ul>'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'PRACTICAL');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (v_task_id, 1, 'Vector DB & MLOps Scaling Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);
        INSERT INTO public.task_skill (task_id, skill_id, skill_name_snapshot)
        SELECT v_task_id, id, name FROM public.career_skill WHERE code IN ('rag-vector-db', 'mlops', 'system-design');

        INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required, translations)
        VALUES (
            v_version_id, 3,
            'Senior AI Architecture Screening Quiz',
            'Answer 3 architecture questions covering agentic failure isolation, vector filtering, and MLOps gates.',
            '[{"id":"q1","type":"SINGLE_CHOICE","question":"In a multi-tenant pgvector architecture, what prevents cross-tenant leakage during agent tool execution?","options":["Enforcing server-side tenant scope in DAO queries and read-only tool contexts rather than trusting LLM prompt arguments","Asking the LLM nicely in the system prompt not to query other tenants","Running HNSW without metadata filters","Storing tenant ID only in browser localStorage"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"Why can strict post-filtering after top-k ANN vector search under-return results for selective tenant filters?","options":["Top-k global neighbors may belong mostly to larger tenants, leaving fewer matching rows after filtering","PostgreSQL drops the primary key automatically","JSONB removes duplicate keys","TLS handshake latency blocks rows"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"What is the primary purpose of shadow traffic + pinned configuration hashes before promoting a new LLM prompt/model version?","options":["Compare regression metrics deterministically on real traffic shapes with safe rollback guarantees","Skip schema validation cleanly in production","Allow unauthenticated model swaps","Increase token temperature dynamically"],"required":true}]',
            true,
            jsonb_build_object('vi', jsonb_build_object(
                'title', 'Câu hỏi sàng lọc Kiến trúc AI Cấp cao',
                'workplaceContext', 'Hoàn thành 3 câu hỏi về cô lập multi-tenant, truy vấn vector DB có bộ lọc và quy trình MLOps.'
            ))
        ) RETURNING id INTO v_task_id;
        INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_task_id, 'SCREENING_QUIZ');
        INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
        VALUES (
            v_task_id, 1, 'Senior AI Screening Answers', 'JSON', true,
            '{"schemaVersion":1,"jsonSchema":{"type":"object","properties":{"q1":{"type":"string","enum":["Enforcing server-side tenant scope in DAO queries and read-only tool contexts rather than trusting LLM prompt arguments","Asking the LLM nicely in the system prompt not to query other tenants","Running HNSW without metadata filters","Storing tenant ID only in browser localStorage"]},"q2":{"type":"string","enum":["Top-k global neighbors may belong mostly to larger tenants, leaving fewer matching rows after filtering","PostgreSQL drops the primary key automatically","JSONB removes duplicate keys","TLS handshake latency blocks rows"]},"q3":{"type":"string","enum":["Compare regression metrics deterministically on real traffic shapes with safe rollback guarantees","Skip schema validation cleanly in production","Allow unauthenticated model swaps","Increase token temperature dynamically"]}},"required":["q1","q2","q3"],"additionalProperties":false}}'::jsonb
        );

        INSERT INTO public.scenario_experience_rubric (scenario_version_id, criteria_json, jd_mapping_json, assumptions_json, source)
        VALUES (
            v_version_id,
            '[
              {"name":"Agentic Isolation & Policy Governance","description":"Enforces server-side tenant boundaries, tool contracts, and bounded budgets.","weightPercent":40},
              {"name":"Scalable Vector DB & Hybrid Retrieval","description":"Addresses HNSW filter selectivity tradeoffs and predictable p95 performance.","weightPercent":35},
              {"name":"Production MLOps & Observability","description":"Defines reproducible eval gates, shadow checks, and clear rollback signals.","weightPercent":25}
            ]'::jsonb,
            '[
              {"jdRequirement":"Agentic Systems & System Design","taskOrDeliverable":"Architect Multi-Tenant Agentic Orchestration & Policy Gates"},
              {"jdRequirement":"RAG & Vector DB scaling and MLOps","taskOrDeliverable":"Scale Hybrid Vector DB Indexing & MLOps Rollout Gates"}
            ]'::jsonb,
            '["Evaluates architectural depth, tradeoffs, and operational realism at Senior level."]'::jsonb,
            'MANUAL'
        );

        UPDATE public.scenario_version
        SET status = 'PUBLISHED',
            content_hash = encode(sha256(('v52:jobvibe-demo-ai-engineer-senior:' || v_version_id)::bytea), 'hex'),
            published_at = v_published_at,
            row_version = row_version + 1
        WHERE id = v_version_id;
        UPDATE public.scenario
        SET current_version_id = v_version_id, updated_at = v_published_at, row_version = row_version + 1
        WHERE id = v_scenario_id;
    END IF;
END $$;
