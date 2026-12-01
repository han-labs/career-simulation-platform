# Candidate and Company Profiles

Core V2 enables the routes below. Standard JWT cookie, CSRF and active-role checks apply to owner actions. Developer UAT should use disposable PostgreSQL and storage.

| Method and path under /api/v2 | Contract |
| --- | --- |
| GET /me/candidate-profile | Owner name, education/revision, portfolio details/revision and active CV metadata |
| PUT /me/candidate-profile | Update name, basic/education fields, images, skills, projects and sharing. Optional fields `location`, `contactEmail`, `showContactEmail` and `extraSections` preserve previous values when omitted. Use an empty string or list to clear text or sections. Requires If-Match for portfolio and X-Education-Revision for canonical education. Both updates commit together. |
| GET, POST /me/cvs | List or create own CV. Create accepts title, fileId, visible and defaultCv. |
| PUT, DELETE /me/cvs/{id} | Change title, visibility, default or PDF, or remove. Requires If-Match. Replacement resets public visibility. |
| GET /me/cvs/{id}/download | Owner access to the active PDF. |
| GET /public/candidate-profiles/{uuid} | Read-only opt-in profile. UUID is revoked when turned off. A later enable creates a different link. Returns location and additional sections when supplied. `contactEmail` requires its own opt-in and comes only from the portfolio, never from the account. Quiz scores, drafts, submissions and saved experiences remain private. |
| GET /public/candidate-profiles/{uuid}/cvs/{id} | Requires a current profile link and the CV's current visibility. PDF attachment is not directly addressable by the generic storage ID. |
| GET /me/candidate-profile/media/{kind}, GET /public/candidate-profiles/{uuid}/media/{kind} | Owner or current public profile image association; kind avatar or cover. |
| GET /me/saved-scenarios, PUT/DELETE /me/saved-scenarios/{id} | Saved scenarios are private and idempotent. List resolves available published records; hidden experiences disappear. |
| GET, PUT /enterprises/me/profile | Active representative of the current company. PUT checks If-Match and accepts about, industry, location, website, logoId, coverId and optional companySize. Omitting companySize preserves the prior value. |
| GET /enterprises/me/profile/experiences | The current representative's company only. Returns published, available experiences even if the company's public page is unavailable. |
| GET /public/company-profiles/{id} | Verified enterprise and its own available, published experiences. No member or applicant data. |
| GET /enterprises/me/profile/media/{kind}, GET /public/company-profiles/{id}/media/{kind} | Owner-member or verified company media; kind logo or cover. |

Upload through the existing POST /files. Profile associations accept PNG/JPEG images and PDF CV files, up to the existing 10 MiB limit. Generic downloads remain subject to their owning-domain authorization.

## CV on a job experience

Existing POST /scenario-versions/{id}/enrollments accepts optional JSON `{ "cvId": "…" }`. An omitted selection resolves the active default CV if present. An account without a CV can enroll. A repeated enrollment returns the original enrollment and never substitutes its attached file.

GET /enterprise/submissions/{id}/cv resolves the file from that enrollment. It requires a final submission, current membership of the owning enterprise, current SUBMISSION_SHARE for that enterprise and active Student. Turning off CV visibility or revoking the public profile link affects the public projection only. Revoking SUBMISSION_SHARE blocks enterprise access. The feature creates no additional consent grants.

## Retention and rollout

Removal takes the CV out of the private library and the shared view immediately. A previously pinned enrollment keeps the exact file to preserve historical work under the existing submission-sharing policy. File bytes use the existing private asset store. Physical purging of unreferenced files and backup retention are separate release concerns. A recipient may retain an earlier downloaded copy.

V35 is additive. V34 belongs to the Recruitment worktree. Test this branch against disposable SQL only. Bring V34 into the shared migration inventory before deploying the combined history, and test both fresh and V34 upgrade paths after integration. Do not apply V35 alone to a shared database that is expected to receive V34 later.

V37 adds location, separate contact email and up to six `{title, content}` sections to the candidate portfolio. Public contact email defaults off. Existing records keep their current CV sharing and public key.

V36 adds optional company size and seeds only the two original V32 catalogue publishers that have no edited profile. Fact summaries were manually paraphrased from primary public sources on 2026-11-29. The dated headcount is for the group, not the office. The seeded rows describe catalogue subjects and do not represent recruiting activity or a partnership.

- Hewlett Packard Enterprise. [Company and US operations](https://www.hpe.com/us/en/about/enterprise-technology-us.html), [headquarters](https://investors.hpe.com/contact-us), and [FY2025 Form 10-K](https://investors.hpe.com/~/media/Files/H/HP-Enterprise-IR/documents/governance/annual-report-on-form-10K-2025.pdf).
- Datacom. [Technology services](https://datacom.com/nz/en), [Auckland office](https://datacom.com/nz/en/contact-us), and [FY2026 group headcount](https://datacom.com/nz/en/legal/anti-modern-slavery-statement).
- The public company address is encoded for a lazy-loaded Google Maps frame. An unpublished profile loads its map only after an explicit click. The external Maps link remains available if a browser blocks the frame.
