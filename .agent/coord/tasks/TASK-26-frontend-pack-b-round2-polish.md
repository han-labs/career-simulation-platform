# TASK-26 (DEV2 — Frontend): Wave 8 Gói B Round 2 — Prominent Job Title, Compact Cards, Shared CVs Overflow Fix, Saved Candidates, Searchable Job Picker & Template-Based Invite

- **Owner:** DEV2 (`frontend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `dev2_initialization_ready` first!)
- **Zero Backend Changes** & **Keep Exact 3-Item Enterprise Sidebar**.
- **Safety:** Zero `dangerouslySetInnerHTML`, full EN + VI i18n, zero PII exposure.

---

## Scope & Exact Requirements

### 1. `Candidates & evaluation` — Prominent Job Position Title & Clean Actions Column
- **`EnterpriseAnalyticsPage.jsx` & `enterpriseAnalytics.css`:**
  - When `scenarioId` is active (viewing applicants for a specific job), elevate the applied **Job Title** so it stands out immediately and clearly (e.g., compact muted eyebrow `Candidates & evaluation`, prominent bold `<h1>{program?.title || program?.targetRole || t('Job applicants')}</h1>`, plus crisp meta subtitle `[member.name, program?.targetRole (if different from title), program?.careerTrack]`). When `!scenarioId`, keep `<h1>{t('Candidates & evaluation')}</h1>`.
- **`CandidateParticipants.jsx`:**
  - In the table **Actions** column (around line 546), **remove** the cluttered `{row.invitation && <p className="cs-caption">{inviteStatus(row)}</p>}` line (`Waiting for delivery · Awaiting response`) so the Actions column only shows crisp `Invite` / `Reject` buttons cleanly!

### 2. Public Profile (`/profiles/:key`) — Fix `Shared CVs` Overflow, Heading Consistency & Copy Link + Bookmark
- **`CandidateProfilePage.jsx` (`SharedCandidateProfilePage`) & `profiles.css`:**
  - **Fix Image 1 overflow & heading mismatch:**
    - Use the exact `.profile-section-head` typography (`font-size`, `font-weight`, `color`, `line-height`) so `Shared CVs` heading matches `About me` and `Self-reported skills` 100% identically!
    - Add `min-width: 0; max-width: 100%; overflow: hidden;` on `.profile-panel--shared-cvs`, `.shared-cvs-list`, `.shared-cv-row`, `.shared-cv-info`, and `.profile-stack` so long CV filenames (like `HuynhGiaHan_AI-Engineer-Intern`) ALWAYS cleanly truncate with `...` inside the card across ALL viewports — NEVER overflowing outside the card border!
    - Keep the card padding compact and clean, with icon-only `Eye` + `Download` buttons (`34px` desktop, `40–44px` touch).
  - **Add Copy Profile Link & Enterprise Save Bookmark on `/profiles/:key`:**
    - In `SharedCandidateProfilePage`'s `ProfileHero` `actions`: add a compact **`Copy profile link`** round icon button (`Link2`, with inline `Profile link copied.` status notice, matching Candidate's own profile!).
    - When the viewer is signed in as `ENTERPRISE` (check outlet/account context safely — never breaks public guest view!), also show a compact **Bookmark (`Save` / `Saved`)** icon button synced with the shared `savedTalentStore.js`!

### 3. Compact, Responsive Talent Discovery Cards + HR Saved Candidates List (`TalentDiscoveryView.jsx`, `talentDiscovery.css`, NEW `savedTalentStore.js`)
- **Compact Card Layout (Fix Image 2):**
  - Reduce card bloat: tighter padding (`14px 16px`), crisp 42px avatar, 1-line truncated headline & education/location, max **5 compact skill pills** + `+N`, concise inline metadata chips (`1 CV`, verified Job Explore count, quizzes).
  - Group card action buttons **tightly & compactly** (`34px` height, grouped nicely instead of stretched far apart across a huge card):
    - Compact icon-only **Bookmark** button (`Save candidate` / `Remove from saved`)
    - Compact **`View profile`** button (`ExternalLink` icon + short label)
    - Compact primary **`Invite`** button (shortened from `"Invite to apply"` → **`"Invite"`** / VI **`"Mời"`**; or badged `"Invited"` / `"Đã mời"` when sent!).
  - Responsive 2-column grid on desktop (`>= 960px`, tighter gap `14px`), clean 1-column on mobile/tablet (`min-width: 0` everywhere so zero horizontal overflow).
- **HR Saved Candidates (`savedTalentStore.js` + compact Saved drawer/view):**
  - Persist bookmarked candidates cleanly per enterprise account in `localStorage` (`jobvibe:hr-saved-talent:${enterpriseKey}`) storing only non-PII public summary (`publicKey`, `displayName`, `headline`, `location`, `skills`, `hasAvatar`, `savedAt`).
  - Add a compact **`Saved (N)`** button right in the Talent Discovery mode/toolbar header that toggles a clean **Saved candidates drawer / compact panel** where HR can view saved candidates at a glance, open `/profiles/{publicKey}`, click **`Invite`**, or unsave in 1 click!

### 4. Smarter Free Browse Controls, Scalable Searchable Job Picker (Unexpired Only!) & Transparent Match Breakdown
- **Clarify `Has practiced skills` & `Popular skills`:**
  - Rename `Has practiced skills` → **`Verified Job Explore`** (VI: **`Đã làm Job Explore`**) with a clear `title` tooltip explaining *"Candidates who completed Job Explore tasks & enabled public activity"*.
  - Label `Popular skills` concisely as **`Quick skills`** (VI: **`Kỹ năng phổ biến`**), cap to 10 compact pills with clean horizontal wrap/scroll, and update search placeholder to clarify synonym-friendly free search (`Search name, role, school, or skills (e.g., Java, Postgres, React, AI)...`).
- **Scalable Searchable Job Picker in `Match to a Job Post` (Active & Unexpired Jobs ONLY!):**
  - Use `data.openJobs` returned by backend (falling back cleanly to `programs.filter(j => j.availability !== 'ARCHIVED' && (!j.applicationDeadline || new Date(j.applicationDeadline) >= new Date()))`) so **expired/closed jobs NEVER appear** in JD Match or Invite!
  - Replace the plain `<select>` with a clean **Searchable Job Picker** (`input` search box + clean popover list showing Job Title, Career Track, Deadline, Skill count) so HR with 30–100 jobs can find any open JD in 2 keystrokes!
- **Transparent Match Breakdown Tooltip/Strip on JD Match Cards:**
  - When `candidate.match.breakdown` is returned, display a crisp subtle 1-line breakdown (e.g. `Skills 48/65 · Role 15/20 · Readiness 15/15`) so HR immediately sees WHY the percentage is what it is!

### 5. Reuse Existing HR Email Templates in Talent Discovery `Invite` Dialog
- In `TalentDiscoveryView.jsx` (Invite Dialog):
  - Automatically load HR's existing `INVITE` templates from `GET /v2/enterprise/email-templates` (same API used by `DecisionEmailDialog.jsx`!), with a clean built-in default **Job Exploration & Application Invitation** template if none exist yet.
  - Let HR pick a **Template** from a clean selector (plus choose target **Open Job** — unexpired only, searchable if >6 jobs!), automatically interpolating `{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}` into the editable message preview (`maxLength={1500}`) so HR sends a polished invite in 2 clicks instead of typing from scratch!
  - Clearly note *"Sent to candidate's JobVibe Inbox & Notifications (private email remains protected)."*

---

## Verification & Handoff Requirements
1. Update/add Vitest tests (`round5PackBFeatures.test.jsx`, `profiles.test.jsx`, `EnterpriseAnalyticsPage.test.jsx`) verifying:
   - Prominent job title heading in `EnterpriseAnalyticsPage` when `scenarioId` is active; `Waiting for delivery` removed from `CandidateParticipants` Actions column.
   - `Shared CVs` heading consistency, `Copy profile link` button on `/profiles/:key`, and safe filename truncation styles.
   - Compact Talent Discovery cards (`Invite` label, Bookmark save/unsave + Saved panel, Searchable Job Picker filtering open unexpired jobs, Template selector pre-filling `Invite` dialog with interpolated candidate/job/company).
2. Run `npm run check` (`VITEST_MAX_WORKERS=2`) — 0 ESLint warnings, 100% Vitest PASS, clean `vite build`.
3. Run Playwright Chromium E2E verifying Desktop (`1440x900`) & Mobile (`390x844`) with a long CV filename (`HuynhGiaHan_AI-Engineer-Intern_2026_Final_LongName.pdf`) confirming ZERO horizontal overflow outside `.profile-panel--shared-cvs`!
4. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-26-dev2.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
