# Cross-Review Report — TASK-24 (Frontend Wave 8 Gói B)

- **Reviewer:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Target Branch / Commits Reviewed:** `dev2_initialization_ready` — Code commit `7f27ebe` | Handoff commit `6c27328` ([TASK-24-dev2.md](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/.agent/coord/handoffs/TASK-24-dev2.md))
- **Diff Audited:** `git diff 9b08dd1..6c27328` (`12` files changed: `11` files inside `frontend/**` + `TASK-24-dev2.md`; `0` backend files touched; `0` changes in `frontend/src/shared/layouts/`, `frontend/src/app/`, `frontend/src/App.jsx`)
- **Verdict:** **`PASS`** (Contract & AC aligned with backend `TASK-23@4b1e0d3` and `TASK-24` spec; zero blocking contract, security, sidebar, or UI defects; 3 non-blocking P3 observations noted for polish / integrated QA)

---

## 1. Kiểm tra FE ↔ BE API Contract Alignment với `TASK-23@4b1e0d3`

| Contract Endpoint / Schema | Kết quả kiểm tra trên diff (`9b08dd1..7f27ebe`) | Alignment với Backend (`TASK-23`) |
|---|---|---|
| **`GET /v2/enterprise/talent-discovery`** (Query params & validation) | **PASS.** `TalentDiscoveryView.jsx` gửi `q` (trim, maxLength `120`), `skill` (trim, maxLength `80`), `educationLevel`, `hasCv=true`, `hasPracticedSkills=true`, `scenarioId`, `sort`, `page`, `size=12`. `FREE_SORTS` dùng `relevance`, `practiced_desc`, `recent`, `name_asc`; `JD_SORTS` thêm `match_desc` đứng đầu. | Khớp 100% `EnterpriseTalentDiscoveryController.discover(...)` & `EnterpriseTalentDiscoveryServiceImpl` (`VALID_SORTS`, `MAX_PAGE_SIZE=30`, filter max lengths `120`/`80`). |
| **`DiscoveryResponse` & `CandidateCard` & `MatchSummary` DTOs** | **PASS.** UI đọc đúng `mode`, `selectedJob.requiredSkills`, `total`, `page`, `totalPages`, `availableSkills`, `items[]` với `publicKey`, `displayName`, `headline`, `schoolName`, `major`, `graduationYear`, `location`, `hasAvatar`, `skills`, `practicedSkills`, `completedExperienceCount`, `completedQuizTypes`, `sharedCvs[{id,title}]`, `invitedForSelectedJob`, và `match.{matchPercent, fitTier ("STRONG_MATCH"\|"GOOD_FIT"\|"EXPLORING"), matchedSkills, missingSkills, reasons}`. Không tham chiếu hay hiển thị bất kỳ private PII nào. | Khớp 100% `EnterpriseTalentDiscoveryContracts.java` (`SelectedJob`, `SharedCvRef`, `MatchSummary`, `CandidateCard`, `DiscoveryResponse`). |
| **Avatar & Public Profile New-Tab Navigation** | **PASS.** `CandidateAvatar` nạp `${API_BASE_URL}/v2/public/candidate-profiles/${encodeURIComponent(candidate.publicKey)}/media/avatar` khi `hasAvatar` và fallback sang initials chữ cái đầu khi `onError` hoặc không có ảnh. Link `View profile` mở `/profiles/${encodeURIComponent(c.publicKey)}` với `target="_blank" rel="noopener noreferrer"`. | Khớp `CandidateProfileController.sharedImage` và `API_BASE_URL` (`/api`) trong `httpClient.js`. |
| **`POST /v2/enterprise/talent-discovery/{publicKey}/invite`** | **PASS.** `submitInvite` gọi `command('/v2/enterprise/talent-discovery/' + encodeURIComponent(inviteTarget.publicKey) + '/invite', { scenarioId: String(inviteJobId), message: inviteMessage.trim() || undefined })` với textarea `maxLength={500}`; hiển thị lỗi inline qua `FeedbackPanel` (kể cả HTTP `409 Conflict`) mà vẫn giữ dialog mở để chỉnh/hủy cleanly. | Khớp `EnterpriseTalentDiscoveryController.invite` & `InviteRequest(@NotBlank @Size(max=40) scenarioId, @Size(max=500) message)`. |
| **`GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true`** | **PASS.** `SharedCandidateProfilePage` dựng `previewDownloadHref = profileAsset(`${path}/cvs/${previewCv.id}`)` cho nút tải (`Download` icon-only + `Download PDF`), và nối `?inline=true` (`previewInlineHref`) cho `<iframe className="shared-cv-preview-frame" src={previewInlineHref}>` và link `Open in new tab` (`target="_blank" rel="noopener noreferrer"`). | Khớp `CandidateProfileController.sharedCv(..., @RequestParam(defaultValue="false") boolean inline)`. |

---

## 2. Kiểm tra Acceptance Criteria (`#A`, `#C`, Public Profile) & Security / Quality

1. **Sidebar & Placement Invariant (`EnterpriseAnalyticsPage.jsx`):** **PASS.** Không thêm item sidebar mới (diff `frontend/src/shared/layouts/`, `frontend/src/app/`, `frontend/src/App.jsx` trống hoàn toàn). Tab `Applicants & Pipeline` (mặc định) và `Talent Discovery` đặt sạch trong `EnterpriseAnalyticsPage` khi `!scenarioId`, đồng bộ URL `?view=talent` bằng `useSearchParams(..., { replace: true })`.
2. **`#A` Compact HR Kanban (`CandidateParticipants.jsx`, `enterpriseAnalytics.css`):** **PASS.**
   - Default `viewMode = 'table'`, bảo toàn toàn bộ table workflow & test hiện hữu; nút chuyển `Table` (`Table2`) | `Kanban` (`Columns3`) gọn với `aria-pressed`.
   - Đủ 4 cột (`Submitted`, `Reviewing`, `Reviewed / Not Suitable`, `Invited`) kèm `kanban-count-pill`; phân biệt rõ `Not suitable` vs `Review completed` bằng `.kanban-stage-chip--rejected` / `.kanban-stage-chip--reviewed`.
   - Card gọn đầy đủ thông tin: tên ứng viên, `Re-applied #N`, `<time>` ngày nộp, `cvMatchPercent%`, `fitSignal`, cảnh báo Closed-Book `Proctored` (`researchAllowed === false`), icon `View CV` / `View work` và nút `Evaluate` mở `EvidenceEvaluationDrawer`.
   - Live sync hai chiều hoạt động đúng: `handleEvaluated` cập nhật `rowPatches[ref].reviewStage` giúp card chuyển cột Kanban ngay lập tức, đồng thời `onUpdated` và `DecisionEmailDialog.onCompleted` reset `rowPatches` và `result.refresh()`.
   - Layout `.kanban-board` (`repeat(4, minmax(225px, 1fr)); overflow-x: auto`) đảm bảo không vỡ cột trên mobile mà không làm tràn ngang toàn trang.
3. **`#C` Spacious 2-Mode Opt-in Talent Discovery (`TalentDiscoveryView.jsx`, `talentDiscovery.css`):** **PASS.**
   - Banner bảo mật 1 dòng (`ShieldCheck`), switcher `Browse candidates` | `Match to a Job Post`, thanh tìm kiếm từ khóa + `Skill filter` + quick skill pills từ `availableSkills` + `Education level` + `Has Shared CV` / `Has Practiced Skills` + `Sort by` + pagination đầy đủ `loading` / `error` (kèm `Try again`) / `empty` (kèm `Clear filters`).
   - Desktop grid 2 cột (`>= 1024px` -> 1 cột dưới `1024px`), đầy đủ evidence pills (`practiced skills`, `CV`, `completedQuizTypes`) và footer `View profile` + `Invite to apply`.
4. **Public Profile `Shared CVs` Upgrade (`CandidateSummary.jsx`, `CandidateProfilePage.jsx`, `profiles.css`):** **PASS.**
   - `CandidateSummary` thêm prop `beforeSkills = null` ngay trong `.profile-stack` phía trên `Self-reported skills`; `CandidateProfilePage` chủ sở hữu giữ nguyên, chỉ `SharedCandidateProfilePage` (`/profiles/:key`) gỡ list cũ ở cuối trang và đẩy card `.profile-panel--shared-cvs` lên trên `Self-reported skills`.
   - Hai nút hành động mỗi dòng CV đều **icon-only** (`Eye` + `Download`, text bên trong rỗng, đủ `aria-label` + `title`, `36x36px` desktop / `44x44px` trên `pointer: coarse`, có `:focus-visible`).
5. **Security, CSS Tokens & EN/VI i18n:**
   - **XSS / Anti-pattern scan trên diff JSX/JS:** `0` matches `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `Function(`.
   - **Tailwind & Emoji scan:** `0` Tailwind utility classes trong code mới (dùng CSS tokens/classes chuẩn dự án); `0` emoji Unicode (dùng toàn bộ `lucide-react`).
   - **EN/VI i18n (`enterpriseAnalyticsMessages.js` + từ điển sẵn có):** Toàn bộ key mới đều có bản dịch tiếng Việt tương ứng (các key dùng chung như `Closed`, `Clear search`, `Open in new tab`, `Download PDF`, `Submitted`, `Reviewing`, `Invited`, `Not suitable`, `Strong match`, `Good fit`, `If the browser does not render PDF inline...` đã khớp trong `workspaceMessages.js`, `discoveryMessages.js`, `recruitmentMessages.js`, `assessmentMessages.js`, `coreMessages.js`, `agentMessages.js`, `messages.js`).

---

## 3. Ghi chú không chặn merge (Non-Blocking P3 Observations)

1. **[P3 — Invite modal dropdown với `ARCHIVED` jobs (`TalentDiscoveryView.jsx:87, 589, 635`)]:** `selectableJobs` giữ cả job `ARCHIVED` (hợp lý ở dropdown `JD_MATCH` nơi UI có gắn nhãn `(Closed)` để HR xem lịch sử match), nhưng trong dialog `Invite candidate to apply`, `<select>` cũng lặp qua `selectableJobs` mà không ẩn hoặc gắn `(Closed)` và nút `Invite to apply` dùng `!selectableJobs.length` thay vì `!openPrograms.length`. Nếu HR chọn job `ARCHIVED`, backend `TASK-23` từ chối an toàn với HTTP `409 Conflict` (`"Select an open published job post before inviting candidates."`); chuỗi lỗi backend này hiển thị inline sạch nhưng chưa có bản dịch VI trong `enterpriseAnalyticsMessages.js`. Ngoài ra khi mời từ tab `Browse candidates`, UI giữ nút `Invite to apply` enabled (chỉ đổi ngay sang `Invited` khi ở tab `Match to a Job Post`), nếu bấm lại vẫn được backend chặn 409 idempotency an toàn.
2. **[P3 — Fallback label khi `practicedSkills` rỗng (`TalentDiscoveryView.jsx:555`)]:** Khi `c.practicedSkills?.length` là `0` nhưng `c.completedExperienceCount > 0`, pill hiển thị `${completedExperienceCount} Practiced skills` dù con số đó đếm số experience hoàn thành.
3. **[P3 — Bulk buttons khi đang ở `Kanban` (`CandidateParticipants.jsx:282, 289`)]:** Hai nút `Bulk invite` / `Bulk reject` vẫn hiển thị ở `.analytics-controls-right` khi xem `Kanban` dù card Kanban không có checkbox chọn dòng (không gây lỗi vì `selectedIds` giữ nguyên trạng thái từ `Table`).

---

## 4. Scope kiểm tra & Trạng thái chạy test

- **Đã tự kiểm tra trực tiếp:** Toàn bộ `git diff 9b08dd1..6c27328` (12 files), đối chiếu 1:1 với `EnterpriseTalentDiscoveryController.java`, `EnterpriseTalentDiscoveryServiceImpl.java`, `EnterpriseTalentDiscoveryContracts.java`, `CandidateProfileController.java`, scan XSS/emoji/Tailwind và độ phủ key EN/VI i18n.
- **Chưa tự chạy trong worktree DEV1:** Chưa chạy `npm run check` hay Playwright trong worktree DEV2 để giữ ranh giới nhánh; ghi nhận kết quả DEV2 báo tại `6c27328` ([TASK-24-dev2.md](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/.agent/coord/handoffs/TASK-24-dev2.md)): `eslint --max-warnings=0` (`0` warnings), `vitest run` (`64/64` files, `609/609` tests), `vite build` pass, và `verify_round5.py` Chromium Playwright (`ALL_ROUND5_PACK_B_PLAYWRIGHT_E2E_PASSED` trên API mock). **Integrated full-stack E2E (`TASK-23` + `TASK-24` trên PostgreSQL 17 + Spring Boot thật)** đang chờ Coordinator merge hai nhánh để nghiệm thu.
