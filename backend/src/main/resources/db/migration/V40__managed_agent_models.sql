CREATE TABLE public.agent_model_credential (
    id uuid PRIMARY KEY,
    provider varchar(12) NOT NULL CHECK (provider IN ('openai', 'gemini')),
    model_name varchar(128) NOT NULL,
    encrypted_key bytea NOT NULL,
    created_by bigint NOT NULL REFERENCES public.app_users(id),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (provider, model_name)
);
