ALTER TABLE public.scenario_version
    ADD COLUMN IF NOT EXISTS skills_json jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT ck_scenario_version_skills_array CHECK (jsonb_typeof(skills_json) = 'array');
