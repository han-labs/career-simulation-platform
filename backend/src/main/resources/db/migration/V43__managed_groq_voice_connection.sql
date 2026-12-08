ALTER TABLE public.agent_model_credential DROP CONSTRAINT agent_model_credential_provider_check;
ALTER TABLE public.agent_model_credential ADD CONSTRAINT agent_model_credential_provider_check
    CHECK (provider IN ('openai', 'gemini', 'groq'));

CREATE UNIQUE INDEX uq_agent_groq_voice_connection
    ON public.agent_model_credential (provider) WHERE provider = 'groq';
