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

## Compact profile refinement

- Bring the identity, actions and overview into the first screen. Keep a lighter type hierarchy and CareerSim tokens.
- On company pages, keep the introduction and experiences in the main column and the company information and map in the side column through tablet widths. Stack them on phones.
- Load the map lazily on the public company page. For unpublished company profiles, keep map loading an explicit action. Keep account permissions and persistence unchanged.

## Profile editing and homepage discovery

- Open separate image, contact and additional-section dialogs. Retain the existing profile revision checks. Keep profile contact email separate from sign-in and private unless explicitly enabled by the owner. Shared pages omit saved activities.
- Add location, contact email and a bounded list of additional sections with V37. Older clients preserve these fields if omitted. Verify public projections and migration on isolated PostgreSQL.
- Build homepage search and cards from the published catalogue. Explain the recruiting direction in concise copy and identify AI-assisted hiring feedback as a future workflow with HR review.

## JobVibe presentation and navigation

- Owner: Hân. Public visitor, candidate and enterprise representative use the same JobVibe brand and button palette. This pass applies the requested UI refinements and reuses UC-01/02 authentication, UC-04 catalogue and UC-12 workspace. Provide the separate UC-13 test route and API contract.
- Verify header order and role-specific visibility, the guest enterprise overview without protected requests, localized landmarks and clickable parents, compact account validation and navigation, and published catalogue filtering. Use a label-based breadcrumb instead of exposing profile keys. Hiring feedback remains product direction and employer judgement remains with HR. No change to backend, permissions, storage or provider configuration.
