DO $fixture$
DECLARE
    organization bigint;
    demo_student bigint;
    learner bigint;
    scenario_root bigint;
    scenario_release bigint;
    task bigint;
    enrollment bigint;
    submission bigint;
    position integer;
BEGIN
    SELECT m.enterprise_id INTO STRICT organization
    FROM public.enterprise_representative m
    JOIN public.app_users u ON u.id=m.user_id
    JOIN public.enterprise e ON e.id=m.enterprise_id
    WHERE u.email='hr@jobvibe.test' AND e.name='JobVibe Demo Company';
    SELECT id INTO STRICT demo_student FROM public.app_users WHERE email='student@jobvibe.test';

    -- Non-destructively enrich freshly bootstrapped demo student & demo company
    UPDATE public.student_profiles sp
    SET school_name = CASE WHEN btrim(COALESCE(sp.school_name, '')) = '' THEN 'HCM-UTE (Ho Chi Minh City University of Technology and Education)' ELSE sp.school_name END,
        major = CASE WHEN btrim(COALESCE(sp.major, '')) = '' THEN 'Software Engineering' ELSE sp.major END,
        education_level = CASE WHEN btrim(COALESCE(sp.education_level, '')) = '' THEN 'Bachelor of Engineering (2022–2026) · GPA 3.55 / 4.0' ELSE sp.education_level END,
        graduation_year = COALESCE(sp.graduation_year, 2026::smallint),
        career_goal = CASE WHEN btrim(COALESCE(sp.career_goal, '')) = '' THEN 'Seeking a Fresher / Junior Backend or Full-Stack Software Engineering role with practical Job Explore experience.' ELSE sp.career_goal END,
        declared_interests = CASE WHEN jsonb_typeof(sp.declared_interests) <> 'array' OR jsonb_array_length(sp.declared_interests) = 0 THEN '["Backend Engineering", "Full-Stack Web", "Cloud & DevOps"]'::jsonb ELSE sp.declared_interests END,
        row_version = sp.row_version + 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE sp.user_id = demo_student
      AND (
          btrim(COALESCE(sp.school_name, '')) = ''
          OR btrim(COALESCE(sp.major, '')) = ''
          OR btrim(COALESCE(sp.education_level, '')) = ''
          OR sp.graduation_year IS NULL
          OR btrim(COALESCE(sp.career_goal, '')) = ''
          OR jsonb_typeof(sp.declared_interests) <> 'array'
          OR jsonb_array_length(sp.declared_interests) = 0
      );

    INSERT INTO public.candidate_profile (student_id, headline, about, skills, projects, location, revision)
    VALUES (
        demo_student,
        'Final-year Software Engineering Student · Backend & Full-Stack',
        E'Final-year Software Engineering student at HCM-UTE focused on designing clean RESTful backends with Java 17 and Spring Boot, responsive interfaces in React and TypeScript, and well-indexed PostgreSQL schemas.\n\nEager to tackle practical Job Explore challenges in Backend, Full-Stack Web, or Cloud Engineering and collaborate with product teams to deliver reliable, user-friendly software.',
        '["Java", "Spring Boot", "React", "TypeScript / JS", "PostgreSQL", "REST API", "Docker", "Git"]'::jsonb,
        '[{"title":"JobBoard Micro-Portal · Backend & API Developer","description":"Designed role-based REST APIs, candidate profile persistence, and Flyway-versioned PostgreSQL search queries with JUnit 5 and MockMvc test coverage. Tech stack: Java 17, Spring Boot, PostgreSQL, Docker."},{"title":"Campus Event Check-in Web App · Full-Stack Developer","description":"Built a QR check-in dashboard and real-time attendance analytics portal for student tech events with responsive accessibility and bilingual EN/VI support. Tech stack: React, TypeScript, Node.js, PostgreSQL."}]'::jsonb,
        'TP. Hồ Chí Minh',
        1
    )
    ON CONFLICT (student_id) DO UPDATE
    SET headline = CASE WHEN btrim(COALESCE(public.candidate_profile.headline, '')) = '' THEN EXCLUDED.headline ELSE public.candidate_profile.headline END,
        about = CASE WHEN btrim(COALESCE(public.candidate_profile.about, '')) = '' THEN EXCLUDED.about ELSE public.candidate_profile.about END,
        skills = CASE WHEN jsonb_typeof(public.candidate_profile.skills) <> 'array' OR jsonb_array_length(public.candidate_profile.skills) = 0 THEN EXCLUDED.skills ELSE public.candidate_profile.skills END,
        projects = CASE WHEN jsonb_typeof(public.candidate_profile.projects) <> 'array' OR jsonb_array_length(public.candidate_profile.projects) = 0 THEN EXCLUDED.projects ELSE public.candidate_profile.projects END,
        location = CASE WHEN btrim(COALESCE(public.candidate_profile.location, '')) = '' THEN EXCLUDED.location ELSE public.candidate_profile.location END,
        revision = public.candidate_profile.revision + 1
    WHERE btrim(COALESCE(public.candidate_profile.headline, '')) = ''
       OR btrim(COALESCE(public.candidate_profile.about, '')) = ''
       OR btrim(COALESCE(public.candidate_profile.location, '')) = ''
       OR jsonb_typeof(public.candidate_profile.skills) <> 'array'
       OR jsonb_array_length(public.candidate_profile.skills) = 0
       OR jsonb_typeof(public.candidate_profile.projects) <> 'array'
       OR jsonb_array_length(public.candidate_profile.projects) = 0;

    INSERT INTO public.candidate_saved_scenario (student_id, scenario_id)
    SELECT demo_student, s.id
    FROM public.scenario s
    JOIN public.scenario_version v ON v.id = s.current_version_id
    WHERE s.slug IN ('vietcloud-frontend-react-engineer', 'datacom-software-development')
      AND s.availability_status = 'AVAILABLE'
      AND v.status = 'PUBLISHED'
      AND NOT EXISTS (SELECT 1 FROM public.candidate_saved_scenario b WHERE b.student_id = demo_student)
    ON CONFLICT (student_id, scenario_id) DO NOTHING;

    INSERT INTO public.student_company_follow (student_id, enterprise_id)
    SELECT demo_student, e.id
    FROM public.enterprise e
    WHERE e.name IN ('VietCloud Systems', 'Datacom')
      AND e.verification_status = 'VERIFIED'
      AND e.publishing_status = 'ENABLED'
      AND NOT EXISTS (SELECT 1 FROM public.student_company_follow f WHERE f.student_id = demo_student)
    ON CONFLICT (student_id, enterprise_id) DO NOTHING;

    INSERT INTO public.company_profile (enterprise_id, about, industry, company_size, location, website, revision)
    VALUES (
        organization,
        E'JobVibe Demo Company showcases transparent IT hiring workflows, clear job descriptions, and practical Job Explore work samples across Vietnam.\n\nOur product and engineering mentors collaborate with emerging developers across Backend, Frontend, QA Automation, and Cloud Operations, pairing real work previews with structured, constructive HR feedback.',
        'Software & Digital Product Engineering',
        '120–200 employees',
        'Thu Duc City, Ho Chi Minh City, Vietnam',
        'https://demo.jobvibe.example.vn',
        1
    )
    ON CONFLICT (enterprise_id) DO UPDATE
    SET about = CASE WHEN btrim(COALESCE(public.company_profile.about, '')) = '' THEN EXCLUDED.about ELSE public.company_profile.about END,
        industry = CASE WHEN btrim(COALESCE(public.company_profile.industry, '')) = '' THEN EXCLUDED.industry ELSE public.company_profile.industry END,
        company_size = CASE WHEN btrim(COALESCE(public.company_profile.company_size, '')) = '' THEN EXCLUDED.company_size ELSE public.company_profile.company_size END,
        location = CASE WHEN btrim(COALESCE(public.company_profile.location, '')) = '' THEN EXCLUDED.location ELSE public.company_profile.location END,
        website = CASE WHEN btrim(COALESCE(public.company_profile.website, '')) = '' THEN EXCLUDED.website ELSE public.company_profile.website END,
        revision = public.company_profile.revision + 1
    WHERE btrim(COALESCE(public.company_profile.about, '')) = ''
       OR btrim(COALESCE(public.company_profile.industry, '')) = ''
       OR btrim(COALESCE(public.company_profile.company_size, '')) = ''
       OR btrim(COALESCE(public.company_profile.location, '')) = ''
       OR btrim(COALESCE(public.company_profile.website, '')) = '';

    IF EXISTS (SELECT 1 FROM public.scenario WHERE slug='jobvibe-local-demo' AND enterprise_id=organization) THEN
        RETURN;
    END IF;

    INSERT INTO public.scenario(enterprise_id,slug,availability_status)
    VALUES (organization,'jobvibe-local-demo','ARCHIVED') RETURNING id INTO scenario_root;
    INSERT INTO public.scenario_version(scenario_id,version_number,title,target_role,career_track,summary,
        introduction,learning_objectives,difficulty,estimated_minutes,provenance)
    VALUES (scenario_root,1,'JobVibe Demo - Backend Review','Backend Developer','Software Engineering',
        'Local synthetic example','Review a fictional API','Explain one improvement','INTRODUCTORY',15,'{}')
    RETURNING id INTO scenario_release;
    INSERT INTO public.simulation_task(scenario_version_id,position,title,workplace_context,instructions,required)
    VALUES (scenario_release,1,'Review the API','Fictional development team','Describe one improvement.',true)
    RETURNING id INTO task;
    INSERT INTO public.scenario_learning_policy VALUES (scenario_release,'ordered-review/1','ORDERED_SELF_REVIEW','1');
    INSERT INTO public.task_learning_policy VALUES (task,'PRACTICAL');
    UPDATE public.scenario_version SET status='PUBLISHED',published_at=CURRENT_TIMESTAMP,
        content_hash=repeat('a',64) WHERE id=scenario_release;
    UPDATE public.scenario SET current_version_id=scenario_release WHERE id=scenario_root;

    FOR position IN 0..5 LOOP
        learner := demo_student;
        IF position > 0 THEN
            INSERT INTO public.app_users(email,display_name,role)
            VALUES ('jobvibe-local-learner-' || position || '@example.test','Synthetic JobVibe learner','STUDENT')
            RETURNING id INTO learner;
            INSERT INTO public.student_profiles(user_id) VALUES (learner);
        END IF;
        INSERT INTO public.simulation_enrollment(student_id,scenario_version_id,status,started_at,completed_at)
        VALUES (learner,scenario_release,
            CASE WHEN position < 2 THEN 'COMPLETED' WHEN position < 4 THEN 'IN_PROGRESS' ELSE 'ENROLLED' END,
            CASE WHEN position < 4 THEN CURRENT_TIMESTAMP END,
            CASE WHEN position < 2 THEN CURRENT_TIMESTAMP END)
        RETURNING id INTO enrollment;
        IF position < 2 THEN
            INSERT INTO public.task_submission(enrollment_id,task_id,scenario_version_id,status,
                final_request_id,final_payload_hash,submitted_at)
            VALUES (enrollment,task,scenario_release,'FINAL',gen_random_uuid(),repeat('b',64),CURRENT_TIMESTAMP)
            RETURNING id INTO submission;
            INSERT INTO public.task_self_review(submission_id,reviewed_by_user_id) VALUES (submission,learner);
            INSERT INTO public.task_submission_actor(submission_id,submitted_by_user_id) VALUES (submission,learner);
            INSERT INTO public.simulation_completion(enrollment_id,completed_at,resume_snippet_text,
                snippet_template_version,certificate_code,certificate_snapshot,certificate_issued_at)
            VALUES (enrollment,CURRENT_TIMESTAMP,'Synthetic local demo','completion-v1','JOBVIBE-LOCAL-' || position,
                jsonb_build_object('scenarioTitle','JobVibe Demo - Backend Review'),CURRENT_TIMESTAMP);
            INSERT INTO public.consent_grant(user_id,purpose,enterprise_id,recipient_key,policy_version,
                confirmed_at,confirmation_method)
            SELECT learner,purpose,organization,'enterprise:' || organization,'careersim-purpose-v1',
                CURRENT_TIMESTAMP,'EXPLICIT_UI'
            FROM unnest(ARRAY['COMPLETION_SHARE','RECRUITMENT_CONTACT']) AS purpose;
        END IF;
    END LOOP;

    -- Wave 4: Non-destructive Demo Company approval, phone seed, default email templates & 3 Demo IT jobs
    UPDATE public.candidate_profile
    SET phone = '0908 123 456',
        revision = revision + 1
    WHERE student_id = demo_student
      AND btrim(COALESCE(phone, '')) = '';

    UPDATE public.enterprise
    SET verification_status = 'VERIFIED',
        publishing_status = 'ENABLED'
    WHERE id = organization;

    UPDATE public.enterprise_representative m
    SET membership_status = 'ACTIVE',
        publishing_permission = true
    FROM public.app_users u
    WHERE m.user_id = u.id
      AND m.enterprise_id = organization
      AND lower(btrim(u.email)) = 'hr@jobvibe.test';

    IF NOT EXISTS (SELECT 1 FROM public.enterprise_email_template WHERE enterprise_id = organization) THEN
        INSERT INTO public.enterprise_email_template (enterprise_id, template_type, name, subject_template, body_template, is_default)
        VALUES
            (
                organization,
                'INVITE',
                'Standard Interview Invitation',
                'Interview Invitation: {{jobTitle}} at {{companyName}}',
                E'Hi {{candidateName}},\n\nThank you for submitting your application and Job Explore work sample for the {{jobTitle}} role at {{companyName}}.\n\nOur engineering and HR team reviewed your submission and would love to invite you to the next interview round.\n\nHR Feedback:\n{{feedback}}\n\nPlease reply with your preferred interview slots this week.\n\nBest regards,\n{{companyName}} Talent Team',
                true
            ),
            (
                organization,
                'REJECT',
                'Thoughtful Application Update',
                'Update on your {{jobTitle}} application at {{companyName}}',
                E'Hi {{candidateName}},\n\nThank you very much for taking the time to apply and complete the Job Explore tasks for {{jobTitle}} at {{companyName}}.\n\nAfter careful review, we will not be moving forward with your candidacy for this opening right now.\n\nConstructive Feedback:\n{{feedback}}\n\nWe genuinely appreciate your effort and encourage you to explore future openings at {{companyName}}.\n\nWarm regards,\n{{companyName}} Talent Team',
                true
            );
    END IF;

    DECLARE
        v_s_id bigint;
        v_v_id bigint;
        v_t_id bigint;
        v_pub_at timestamptz;
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'jobvibe-demo-backend-developer-intern') THEN
            v_pub_at := CURRENT_TIMESTAMP - interval '3 minutes';
            INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
            VALUES (organization, 'jobvibe-demo-backend-developer-intern', 'AVAILABLE', 'IT')
            RETURNING id INTO v_s_id;

            INSERT INTO public.scenario_version (
                scenario_id, version_number, status, title, target_role, career_track, summary,
                introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
                experience_level, work_mode, location, salary_min, salary_max, salary_currency,
                salary_negotiable, application_deadline, job_description, experience_mode, skills_json
            ) VALUES (
                v_s_id, 1, 'DRAFT',
                'Backend Developer Intern', 'Backend Developer Intern', 'Backend Engineering',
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
                'Intern', 'HYBRID', 'TP. Hồ Chí Minh', 8000000, 12000000, 'VND', false,
                timestamptz '2027-06-30T16:59:59Z',
                E'## About the Role\nJobVibe Demo Company is looking for a Backend Developer Intern to join our platform squad in Ho Chi Minh City and build reliable Java/Spring Boot microservices backed by PostgreSQL.\n\n## Key Responsibilities\n- Design and implement clean RESTful APIs with Java 17, Spring Boot, and PostgreSQL.\n- Model relational tables, indexes, and append-only database migrations.\n- Investigate slow SQL queries, write unit/integration tests, and participate in code reviews.\n\n## Requirements\n- 3rd/4th-year Computer Science or Software Engineering student (or fresh graduate).\n- Solid foundation in Java, Spring Boot, PostgreSQL, REST API conventions, and Git.\n\n## Benefits & Perks\n- Monthly internship stipend 8M–12M VND with dedicated 1-on-1 engineering mentorship.\n- Hybrid schedule (2 remote days/week) and direct conversion path to Junior Backend Engineer.\n\n## Working Schedule & Location\n- Minimum 4 days/week (student-friendly schedule).\n- Thu Duc Campus, Ho Chi Minh City (Hybrid).',
                'RECRUITMENT', '["Java", "Spring Boot", "PostgreSQL", "REST API", "Git"]'::jsonb
            ) RETURNING id INTO v_v_id;

            INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
            VALUES (v_v_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (v_v_id, 1, 'Design Order Processing REST API & Schema', 'Our marketplace checkout service needs an idempotent order creation endpoint and normalized PostgreSQL schema.', '<p>Outline the REST contract and PostgreSQL tables for creating and listing customer orders.</p>', true)
            RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'PRACTICAL');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'API & Schema Design Proposal', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (v_v_id, 2, 'Debug N+1 Query & Transaction Locking', 'Order history latency spiked under concurrent load.', '<p>Diagnose N+1 queries and propose PostgreSQL row locking fixes.</p>', true)
            RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'PRACTICAL');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'Optimization & Concurrency Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (
                v_v_id, 3, 'Backend Fundamentals Screening Quiz', 'Answer 3 concise HR technical screening questions.',
                '[{"id":"q1","type":"SINGLE_CHOICE","question":"Which HTTP status code is most appropriate when an idempotent POST conflicts with an existing unique key?","options":["409 Conflict","200 OK","500 Internal Server Error","302 Found"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"Which PostgreSQL clause guarantees row-level exclusive locking inside an active transaction until COMMIT?","options":["SELECT ... FOR UPDATE","GROUP BY","DISTINCT ON","ORDER BY NULLS LAST"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"In Spring Boot, where should business authorization and cross-table invariants live?","options":["Service implementation layer","Jackson DTO record","Database SQL mapper only","Thymeleaf / React view"],"required":true}]',
                true
            ) RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'SCREENING_QUIZ');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'Backend Screening Answers', 'JSON', true, '{"schemaVersion":1,"jsonSchema":{"type":"object","properties":{"q1":{"type":"string","enum":["409 Conflict","200 OK","500 Internal Server Error","302 Found"]},"q2":{"type":"string","enum":["SELECT ... FOR UPDATE","GROUP BY","DISTINCT ON","ORDER BY NULLS LAST"]},"q3":{"type":"string","enum":["Service implementation layer","Jackson DTO record","Database SQL mapper only","Thymeleaf / React view"]}},"required":["q1","q2","q3"],"additionalProperties":false}}'::jsonb);

            INSERT INTO public.scenario_experience_rubric (scenario_version_id, criteria_json, jd_mapping_json, assumptions_json, source)
            VALUES (
                v_v_id,
                '[{"name":"REST API & Schema Hygiene","description":"Clear endpoint semantics, proper HTTP status codes, and normalized PostgreSQL constraints.","weightPercent":40},{"name":"SQL Performance & Concurrency Thinking","description":"Accurate identification of N+1 query root causes and safe transaction isolation.","weightPercent":35},{"name":"Backend Engineering Fundamentals","description":"Sound understanding of layering, HTTP conflict semantics, and row locking.","weightPercent":25}]'::jsonb,
                '[{"jdRequirement":"Java/Spring Boot REST APIs","taskOrDeliverable":"Design Order Processing REST API & Schema"}]'::jsonb,
                '["Candidates answer based on core coursework or internship project experience."]'::jsonb,
                'MANUAL'
            );

            UPDATE public.scenario_version SET status = 'PUBLISHED', content_hash = encode(sha256(('demo:backend-intern:' || v_v_id)::bytea), 'hex'), published_at = v_pub_at, row_version = row_version + 1 WHERE id = v_v_id;
            UPDATE public.scenario SET current_version_id = v_v_id, updated_at = v_pub_at, row_version = row_version + 1 WHERE id = v_s_id;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'jobvibe-demo-ai-engineer-intern') THEN
            v_pub_at := CURRENT_TIMESTAMP - interval '2 minutes';
            INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
            VALUES (organization, 'jobvibe-demo-ai-engineer-intern', 'AVAILABLE', 'IT')
            RETURNING id INTO v_s_id;

            INSERT INTO public.scenario_version (
                scenario_id, version_number, status, title, target_role, career_track, summary,
                introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
                experience_level, work_mode, location, salary_min, salary_max, salary_currency,
                salary_negotiable, application_deadline, job_description, experience_mode, skills_json
            ) VALUES (
                v_s_id, 1, 'DRAFT',
                'AI Engineer Intern', 'AI Engineer Intern', 'Applied Artificial Intelligence',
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
                        'location', 'TP. Hồ Chí Minh',
                        'jobDescription', E'## Tổng quan vị trí\nJobVibe Demo Company tuyển dụng Thực tập sinh Kỹ sư AI làm việc Hybrid tại TP. Hồ Chí Minh.'
                    )
                ),
                '{"purpose":"JobVibe Demo Company Wave 4 IT recruitment showcase","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V52"}'::jsonb,
                'Intern', 'HYBRID', 'TP. Hồ Chí Minh', 10000000, 15000000, 'VND', false,
                timestamptz '2027-06-30T16:59:59Z',
                E'## About the Role\nJobVibe Demo Company is seeking an AI Engineer Intern in Ho Chi Minh City to help engineer grounded RAG pipelines, evaluation harnesses, and safe FastAPI AI services.\n\n## Requirements\n- Hands-on familiarity with Python, LLM prompting, RAG architectures, FastAPI, and offline evaluation.',
                'RECRUITMENT', '["Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation"]'::jsonb
            ) RETURNING id INTO v_v_id;

            INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
            VALUES (v_v_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (v_v_id, 1, 'Improve RAG Grounding & Citation Reliability', 'Prevent ungrounded skill claims on long documents.', '<p>Propose chunking, hybrid retrieval, and JSON validation rules.</p>', true)
            RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'PRACTICAL');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'RAG Grounding Design', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (v_v_id, 2, 'Design a 20-Case LLM Evaluation & Fallback Suite', 'Automated precision checks and timeout recovery.', '<p>Outline automated eval metrics and fallback recovery.</p>', true)
            RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'PRACTICAL');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'Evaluation & Fallback Spec', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (
                v_v_id, 3, 'Applied AI Engineering Screening Quiz', 'Complete 3 screening questions on RAG retrieval, structured outputs, and AI safety.',
                '[{"id":"q1","type":"SINGLE_CHOICE","question":"Why is combining BM25/FTS lexical matching with vector similarity valuable in IT CV/JD RAG?","options":["Exact acronyms and framework names (e.g., RAG, FastAPI, C#) are preserved alongside semantic meaning","It deletes the need for chunking completely","It bypasses embedding dimensionality mismatch automatically","It removes the need for database indexes"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"What should happen when an external LLM call returns malformed JSON or times out?","options":["Validate against schema, record provenance as FALLBACK, and serve deterministic rules cleanly","Trust partial unparsed text as an official score","Retry infinitely in an HTTP request thread","Expose raw stack trace to the candidate"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"Before sending candidate evidence to an external LLM, which step protects user privacy?","options":["Strip unnecessary PII/contact strings and send minimized task context only","Embed database passwords in the prompt for verification","Log full raw PDF bytes to stdout","Disable TLS verification"],"required":true}]',
                true
            ) RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'SCREENING_QUIZ');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'AI Engineering Screening Answers', 'JSON', true, '{"schemaVersion":1,"jsonSchema":{"type":"object","properties":{"q1":{"type":"string","enum":["Exact acronyms and framework names (e.g., RAG, FastAPI, C#) are preserved alongside semantic meaning","It deletes the need for chunking completely","It bypasses embedding dimensionality mismatch automatically","It removes the need for database indexes"]},"q2":{"type":"string","enum":["Validate against schema, record provenance as FALLBACK, and serve deterministic rules cleanly","Trust partial unparsed text as an official score","Retry infinitely in an HTTP request thread","Expose raw stack trace to the candidate"]},"q3":{"type":"string","enum":["Strip unnecessary PII/contact strings and send minimized task context only","Embed database passwords in the prompt for verification","Log full raw PDF bytes to stdout","Disable TLS verification"]}},"required":["q1","q2","q3"],"additionalProperties":false}}'::jsonb);

            INSERT INTO public.scenario_experience_rubric (scenario_version_id, criteria_json, jd_mapping_json, assumptions_json, source)
            VALUES (
                v_v_id,
                '[{"name":"RAG Grounding & Chunking Strategy","description":"Concrete plan balancing chunk continuity, metadata filtering, and hybrid search.","weightPercent":40},{"name":"Evaluation & Deterministic Fallback Discipline","description":"Actionable benchmark metrics plus safe timeout/parse failure recovery.","weightPercent":35},{"name":"AI Safety & Privacy Awareness","description":"PII minimization and strict separation between deterministic facts and AI advice.","weightPercent":25}]'::jsonb,
                '[{"jdRequirement":"Python/RAG retrieval pipelines","taskOrDeliverable":"Improve RAG Grounding & Citation Reliability"}]'::jsonb,
                '["Evaluated based on clarity of engineering tradeoffs."]'::jsonb,
                'MANUAL'
            );

            UPDATE public.scenario_version SET status = 'PUBLISHED', content_hash = encode(sha256(('demo:ai-intern:' || v_v_id)::bytea), 'hex'), published_at = v_pub_at, row_version = row_version + 1 WHERE id = v_v_id;
            UPDATE public.scenario SET current_version_id = v_v_id, updated_at = v_pub_at, row_version = row_version + 1 WHERE id = v_s_id;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM public.scenario WHERE slug = 'jobvibe-demo-ai-engineer-senior') THEN
            v_pub_at := CURRENT_TIMESTAMP - interval '1 minute';
            INSERT INTO public.scenario (enterprise_id, slug, availability_status, industry_code)
            VALUES (organization, 'jobvibe-demo-ai-engineer-senior', 'AVAILABLE', 'IT')
            RETURNING id INTO v_s_id;

            INSERT INTO public.scenario_version (
                scenario_id, version_number, status, title, target_role, career_track, summary,
                introduction, learning_objectives, difficulty, estimated_minutes, translations, provenance,
                experience_level, work_mode, location, salary_min, salary_max, salary_currency,
                salary_negotiable, application_deadline, job_description, experience_mode, skills_json
            ) VALUES (
                v_s_id, 1, 'DRAFT',
                'AI Engineer Senior', 'Senior AI Engineer', 'Applied Artificial Intelligence',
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
                        'location', 'TP. Hồ Chí Minh',
                        'jobDescription', E'## Tổng quan vị trí\nJobVibe Demo Company tìm kiếm Kỹ sư AI Cấp cao dẫn dắt kiến trúc Agentic Systems, RAG & Vector DB và MLOps.'
                    )
                ),
                '{"purpose":"JobVibe Demo Company Wave 4 IT recruitment showcase","sourceType":"ORIGINAL_SYNTHETIC","author":"JobVibe Seed V52"}'::jsonb,
                'Senior', 'HYBRID', 'TP. Hồ Chí Minh', 2500, 4000, 'USD', false,
                timestamptz '2027-06-30T16:59:59Z',
                E'## About the Role\nJobVibe Demo Company is hiring a Senior AI Engineer in Ho Chi Minh City to architect resilient Agentic Systems, high-throughput RAG & Vector DB infrastructure, and production MLOps governance.',
                'RECRUITMENT', '["Python", "Agentic Systems", "RAG & Vector DB", "MLOps", "System Design"]'::jsonb
            ) RETURNING id INTO v_v_id;

            INSERT INTO public.scenario_learning_policy (scenario_version_id, policy_version, progression_mode, scoring_schema_version)
            VALUES (v_v_id, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1');

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (v_v_id, 1, 'Architect Multi-Tenant Agentic Orchestration & Policy Gates', 'Zero cross-tenant leakage and strict budget caps.', '<p>Design multi-tenant tool isolation and circuit breakers.</p>', true)
            RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'PRACTICAL');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'Agentic System Architecture Doc', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (v_v_id, 2, 'Scale Hybrid Vector DB Indexing & MLOps Rollout Gates', 'Keep p95 predictable during model upgrades.', '<p>Specify HNSW tenant filtering and canary rollback gates.</p>', true)
            RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'PRACTICAL');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'Vector DB & MLOps Scaling Plan', 'TEXT', true, '{"schemaVersion":1,"minLength":20,"maxLength":6000}'::jsonb);

            INSERT INTO public.simulation_task (scenario_version_id, "position", title, workplace_context, instructions, required)
            VALUES (
                v_v_id, 3, 'Senior AI Architecture Screening Quiz', 'Answer 3 architecture questions covering agentic failure isolation, vector filtering, and MLOps gates.',
                '[{"id":"q1","type":"SINGLE_CHOICE","question":"In a multi-tenant pgvector architecture, what prevents cross-tenant leakage during agent tool execution?","options":["Enforcing server-side tenant scope in DAO queries and read-only tool contexts rather than trusting LLM prompt arguments","Asking the LLM nicely in the system prompt not to query other tenants","Running HNSW without metadata filters","Storing tenant ID only in browser localStorage"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"Why can strict post-filtering after top-k ANN vector search under-return results for selective tenant filters?","options":["Top-k global neighbors may belong mostly to larger tenants, leaving fewer matching rows after filtering","PostgreSQL drops the primary key automatically","JSONB removes duplicate keys","TLS handshake latency blocks rows"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"What is the primary purpose of shadow traffic + pinned configuration hashes before promoting a new LLM prompt/model version?","options":["Compare regression metrics deterministically on real traffic shapes with safe rollback guarantees","Skip schema validation cleanly in production","Allow unauthenticated model swaps","Increase token temperature dynamically"],"required":true}]',
                true
            ) RETURNING id INTO v_t_id;
            INSERT INTO public.task_learning_policy (task_id, task_type) VALUES (v_t_id, 'SCREENING_QUIZ');
            INSERT INTO public.task_deliverable_definition (task_id, "position", name, format, required, validation_config)
            VALUES (v_t_id, 1, 'Senior AI Screening Answers', 'JSON', true, '{"schemaVersion":1,"jsonSchema":{"type":"object","properties":{"q1":{"type":"string","enum":["Enforcing server-side tenant scope in DAO queries and read-only tool contexts rather than trusting LLM prompt arguments","Asking the LLM nicely in the system prompt not to query other tenants","Running HNSW without metadata filters","Storing tenant ID only in browser localStorage"]},"q2":{"type":"string","enum":["Top-k global neighbors may belong mostly to larger tenants, leaving fewer matching rows after filtering","PostgreSQL drops the primary key automatically","JSONB removes duplicate keys","TLS handshake latency blocks rows"]},"q3":{"type":"string","enum":["Compare regression metrics deterministically on real traffic shapes with safe rollback guarantees","Skip schema validation cleanly in production","Allow unauthenticated model swaps","Increase token temperature dynamically"]}},"required":["q1","q2","q3"],"additionalProperties":false}}'::jsonb);

            INSERT INTO public.scenario_experience_rubric (scenario_version_id, criteria_json, jd_mapping_json, assumptions_json, source)
            VALUES (
                v_v_id,
                '[{"name":"Agentic Isolation & Policy Governance","description":"Enforces server-side tenant boundaries, tool contracts, and bounded budgets.","weightPercent":40},{"name":"Scalable Vector DB & Hybrid Retrieval","description":"Addresses HNSW filter selectivity tradeoffs and predictable p95 performance.","weightPercent":35},{"name":"Production MLOps & Observability","description":"Defines reproducible eval gates, shadow checks, and clear rollback signals.","weightPercent":25}]'::jsonb,
                '[{"jdRequirement":"Agentic Systems & System Design","taskOrDeliverable":"Architect Multi-Tenant Agentic Orchestration & Policy Gates"}]'::jsonb,
                '["Evaluates architectural depth, tradeoffs, and operational realism at Senior level."]'::jsonb,
                'MANUAL'
            );

            UPDATE public.scenario_version SET status = 'PUBLISHED', content_hash = encode(sha256(('demo:ai-senior:' || v_v_id)::bytea), 'hex'), published_at = v_pub_at, row_version = row_version + 1 WHERE id = v_v_id;
            UPDATE public.scenario SET current_version_id = v_v_id, updated_at = v_pub_at, row_version = row_version + 1 WHERE id = v_s_id;
        END IF;
    END;
END $fixture$;
