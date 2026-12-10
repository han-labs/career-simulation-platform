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
END $fixture$;
