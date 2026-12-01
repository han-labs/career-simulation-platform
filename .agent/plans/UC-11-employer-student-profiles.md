# Candidate and Company Profiles

Owner: Hân. Base: ec5139f on feature/employer-student-profiles. The latest Team Lead decisions extend supplementary UC-11 and add a company presentation view; historical catalogue IDs are retained.

- Candidate: signed-in owner manages personal information, images, CVs and saved scenarios. /dashboard remains a stable entry route and the Activity tab hosts existing Dashboard behavior. Public projection is opt-in, read-only and reachable using a revocable link with no directory. Only explicitly selected activity and CV are shown. Keep quiz scores, raw work, email and saved scenarios private.
- CV: first upload becomes default. Before first enrollment, show the default and allow choosing a different CV. A learner without a CV can still do career exploration. Pin the chosen file to that enrollment and use the existing employer submission authorization for delivery. Replacing or removing a CV from the profile removes its public access and does not rewrite past submitted evidence.
- Company: active representative edits own company profile. Candidate view shows company identity and owned published available scenarios. Shared HCM-UTE tokens and existing catalogue cards remain the design reference.
- Persistence: additive V35, with V34 reserved by recruitment. No production/local stack migration in this task. Profile changes are independent from Scenario authoring and rubric work.
- Verification: test opt-in and revocation, owner/tenant isolation, CV selection and attachment, saved scenario lifecycle, UI EN/VI and normal Core routes.

## Visual refinement

- Restructure Activity as progress, results, skills, completions and an expandable plan. Keep dashboard data and confirmation contracts. Use compact CV actions with a visible default control on each row.
- Use the same responsive company layout for representatives and visitors. Show only published experiences from that company. Give representatives a scoped listing even when their public company profile is unavailable.
- Append V36 for optional, editable company size and factual defaults for the two existing V32 academic publishers. Preserve existing edits. Only load the external map after the user requests it.
- Verify the profile and workspace in both languages, V35-to-V36 on isolated PostgreSQL, and company listing access by role and tenant.
