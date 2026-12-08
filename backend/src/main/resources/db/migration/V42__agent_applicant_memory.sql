CREATE TABLE public.agent_applicant_memory (
    owner_user_id bigint NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE,
    agent_id uuid NOT NULL REFERENCES public.agent(id) ON DELETE CASCADE,
    revision bigint NOT NULL CHECK (revision > 0),
    enabled boolean NOT NULL,
    goal varchar(160) NOT NULL DEFAULT '',
    preferred_role varchar(160) NOT NULL DEFAULT '',
    preferred_location varchar(160) NOT NULL DEFAULT '',
    PRIMARY KEY (owner_user_id, agent_id),
    CHECK (enabled OR (goal = '' AND preferred_role = '' AND preferred_location = ''))
);

ALTER TABLE public.agent_session ADD COLUMN creation_context_hash char(64);
