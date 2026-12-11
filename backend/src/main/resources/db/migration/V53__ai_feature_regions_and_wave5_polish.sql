-- Wave 5: Admin AI Functional Regions Config & Usage Telemetry Foundation.

-- ---------------------------------------------------------------------------
-- 1. Functional AI Region Configuration
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_feature_region_config (
    region_key VARCHAR(64) PRIMARY KEY,
    display_name VARCHAR(160) NOT NULL,
    description VARCHAR(500) NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'SYSTEM_DEFAULT',
    model_name VARCHAR(160),
    base_url VARCHAR(500),
    api_key_ciphertext TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    timeout_ms INTEGER NOT NULL DEFAULT 25000,
    updated_by BIGINT REFERENCES public.app_users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_ai_region_provider CHECK (
        provider IN ('SYSTEM_DEFAULT', 'GEMINI', 'OPENAI', 'GROQ', 'DISABLED')
    ),
    CONSTRAINT ck_ai_region_timeout CHECK (timeout_ms BETWEEN 1000 AND 120000)
);

-- ---------------------------------------------------------------------------
-- 2. Functional AI Region Execution Log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_feature_usage_log (
    id BIGSERIAL PRIMARY KEY,
    region_key VARCHAR(64) NOT NULL REFERENCES public.ai_feature_region_config(region_key),
    provider VARCHAR(64),
    model_name VARCHAR(160),
    outcome VARCHAR(32) NOT NULL,
    latency_ms INTEGER,
    actor_user_id BIGINT,
    reference_id VARCHAR(120),
    summary VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_ai_feature_usage_outcome CHECK (
        outcome IN ('SUCCEEDED', 'FALLBACK', 'FAILED', 'REFUSED')
    )
);

CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_region_created
    ON public.ai_feature_usage_log (region_key, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_created
    ON public.ai_feature_usage_log (created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. Seed 5 JobVibe AI Functional Regions Idempotently
-- ---------------------------------------------------------------------------
INSERT INTO public.ai_feature_region_config (
    region_key, display_name, description, provider, model_name, base_url, enabled, timeout_ms
) VALUES
    (
        'JOBI_AGENT',
        'Jobi Career Agent',
        'Student & Enterprise AI assistant conversations and Admin Studio Preview.',
        'SYSTEM_DEFAULT',
        'Agent Builder Managed',
        '',
        TRUE,
        25000
    ),
    (
        'ENTERPRISE_JD_GENERATOR',
        'JD to Job Explore Generator',
        'Generates structured practical Job Explore tasks, rubrics, and screening quizzes from employer JDs.',
        'SYSTEM_DEFAULT',
        'gemini-2.5-flash',
        '',
        TRUE,
        25000
    ),
    (
        'HR_FIT_EVALUATION',
        'HR Candidate Fit & Feedback Evaluator',
        '3-pillar CV–JD match analysis, Job Explore rubric summary, Quiz summary, and HR feedback drafts.',
        'SYSTEM_DEFAULT',
        'gemini-2.5-flash',
        '',
        TRUE,
        25000
    ),
    (
        'JOBI_VOICE',
        'Jobi Voice Transcription',
        'Speech-to-text voice input transcription for Jobi via Groq or OpenAI.',
        'SYSTEM_DEFAULT',
        'Voice Config Managed',
        '',
        TRUE,
        25000
    ),
    (
        'CAREER_GUIDANCE',
        'Career Quizzes & Guidance',
        'RIASEC career exploration reports and personalized guidance narratives.',
        'SYSTEM_DEFAULT',
        'gemini-2.5-flash',
        '',
        TRUE,
        25000
    )
ON CONFLICT (region_key) DO NOTHING;
