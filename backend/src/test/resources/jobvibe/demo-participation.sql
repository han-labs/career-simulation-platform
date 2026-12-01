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
