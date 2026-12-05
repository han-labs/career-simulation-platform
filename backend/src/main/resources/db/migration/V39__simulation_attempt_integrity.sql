ALTER TABLE public.scenario_version ADD COLUMN research_allowed boolean NOT NULL DEFAULT true;

CREATE TABLE public.simulation_integrity_event (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id bigint NOT NULL,
    task_id bigint NOT NULL,
    scenario_version_id bigint NOT NULL,
    request_id uuid NOT NULL,
    kind varchar(30) NOT NULL CHECK (kind IN ('TAB_HIDDEN', 'FULLSCREEN_EXIT')),
    recorded_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (enrollment_id, request_id),
    FOREIGN KEY (enrollment_id, scenario_version_id)
        REFERENCES public.simulation_enrollment(id, scenario_version_id) ON DELETE CASCADE,
    FOREIGN KEY (task_id, scenario_version_id)
        REFERENCES public.simulation_task(id, scenario_version_id) ON DELETE RESTRICT
);
CREATE INDEX ix_simulation_integrity_event_latest
    ON public.simulation_integrity_event(enrollment_id, id DESC);
