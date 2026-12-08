ALTER TABLE public.scenario_version
    DROP CONSTRAINT IF EXISTS scenario_version_experience_mode_check;

ALTER TABLE public.scenario_version
    ADD CONSTRAINT scenario_version_experience_mode_check
    CHECK (experience_mode IN ('EXPLORATION', 'RECRUITMENT', 'CV_ONLY'));

CREATE OR REPLACE FUNCTION public.guard_learning_publication() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status = 'PUBLISHED' AND OLD.status = 'DRAFT' THEN
        IF NEW.experience_mode = 'CV_ONLY' THEN
            RETURN NEW;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM public.scenario_learning_policy WHERE scenario_version_id = NEW.id)
           OR NOT EXISTS (SELECT 1 FROM public.simulation_task WHERE scenario_version_id = NEW.id)
           OR EXISTS (
               SELECT 1
               FROM public.simulation_task t
               LEFT JOIN public.task_learning_policy p ON p.task_id = t.id
               WHERE t.scenario_version_id = NEW.id AND (NOT t.required OR p.task_id IS NULL)
           )
        THEN
            RAISE EXCEPTION 'NEW_PUBLICATION_REQUIRES_ORDERED_ALL_REQUIRED_POLICY';
        END IF;
    END IF;
    RETURN NEW;
END $$;
