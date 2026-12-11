# TASK-02 — Frontend Redesign: Landing Page, IT Jobs Catalog & Job Detail (UI/UX Pro Max + EN/VI)

- **Owner:** DEV2 (Hydrogen XHigh)
- **Independent Reviewer:** DEV1
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (READ FIRST for locked API contract, terminology rules, and product direction)

---

## 1. Objective & Scope

Redesign and polish JobVibe's 3 core candidate discovery screens so the platform immediately reads as a **modern, trustworthy, high-craft Vietnamese IT recruitment platform** (benchmarking clarity & layout discipline against TopCV, LinkedIn, Indeed) while integrating **Job Explore (`Khám phá công việc`)** tastefully and without intimidating candidates:
1. **Landing Page** (`/`)
2. **IT Jobs Catalog Page** (`/simulations` & `/jobs`)
3. **Job Detail Page** (`/simulations/:slug`)

---

## 2. Mandatory Pre-Work: UI/UX Pro Max + Code Audit

Before writing any CSS or JSX:
1. **Read & run `.agents/skills/ui-ux-pro-max/SKILL.md`:**
   - Run `python ".agents/skills/ui-ux-pro-max/scripts/search.py"` with focused queries for:
     - IT recruitment job board visual direction / color palette & hierarchy (`--domain color`, `--domain ux`, `--stack react`),
     - Accessible filter sidebars, compact job cards, badge overflow, editorial job descriptions (`--domain ux`).
   - Read `.agents/skills/ui-ux-pro-max/references/quick-reference.md` relevant sections (Accessibility, Layout & Responsive, Typography & Color, Forms & Feedback).
2. **Respect JobVibe's actual stack:**
   - React 19 + Vite 8 + React Router 7 + `lucide-react` + **plain CSS with CSS custom properties** (`ui-tokens.css`, `jobvibe.css`, `hcmute.css`, `responsive.css`). **DO NOT install Tailwind or new packages.**
   - **Color direction (fixing the washed-out white + pale-blue complaint):**
     - Preserve JobVibe's deep navy / royal blue brand anchor (`#0D2444` / `#103458` / `#0072BD`),
     - Introduce intentional semantic accents with high WCAG AA contrast:
       - Emerald green (`#047857` ink on `#ECFDF5` soft surface, border `#A7F3D0`) for **salary** & **verified employer** (instant visual scanning like TopCV!),
       - Subtle warm amber/coral (`#B45309` on `#FEF3C7` or `#BE123C` on `#FFE4E6`) sparingly ONLY for high-signal badges (`Mới` / `Nổi bật` / `Hot` — never noisy!),
       - Crisp cool indigo/teal (`#1D4ED8` / `#0F766E` on `#EFF6FF` / `#F0FDFA`) for **Job Explore** badges & filter card so Explore is distinct yet calm,
       - Clean light canvas (`#F4F7FB`) behind crisp white (`#FFFFFF`) elevated cards with `1px solid #DCE5F0` borders so cards pop effortlessly from the background!
   - **NO emoji as icons** — use `lucide-react` exclusively.
   - **Pre-code critique:** If any requirement conflicts with existing shared layout (`AppShell`, `CoreSimulationPage`, `JobApplyModal`, or existing tests), note it and propose a clean solution before coding.

---

## 3. Exclusive File Ownership (DO NOT touch `backend/**`)

- `frontend/src/features/simulations/utils/jobPresentation.js` (NEW shared helper for salary, hours, location, workMode, company monogram, etc.)
- `frontend/src/features/simulations/api/simulationCatalogApi.js` (preserve all recruitment metadata fields on `normalizeSimulation`!)
- `frontend/src/features/landing/components/DiscoverySection.jsx`
- `frontend/src/features/landing/components/homeDiscovery.css`
- `frontend/src/features/landing/pages/LandingPage.jsx` (if needed)
- `frontend/src/features/landing/landingFlows.test.jsx` & `landingPage.test.js`
- `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`
- `frontend/src/features/simulations/pages/jobCatalog.css`
- `frontend/src/features/simulations/components/SimulationCatalog.jsx`
- `frontend/src/features/simulations/components/JobDetailView.jsx`
- `frontend/src/features/simulations/components/jobDetail.css`
- `frontend/src/features/simulations/pages/coreBrowse.test.jsx` (and new unit tests for `jobPresentation.js` & `JobDetailView`)
- `frontend/src/shared/i18n/landingRedesignMessages.js`, `workspaceMessages.js`, `coreMessages.js`, `simulationMessages.js`, `discoveryMessages.js` (add/update EN & VI copy cleanly without breaking unrelated keys!)

---

## 4. Detailed Screen Specifications

### 4.1 Shared Presentation Utilities (`jobPresentation.js`)
Create a pure, well-tested helper module used consistently across Landing Page, IT Jobs, and Job Detail:
- `formatSalary(job, t, locale)`:
  - `salaryNegotiable === true` → VI: `Thỏa thuận`, EN: `Negotiable`.
  - `VND`: format cleanly (e.g. `18 – 28 triệu` in VI, `18M–28M VND` in EN; single bound: `Từ 15 triệu` / `Tới 30 triệu`).
  - `USD`: format with commas and `$` (e.g. `$1,000 – $1,600`, `From $1,500`).
  - Missing salary → fallback cleanly (`Thỏa thuận` / `Negotiable` or omit where appropriate).
- `formatExploreHours(minutes, t, locale)`:
  - Converts minutes to clean hours (rounded to 0.5h step, min `0.5h`):
    - `60` → `~1 giờ` (VI) / `~1h` (EN)
    - `90` → `~1,5 giờ` (VI) / `~1.5h` (EN)
    - `120` → `~2 giờ` (VI) / `~2h` (EN)
  - NEVER display raw minutes like `90 minutes` or `390 minutes`!
- `getJobRoleTitle(job, locale)`: prefer recruitment role title (`localized(job, locale, 'targetRole') || localized(job, locale, 'title')`) cleanly.
- `getCompanyInitials(name)` + deterministic brand hue class so companies without an image logo render a crisp, colorful, balanced square monogram avatar (zero broken images!).
- `extractLocationOptions(jobs)`: derives clean unique location chips (`TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`, `Remote`, etc.) without duplicates.

### 4.2 Landing Page (`DiscoverySection.jsx` + `homeDiscovery.css` + `simulationCatalogApi.js`)
Fix every PO pain point:
1. **Fix `simulationCatalogApi.js`**: ensure `normalizeSimulation` retains `location`, `workMode`, `experienceLevel`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `experienceMode`, `skills`, `taskOutline`, `enterpriseId`.
2. **Hero background grid (PO #1)**: Replace uneven `background-size: 82px 54px` and lopsided mask in `.home-discovery::before` with a crisp, even **square grid** (`48px 48px`) and centered balanced fade mask over a refined deep-navy-to-brand-blue gradient.
3. **Recruitment-first Headline (PO #2)**:
   - Concise, punchy, immediately recognizable as an IT recruitment site, with Job Explore as the supporting value prop:
     - VI H1: `Tìm việc làm IT chất lượng — Khám phá công việc thực tế`
     - VI subtitle: `Ứng tuyển trực tiếp với các vị trí IT hàng đầu, hiểu rõ bài toán thực tế qua bài khám phá ngắn và tạo lợi thế vượt trội ngoài CV.`
     - EN H1: `Find Your Next IT Role — Explore the Real Work`
     - EN subtitle: `Apply to curated IT positions, preview real day-to-day tasks before you commit, and show employers skills beyond a CV.`
4. **Hero Search Bar with Location (PO #3)**:
   - Rounded high-contrast white search bar (ref TopCV Image 1):
     - Input: Keyword (chức danh, kỹ năng, công ty / job title, skill, company)
     - Select: **Địa điểm / Location** (`Tất cả địa điểm`, `TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`, `Remote`, plus any dynamic locations)
     - Select (desktop): Lĩnh vực / Career track (optional compact divider, collapses cleanly on mobile)
     - Primary CTA button (`Tìm kiếm` / `Search`) → navigates to `/simulations?q=...&location=...&careerTrack=...`.
5. **Hero Shortcuts + Rich Active-Hiring Slideshow (PO #4)**:
   - Left column: Clean IT category/track shortcuts (`Backend`, `Frontend`, `AI & Automation`, `Cloud & DevOps`, `Cybersecurity`, plus subtle link to optional `Trắc nghiệm nghề nghiệp / Career Quizzes`).
   - Right column: Upgraded Featured Company / Active Role Slideshow:
     - Each slide showcases a hiring position with: company logo (`contain`) + company name + `Đang tuyển` / `Hiring now` pill, bold job title, prominent **salary badge**, **location + work mode**, subtle `"Có bài Khám phá"` tag (only if not CV-only, without scary minutes!), and `"Xem chi tiết →"` cue, plus smooth prev/next, slide indicators (dots), and pause/play button (`prefers-reduced-motion` compliant).
6. **Featured Jobs Section (PO #5, #6, #7)**:
   - Header: **`Việc làm nổi bật`** (VI) / **`Featured Jobs`** (EN) on the left; **`Tất cả việc làm →`** (VI) / **`All Jobs →`** (EN) on the right (NEVER `"View all simulations"`!).
   - **Location Quick-Filter Bar** (ref TopCV Image 3): Filter pills (`Tất cả`, `TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`, `Remote`) + optional secondary filter/sort dropdown (`Mới nhất`, `Lương cao nhất`) — clicking a location pill filters the 9 featured cards smoothly and updates the `All Jobs →` link query string!
   - **3-Column Crisp Job Cards** (ref TopCV Image 3):
     - Top row: Company logo square (`48×48`, `object-fit: contain`, light border; monogram fallback) + concise 1–2 line Job Title + small Company Name underneath + restrained top badge when relevant (e.g., `Mới` or `Nổi bật`).
     - Bottom bar: Prominent emerald **Salary pill** + crisp neutral **Location pill** (with `MapPin` icon) + subtle `WorkMode` pill if space permits (e.g. `Hybrid` / `Remote`).
     - **STRICT PO RULE #7:** **DO NOT** display Job Explore duration (`minutes`/`hours`) or task count on Landing Page job cards! Keep them clean, inviting, low-friction recruitment cards.
     - Responsive: 3 cols desktop, 2 cols tablet, 1 col mobile (≥ 320px without horizontal scroll).

### 4.3 IT Jobs Catalog Page (`CoreCatalogPage.jsx` + `SimulationCatalog.jsx` + `jobCatalog.css`)
Redesign into a proper IT job board experience (ref TopCV Image 4):
1. **Top Full-Width Search Bar**:
   - Unified crisp bar: Keyword input (`Tìm theo vị trí, công ty, kỹ năng...`) + Location select + Career Track select + primary `Tìm kiếm` / `Search` button.
   - Syncs cleanly with URL search params (`q`, `location`, `careerTrack`, `experienceLevel`, `workMode`, `hasExplore`, `maxMinutes`, `sort`, `cursor`) so F5 reload and deep links preserve state!
2. **Result Header & Sort Bar**:
   - Left: Result count (`Tuyển dụng X việc làm IT` / `X IT Jobs available` using `page.totalCount ?? jobs.length`) + active filter chips with one-click remove (`×`) + `Xóa bộ lọc`.
   - Right: Sort selector (`Mới nhất` `NEWEST`, `Lương cao nhất` `SALARY_DESC`, `Sắp hết hạn` `DEADLINE_ASC`, `Mặc định` `ID_ASC`).
3. **2-Column Content Layout (Left Filter Sidebar ~280px + Right Job List)**:
   - On mobile (`<= 960px`), collapsible `"Bộ lọc nâng cao"` toggle/drawer so filters never crush the job list!
   - **Left Sidebar — Card 1: `Bộ lọc tuyển dụng` / `Job Filters`**:
     - `Địa điểm` / `Location` (radio/pills: Tất cả, TP. Hồ Chí Minh, Hà Nội, Đà Nẵng, Remote)
     - `Cấp bậc` / `Experience level` (Intern, Fresher, Junior, Mid-level, Senior, Lead)
     - `Hình thức làm việc` / `Work mode` (Tất cả, Onsite, Hybrid, Remote)
     - `Chuyên môn` / `Career track` (dynamic from published IT tracks)
     - Clear filters button.
   - **Left Sidebar — Card 2 (SEPARATE, COMPACT & NEAT — PO #1): `Khám phá công việc` / `Job Explore`**:
     - Distinct subtle accent border/header icon (`Compass` / `Sparkles`) explaining in 1 short line: *"Lọc theo bài thực hành đi kèm JD"* / *"Filter by practical role preview"*.
     - `Hình thức ứng tuyển` / `Hiring format`:
       - `Tất cả` / `All jobs` (`hasExplore=""`)
       - `Có bài Khám phá công việc` / `Includes Job Explore` (`hasExplore="true"`)
       - `Chỉ nộp CV` / `CV only` (`hasExplore="false"`)
     - `Thời lượng khám phá` / `Explore duration` (shown/enabled when not `CV only`):
       - `Tất cả`, `≤ 1 giờ` (`60`), `≤ 1,5 giờ` (`90`), `≤ 2 giờ` (`120`), `≤ 3 giờ` (`180`).
   - **Right Column — Horizontal Scannable Job Cards (`variant="core"`)** (ref Image 4):
     - Full-width clean cards (compact vertical padding — zero wasted whitespace!):
       - Left: Company logo box (`64×64`, `object-fit: contain`, padded white frame or monogram fallback).
       - Middle:
         - Job Title (bold, navy `#0F294A`, 1–2 lines) + Company Name (muted slate).
         - Recruitment metadata chips: Location (`MapPin`), Experience Level (`Briefcase`), Work Mode (`Building2` / `Laptop`), and up to 3–4 compact tech skill tags (`+N` overflow).
         - Bottom subtle row: Deadline (`Hạn nộp: ...`) + **Restrained Job Explore pill** (PO #2):
           - If job has Explore: calm soft indigo/teal pill `Khám phá công việc · ~1.5 giờ` (or `Job Explore · ~1.5h`) — clean, informative, NOT loud or intimidating!
           - If `CV_ONLY`: clean neutral pill `Chỉ nộp CV` / `CV only`.
       - Right column on card: Prominent **Salary** in emerald green (`18 – 28 triệu` / `$1,200 – $2,000` / `Thỏa thuận`) + clear secondary CTA indicator (`Xem chi tiết →` / `View job →`).
     - All 5 states cleanly designed: `loading` (matching horizontal skeletons), `error` (retry), `empty`, `no-match` (clear filters), `ready` + pagination (`Trang đầu` / `Trang tiếp`).

### 4.4 Job Detail Page (`JobDetailView.jsx` + `jobDetail.css`)
Fix every PO pain point from Image 5:
1. **Fix oversized H1 & remove course blurb**:
   - Explicitly scope `.job-detail-page .job-detail-hero h1` so global `.feature-page h1` (`4.6rem`) NEVER overrides it! Target crisp `clamp(1.35rem, 2.2vw, 1.75rem)`, `font-weight: 700`, `line-height: 1.3`, sans-serif (just like LinkedIn / Indeed / TopCV).
   - **Remove** the small course-style `leadSummary` paragraph (`"Learn web application... in this job simulation on Forage"`) under the title!
   - Fix `.job-detail-company-logo img` and `.job-company-card-logo img` to `object-fit: contain; padding: 5px;` (NO MORE cropped `"AC"` Datacom logo!).
   - Clean Recruitment Hero Pills: prominent Emerald **Salary**, **Location & Work Mode**, **Experience Level**, **Deadline** — remove `INTRODUCTORY` and `~90 min` course pills from the Job Title header!
   - Primary CTA (`Ứng tuyển ngay` / `Apply now`) + Save Job button cleanly aligned on the right.
2. **Strict Tab Separation (Indeed / LinkedIn / TopCV style)**:
   - Tab 1: **`Mô tả công việc (JD)`** / **`Job Description (JD)`**:
     - Use bilingual JD text: `localized(metadata, locale, 'jobDescription') || metadata.jobDescription || localized(metadata, locale, 'introduction') || localized(metadata, locale, 'summary')`.
     - Render JD as **clean, readable editorial text** with proper spacing, clear section headings (with subtle left accent bar or bottom hairline), comfortable `15px–16px` line-height `1.7`, crisp bullet list spacing — **REMOVE `.job-jd-section--card` boxy cards around every JD paragraph!**
     - Render `Tech stack & skills` cleanly as a neat section inside the JD flow.
     - **REMOVE the embedded `Job experience task outline` card from Tab 1!** (Do NOT mix Explore tasks into the JD tab!).
     - At the bottom of Tab 1, keep ONLY a slim, clean action strip: `"Ứng tuyển vị trí này"` (`Apply now`) + if `!isCvOnly`, a subtle secondary link `"Xem trước bài Khám phá công việc (~1,5 giờ) →"` that switches smoothly to Tab 2.
   - Tab 2 (when `!isCvOnly`): **`Khám phá công việc`** / **`Job Explore`** (label shows hours e.g. `Khám phá công việc (~1,5 giờ)` / `Job Explore (~1.5h)`, NO `"minutes"`, NO `"experience"` confusion!):
     - Explains clearly what the candidate will explore, compact info bar (Duration in **hours**, Structure `2 Task + Quick Quiz`, Open-book / Closed-book), Included Tasks list, What You Will Explore, Skills Practiced, and clear Apply note (`Chọn CV trước khi bắt đầu bài khám phá`) + Apply CTA.
3. **Right Sidebar**:
   - Card 1: `Thông tin chung` / `Position Highlights` — Salary (emerald highlight), Work Location & Mode, Experience Level, Deadline, Hiring Format (`CV + Khám phá công việc (2 bài)` / `CV + Job Explore (2 tasks)` or `Chỉ nộp CV`), Career Track.
   - Card 2: `Về doanh nghiệp` / `About <Company>` — fixed `contain` logo (or monogram), Verified badge, concise about text, Industry, Company Size, Headquarters, Website, `Xem trang công ty →`.

---

## 5. Graceful Coordination While Running in Parallel with DEV1

- DEV1 is simultaneously implementing backend support for `location`, `hasExplore`, `maxMinutes`, `SALARY_DESC`, `totalCount`, and `V49` enriched seed data.
- Write frontend code against the **Locked API Contract in `.agent/coord/BOARD.md`** so that:
  - It sends `location`, `hasExplore`, `maxMinutes`, `sort=SALARY_DESC` to `/v2/scenarios?paged=true`, AND
  - It handles missing `totalCount` gracefully (`page.totalCount ?? jobs.length`), handles missing `salary`/`location` gracefully without crashing, and renders great with both old and new data!
- Keep `CoreSimulationPage.jsx` and `JobApplyModal.jsx` apply flows 100% intact (do not break Apply / Save Job / Bookmark / Auth redirects!).

---

## 6. Acceptance Criteria & Definition of Done

- [ ] `ui-ux-pro-max` skill invoked & findings applied (record key queries/decisions in handoff).
- [ ] Landing Page: even square hero grid, recruitment-first headline, search bar with Location, rich company/role slideshow, `Việc làm nổi bật` / `Featured Jobs` + `All Jobs →` / `Tất cả việc làm →`, location quick-filter pills, vibrant scannable recruitment cards with **ZERO** Explore time/task badges.
- [ ] IT Jobs Page: full search bar, result count + sort (`Mới nhất`, `Lương cao nhất`, `Sắp hết hạn`, `Mặc định`), left recruitment filter card + **separate compact Job Explore filter card**, horizontal space-efficient job cards with subtle restrained Explore tag (in hours!) and prominent emerald salary.
- [ ] Job Detail Page: balanced H1 size (NOT oversized!), NO course summary blurb under title, uncropped company logos (`object-fit: contain`), clean editorial text JD in Tab 1 (no boxy cards, no mixed task outline), dedicated `Khám phá công việc` / `Job Explore` Tab 2 using hours.
- [ ] Full EN & VI localization with zero leftover `"View all simulations"`, `"minutes"` on job cards/tabs, or `"experience"` confusion for Explore.
- [ ] Automated gates pass: `cd frontend; npm run check` (ESLint 0 warnings + all Vitest unit/component tests updated & passing + production Vite build green).
- [ ] **Mandatory Real Browser User-Test** (on running app via Vite dev/preview or Docker gateway):
  - Visit `/`, `/simulations`, and `/simulations/:slug` on **Desktop (1440px)** and **Mobile (390px)** — zero horizontal scroll, zero broken/cropped logos, zero console errors, zero unexpected 4xx/5xx network errors.
  - Test search from Landing Page (keyword + location) → lands on `/simulations` with filters applied.
  - Test Location pills on Landing Page Featured Jobs.
  - Test Sidebar recruitment filters + separate Job Explore filter card + Sort dropdown + Clear filters + F5 reload on `/simulations`.
  - Test Job Detail Tab 1 (JD) ↔ Tab 2 (Job Explore), Apply button opens modal/flow, EN ↔ VI language switcher updates every screen cleanly.
- [ ] Handoff report written to `.agent/coord/handoffs/TASK-02-dev2.md` with full 10-point summary & real browser verification evidence.
