# TASK-06 — Frontend Wave 3: Header Avatar Menu, Job Card Polish, Candidate Profile, Career Quizzes & Enterprise Workspace

- **Owner:** DEV2 (Hydrogen XHigh)
- **Independent Reviewer:** DEV1
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read Wave 3 contracts first!)
- **Sync first:** Run `git merge jobvibe_refactor_plan` in `dev2_initialization_ready` so you start from integrated Wave 2 (`c824594`) + Wave 3 specs.

---

## 1. Objective & Scope

Deliver the final high-craft UX/UI polish wave before merging `jobvibe_refactor_plan` to `main`:
1. **Global Header & Circular Account Avatar Dropdown** (Student, HR, Admin) + move `How it works` to the end + slightly larger readable nav font + zoom/responsive resilience.
2. **IT Jobs Polish**: Auto-scroll to top on `Next page` / `First page`, tighter Title-to-Company spacing + concise experience requirement indicator on `JobListingCard`, and vibrant, eye-catching company monogram logos.
3. **Candidate Profile Fixes & Redesign**: Fix the zoom-out vertical bloat bug (`align-content: start`), merge `Saved Jobs` + `Following` into ONE intuitive `Saved & Following` tab with sub-tabs, remove the awkward `Agent memory` text link next to `+ Add section` (surface cleanly in Account Avatar dropdown ONLY when an active agent exists), add subtle color polish, and apply all Wave 2 P2 frontend fixes.
4. **Career Quizzes & Visual Results Redesign (`ui-ux-pro-max`)**: Deep-navy header banner matching Landing/Jobs, compelling high-value 2×2 quiz cards (compact non-bloated tags), and rich visual results analysis (Holland/top-trait hero, SVG radar/bar visual breakdown, actionable IT job links).
5. **Enterprise / HR Workspace Cohesive Redesign & Employer Guide Page**:
   - Unified deep-navy + brand-blue design tone matching Landing Page.
   - Rename `Experience library` → **`Explore Library`** (EN) / **`Kho bài Khám phá`** (VI).
   - Dedicated interactive **`/enterprise/guide`** page with collapsible Accordion/Toggle steps & FAQ (replaces old `View guide -> /#how-it-works` link).
   - Consistent, refined lighter-weight SaaS header typography across all 4 tabs (inspired by `Participation analytics` font weight, streamlined professional toolbar layout — NO oversized clunky headers; NO redundant big title on `Company profile`).
   - Fix Enterprise `CompanyProfilePage` layout: eliminate empty top gap, remove redundant `<- Enterprise workspace` back link, align Enterprise Breadcrumb cleanly inside the content pane instead of dangling above the sidebar!

---

## 2. Mandatory Pre-Work: UI/UX Pro Max

Run targeted `ui-ux-pro-max` searches before implementing:
- Career assessment / personality quiz landing + rich results visualization (`--domain ux`, `--domain chart`, `--stack react`)
- SaaS account avatar dropdown menu & responsive header (`--domain ux`)
- B2B enterprise dashboard sidebar & unified page header bar (`--domain ux`, `--domain color`)
- Accordion / interactive onboarding guide (`--domain ux`)

---

## 3. Exclusive File Ownership (DO NOT touch `backend/**`)

- `frontend/src/app/App.jsx` (add `/enterprise/guide` route under `EnterpriseShellOutlet`)
- `frontend/src/shared/layout/AppShell.jsx`, `Breadcrumbs.jsx`, `AppShell.test.jsx`
- `frontend/src/styles/jobvibe.css`, `frontend/src/styles/hcmute.css`, `frontend/src/styles/responsive.css` (scoped clean header/enterprise/responsive polish — do NOT break existing tests!)
- `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`, `components/JobListingCard.jsx`, `components/jobListingCard.css`, `components/CompanyAvatar.jsx`, `components/CompanyAvatar.css`, `components/JobDetailView.jsx`, `utils/jobPresentation.js`
- `frontend/src/features/profiles/CandidateProfilePage.jsx`, `CompanyProfilePage.jsx`, `Applications.jsx`, `profiles.css`, `profiles.test.jsx`
- `frontend/src/features/landing/components/JourneySection.jsx` (remove `void legacyIcons` lint suppression)
- `frontend/src/features/assessment/pages/VersionedAssessmentPage.jsx`, `components/AssessmentResult.jsx`, `components/ProfileAssessmentResult.jsx`, `assessment.css`, `pages/VersionedAssessmentPage.test.jsx`
- `frontend/src/features/enterprise/EnterpriseLayout.jsx`, `enterpriseLayout.css`, `EnterpriseGuidePage.jsx` (NEW), `enterpriseGuide.css` (NEW), `EnterpriseWorkspace.jsx`, `ExperienceLibraryPage.jsx`, `EnterpriseAnalyticsPage.jsx`, `enterpriseHub.css`, `enterpriseAnalytics.css`, and enterprise test files
- `frontend/src/shared/i18n/**` (complete EN & VI translations; preserve all shared test keys!)

---

## 4. Detailed Feature Specifications

### 4.1 Global Header & Circular Account Avatar Dropdown (`AppShell.jsx`, `jobvibe.css`, `hcmute.css`)
1. **Navigation Order & Typography:**
   - Order: `Home` → `Jobs` → `Career quizzes` → `[For enterprise / Enterprise workspace]` → **`How it works`** (ALWAYS LAST!).
   - Note: Keep `AppShell.test.jsx` passing (check existing assertions carefully!). When logged in as `STUDENT`, you may keep `My profile` accessible in the Account Avatar Dropdown (and check if any test asserts `My profile` in top nav — if tests expect it or if keeping it clean works, keep header uncrowded with `clamp(0.92rem, 1vw, 0.98rem)`, `white-space: nowrap`, flexible `gap`, and responsive media rules so zooming 75%–150% NEVER drops or overlaps header links!).
2. **Circular Account Avatar Dropdown (Top-Right when logged in — Student, Enterprise HR, Admin):**
   - Replace bare `"Sign out"` button on non-`/account` pages with a crisp **circular Avatar trigger button** (`40×40px`, high-contrast vibrant brand gradient with user's initials or uploaded avatar image if fetched + small subtle chevron, `aria-haspopup="menu"`, `aria-expanded`, keyboard `Escape` + outside-click close).
   - Dropdown menu header: `displayName`, role badge (`Ứng viên` / `Doanh nghiệp` / `Quản trị viên`), email if present.
   - Quick links by role:
     - **Student:** `My Profile` (`/dashboard`), `My CVs` (`/dashboard?tab=cv`), `Saved & Following` (`/dashboard?tab=saved`), `Applications` (`/dashboard?tab=applications`), `Activity` (`/dashboard?tab=activity`), plus **ONLY if `/v2/agents` returns an active assigned Student Agent**: `Jobi Memory` (opens `ApplicantMemoryDialog`!).
     - **Enterprise:** `Recruitment management` (`/enterprise`), `Explore Library` (`/enterprise/experiences`), `Candidates & evaluation` (`/enterprise/analytics`), `Company profile` (`/enterprise/profile`), `Employer Guide` (`/enterprise/guide`).
     - **Admin:** `Admin Studio` (`/admin`).
   - Bottom divider + **`Sign out` / `Đăng xuất`** (keep accessible role/name so logout flows & tests work seamlessly!).

### 4.2 IT Jobs Pagination Scroll + Card Polish + Vibrant Monograms
1. **Auto-Scroll to Top on Pagination (`CoreCatalogPage.jsx`):**
   - In `moveToCursor(cursor)`, scroll cleanly to the top (`window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'instant' : 'smooth' })`) so clicking `Next page` or `First page` immediately shows the top of the new job page!
2. **Card Tightness & Experience Requirement Cue (`JobListingCard.jsx`, `jobListingCard.css`, `jobPresentation.js`):**
   - Tighten gap between **Job Title** and **Company Name** (`gap: 2px–3px`, zero awkward whitespace between them — ref PO Image 1!).
   - Add a clean, small, scannable **experience requirement label** derived cleanly from `experienceLevel` / `difficulty`:
     - `Intern` / `Fresher` / `INTRODUCTORY` → VI: `Không yêu cầu kinh nghiệm` / EN: `No experience required`
     - `Junior` → VI: `Yêu cầu kinh nghiệm · Junior` / EN: `Experience required · Junior`
     - `Mid-level` → VI: `Yêu cầu kinh nghiệm · Mid-level` / EN: `Experience required · Mid-level`
     - `Senior` / `Lead` → VI: `Yêu cầu kinh nghiệm · Senior` (or `Lead`) / EN: `Experience required · Senior`
     - Render cleanly as a subtle compact meta cue/chip (without cluttering the card!).
3. **Vibrant Company Monogram Logos (`CompanyAvatar.css`):**
   - Upgrade all monogram tones (`tone-0`..`tone-5`) from pale washed-out pastel to **rich, modern, vibrant tech gradients with crisp white bold initials** (e.g., vibrant ocean blue `#0284C7 → #1D4ED8`, emerald teal `#059669 → #0D9488`, vivid indigo/violet `#4F46E5 → #7C3AED`, energetic coral/amber `#EA580C → #D97706`, deep magenta/rose `#DB2777 → #9333EA`, crisp navy/cyan `#0F294A → #0284C7`) so demo company cards immediately pop with personality and color!

### 4.3 Candidate Profile Fixes & Polish (`CandidateProfilePage.jsx`, `profiles.css`, `Applications.jsx`, `Breadcrumbs.jsx`)
1. **Fix Zoom-Out Vertical Bloat Bug (PO Images 2 & 3):**
   - Add `align-content: start; align-items: start;` on `.profile-page`, `.candidate-profile-page`, `.company-profile-page`, and ensure `.profile-tabs` has `align-self: start; height: auto;` and `.profile-tabs a` has fixed compact height (`min-height: 46px; padding: 10px 12px;`) so zooming out to 75% or wide screens NEVER stretches tabs or hero vertically!
2. **Merge `Saved Jobs` + `Following` into ONE Unified Tab (`Saved & Following` / `Đã lưu & Theo dõi`):**
   - Reduce main Candidate Profile tabs from 6 to **5 sleek tabs**:
     `Overview` | `My CVs` | `Activity` | **`Saved & Following`** (`?tab=saved`) | `Applications`
   - Backward-compatible routing: if URL is `?tab=following`, activate the `Saved & Following` tab and default its inner sub-tab to `Following`!
   - Inside `Saved & Following`: clean segmented switcher (`Việc làm đã lưu (N)` | `Công ty đang theo dõi (M)`) with live counts, smooth instant toggle, unified `JobListingCard` for Saved Jobs, and polished Followed Company cards (vibrant `CompanyAvatar`, open positions count, link to `/companies/:id`, Unfollow button).
   - **STRICT PRIVACY:** NEVER render Saved Jobs or Followed Companies in `SharedCandidateProfilePage` (`/profiles/:key`).
3. **Remove Awkward `Agent memory` Button on Candidate Hero:**
   - Remove the standalone `Agent memory` button sitting next to `+ Add section` in `CandidateProfilePage.jsx`!
   - Surface `Jobi Memory` / `Bộ nhớ Jobi` cleanly in the Account Avatar Dropdown ONLY when `/v2/agents` returns an active assigned Student Agent (zero dead `"unavailable"` links!).
4. **Overview Visual Enrichment & Wave 2 P2 Fixes:**
   - Add tasteful semantic accents to Candidate Overview cards (tinted header icons for About, Education, Projects, Skills; crisp skill chips; rich navy cover gradient matching Landing Page).
   - Apply Wave 2 P2 fixes cleanly:
     - `PublicCompanyProfilePage`: reset `followerDelta` immediately when `id` changes (no stale count across SPA navigation).
     - `JobDetailView`: use `formatDifficultyLabel(metadata.difficulty, t)` instead of raw `t(metadata.difficulty)`.
     - `Applications.jsx`: allow `Negotiable` / `Thỏa thuận` display when `salaryNegotiable: true`, use `localized({ title: entry.title, translations: entry.translations }, locale, 'title')` for VI job titles, and use `companyHasLogo` fallback to `/v2/public/company-profiles/{id}/media/logo` when `companyLogoUrl` is null!
     - Remove `void legacyIcons` (`JourneySection.jsx`) & `void CompanyAvatar` (`CompanyProfilePage.jsx`).

### 4.4 Career Quizzes & Visual Results Redesign (`VersionedAssessmentPage.jsx`, `AssessmentResult.jsx`, `ProfileAssessmentResult.jsx`, `assessment.css`)
Follow best practices from top career assessment platforms (16Personalities, O*NET, Coursera) & `ui-ux-pro-max`:
1. **Deep-Navy Hero Banner (matching Landing Page & IT Jobs):**
   - Full-width deep-navy gradient header (`#0D2444 → #163B6B`) with even square grid overlay, compact pill eyebrow (small, non-bloated!), clear value-driven H1 & subtitle explaining **why** taking a 3–5 minute quiz helps students discover matching IT roles and choose better Job Explore tasks, plus 3 compact inline value highlights (`Miễn phí · 3–5 phút`, `Gợi ý hướng IT phù hợp`, `Lưu kết quả vào hồ sơ`).
2. **Engaging 2×2 Quiz Cards:**
   - Distinct color-coded top border + vibrant tinted icon badge per quiz (`RIASEC` blue, `Interests` emerald, `Abilities` violet, `Work Activities` amber).
   - Show concise metadata (`~5 phút` / `~5 min`, `42 câu` / `Khám phá sở thích` — compact inline text, NOT bloated tag walls!), crisp pitch, clean `"Bạn nhận được gì"` outcome line, and aligned `Bắt đầu làm bài` / `Tiếp tục` + `Lịch sử` buttons (Guest triggers `AuthPromptDialog` naturally!).
3. **Rich Visual Results Analysis (`AssessmentResult.jsx` & `ProfileAssessmentResult.jsx`):**
   - **Result Hero Card:** Highlight the candidate's **Top Signal / Holland Code** (e.g., `I · R · C` / Top Trait badges with vivid accent colors + score rank), plain-language interpretation, and **Recommended IT Directions** rendered as clickable exploration cards/chips linking to `/simulations` (filtered by relevant keyword/track where clear!).
   - **Visual Breakdown (`AssessmentResult.jsx`):**
     - Render a crisp, accessible **SVG 6-axis Radar Chart (Hexagon)** for RIASEC scores alongside the **ranked horizontal dimension bars** (showing exact score, percentage, min–max range, and 1-line meaning per dimension — full text equivalents for WCAG AA!).
     - For `ProfileAssessmentResult.jsx` (Interests, Abilities, Work Activities): upgrade category cards with clear visual top-3 spotlight, ranked percentage progress bars, and actionable next steps linking to `/simulations`.
   - Keep the calm, honest self-reflection limitation callout (*not a diagnosis or hiring verdict*) and clear `Retake` + `Explore IT Jobs` actions!

### 4.5 Enterprise / HR Workspace Redesign & Dedicated Employer Guide (`EnterpriseLayout.jsx`, `EnterpriseGuidePage.jsx`, `EnterpriseWorkspace.jsx`, `ExperienceLibraryPage.jsx`, `EnterpriseAnalyticsPage.jsx`, `CompanyProfilePage.jsx`, CSS)
1. **Rename `Experience library` → `Explore Library` (EN) / `Kho bài Khám phá` (VI):**
   - Update sidebar navigation (`EnterpriseLayout.jsx`), page heading (`ExperienceLibraryPage.jsx`), Breadcrumbs (`Breadcrumbs.jsx`), Account dropdown, and i18n copy everywhere in Enterprise Workspace so HR never confuses it with "years of experience"!
2. **Dedicated Interactive Employer Guide Page (`/enterprise/guide` — `EnterpriseGuidePage.jsx`):**
   - Register route `<Route path="enterprise/guide" element={<EnterpriseGuidePage />} />` inside `EnterpriseShellOutlet` in `App.jsx` and add breadcrumb entry in `Breadcrumbs.jsx`.
   - Point sidebar tip link (`View guide` / `Xem hướng dẫn →`) directly to `/enterprise/guide` (replace `"job experience"` with `"Job Explore"` / `"bài Khám phá công việc"`!).
   - Build a clean, scannable, interactive SaaS guide page using **expandable Accordion / Toggle panels** (accessible `<button aria-expanded>` or styled `<details>` with smooth chevron toggle + `"Expand all / Collapse all"` control):
     - Section 1: **Tạo tin tuyển dụng & bài Khám phá từ JD (4 bước)** (upload/paste JD → AI gợi ý task & rubric → kiểm tra preview → đăng tuyển).
     - Section 2: **Quản lý Kho bài Khám phá (`Explore Library`)** (tái sử dụng bài chuẩn cho nhiều tin tuyển dụng, chế độ `CV + Khám phá` vs `Chỉ nộp CV`).
     - Section 3: **Đánh giá ứng viên dựa trên bằng chứng & phản hồi AI** (xem bài làm thực tế trước, đối chiếu rubric, duyệt bản nháp phản hồi AI cho cả ứng viên đậu & chưa phù hợp).
     - Section 4: **Tối ưu Hồ sơ doanh nghiệp** (hoàn thiện thông tin & logo để thu hút ứng viên theo dõi).
     - Section 5: **Câu hỏi thường gặp (FAQ)** (dạng toggle gọn gàng).
     - Direct quick-action buttons (`+ Tạo tin từ JD`, `Mở Kho bài Khám phá`, `Chỉnh sửa Hồ sơ công ty`).
3. **Cohesive Deep-Navy + Brand-Blue Enterprise Tone & Unified Page Headers across ALL 4 Tabs:**
   - **Enterprise Sidebar (`enterpriseLayout.css`):** Infuse JobVibe's deep navy (`#0D2444` / `#103458`) into the sidebar brand header block & active indicators, clean subtle borders, crisp contrast, matching Landing Page & IT Jobs visual identity!
   - **Breadcrumb Alignment in Enterprise Workspace:**
     - In `AppShell.jsx`, suppress the outer full-width `<Breadcrumbs />` on Enterprise workspace routes when `account?.role === 'ENTERPRISE'` (keep it for guest `/enterprise` intro page!).
     - Render `<Breadcrumbs role="ENTERPRISE" compact />` cleanly **at the top of `.enterprise-shell-content`** inside `EnterpriseLayout.jsx` so the path aligns directly above the workspace content (NO MORE dangling far-left breadcrumb above the sidebar as in PO Image 4!).
   - **Consistent Refined Page Header Typography (Tabs 1–3):**
     - Unify `EnterpriseWorkspace.jsx` (`Recruitment management`), `ExperienceLibraryPage.jsx` (`Explore Library`), and `EnterpriseAnalyticsPage.jsx` (`Candidates & evaluation`) to use a single clean SaaS workspace header pattern matching the lighter, sleek typography of `Participation analytics` (`font-size: clamp(1.35rem, 2vw, 1.6rem)`, `font-weight: 600`, `color: #0D2444`, tight spacing, optional inline concise subtitle, primary CTA cleanly aligned right — NO clunky oversized stacked headings!).
   - **Enterprise Company Profile (`/enterprise/profile` — fix PO Image 4!):**
     - **Remove** `<Link className="back-link" to="/enterprise">Enterprise workspace</Link>` (sidebar already navigates everywhere!).
     - **Remove** excessive top empty whitespace: when rendered inside `.enterprise-shell-content`, zero out redundant `.feature-page` / `.section-shell` top padding & `max-width` constraints (`padding: 0; width: 100%; max-width: 1120px; margin-inline: 0;`).
     - Do **NOT** add a big redundant page title above the Company Hero card (the Company Hero card with logo + company name + `Edit company profile` button IS the header!).
     - Restyle the unverified company notice from a puffy rounded oval pill into a sleek, compact inline info banner with icon.

---

## 5. Acceptance Criteria & Definition of Done

- [ ] `ui-ux-pro-max` skill invoked & key design decisions documented in handoff.
- [ ] Header: `How it works` is last; slightly larger readable nav font; zoom/responsive safe; circular Account Avatar Dropdown works for Student, Enterprise HR, and Admin (with role-specific links + Sign out).
- [ ] IT Jobs: clicking `Next page` / `First page` scrolls cleanly to top; tighter Title-to-Company spacing; concise experience requirement label on cards; vibrant colorful company monograms.
- [ ] Candidate Profile: zero vertical zoom-out bloat; unified `Saved & Following` tab with segmented switcher & counts (`?tab=following` redirects/activates smoothly); awkward `Agent memory` link removed from Hero; strictly private (hidden on `/profiles/:key`); Wave 2 P2 fixes applied.
- [ ] Career Quizzes: deep-navy hero banner, compelling 2×2 quiz cards, rich visual results analysis (SVG radar + ranked bars + clickable IT directions).
- [ ] Enterprise Workspace: `Explore Library` / `Kho bài Khám phá` renamed consistently; dedicated interactive `/enterprise/guide` page with toggles; unified deep-navy tone + refined lighter-weight SaaS headers across tabs; Enterprise Company Profile has zero top empty void, no `<- Enterprise workspace` back link, no big redundant title, and properly aligned breadcrumb inside content pane.
- [ ] Full EN & VI i18n coverage (0 missing keys, 0 lint warnings).
- [ ] `cd frontend; npm run check` passes (`eslint --max-warnings=0`, all Vitest tests updated & passing, production Vite build green).
- [ ] **Mandatory Real Browser User-Test** (Desktop `1440×900` + zoom-out check + Mobile `390×844`, EN & VI, Guest + Student + Enterprise HR):
  - Verify Header Avatar Dropdown (Student & HR), IT Jobs pagination scroll & card polish, Candidate Profile zoom-out & merged `Saved & Following` tab, Career Quizzes & Results visual display, Enterprise Workspace 4 tabs + `/enterprise/guide` toggles + Company Profile top spacing.
  - Verify `0` console errors, `0` horizontal overflow.
- [ ] Handoff written to `.agent/coord/handoffs/TASK-06-dev2.md`, committed to `dev2_initialization_ready`, and `[REVIEW_READY][TASK-06]` sent to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
