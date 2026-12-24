# Cross-Review Report — TASK-26 (Frontend Wave 8 Gói B Round 2 UAT Polish)

- **Reviewer:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Target Branch / Commits Reviewed:** `dev2_initialization_ready` — Code commit `60d619d` | Handoff commit `f198941` ([TASK-26-dev2.md](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/.agent/coord/handoffs/TASK-26-dev2.md))
- **Diff Audited:** `git diff 76391a6..f198941` (`15` files changed: `14` files strictly inside `frontend/**` + `TASK-26-dev2.md`; `0` backend/deployment changes; `0` changes in `frontend/src/shared/layouts/`, `frontend/src/app/`, `frontend/src/App.jsx`)
- **Verdict:** **`PASS`** (Contract & AC aligned 100% with `TASK-25@510ef84` and `TASK-26` UAT polish requirements; zero blocking contract, security, overflow, guest-routing, or sidebar defects; 2 minor non-blocking P3 observations noted)

---

## 1. Kiểm tra FE ↔ BE API Contract Alignment với `TASK-25@510ef84`

| Hạng mục Contract | Kết quả kiểm tra trên diff (`76391a6..60d619d`) | Alignment với Backend (`TASK-25`) |
|---|---|---|
| **`DiscoveryResponse.openJobs` (`OpenJobOption`) & Active/Unexpired Filter** | **PASS.** `TalentDiscoveryView.jsx` ưu tiên đọc `fetchState.data?.openJobs`, fallback sạch về `programs.filter(isOpenUnexpiredJob)` trước khi tải xong; `SearchableJobPicker.jsx` đọc đúng `scenarioId`, `title`, `targetRole`, `careerTrack`, `applicationDeadline`, `requiredSkillCount` (hiển thị badge `${requiredSkillCount} skills` khi `> 0` và `formatShortDeadline`), hỗ trợ combobox ARIA + tìm theo từ khóa + bàn phím (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`). | Khớp 100% `EnterpriseTalentDiscoveryContracts.OpenJobOption` & `findOpenPublishedScenarios(...)` (loại hoàn toàn job đóng/hết hạn ở cả JD Match lẫn Invite). |
| **`MatchSummary.breakdown` (`ScoreBreakdown`)** | **PASS.** `formatBreakdown(match.breakdown, t)` đọc đúng `skillScore`, `skillMax`, `contextScore`, `contextMax`, `readinessScore`, `readinessMax` và chỉ hiển thị trụ có `max > 0` (tránh rối `Skills 0/0` khi JD chưa khai báo kỹ năng yêu cầu). | Khớp 100% `EnterpriseTalentDiscoveryContracts.ScoreBreakdown` và `TalentDiscoveryMatcher.evaluateMatch(...)`. |
| **`POST /v2/enterprise/talent-discovery/{publicKey}/invite` (`<= 1500` chars) + `GET /v2/enterprise/email-templates`** | **PASS.** Lazy-fetch `/v2/enterprise/email-templates` lọc `templateType === 'INVITE'`, tự nội suy `{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}` (loại `{{feedback}}`), fallback sạch về `BUILTIN_INVITE_TEMPLATE` khi rỗng hoặc lỗi mạng (`.catch(() => [])`); `<textarea maxLength={1500}>` kèm bộ đếm `N / 1500` gửi `{ scenarioId, message }` qua `command(...)` và giữ modal mở hiển thị lỗi HTTP `409 Conflict` qua `FeedbackPanel`. | Khớp 100% `InviteRequest(@NotBlank scenarioId, @Size(max = 1500) message)` và `EnterpriseTalentDiscoveryController.invite(...)`. |
| **`savedTalentStore.js` Privacy Guard (Zero PII)** | **PASS.** `sanitizeSavedCandidate` chỉ whitelist `publicKey`, `displayName`, `headline`, `location`, `skills` (`slice(0, 5)`), `hasAvatar`, `savedAt` theo key `jobvibe:hr-saved-talent:${enterpriseKey}`; tuyệt đối không lưu `email`, `phone`, `contactEmail`, hay `studentId`, đồng bộ 2 chiều qua `useSyncExternalStore` + `SAVED_TALENT_EVENT` + `storage` event. | Tuân thủ chặt chính sách Privacy-by-Design (`0` private PII trên client storage). |

---

## 2. Kiểm tra 5 Hạng mục UAT Polish & Security / Quality

1. **Prominent Job Title & Clean Actions (`EnterpriseAnalyticsPage.jsx`, `enterpriseAnalytics.css`, `CandidateParticipants.jsx`):** **PASS.** Khi `scenarioId` active, `<h1>` nâng tiêu đề công việc (`program?.title || program?.targetRole || t('Job applicants')`) kèm kicker `.analytics-header-kicker` (`Candidates & evaluation`) và subtitle `[member.name, roleIfDistinct, program?.careerTrack]`; cột Actions trong `CandidateParticipants.jsx` bỏ sạch dòng `{row.invitation && ...}` cùng helper/import thừa (`deliveryLabels`, `responseLabels`).
2. **Public Profile `/profiles/:key` — `Shared CVs` Overflow, Typography, Copy Link & Enterprise Bookmark (`CandidateProfilePage.jsx`, `profiles.css`):** **PASS.**
   - `.profile-summary-grid > *`, `.profile-stack`, `.shared-cvs-list` thêm `grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 100%`; `.profile-panel--shared-cvs`, `.shared-cv-row`, `.shared-cv-info` thêm `overflow: hidden`; `.shared-cv-title` có `text-overflow: ellipsis; white-space: nowrap` + `title={cv.title}` và modal preview title dùng `overflow-wrap: anywhere`.
   - Heading `Shared CVs` `<h2>` chuẩn hóa `1.12rem` / `weight 600` (`var(--ink)`) đồng nhất `About me` và `Self-reported skills`.
   - `ProfileHero` bổ sung `Copy profile link` (`Link2`) cho mọi viewer và `Bookmark` (`Save candidate`) chỉ render khi `useOutletContext()?.role === 'ENTERPRISE'` (an toàn hoàn toàn khi guest xem `/profiles/:key` không có `<Outlet context>`, không gọi `/v2/enterprises/me`).
3. **Compact Talent Discovery Cards & `Saved (N)` Drawer (`TalentDiscoveryView.jsx`, `talentDiscovery.css`):** **PASS.** Padding gọn `14px 16px`, avatar `42px` (`34px` trong drawer), tiêu đề/headline/meta cắt gọn 1 dòng không vỡ thẻ, tối đa `5` skill pills + `+N`, nút gộp gọn (`Bookmark` `34x34px` / `44px` coarse touch + `View profile` + `Invite`/`Invited`), grid responsive `2` cột (`>= 960px`) / `1` cột (`< 960px`), panel `Saved candidates` mở/đóng sạch hỗ trợ `View profile`, `Invite`, bỏ lưu 1 chạm.
4. **Clarity & Controls (`Verified Job Explore` + `Quick skills`):** **PASS.** Nút lọc `Verified Job Explore` kèm `title` tooltip giải thích rõ, `Quick skills` giới hạn `availableSkills.slice(0, 10)` có cuộn ngang an toàn (`.talent-chip-list--scroll`).
5. **Sidebar Invariant, Security & EN/VI i18n:**
   - **Enterprise Sidebar Invariant:** `0` thay đổi trong `frontend/src/shared/layouts/`, `frontend/src/app/`, `frontend/src/App.jsx`.
   - **XSS / Emoji / Tailwind Scan (`git diff 76391a6..60d619d`):** `0` matches `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `Function(`; `0` emoji Unicode; `0` Tailwind utility classes.
   - **EN/VI i18n Coverage Check (`node` AST/regex check trên `60d619d`):** `0` missing i18n keys trên cả 5 file (`SearchableJobPicker.jsx`, `TalentDiscoveryView.jsx`, `EnterpriseAnalyticsPage.jsx`, `CandidateParticipants.jsx`, `CandidateProfilePage.jsx`); các key mới ở `enterpriseAnalyticsMessages.js` & `profileMessages.js` đều khớp đầy đủ.

---

## 3. Ghi chú không chặn merge (Non-Blocking P3 Observations)

1. **[P3 — Email templates transient failure cache (`TalentDiscoveryView.jsx:212-224`)]:** Khi `GET /v2/enterprise/email-templates` lỗi mạng thoáng qua, `.catch(() => [])` fallback sạch sang `BUILTIN_INVITE_TEMPLATE` nhưng vẫn đặt `templatesLoaded = true`, nên các lần mở Invite Dialog tiếp theo trong cùng phiên không thử nạp lại mẫu của doanh nghiệp (an toàn vì built-in template vẫn gửi mời bình thường).
2. **[P3 — Error feedback nếu job vừa hết hạn sau khi mở `Discovery` (`TalentDiscoveryView.jsx:167-209, 649`)]:** Nếu một job hết hạn đúng lúc HR chuyển sang tab `Match to a Job Post`, backend `TASK-25` trả `409` được `FeedbackPanel kind="error"` hiển thị rõ ràng; `openJobs` trong `DiscoveryResponse` chỉ cập nhật lại khi HR chuyển mode hoặc sửa filter khiến `fetchState.data` đổi thành công. Hoàn toàn an toàn, chỉ là trường hợp biên hiếm gặp khi hết hạn theo thời gian thực.

---

## 4. Scope kiểm tra & Trạng thái chạy test

- **Đã tự kiểm tra trực tiếp:** Toàn bộ `git diff 76391a6..f198941` (`15` files), đối chiếu DTO & endpoint với `TASK-25@510ef84` (`EnterpriseTalentDiscoveryContracts.java`, `EnterpriseTalentDiscoveryController.java`, `TalentDiscoveryMatcher.java`), scan XSS/emoji/Tailwind, kiểm tra `0` missing keys EN/VI i18n và bất biến 3 mục sidebar.
- **Chưa tự chạy trong worktree DEV1:** Chưa chạy lại `npm run check` / Playwright trên worktree DEV2 để giữ ranh giới nhánh; ghi nhận kết quả DEV2 báo tại `f198941` ([TASK-26-dev2.md](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/.agent/coord/handoffs/TASK-26-dev2.md)): Targeted Vitest `30/30` (`3` files), `npm run check` (`eslint` `0` warnings, `vitest run` `64/64` files / `610/610` tests, `vite build` pass), Playwright Chromium mock E2E (`ALL_TASK26_PLAYWRIGHT_E2E_PASSED`, `panelOverflow: 0` trên Desktop `1440x900` & Mobile `390x844` với tên CV 72 ký tự, `sharedFont: 17.92px/600 == aboutFont`), và `Check-NoSecrets` (`1384` files PASS). **Integrated full-stack E2E (`TASK-25` + `TASK-26` trên PostgreSQL 17 + Spring Boot thật)** chờ Coordinator ghép nhánh để nghiệm thu.
