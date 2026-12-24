# TASK-32 (DEV2 — Frontend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-32` — Wave 8 Gói B Round 5 Polish (Frontend: Top-Card Blue Accent Symmetry, `"Skills"` Rename, `Certifications & Awards` Card & Holistic 4-Pillar + Visual `Compare CV & JD` Match Details Modal)
- **Branch:** `dev2_initialization_ready` (merged `feature/wave8-pack-b-kanban-talent-discovery@d4b0918`)
- **Code Commit SHA:** `eca717b` (`eca717b5a70e671ed0ad0d344dc0af941ab1c3d7` — `14` files strictly inside `frontend/**`; `0` backend changes; `0` sidebar/`AppShell`/`App.jsx` changes)
- **Trạng thái:** `DONE (Lint / 611 Vitest / Vite Build / Real Chromium E2E Desktop+Mobile+EN+VI Verified — Ready for Review)`

---

## 2. Nội dung đã triển khai
1. **Top-Card Blue Accent Symmetry & `"Skills"` Rename (`CandidateProfilePage.jsx`, `CandidateSummary.jsx`, `profiles.css`):**
   - Gắn `.profile-panel--accent-blue` (`border-top: 3px solid #0072bd`) lên thẻ **`Shared CVs`** (đầu cột phải) ở cả Candidate Overview (`/dashboard`) và Public Profile (`/profiles/:key`) để cân xứng chính xác với **`About me`** (đầu cột trái), giữ kiểu thẻ trắng phẳng không bóng đổ.
   - Khi có `beforeSkills` (`Shared CVs`), gỡ `.profile-panel--accent-blue` khỏi thẻ Kỹ năng (chỉ giữ `.profile-panel--accent-blue` khi `beforeSkills` vắng mặt).
   - Đổi tiêu đề **`Self-reported skills`** -> **`Skills`** (VI: **`Kỹ năng`** dùng chung khóa `'Skills'` tại `enterpriseAnalyticsMessages.js`) và cập nhật các bài test liên quan.
2. **Card `Certifications & Awards` tối giản & chỉnh sửa trên Overview (`ProfileCredentialsCard.jsx`, `profileApi.js`, `CandidateProfilePage.jsx`, `profiles.css`):**
   - Bổ sung `CREDENTIAL_KINDS` (`CERTIFICATION`, `AWARD`, `SCHOLARSHIP`, `HONOR`), `MAX_PROFILE_CREDENTIALS = 10` và bảo toàn `details.credentials` trong `updateCandidateFields(...)` (`profileApi.js`).
   - Xây dựng `ProfileCredentialsCard.jsx` phẳng thoáng (single `.profile-panel`, hairline divider `#f1f5f9`, hover `#f8fafc`), hiển thị biểu tượng theo phân loại (`Award`/`Trophy`/`GraduationCap`/`Medal`), tên chứng chỉ/giải thưởng, pill phân loại, dòng `issuer · year`, và link xác minh an toàn (`safeExternalHref`, `target="_blank" rel="noopener noreferrer"`, chặn `javascript:`/`data:`).
   - Đặt ngay dưới `Projects` (`afterProjects`, trước `ExtraSections`) trên cả Overview (`/dashboard`, có nút `+ Add`/`Pencil` mở modal **`Manage certifications & awards`** tối đa 10 mục qua `PUT /v2/me/candidate-profile`) và Public Profile (`/profiles/:key`, tự ẩn hoàn toàn khi rỗng).
   - Đồng bộ công thức giới hạn `+ Add section` theo `V37 CHECK <= 6` của `TASK-31` (`6 - reservedLinksSlot - reservedCredentialsSlot`).
3. **Nâng cấp `TalentMatchDetailsDialog.jsx` với 2 Tabs + 4 Thanh ATS Toàn Diện + `Compare CV & JD` (`TalentMatchDetailsDialog.jsx`, `HighlightedSnippet.jsx`, `CvJdCompareModal.jsx`, `talentDiscovery.css`):**
   - Trích xuất component dùng chung `HighlightedSnippet.jsx` (dùng `<mark className="ats-highlight">`, `0` `dangerouslySetInnerHTML`) cho cả `CvJdCompareModal.jsx` và `TalentMatchDetailsDialog.jsx`.
   - Thêm thanh tab phân đoạn rõ ràng ở đầu modal `Match details`:
     - **Tab 1 — `Match breakdown` (mặc định):** `Match %` + Fit Tier + badge `CV analyzed` / `No shared CV (profile-only)`, **4 thanh tiến độ HR toàn diện** (`Core Job Capability & Skills /50`, `Projects, Experience & Nice-to-Have /25`, `Education & GPA /15`, `Certifications, Awards & Badges /10` — tự fallback mượt về 3 thanh `70/15/15` với payload legacy), strip **`HR Standout Signals`** (`match.standoutSignals`), nhóm skill provenance (`Verified in CV`, `Nice-to-have matched`, `Listed on profile only`, `Missing / to probe in interview`), và `Key match reasons`.
     - **Tab 2 — `Compare CV & JD`:** so sánh trực quan 2 cột (`1` cột trên mobile) giữa **`JD Requirements`** (`match.jdHighlights`) và **`Candidate CV Evidence`** (`match.cvHighlights`) kèm đánh dấu vàng `<mark className="ats-highlight">`, đi kèm nút **`Preview full CV`** (`?inline=true` iframe gọn ngay trong tab) và liên kết mở tab mới.
   - Giữ mặt ngoài `.talent-card` hoàn toàn tối giản (không rò link/quiz/project/tường điểm).
4. **Bản địa hóa EN/VI (`profileMessages.js`, `enterpriseAnalyticsMessages.js`):**
   - Bổ sung đầy đủ key tiếng Việt cho `ProfileCredentialsCard`, 4 trụ cột HR, `HR Standout Signals`, `Nice-to-have matched`, `JD Requirements`, `Candidate CV Evidence`, `Preview full CV` (không trùng key với `discoveryMessages.js`).

---

## 3. Danh sách file thay đổi (`14` files strictly trong `frontend/**`)
- `frontend/src/features/profiles/ProfileCredentialsCard.jsx` *(mới)*
- `frontend/src/features/enterprise/HighlightedSnippet.jsx` *(mới)*
- `frontend/src/features/profiles/profileApi.js`
- `frontend/src/features/profiles/CandidateSummary.jsx`
- `frontend/src/features/profiles/CandidateProfilePage.jsx`
- `frontend/src/features/profiles/profiles.css`
- `frontend/src/features/enterprise/CvJdCompareModal.jsx`
- `frontend/src/features/enterprise/TalentMatchDetailsDialog.jsx`
- `frontend/src/features/enterprise/talentDiscovery.css`
- `frontend/src/shared/i18n/profileMessages.js`
- `frontend/src/shared/i18n/enterpriseAnalyticsMessages.js`
- `frontend/src/features/profiles/profiles.test.jsx`
- `frontend/src/features/round2UatPolish.test.jsx`
- `frontend/src/features/round5PackBFeatures.test.jsx`

---

## 4. Acceptance Criteria đã đáp ứng
- [x] Thẻ đầu cột trái (`About me`) và thẻ đầu cột phải (`Shared CVs`) đối xứng viền trên xanh `3px solid #0072bd` trên cả `/dashboard` & `/profiles/:key`; thẻ kỹ năng mang tên `Skills` (VI `Kỹ năng`) không còn viền xanh khi có `Shared CVs` ở trên.
- [x] `ProfileCredentialsCard` hiển thị `Certifications & Awards` trên Overview & Public Profile (tự ẩn khi rỗng ở public view), cho phép CRUD tới 10 mục ở `/dashboard`, chặn URL `javascript:` và tính đúng tổng slot JSONB `<= 6`.
- [x] `TalentMatchDetailsDialog` giữ 2 tab sạch (`Match breakdown` với 4 thanh HR `50/25/15/10` + `HR Standout Signals` + `Nice-to-have matched` & `Compare CV & JD` với `<mark className="ats-highlight">` + `Preview full CV` inline).
- [x] Giữ nguyên 3 mục sidebar Enterprise, `0` `dangerouslySetInnerHTML`, đủ song ngữ EN + VI.

---

## 5. Lệnh & bài test đã chạy
1. **Full Frontend Quality Gate (sau lần sửa code cuối cùng):**
   `cd frontend; $env:VITEST_MAX_WORKERS=2; npm run check` (`eslint . --max-warnings=0`, `vitest run`, `vite build`)
2. **Real Chromium Playwright E2E (trên Vite dev server bật `VITE_CORE_V2_ENABLED=true VITE_AGENT_PLATFORM_ENABLED=true`, API mocked theo contract `TASK-31`/`TASK-32`):**
   `verify_task32.py` kiểm tra `/profiles/pub-ent-1` (Desktop `1440x900` + Mobile `390x844`: đo `border-top` `About me` vs `Shared CVs` == `3px rgb(0, 114, 189)`, `Skills` == `1px`, chặn URL `javascript:` trong `Certifications & Awards`), `/dashboard` (kiểm tra modal `Manage certifications & awards` chặn `javascript:alert(1)`, lưu hợp lệ qua F5 reload), `/enterprise/analytics?view=talent` (kiểm tra 4 thanh ATS `42/50`, `20/25`, `13/15`, `8/10`, `HR Standout Signals`, chuyển tab `Compare CV & JD`, đếm `mark.ats-highlight`, `Preview full CV` iframe `?inline=true`, và chuyển ngữ VI `Chi tiết khớp` / `So sánh CV & JD` trên Mobile `390x844`).
3. **Hygiene & Scope Scans:**
   - `.\scripts\Check-NoSecrets.ps1`
   - `git diff --name-only feature/wave8-pack-b-kanban-talent-discovery -- ':!frontend/**'`
   - `git grep -n "dangerouslySetInnerHTML" frontend/src/features/enterprise/ frontend/src/features/profiles/`

---

## 6. Kết quả & Evidence
- **Full `npm run check` (`task-6599`):** **PASS** (`eslint . --max-warnings=0` `0` errors/warnings; `vitest run` **`64` test files / `611` tests PASS**; `vite build` sạch trong `1.61s`).
- **Playwright Chromium E2E (`verify_task32.py` -> `ALL_TASK32_PLAYWRIGHT_E2E_PASSED`):**
  - `Public Desktop 1440` & `Public Mobile 390`: `3px rgb(0, 114, 189) == 3px rgb(0, 114, 189)`, `Skills` phẳng không viền trên xanh, link `javascript:alert(1)` bị lọc bỏ, `0` horizontal overflow.
  - Candidate Overview `/dashboard`: thêm/chặn URL xấu & lưu `Certifications & Awards` giữ qua `page.reload()`.
  - `Match details` 2 Tabs (Desktop `1440` + Mobile `390` EN/VI): đủ 4 thanh `42 / 50`, `20 / 25`, `13 / 15`, `8 / 10`; `Compare CV & JD` hiển thị `8` điểm sáng `mark.ats-highlight` và `Preview full CV` tải `?inline=true`, `0` `console.error`, `0` `pageerror`, `0` horizontal overflow.
- **Hygiene & Scope:** `Check-NoSecrets PASSED` across `1410` files; `0` files thay đổi ngoài `frontend/**`; `0` `dangerouslySetInnerHTML`.

---

## 7. Bài test chưa chạy (`NOT_RUN`)
- Full-stack end-to-end ghép trực tiếp với backend `TASK-31` + PostgreSQL 17 live container (`NOT_RUN` trên worktree frontend; backend `TASK-31` đang do DEV1 triển khai song song trên nhánh riêng).

---

## 8. Known issues / Rủi ro
- Khi `TASK-31` hoàn tất và merge cùng `TASK-32`, `ProfileCredentialsCard` và tab `Compare CV & JD` sẽ lấy `credentials`, `qualificationScore`/`distinctionsScore`, `niceToHaveMatched`, `standoutSignals`, `jdHighlights` và `cvHighlights` trực tiếp từ server; trong thời gian chờ hoặc với payload cũ thiếu `qualificationMax`, modal tự động fallback mượt về bảng 3 trụ (`70/15/15`) và thông báo rỗng an toàn.

---

## 9. Ảnh hưởng module liên quan
- Tiêu thụ tương thích hoàn toàn với contract `TASK-31` (`Credential`, `CompareSnippet`, `ScoreBreakdown` 4 trụ, `MatchSummary` mở rộng).
- Không chỉnh sửa backend, sidebar Enterprise (`3` items), `AppShell.jsx`, `App.jsx` hay các module `Account`, `AdminStudio`, `StudentAgent`.

---

## 10. Đề xuất tiếp theo
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) và DEV1 review **TASK-32** (`eca717b` + commit handoff), đồng thời DEV2 sẵn sàng cross-review **TASK-31** ngay khi DEV1 gửi `[REVIEW_READY]`.
