UPDATE public.scenario s
SET industry_code = 'IT'
FROM public.scenario_version v
WHERE v.scenario_id = s.id
  AND v.experience_mode IN ('RECRUITMENT', 'CV_ONLY')
  AND s.industry_code IS NULL;
