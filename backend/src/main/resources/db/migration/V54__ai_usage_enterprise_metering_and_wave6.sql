-- Wave 6: Enterprise AI Usage Metering, Weighted ATS & Evaluation Details Foundation.

-- ---------------------------------------------------------------------------
-- 1. Extend ai_feature_usage_log with Enterprise Metering Columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.ai_feature_usage_log
    ADD COLUMN IF NOT EXISTS enterprise_id BIGINT REFERENCES public.enterprise(id),
    ADD COLUMN IF NOT EXISTS prompt_tokens INTEGER,
    ADD COLUMN IF NOT EXISTS completion_tokens INTEGER,
    ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(12,6),
    ADD COLUMN IF NOT EXISTS provenance VARCHAR(32) NOT NULL DEFAULT 'FALLBACK';

CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_enterprise_created
    ON public.ai_feature_usage_log (enterprise_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Extend application_ai_evaluation with Structured Wave 6 Details JSON
-- ---------------------------------------------------------------------------
ALTER TABLE public.application_ai_evaluation
    ADD COLUMN IF NOT EXISTS evaluation_details_json JSONB;
