CREATE TABLE public.application_review_event (
    enrollment_id bigint NOT NULL REFERENCES public.simulation_enrollment(id),
    stage varchar(16) NOT NULL CHECK (stage IN ('REVIEWING', 'REVIEWED')),
    representative_id bigint NOT NULL REFERENCES public.app_users(id),
    occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (enrollment_id, stage)
);
