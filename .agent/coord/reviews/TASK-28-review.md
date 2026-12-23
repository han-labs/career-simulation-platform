# Cross-Review Report — TASK-28 (Frontend Wave 8 Gói B Round 3)

- **Reviewer:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Target Branch / Commits Reviewed:** `dev2_initialization_ready` — Code commit `3a871ca` | Handoff commit `a516baa` (`.agent/coord/handoffs/TASK-28-dev2.md`)
- **Diff Audited:** `git diff feature/wave8-pack-b-kanban-talent-discovery..dev2_initialization_ready` (`12` files: `11` files strictly inside `frontend/**` + `.agent/coord/handoffs/TASK-28-dev2.md`; `0` backend changes; `0` sidebar / `App.jsx` / `shared/layouts/` changes)
- **Verdict:** **`PASS`** (Contract & AC aligned 100% with `TASK-27@4757d22` and PO UAT requirements; zero blocking contract, security, layout, or regression defects; 2 minor P3 observations noted)

---

## 1. Kiểm tra FE ↔ BE API Contract Alignment với `TASK-27@4757d22`

| Hạng mục Contract | Kết quả kiểm tra trên diff (`10d4bef..3a871ca`) | Alignment với Backend (`TASK-27`) |
|---|---|---|
| **`ProfileLink(label, url, platform)` trên `PUT /v2/me/candidate-profile`** | **PASS.** `ProfileLinksCard.jsx` chuẩn hóa mỗi link thành `{ label (<= 40), url (<= 500), platform }` và gọi `updateCandidateFields(profile, { links: prepared })`. `profileApi.js` gọi `saveCandidate(..., details.revision, educationRevision)` gửi đủ header `'If-Match'` & `'X-Education-Revision'`, bảo toàn toàn bộ field hồ sơ (`displayName`, `headline`, `about`, `skills`, `projects`, `avatarId`, `coverId`, `shared`, `showActivity`, `showQuizzes`, `location`, `contactEmail`, `showContactEmail`, `phone`, `extraSections`, `education`) và giữ nguyên `details.links` khi sửa dialog khác (`CandidateProfileDialog.jsx`). `CandidateEditor.jsx` không gửi `links`, tương thích với quy tắc backend `TASK-27` tự bảo toàn `current.links()` khi `edit.links() == null`. | Khớp 100% `CandidateProfileContracts.ProfileLink`, `Edit`, `Details`, và logic bảo toàn ở `CandidateProfileServiceImpl`. |
| **`GET /v2/public/candidate-profiles/{key}` (`links`) & `CandidateCard.links`** | **PASS.** `SharedCandidateProfilePage` truyền `links={p.links ?? []}` vào `<ProfileLinksCard links={p.links ?? []} />` (tự ẩn khi rỗng). `TalentDiscoveryView.jsx` lọc `c.links` qua `safeExternalHref`, giới hạn tối đa `3` mini icons ở footer thẻ. | Khớp 100% `Published.links` và `EnterpriseTalentDiscoveryContracts.CandidateCard.links`. |
| **`Published.quizHighlights` (`typeCode`, `headline`, `summary`, `calculatedAt`)** | **PASS.** `CareerQuizHighlightsCard` ưu tiên đọc `p.quizHighlights` (`typeCode`, `headline`, `summary`), ánh xạ tiêu đề thân thiện EN/VI qua `QUIZ_HIGHLIGHT_META[typeCode]`, và fallback sạch sang `p.completedQuizzes` + `QUIZ_HIGHLIGHT_META` khi `quizHighlights` rỗng. Khi `showQuizzes = false` trên backend (`TASK-27` trả `[]` cho cả 2 mảng), card ẩn hoàn toàn. | Khớp 100% `CandidateProfileContracts.QuizHighlight` và cơ chế cổng `showQuizzes` ở `ProfileActivityProjection`. |
| **Bảo mật `ProfileLinksCard.jsx` & external anchors** | **PASS.** `safeExternalHref` (`profileApi.js`) loại bỏ ASCII control chars (`charCode < 32 \|\| 127`) và chỉ chấp nhận `URL.protocol` là `'http:'` hoặc `'https:'` với `hostname` khác rỗng trước khi render `<a href>`. Cả `ProfileLinksCard.jsx` và `TalentDiscoveryView.jsx` đều dùng `target="_blank" rel="noopener noreferrer"`, giới hạn tối đa `8` links trên hồ sơ / `3` icon trên card Discovery, và `0` `dangerouslySetInnerHTML`. | Tuân thủ chặt XSS prevention & whitelist validation đồng bộ với `validateLinks` phía backend. |

---

## 2. Kiểm tra các Hạng mục PO UAT & Chất lượng Code

1. **Public Profile (`/profiles/:key`) thống nhất bên trong `.profile-summary-grid` (`CandidateProfilePage.jsx`, `CandidateSummary.jsx`, `profiles.css`):** **PASS.**
   - `CandidateSummary.jsx` bổ sung slot `afterProjects` ở cột trái (giữ `ExtraSections` gọn trong cột trái).
   - Cột phải `.profile-summary-grid > .profile-stack` chứa tuần tự 5 card: `Shared CVs` -> `Links` -> `Self-reported skills` -> `Experience and practiced skills` -> `Career quiz highlights` (`afterSkills`). Không còn bất kỳ card full-width nào nằm ngoài grid bên dưới.
   - `CareerQuizHighlightsCard` thay thế hoàn toàn nhãn thô `"INTERESTS"` bằng tên trắc nghiệm thân thiện, huy hiệu kết quả (`headline`), và đoạn kết luận rõ ràng.
2. **Candidate Overview (`/dashboard`) đồng nhất cột phải (`CandidateProfilePage.jsx`):** **PASS.**
   - Đặt `SharedCvCard` (`editable`, ưu tiên CV `visible || defaultCv`, fallback danh sách CV + link `Manage CVs` sang `?tab=cv` + nút xem trước/tải icon-only) và `ProfileLinksCard` (`editable` mở modal `Manage links` có 10 presets nhanh, tối đa 8 links, validation `https?://`) trực tiếp phía trên `Self-reported skills`, theo sau là `RecommendedJobsSection` (`compact-vertical`).
3. **Talent Discovery Cards & Filter Consistency (`TalentDiscoveryView.jsx`, `talentDiscovery.css`):** **PASS.**
   - Loại bỏ `justify-content: space-between` khỏi `.talent-card` (thay bằng `flex-direction: column; gap: 10px` và `margin-top: auto` riêng cho `.talent-card-footer`), triệt tiêu khoảng trống trắng lớn giữa card.
   - Đồng bộ toàn bộ typography bộ lọc: `.talent-discovery :is(input, select, button) { font-family: inherit; }` và thống nhất `.talent-discovery .cs-field > span`, `.talent-popular-label`, `.talent-jd-skills-label` (`0.78rem`, `weight 600`, `#475569`).
   - Khi JD Match có `matchedSkills.length < 3`, hiển thị thêm dòng `Top skills` (tối đa `4` kỹ năng từ hồ sơ ứng viên, ưu tiên kỹ năng chưa nằm trong `matchedSkills`). Chế độ Free Browse bổ sung `.talent-context-snippet` (`major · N projects · quiz types`) + tới `6` skill pills.
   - Nút `hasPracticedSkills` đổi nhãn chính xác sang `Job Explore badge` / `Huy hiệu Job Explore` kèm tooltip giải thích tín hiệu bổ trợ.
4. **Sidebar Invariant, Security & i18n EN/VI Scan (tự chạy kiểm tra trên `3a871ca`):** **PASS.**
   - `git diff --name-only feature/wave8-pack-b-kanban-talent-discovery..3a871ca -- ':!frontend/**' frontend/src/shared/layouts/ frontend/src/app/ frontend/src/App.jsx` -> **`0` files** (giữ nguyên `3` mục sidebar Enterprise & zero backend leakage).
   - Static scan trên diff `frontend/`: **`0` matches** XSS (`dangerouslySetInnerHTML`, `innerHTML`, `eval`, `Function`), `0` emoji Unicode làm icon, `0` class Tailwind.
   - Script AST kiểm tra i18n trên `3a871ca` đối chiếu toàn bộ `frontend/src/shared/i18n/*.js`: toàn bộ key mới (`Links`, `Manage links`, `Career quiz highlights`, `Job Explore badge`, `Top skills`, `projects`, `QUIZ_HIGHLIGHT_META`, thông báo lỗi link) đều có bản dịch EN/VI đầy đủ ở `profileMessages.js` & `enterpriseAnalyticsMessages.js`.

---

## 3. Ghi chú không chặn merge (Non-Blocking P3 Observations)

1. **[P3 — V37 `extraSections` ceiling awareness (`CandidateProfilePage.jsx:510`)]:** Backend `TASK-27` dành `1` slot trong mảng JSONB `candidate_profile.extra_sections` (giới hạn V37 `<= 6`) cho `PROFILE_LINKS` khi candidate có ít nhất `1` link, nên cho phép tối đa `5` custom `extraSections` lúc có links. UI nút `+ Add section` hiện vẫn dùng ngưỡng `>= 6`: nếu candidate đã có links và `5` custom sections rồi bấm thêm mục thứ `6`, hoặc đang có `6` custom sections rồi thêm link mới, backend trả `422` và modal hiển thị thông báo lỗi sạch (chỉ là một tinh chỉnh nhỏ UI `disabled` có thể làm ở vòng polish nếu muốn).
2. **[P3 — Preset `'website'` & `calculatedAt`]:** `LINK_PLATFORM_PRESETS` không liệt kê riêng key `'website'` có mặt trong whitelist backend `TASK-27` (nhưng `ProfileLinkIcon` đã fallback về `<Globe />` an toàn). `CareerQuizHighlightsCard` chưa hiển thị `QuizHighlight.calculatedAt` để giữ thẻ cột phải nhỏ gọn theo yêu cầu PO.

---

## 4. Scope kiểm tra & Trạng thái chạy test

- **Đã tự kiểm tra trực tiếp:** Toàn bộ `git diff feature/wave8-pack-b-kanban-talent-discovery..dev2_initialization_ready` (`12` files), đối chiếu contract DTO/validation với `TASK-27@4757d22` (`CandidateProfileContracts.java`, `CandidateProfileServiceImpl.java`, `ProfileActivityProjection.java`, `EnterpriseTalentDiscoveryContracts.java`), static scan XSS/emoji/Tailwind, i18n check EN/VI, và bất biến `3` mục sidebar Enterprise.
- **Chưa tự chạy trong worktree DEV1:** Chưa chạy lại `npm run check` / Playwright trong worktree `dev2_initialization_ready` để giữ kỷ luật không đụng worktree nhánh khác; ghi nhận kết quả DEV2 báo tại `a516baa`: `npm run check` (`eslint . --max-warnings=0`, `vitest run` `64` files / `611` tests PASS, `vite build` sạch), Playwright Chromium mocked E2E (`ALL_TASK28_PLAYWRIGHT_E2E_PASSED` Desktop `1440x900` + Mobile `390x844` EN/VI), và `Check-NoSecrets` (`1392` files PASS). **`NOT_RUN`: Full-stack integrated E2E** ghép trực tiếp `TASK-27@4757d22` + `TASK-28@3a871ca` trên PostgreSQL 17 + Spring Boot + Browser thật (thực hiện sau khi Coordinator merge cả 2 nhánh).
