# TASK-04 — Frontend Wave 2: Strict UAT Fixes, Unified Job Cards, Company Follow, Career Quizzes & Candidate Profile

- **Owner:** DEV2 (Hydrogen XHigh)
- **Independent Reviewer:** DEV1
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read Wave 2 locked contracts first!)
- **Sync first:** Run `git merge jobvibe_refactor_plan` in `dev2_initialization_ready` so you start from integrated Wave 1 + Wave 2 specs.

---

## 1. Objective & Scope

Address **every single Product Owner UAT finding from Round 1** and elevate the candidate experience across **7 interconnected screens**:
1. **Landing Page** (single-line hero headline/subtitle + modernized `How It Works` with graceful guest auth prompt)
2. **IT Jobs (`/simulations`)** (TopCV-inspired colored navy search banner, properly aligned inline search bar & Sort row, compact sidebar checkboxes with `"Xem thêm"` & clean inline Job Explore radios, decluttered horizontal Job Cards with larger logo, clickable company name, heart save icon, NO `"View job ->"` button)
3. **Job Detail (`/simulations/:slug`)** (Company Card ABOVE Position Highlights with larger logo & trimmed about, Position Hero stripped of redundant company tags, vertically centered Apply button, bottom-right icon-only Heart save button, clean subtle round bullets in JD, NO redundant `<- Back` link, updated `JobApplyModal` Step 2 wording)
4. **Company Public Profile (`/companies/:id`)** (NO redundant `<- Back` link, larger avatar, `+ Follow / + Theo dõi` button with follower count, complete company info + rich about, open jobs rendered using the unified `JobListingCard`)
5. **Career Quizzes (`/assessment`)** (Guest-friendly browsing — NO ugly login-wall error! Natural sign-in prompt dialog only when clicking Start/History + polished modern layout consistent with JobVibe design system)
6. **Candidate Profile (`/dashboard`)** (Private-only `Saved Jobs` using unified `JobListingCard`, new private `Followed Companies` tab — strictly hidden from public `/profiles/:key`!, upgraded `Applications` with explicit `"Track application"` / `"Xem tiến độ & chi tiết"` button & symmetrical balanced progress rail)
7. **Wave 1 P2 Frontend Fixes** (`"1 IT Job available"` singular, canonical location pill highlight for URL aliases, `!isCvOnly` guard on Job Detail Tab 2, hide `"Sign in is required"` hint when authenticated, localized `TaskOutline` titles/descriptions when available).

---

## 2. Mandatory Pre-Work: UI/UX Pro Max + Root Cause Fix for CSS Collisions

Before editing:
1. Run targeted `ui-ux-pro-max` queries (`.agents/skills/ui-ux-pro-max/scripts/search.py`) for:
   - Compact filter sidebar checkboxes/radios + search banner alignment (`--domain ux`)
   - Clean horizontal stepper / application progress tracker (`--domain ux`)
   - Assessment / quiz card grid gallery (`--domain ux`, `--stack react`)
   - Auth prompt modal dialog best practices (`--domain ux`)
2. **CRITICAL CSS BUGS TO FIX (observed directly in PO's Round 1 screenshots!):**
   - On `/simulations`: global `.core-flow label` / `.job-catalog-filters label` made `<label>` a vertical grid, forcing search icons ABOVE inputs, making the Search button abnormally tall, and stacking radio inputs ABOVE text inside giant rectangular boxes in `Job Explore`!
   - **Rule:** Scope every search control, radio item, and checkbox item with explicit `display: flex; flex-direction: row; align-items: center; gap: 8px;` and explicit compact heights (`input/select/button = 44px` inside search bar; `radio/checkbox` rows compact `min-height: 32px`, NO giant bordered boxes around radio buttons!).

---

## 3. Exclusive File Ownership (DO NOT touch `backend/**`)

- `frontend/src/shared/ui/AuthPromptDialog.jsx` & `AuthPromptDialog.css` (NEW reusable sign-in prompt modal for guest member-actions)
- `frontend/src/shared/layout/Breadcrumbs.jsx` (add `following: 'Following'` for `/dashboard?tab=following`)
- `frontend/src/features/landing/components/DiscoverySection.jsx`, `JourneySection.jsx`, `homeDiscovery.css`
- `frontend/src/features/simulations/components/JobListingCard.jsx` & `jobListingCard.css` (NEW unified job card shared across IT Jobs, Company Profile, and Candidate Saved Jobs — or integrated cleanly into `SimulationCatalog.jsx`)
- `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`, `jobCatalog.css`, `CoreSimulationPage.jsx`
- `frontend/src/features/simulations/components/SimulationCatalog.jsx`, `JobDetailView.jsx`, `jobDetail.css`, `JobApplyModal.jsx`
- `frontend/src/features/simulations/utils/jobPresentation.js`
- `frontend/src/features/profiles/CompanyProfilePage.jsx`, `CandidateProfilePage.jsx`, `Applications.jsx`, `ProfileExperienceList.jsx`, `profileApi.js`, `profiles.css`, `applications.css`
- `frontend/src/features/assessment/pages/VersionedAssessmentPage.jsx`, `hooks/useVersionedAssessment.js`, `assessment.css`
- `frontend/src/shared/i18n/discoveryMessages.js` (and related i18n message files as needed, preserving all existing shared keys!)
- Associated frontend test files (`landingFlows.test.jsx`, `coreBrowse.test.jsx`, `JobDetailView.test.jsx`, `profiles.test.jsx`, assessment tests, etc.)

---

## 4. Detailed Screen-by-Screen Specifications

### 4.1 Reusable `AuthPromptDialog` (Best-Practice Guest Gate)
When a guest (not signed in) clicks a member-only action (`Start quiz`, `Quiz history`, `Save job` heart, `+ Follow` company, or `How It Works` Activity/Applications quick link):
- Do **NOT** render a raw ugly error message or dump them abruptly without explanation!
- Open a crisp, friendly `AuthPromptDialog` (using shared `Dialog.jsx` + `Button.jsx`):
  - Contextual title & 1-sentence reason (e.g., *"Đăng nhập để lưu việc làm yêu thích"*, *"Đăng nhập để theo dõi công ty"*, *"Đăng nhập để bắt đầu trắc nghiệm & lưu kết quả"*).
  - Primary CTA: **`Đăng nhập / Đăng ký`** / **`Sign in / Sign up`** navigating to `/account?next=<currentPathAndQuery>` (check `AccountPage.jsx` / `AuthenticationForm` for exact return-redirect param name — preserve existing redirect mechanism!).
  - Secondary CTA: **`Để sau`** / **`Not now`** (closes cleanly, keeps user right where they were!).

### 4.2 Landing Page (`DiscoverySection.jsx`, `JourneySection.jsx`, `homeDiscovery.css`)
1. **Hero Single-Line Headline & Subtitle (Desktop):**
   - Keep the Vietnamese `"Tìm việc làm IT chất lượng"` recruitment feel!
   - Shorten copy + widen heading container (`max-width: none` / smart `clamp`) so on Desktop (`>= 1024px`) BOTH H1 and subtitle sit cleanly on **1 single crisp line each** (wrapping naturally only on narrow tablet/mobile):
     - EN H1: `Find IT Jobs — Explore the Real Work`
     - EN subtitle: `Apply to verified IT roles, preview real tasks, and stand out beyond a CV.`
     - VI H1: `Tìm việc làm IT chất lượng — Khám phá công việc thực tế`
     - VI subtitle: `Ứng tuyển vị trí IT minh bạch lương, trải nghiệm bài toán thực tế và ghi điểm vượt trội ngoài CV.`
2. **`How It Works` (`JourneySection.jsx` + `homeDiscovery.css`):**
   - Modernize content & visual styling to match JobVibe's crisp navy/blue/emerald system and reflect current product reality:
     1. **Chọn vị trí IT phù hợp** (`Browse IT Jobs` → `/simulations`) — Đọc JD minh bạch lương, địa điểm và yêu cầu kỹ thuật thực tế.
     2. **Chọn CV & làm bài Khám phá** — Thử sức với bài toán ngắn sát JD (hoặc nộp CV trực tiếp ở các vị trí Chỉ nộp CV).
     3. **Theo dõi tiến độ hồ sơ** (`Track Applications` → `/dashboard?tab=applications`, triggers `AuthPromptDialog` gracefully if guest!) — Nắm rõ các mốc doanh nghiệp tiếp nhận, xem xét và gửi lời mời.
     4. **Nhận phản hồi rõ ràng từ HR** — HR đánh giá dựa trên bài làm thực tế kèm bản nháp phản hồi hỗ trợ từ AI giúp bạn biết điểm mạnh và hướng cải thiện.
   - Clean, balanced 4-column card row (uniform height, consistent icon badges, crisp borders, subtle hover) + refined slim info strip below explaining AI-assisted HR feedback clearly without outdated `"plans to use"` wording.

### 4.3 IT Jobs Page (`/simulations` — `CoreCatalogPage.jsx`, `SimulationCatalog.jsx`, `JobListingCard.jsx`, `jobCatalog.css`)
Reference TopCV Image 3 closely for proportions, alignment & scannability, using JobVibe's **deep navy blue palette** (`#0D2444 → #163B6B`):
1. **Top Colored Search Banner (REMOVE plain `"IT Jobs / Explore verified..."` block!):**
   - Full-width deep-navy banner (same visual DNA as Landing Page hero, compact height ~76–88px) containing a single crisp white rounded inline search bar:
     - `[Specialty / Danh mục nghề dropdown]` | `[Search icon + Keyword input]` | `[MapPin icon + Location dropdown]` | `[Search / Tìm kiếm primary button]`
     - **CRITICAL ALIGNMENT CHECK:** Icons MUST sit **horizontally inline** (`display: flex; align-items: center`) on the exact same vertical center as inputs and button (`height: 44px` uniform across all 4 slots!). Zero icons floating above inputs! Zero oversized tall Search button!
2. **Result Count & Inline Sort Row:**
   - Directly below banner (with Breadcrumb `Home > Jobs` neatly above or integrated):
     - Left: `Tuyển dụng 15 việc làm IT` / `15 IT Jobs available` (and singular **`1 IT Job available`** when `totalCount === 1`!).
     - Right: **`Sort by`** label **horizontally inline** with the `<select>` (`display: inline-flex; align-items: center; gap: 8px; white-space: nowrap`), NEVER stacked vertically!
3. **Left Sidebar Filters (Compact, Clean, Balanced — ref TopCV Image 3!):**
   - **Card 1: `Bộ lọc nâng cao` / `Job Filters`:**
     - **Location (`Địa điểm`)**: compact inline radio list (`Tất cả`, `TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`, `Remote` — highlight active item using `canonicalLocationKey(...)` so URL aliases like `?location=Ho%20Chi%20Minh` stay synced!).
     - **Specialty (`Theo danh mục nghề`)**: compact small square checkboxes (`15px × 15px`) with small readable text (`0.84rem`), **showing top 5 items by default + `"Xem thêm"` / `"Show more"` (`"Thu gọn"` / `"Show less"`) toggle** (NO giant wrapped pill wall!). Keep single-select toggle or clean toggle behavior compatible with `careerTrack` backend param (clicking checked box unchecks to All; clicking another switches cleanly — or document behavior clearly).
     - **Experience Level (`Kinh nghiệm / Cấp bậc`)**: compact 2-column checkbox/radio grid (ref TopCV Image 3!) or neat compact dropdown.
     - **Work Mode (`Hình thức làm việc`)**: clean compact select or inline radios (`Tất cả`, `Tại văn phòng`, `Kết hợp`, `Từ xa`).
   - **Card 2: `Khám phá công việc` / `Job Explore` (SEPARATE, COMPACT, NEAT — fix Image 4 bug!):**
     - **NO giant rectangular bordered boxes around each radio option!**
     - Render **`Hình thức ứng tuyển` / `Hiring format`** as a **clean, compact inline radio list** (`display: flex; align-items: center; gap: 8px; padding: 5px 0`):
       - `(•) Tất cả` / `All jobs`
       - `( ) Có bài Khám phá công việc` / `Includes Job Explore`
       - `( ) Chỉ nộp CV` / `CV only`
     - Render **`Thời lượng khám phá` / `Explore duration`** as a neat compact inline radio list or sleek small segmented/chip row (`Tất cả`, `≤ 1 giờ`, `≤ 1,5 giờ`, `≤ 2 giờ`, `≤ 3 giờ` — disabled cleanly with subtle helper text when `Chỉ nộp CV` is selected).
4. **Unified Horizontal `JobListingCard` (used on IT Jobs, Company Profile, and Candidate Saved Jobs!):**
   - **Larger Company Avatar:** `72×72px` square frame (`object-fit: contain; padding: 6px; border-radius: 12px` + crisp brand monogram).
   - **Decluttered Layout (ref TopCV Image 3):**
     - Top line: Bold Job Title (navy `#0F294A`, max 2 lines) on left + prominent Emerald **Salary** (`18 – 28 triệu` / `$2,200 – $3,400` / `Thỏa thuận`) top-right!
     - Second line: **Clickable Company Name** (`<Link to={"/companies/" + job.enterpriseId}>`, subtle hover underline & color shift — clicking navigates to Company Profile!).
     - Third line (concise, essential chips ONLY — **REMOVE cluttered 4–5 tech skill pill row from card exterior!**): `Location` (`MapPin`), `Experience Level`, `Work Mode` (max 3 crisp neutral pills).
     - Bottom line: Left shows `Deadline` + tasteful restrained **Job Explore pill** (`Khám phá · ~1,5 giờ` / `Job Explore · ~1.5h` or `Chỉ nộp CV` / `CV only`); Right shows a **clean Heart icon button** (`aria-label="Save job"` / `"Unsave job"`, filled rose/emerald/blue when saved, opens `AuthPromptDialog` when clicked by guest!).
     - **NO `"View job ->"` text button!** Clicking anywhere on the card navigates to `/simulations/:slug`, while clicking the Company Name navigates to `/companies/:id` and clicking the Heart button toggles save (`e.stopPropagation()`, no invalid nested `<a>` tags — use stretched-link CSS on the title `<Link>` + `position: relative; z-index: 2` on the Company `<Link>` and Heart `<button>`!).

### 4.4 Job Detail Page (`/simulations/:slug` — `JobDetailView.jsx`, `jobDetail.css`, `CoreSimulationPage.jsx`, `JobApplyModal.jsx`)
1. **Remove redundant `<- Back to jobs` link** (top Breadcrumb `Home > Jobs > Job details` already handles navigation cleanly!).
2. **Right Sidebar Order & Polish:**
   - **Card 1 (TOP): Company Card (`Về doanh nghiệp` / Company Summary):**
     - **Move ABOVE Position Highlights!**
     - Larger company avatar (`56×56px`, `object-fit: contain` + monogram), company name (links to `/companies/:id`) + `Verified employer` badge.
     - **Trim/omit long `about` paragraph** in this sidebar card (show concise facts: Industry, Company Size, Headquarters, Website + `Xem trang công ty →` / `View company page →`, keeping the card compact and scannable!).
   - **Card 2 (BELOW): Position Highlights (`Điểm nhấn vị trí`):**
     - Clean aligned spec rows (Compensation, Work location, Experience level, Deadline, Hiring format `CV + Job Explore` / `CV only`, Career track). Ensure long location values wrap cleanly without awkward orphan words.
3. **Top Position Hero Card (Focused 100% on the Role!):**
   - **REMOVE** company avatar, company name, `Verified employer` pill, and `IT · Track` pill from the top Position Hero card (already displayed cleanly in the Company Card right beside it!).
   - Left column: Clean compact **Job Title H1** (`clamp(1.35rem, 2.2vw, 1.7rem)`) + key recruitment pills (**Emerald Salary**, **Location & Work Mode**, **Experience Level**, **Deadline**).
   - Right column:
     - **`Apply now` / `Ứng tuyển ngay` primary button vertically centered** in the hero card (balanced alignment, NOT glued to top edge!).
     - Hide `"Sign in is required to save your progress."` hint when user is already authenticated (`role === 'STUDENT'` / `savedList.data != null`)!
     - **Bottom-right corner of hero card:** Clean **icon-only Heart button** (circular/rounded subtle border `40×40px`, **NO text label**, `aria-label` + `aria-pressed` accessible!). Clicking saves/unsaves for signed-in Student (with filled heart state) or opens `AuthPromptDialog` naturally for Guest!
4. **JD Tab 1 (`Mô tả công việc (JD)`) & Explore Tab 2 (`Khám phá công việc`):**
   - **Replace green `Check` icons on JD bullet items** with **subtle, clean round dot bullets** (`•` CSS circle `5px × 5px` in muted slate/navy — calm, refined, LinkedIn/Indeed editorial style!).
   - Guard Tab 2 rendering with `!isCvOnly && activeTab === 'explore'` (reset `activeTab` to `'jd'` when `catalog.id` changes!).
   - Localize `TaskOutline` titles & descriptions using `localized(tk, locale, 'title')` & `localized(tk, locale, 'description')` (works automatically with DEV1's `TaskOutline.translations`!).
   - Update **`JobApplyModal.jsx`** Step 2 labels so `"job experience"` / `"min"` align with `"Job Explore"` / `"Khám phá công việc"` and hours (`formatExploreHours`).

### 4.5 Company Public Profile Page (`/companies/:id` — `CompanyProfilePage.jsx`, `profiles.css`)
1. **Remove redundant `<- Back to catalog` link** (top Breadcrumb `Home > Jobs > Company profile` is sufficient!).
2. **Hero Upgrade:**
   - **Larger company avatar** (`88–96px`, crisp white padded frame, `object-fit: contain` + monogram fallback).
   - Display Industry, Open Jobs count, and **Follower count** (`X người theo dõi` / `X followers`).
   - Add **`+ Theo dõi` / `+ Follow`** button in Hero actions (`role === 'STUDENT'` toggles `PUT/DELETE /v2/me/followed-companies/{id}` and switches to `Đang theo dõi` / `Following` with `Check` icon & live count update; Guest opens `AuthPromptDialog`!).
3. **Body Layout:**
   - Left/Main: Rich `About the company` (`Giới thiệu công ty`, multi-paragraph readable spacing) + **`Vị trí đang tuyển` / `Open Positions`** rendered with the **unified `JobListingCard`** (same look as IT Jobs: salary, location, level, Explore hours, heart save button, whole-card click!).
   - Right/Sidebar: Complete `Company Information` (`Thông tin doanh nghiệp`: Industry, Company Size, Headquarters/Location, Website link) + Google Map section.

### 4.6 Career Quizzes Page (`/assessment` — `VersionedAssessmentPage.jsx`, `useVersionedAssessment.js`, `assessment.css`)
1. **Guest-Friendly Browsing (CRITICAL):**
   - Update `useVersionedAssessment.js` so `assessmentApi.catalog()` (`/v2/assessment-types`) loads FIRST and independently from `assessmentApi.actor()` (`/v2/me`).
   - If `/v2/me` returns `401` (Guest), do **NOT** set page `error`! Set `isAuthenticated: false`, `owner: null`, `ready: true`, and display all 4 Career Quizzes cleanly so guests can read descriptions and instructions naturally!
   - When a guest clicks **`Start quiz` / `Bắt đầu`** or **`Quiz history` / `Lịch sử`**, open `AuthPromptDialog` (`"Đăng nhập để làm trắc nghiệm & lưu kết quả"` → `/account?next=/assessment`) instead of failing!
   - For authenticated Students, preserve 100% of existing start/resume/autosave/conflict/submit/result/history behavior!
2. **Visual & Layout Polish (`ui-ux-pro-max`):**
   - Redesign `/assessment` header + 2×2 Career Quiz cards to match JobVibe's polished navy/blue/emerald/teal visual language (cohesive header banner or crisp centered intro, clean elevated white cards on `#F4F7FB` canvas, refined icons, balanced spacing, clear `"Cách trả lời"` callout, aligned action buttons, responsive 2-col desktop / 1-col mobile, and update bottom link from `"Explore IT simulations"` → `"Khám phá việc làm IT"` / `"Explore IT Jobs"`!).

### 4.7 Candidate Profile (`/dashboard` — `CandidateProfilePage.jsx`, `Applications.jsx`, `applications.css`, `profiles.css`)
1. **Saved Jobs tab (`/dashboard?tab=saved`):**
   - Rename label clearly (`Việc làm đã lưu` / `Saved Jobs`) and render using the **unified `JobListingCard`** (with salary, location, Explore hours, clickable company name, and filled Heart unsave toggle).
2. **NEW Private `Followed Companies` tab (`/dashboard?tab=following`):**
   - Add tab **`Công ty đang theo dõi` / `Following`** (with `Building2` or `Heart` icon) in `CandidateProfilePage.jsx` + `Breadcrumbs.jsx`.
   - Fetches `GET /v2/me/followed-companies` (graceful empty state with CTA `"Khám phá việc làm IT"` / `"Browse IT Jobs"` + graceful fallback if backend returns 404 before merge).
   - Lists followed companies with crisp `CompanyAvatar`, company name linking to `/companies/:id`, industry, location, open jobs count, and `Bỏ theo dõi` / `Unfollow` button (`DELETE /v2/me/followed-companies/{id}`).
   - **STRICT PRIVACY:** Do **NOT** render Saved Jobs or Followed Companies anywhere inside `SharedCandidateProfilePage` (`/profiles/:key`)!
3. **Applications tab (`/dashboard?tab=applications` — `Applications.jsx` + `applications.css`):**
   - Upgrade each application card: crisp `CompanyAvatar`, job title (links to `/simulations/:slug` when `slug` present), company name (links to `/companies/:enterpriseId` when `enterpriseId` present), salary/location metadata if present, prominent status badge, shared date, AND an **explicit visible action button** (`Xem tiến độ & chi tiết` / `Track application` with animated chevron, clearly signaling click-to-expand!).
   - **Fix the horizontal progress tracker line (`.application-progress`):**
     - Center all 4 milestone columns (`justify-items: center; text-align: center`) with a symmetrical connecting rail (`left: 50%; right: -50%; z-index: 0` behind `z-index: 1` circular milestone dots) so the tracking line aligns cleanly from Step 1 through Step 4 with zero lopsided overhang!

---

## 5. Acceptance Criteria & Definition of Done

- [ ] `ui-ux-pro-max` skill invoked & recommendations applied (logged in handoff).
- [ ] All 16 PO UAT points verified:
  - Landing Page single-line hero H1 & subtitle on Desktop + modernized `How It Works` (zero ugly guest errors).
  - IT Jobs colored navy search banner with perfectly aligned inline icons/inputs/button + inline `Sort by` row + compact sidebar checkboxes (`Xem thêm`) + clean inline Job Explore radios (NO boxed radios!) + decluttered `JobListingCard` with larger logo, clickable company name, heart save icon, NO `"View job ->"`.
  - Job Detail: Company Card ABOVE Position Highlights (larger avatar, trimmed about); Position Hero stripped of redundant company tags; vertically centered Apply CTA; bottom-right icon-only Heart save; clean subtle round bullets in JD; NO `<- Back` link.
  - Company Profile: NO `<- Back` link, larger avatar, `+ Follow` button + follower count, complete company info + rich about, open jobs using `JobListingCard`.
  - Career Quizzes: Guests can browse all 4 quizzes cleanly; clicking Start/History opens `AuthPromptDialog`; cohesive polished visual design.
  - Candidate Profile: Private `Saved Jobs` (using `JobListingCard`), private `Followed Companies` tab (hidden on `/profiles/:key`!), upgraded `Applications` with explicit `Track` button & symmetrical centered progress line.
  - All Wave 1 P2 frontend items + `JobApplyModal` Step 2 terminology resolved.
- [ ] Full EN & VI i18n coverage (0 missing keys, 0 `"simulations"`/`"minutes"` leaks).
- [ ] `cd frontend; npm run check` passes (`eslint --max-warnings=0`, all Vitest tests passing, production Vite build green).
- [ ] **Mandatory Real Browser User-Test** (Desktop `1440×900` + Mobile `390×844`, EN & VI, Guest & Authenticated Student):
  - Inspect visually (especially IT Jobs search banner alignment, Job Explore compact radios, Job Detail Company-above-Highlights + centered Apply + bottom-right Heart + round JD bullets, Company Profile `+ Follow`, Career Quizzes guest browsing + `AuthPromptDialog`, Candidate Profile Saved / Following / Applications tracker line).
  - Verify `0` console errors, `0` horizontal overflow.
- [ ] Handoff report written to `.agent/coord/handoffs/TASK-04-dev2.md`, committed to `dev2_initialization_ready`, and `[REVIEW_READY][TASK-04]` sent to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
