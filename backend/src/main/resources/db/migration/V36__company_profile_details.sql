ALTER TABLE public.company_profile ADD COLUMN company_size varchar(120) NOT NULL DEFAULT '';

-- Enrich only the two unchanged publisher records established by V32.
-- Existing representative edits take precedence, including intentionally empty fields.
INSERT INTO public.company_profile (enterprise_id, about, industry, location, website, company_size)
SELECT e.id, facts.about, facts.industry, facts.location, facts.website, facts.company_size
FROM public.enterprise e
JOIN (VALUES
    (1, 'Hewlett Packard Enterprise', 'Hewlett Packard Enterprise provides hybrid cloud, networking, computing and storage technologies for organizations around the world.', 'Enterprise technology', '1701 East Mossy Oaks Road, Spring, TX 77389, United States', 'https://www.hpe.com/', 'About 67,000 employees (October 2025)'),
    (2, 'Datacom', 'Datacom is a New Zealand technology services company working across Australia and New Zealand. Its services include software engineering, cloud infrastructure and cybersecurity.', 'IT services and consulting', '58 Gaunt Street, Auckland CBD, Auckland 1010, New Zealand', 'https://datacom.com/nz/en', '5,945 employees (March 2026)')
) AS facts(id, name, about, industry, location, website, company_size) ON facts.id = e.id AND facts.name = e.name
WHERE e.description = 'Source-attributed simulation publisher used in the local academic test catalogue.'
ON CONFLICT (enterprise_id) DO NOTHING;
