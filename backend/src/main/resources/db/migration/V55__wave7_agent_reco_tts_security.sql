-- Wave 7: Flexible Agent Model Pool (Groq CHAT), Jobi TTS Config (BROWSER/OPENAI/DISABLED), and Quota Indexing.

-- ---------------------------------------------------------------------------
-- 1. Relax agent_model_credential purpose constraint to support CHAT on groq and TTS on openai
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
          AND rel.relname = 'agent_model_credential'
          AND c.contype = 'c'
          AND pg_get_constraintdef(c.oid) ILIKE '%purpose%'
    LOOP
        EXECUTE format('ALTER TABLE public.agent_model_credential DROP CONSTRAINT IF EXISTS %I', v_conname);
    END LOOP;
END $$;

ALTER TABLE public.agent_model_credential
    ADD CONSTRAINT agent_model_credential_purpose_check
    CHECK (
        (purpose = 'CHAT' AND provider IN ('openai', 'gemini', 'groq'))
        OR (purpose = 'VOICE' AND provider IN ('openai', 'groq'))
        OR (purpose = 'TTS' AND provider IN ('openai'))
    );

CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_tts_provider
    ON public.agent_model_credential (provider)
    WHERE purpose = 'TTS';

-- ---------------------------------------------------------------------------
-- 2. Singleton TTS configuration table for Jobi voice synthesis
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agent_tts_selection (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    mode varchar(16) NOT NULL DEFAULT 'BROWSER' CHECK (mode IN ('BROWSER', 'OPENAI', 'DISABLED')),
    model_name varchar(128) NOT NULL DEFAULT 'gpt-4o-mini-tts',
    voice varchar(64) NOT NULL DEFAULT 'alloy',
    credential_id uuid REFERENCES public.agent_model_credential(id) ON DELETE SET NULL,
    reuse_voice_key boolean NOT NULL DEFAULT false,
    updated_by bigint REFERENCES public.app_users(id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO public.agent_tts_selection (singleton, mode, model_name, voice, reuse_voice_key)
VALUES (true, 'BROWSER', 'gpt-4o-mini-tts', 'alloy', false)
ON CONFLICT (singleton) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Speed up daily user AI quota lookups
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_actor_created
    ON public.ai_feature_usage_log (actor_user_id, created_at DESC)
    WHERE actor_user_id IS NOT NULL;
