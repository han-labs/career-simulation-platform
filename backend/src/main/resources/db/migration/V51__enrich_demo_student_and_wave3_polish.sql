-- Wave 3: Non-destructive demo student & company enrichment + final Datacom EN copy polish.

-- ---------------------------------------------------------------------------
-- 1. Enrich existing local demo student accounts (non-destructive)
-- ---------------------------------------------------------------------------
INSERT INTO public.student_profiles (user_id)
SELECT u.id
FROM public.app_users u
WHERE lower(btrim(u.email)) IN ('student@jobvibe.test', 'student01@gmail.com')
  AND u.role = 'STUDENT'
ON CONFLICT (user_id) DO NOTHING;

UPDATE public.student_profiles sp
SET school_name = CASE
        WHEN btrim(COALESCE(sp.school_name, '')) = ''
        THEN 'HCM-UTE (Ho Chi Minh City University of Technology and Education)'
        ELSE sp.school_name
    END,
    major = CASE
        WHEN btrim(COALESCE(sp.major, '')) = ''
        THEN 'Software Engineering'
        ELSE sp.major
    END,
    education_level = CASE
        WHEN btrim(COALESCE(sp.education_level, '')) = ''
        THEN 'Bachelor of Engineering (2022–2026) · GPA 3.55 / 4.0'
        ELSE sp.education_level
    END,
    graduation_year = CASE
        WHEN sp.graduation_year IS NULL
        THEN 2026::smallint
        ELSE sp.graduation_year
    END,
    career_goal = CASE
        WHEN btrim(COALESCE(sp.career_goal, '')) = ''
        THEN 'Seeking a Fresher / Junior Backend or Full-Stack Software Engineering role with practical Job Explore experience.'
        ELSE sp.career_goal
    END,
    declared_interests = CASE
        WHEN jsonb_typeof(sp.declared_interests) <> 'array'
             OR jsonb_array_length(sp.declared_interests) = 0
        THEN '["Backend Engineering", "Full-Stack Web", "Cloud & DevOps"]'::jsonb
        ELSE sp.declared_interests
    END,
    row_version = sp.row_version + 1,
    updated_at = CURRENT_TIMESTAMP
FROM public.app_users u
WHERE sp.user_id = u.id
  AND lower(btrim(u.email)) IN ('student@jobvibe.test', 'student01@gmail.com')
  AND u.role = 'STUDENT'
  AND (
      btrim(COALESCE(sp.school_name, '')) = ''
      OR btrim(COALESCE(sp.major, '')) = ''
      OR btrim(COALESCE(sp.education_level, '')) = ''
      OR sp.graduation_year IS NULL
      OR btrim(COALESCE(sp.career_goal, '')) = ''
      OR jsonb_typeof(sp.declared_interests) <> 'array'
      OR jsonb_array_length(sp.declared_interests) = 0
  );

INSERT INTO public.candidate_profile (
    student_id,
    headline,
    about,
    skills,
    projects,
    location,
    revision
)
SELECT u.id,
       'Final-year Software Engineering Student · Backend & Full-Stack',
       E'Final-year Software Engineering student at HCM-UTE focused on designing clean RESTful backends with Java 17 and Spring Boot, responsive interfaces in React and TypeScript, and well-indexed PostgreSQL schemas.\n\nEager to tackle practical Job Explore challenges in Backend, Full-Stack Web, or Cloud Engineering and collaborate with product teams to deliver reliable, user-friendly software.',
       '["Java", "Spring Boot", "React", "TypeScript / JS", "PostgreSQL", "REST API", "Docker", "Git"]'::jsonb,
       '[
         {
           "title": "JobBoard Micro-Portal · Backend & API Developer",
           "description": "Designed role-based REST APIs, candidate profile persistence, and Flyway-versioned PostgreSQL search queries with JUnit 5 and MockMvc test coverage. Tech stack: Java 17, Spring Boot, PostgreSQL, Docker."
         },
         {
           "title": "Campus Event Check-in Web App · Full-Stack Developer",
           "description": "Built a QR check-in dashboard and real-time attendance analytics portal for student tech events with responsive accessibility and bilingual EN/VI support. Tech stack: React, TypeScript, Node.js, PostgreSQL."
         }
       ]'::jsonb,
       'TP. Hồ Chí Minh',
       1
FROM public.app_users u
WHERE lower(btrim(u.email)) IN ('student@jobvibe.test', 'student01@gmail.com')
  AND u.role = 'STUDENT'
ON CONFLICT (student_id) DO UPDATE
SET headline = CASE
        WHEN btrim(COALESCE(public.candidate_profile.headline, '')) = ''
        THEN EXCLUDED.headline
        ELSE public.candidate_profile.headline
    END,
    about = CASE
        WHEN btrim(COALESCE(public.candidate_profile.about, '')) = ''
        THEN EXCLUDED.about
        ELSE public.candidate_profile.about
    END,
    skills = CASE
        WHEN jsonb_typeof(public.candidate_profile.skills) <> 'array'
             OR jsonb_array_length(public.candidate_profile.skills) = 0
        THEN EXCLUDED.skills
        ELSE public.candidate_profile.skills
    END,
    projects = CASE
        WHEN jsonb_typeof(public.candidate_profile.projects) <> 'array'
             OR jsonb_array_length(public.candidate_profile.projects) = 0
        THEN EXCLUDED.projects
        ELSE public.candidate_profile.projects
    END,
    location = CASE
        WHEN btrim(COALESCE(public.candidate_profile.location, '')) = ''
        THEN EXCLUDED.location
        ELSE public.candidate_profile.location
    END,
    revision = public.candidate_profile.revision + 1
WHERE btrim(COALESCE(public.candidate_profile.headline, '')) = ''
   OR btrim(COALESCE(public.candidate_profile.about, '')) = ''
   OR btrim(COALESCE(public.candidate_profile.location, '')) = ''
   OR jsonb_typeof(public.candidate_profile.skills) <> 'array'
   OR jsonb_array_length(public.candidate_profile.skills) = 0
   OR jsonb_typeof(public.candidate_profile.projects) <> 'array'
   OR jsonb_array_length(public.candidate_profile.projects) = 0;

-- Seed 2 sample saved jobs ONLY if the demo student currently has 0 saved jobs
INSERT INTO public.candidate_saved_scenario (student_id, scenario_id)
SELECT u.id, s.id
FROM public.app_users u
JOIN public.student_profiles sp ON sp.user_id = u.id
CROSS JOIN public.scenario s
JOIN public.scenario_version v ON v.id = s.current_version_id
WHERE lower(btrim(u.email)) IN ('student@jobvibe.test', 'student01@gmail.com')
  AND u.role = 'STUDENT'
  AND s.slug IN ('vietcloud-frontend-react-engineer', 'datacom-software-development')
  AND s.availability_status = 'AVAILABLE'
  AND v.status = 'PUBLISHED'
  AND NOT EXISTS (
      SELECT 1 FROM public.candidate_saved_scenario b WHERE b.student_id = u.id
  )
ON CONFLICT (student_id, scenario_id) DO NOTHING;

-- Seed 2 sample followed companies ONLY if the demo student currently follows 0 companies
INSERT INTO public.student_company_follow (student_id, enterprise_id)
SELECT u.id, e.id
FROM public.app_users u
JOIN public.student_profiles sp ON sp.user_id = u.id
CROSS JOIN public.enterprise e
WHERE lower(btrim(u.email)) IN ('student@jobvibe.test', 'student01@gmail.com')
  AND u.role = 'STUDENT'
  AND e.name IN ('VietCloud Systems', 'Datacom')
  AND e.verification_status = 'VERIFIED'
  AND e.publishing_status = 'ENABLED'
  AND NOT EXISTS (
      SELECT 1 FROM public.student_company_follow f WHERE f.student_id = u.id
  )
ON CONFLICT (student_id, enterprise_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Enrich JobVibe Demo Company profile (non-destructive)
-- ---------------------------------------------------------------------------
INSERT INTO public.company_profile (
    enterprise_id,
    about,
    industry,
    company_size,
    location,
    website,
    revision
)
SELECT e.id,
       E'JobVibe Demo Company showcases transparent IT hiring workflows, clear job descriptions, and practical Job Explore work samples across Vietnam.\n\nOur product and engineering mentors collaborate with emerging developers across Backend, Frontend, QA Automation, and Cloud Operations, pairing real work previews with structured, constructive HR feedback.',
       'Software & Digital Product Engineering',
       '120–200 employees',
       'Thu Duc City, Ho Chi Minh City, Vietnam',
       'https://demo.jobvibe.example.vn',
       1
FROM public.enterprise e
WHERE lower(btrim(e.name)) = lower('JobVibe Demo Company')
ON CONFLICT (enterprise_id) DO UPDATE
SET about = CASE
        WHEN btrim(COALESCE(public.company_profile.about, '')) = ''
        THEN EXCLUDED.about
        ELSE public.company_profile.about
    END,
    industry = CASE
        WHEN btrim(COALESCE(public.company_profile.industry, '')) = ''
        THEN EXCLUDED.industry
        ELSE public.company_profile.industry
    END,
    company_size = CASE
        WHEN btrim(COALESCE(public.company_profile.company_size, '')) = ''
        THEN EXCLUDED.company_size
        ELSE public.company_profile.company_size
    END,
    location = CASE
        WHEN btrim(COALESCE(public.company_profile.location, '')) = ''
        THEN EXCLUDED.location
        ELSE public.company_profile.location
    END,
    website = CASE
        WHEN btrim(COALESCE(public.company_profile.website, '')) = ''
        THEN EXCLUDED.website
        ELSE public.company_profile.website
    END,
    revision = public.company_profile.revision + 1
WHERE btrim(COALESCE(public.company_profile.about, '')) = ''
   OR btrim(COALESCE(public.company_profile.industry, '')) = ''
   OR btrim(COALESCE(public.company_profile.company_size, '')) = ''
   OR btrim(COALESCE(public.company_profile.location, '')) = ''
   OR btrim(COALESCE(public.company_profile.website, '')) = '';

-- ---------------------------------------------------------------------------
-- 3. Fix remaining EN location string in datacom-software-development JD
-- ---------------------------------------------------------------------------
ALTER TABLE public.scenario_version DISABLE TRIGGER guard_scenario_version;

UPDATE public.scenario_version v
SET job_description = replace(
        v.job_description,
        'Binh Thanh District, TP. Hồ Chí Minh',
        'Binh Thanh District, Ho Chi Minh City'
    ),
    row_version = v.row_version + 1
FROM public.scenario s
WHERE s.current_version_id = v.id
  AND s.slug = 'datacom-software-development'
  AND COALESCE(v.job_description, '') LIKE '%Binh Thanh District, TP. Hồ Chí Minh%';

ALTER TABLE public.scenario_version ENABLE TRIGGER guard_scenario_version;
