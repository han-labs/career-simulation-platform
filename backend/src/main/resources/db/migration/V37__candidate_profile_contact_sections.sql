ALTER TABLE public.candidate_profile
    ADD COLUMN location varchar(160) NOT NULL DEFAULT '',
    ADD COLUMN contact_email varchar(254) NOT NULL DEFAULT '',
    ADD COLUMN show_contact_email boolean NOT NULL DEFAULT false,
    ADD COLUMN extra_sections jsonb NOT NULL DEFAULT '[]'
        CHECK (jsonb_typeof(extra_sections) = 'array' AND jsonb_array_length(extra_sections) <= 6);
