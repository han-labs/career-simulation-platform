ALTER TABLE public.agent_model_credential
    ADD COLUMN purpose text NOT NULL DEFAULT 'CHAT';
UPDATE public.agent_model_credential SET purpose = 'VOICE' WHERE provider = 'groq';
ALTER TABLE public.agent_model_credential ADD CONSTRAINT agent_model_credential_purpose_check
    CHECK ((purpose = 'CHAT' AND provider IN ('openai', 'gemini'))
        OR (purpose = 'VOICE' AND provider IN ('openai', 'groq')));
DROP INDEX public.uq_agent_groq_voice_connection;
CREATE UNIQUE INDEX uq_agent_voice_provider ON public.agent_model_credential (provider)
    WHERE purpose = 'VOICE';

CREATE TABLE public.agent_voice_selection (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    credential_id uuid REFERENCES public.agent_model_credential(id) ON DELETE SET NULL
);
INSERT INTO public.agent_voice_selection (credential_id)
    VALUES ((SELECT id FROM public.agent_model_credential WHERE provider = 'groq' AND purpose = 'VOICE'));
