# Cross-Review Report — TASK-37 (DEV2 Frontend Pre-Defense Polish)

- **Reviewer:** DEV1
- **Target Branch / Commits Reviewed:** `e0562ba..b21efe7` (`d0e05a1` code, `b21efe7` handoff)
- **Handoff Reviewed:** `b21efe7:.agent/coord/handoffs/TASK-37-dev2.md`
- **Verdict:** **PASS** (an toàn XSS & guard tốt, `NotFoundPage` chặn `Open Admin Studio` đúng theo vai trò, logic giữ trạng thái chốt `NOT_SUITABLE` / `INVITED` chuẩn xác khi mở đánh giá, song ngữ EN/VI đầy đủ, phạm vi gọn trong `frontend/**`)

---

## 1. Phạm vi & Compliance
- **Files Changed trong `d0e05a1` (`35` files `frontend/**`) + `.agent/coord/handoffs/TASK-37-dev2.md` ở `b21efe7`:**
  - `git diff --name-only e0562ba..d0e05a1 -- ':!frontend/**'` trả về rỗng (**0 file backend, config hoặc Flyway migration bị chỉnh sửa**).
- **Zero dangerouslySetInnerHTML:** Không phát hiện `dangerouslySetInnerHTML` hay HTML injection nào trong diff `e0562ba..b21efe7`.

---

## 2. Kiểm tra kỹ thuật theo từng hạng mục

1. **Safety & XSS (`HighlightedSnippet.jsx`, `StudentAgentChat.jsx`, media URL guards):**
   - `HighlightedSnippet.jsx`: giữ render thuần JSX `<mark className="ats-highlight">` không dùng HTML thô. Regex `(?<![A-Za-z0-9\p{L}])(${terms.map(escapeRegExp).join('|')})(?![A-Za-z0-9\p{L}])` với cờ `giu` thoát ký tự an toàn (`escapeRegExp`), lọc chuỗi rỗng (`filter(Boolean)`) tránh vòng lặp vô hạn, và ngăn khớp từng phần giữa từ (`"Git"` trong `"github.com"`, `"Chi"` trong `"Chinh quy"` hay từ có dấu Unicode `\p{L}`).
   - Media URL sanitization (`DiscoverySection.jsx`, `CompanyAvatar.jsx`, `SimulationCard.jsx`, `ProfileExperienceList.jsx`): chặn các chuỗi rỗng / `'null'` / `'undefined'` trước khi render `<img src=...>`, ngăn lỗi ảnh `0x0` và request `/simulations/null`.
   - `StudentAgentChat.jsx`: xóa composer ngay khi gửi (`setText('')` + `composer.current.value = ''`), dùng `enterClearedAt` 150ms triệt tiêu `\n` dư sau `Enter`, giữ `draftRevision` + `accepted` flag để chỉ hoàn tác `prevText` nếu request gửi thất bại trước khi server nhận và user chưa gõ mới.

2. **Role Guard trên `NotFoundPage` (`App.jsx`):**
   - Kiểm tra trực tiếp `AppShell.jsx`: mọi route con trong `<ApplicationLayout />` đều nằm dưới `<Outlet context={{ role: account?.role, accountReady, ... }} />`.
   - `NotFoundPage` đọc `const role = useOutletContext()?.role`, kiểm tra `role === 'ADMIN' || role === 'ADMINISTRATOR'`, chỉ truyền `secondaryAction` `"Open Admin Studio"` khi là Admin; với Guest (`role == null`), `STUDENT` và `ENTERPRISE` thì truyền `undefined` (và `StatusStateView` `ActionControl` trả về `null`).
   - Route `/how-it-works` chuyển hướng `<Navigate to="/#how-it-works" replace />` sạch sẽ.

3. **Logic bảo toàn trạng thái đánh giá (`recruitmentApi.js`, `CandidateParticipants.jsx`, `EvidenceEvaluationDrawer.jsx`):**
   - `resolveEvaluatedStage(currentRow, evaluation)` ưu tiên `evaluation?.hrDecision` (`SHORTLISTED` → `'INVITED'`, `NOT_SUITABLE` → `'NOT_SUITABLE'`), sau đó kiểm tra `FINALIZED_REVIEW_STAGES` (`INVITED`, `NOT_SUITABLE`, `SHORTLISTED`) trên `currentRow.reviewStage` / `currentRow.hrDecision`, bảo toàn `'REVIEWED'` nếu GET chưa có stage mới hơn, và chỉ nâng `'SUBMITTED'` / `'SHARED'` / rỗng lên `'REVIEWING'`.
   - `CandidateParticipants.jsx` lưu `rawRowsRef` qua `useEffect` giúp `handleEvaluated` đọc đúng trạng thái row hiện tại bên trong functional `setRowPatches` mà không bị stale closure.
   - `EvidenceEvaluationDrawer.jsx` fallback `evaluation?.hrDecision || candidateRow.hrDecision || 'PENDING'` và sử dụng `resolveEvaluatedStage`, tránh nhấp nháy về `REVIEWING` khi mở lại hồ sơ đã chốt.

4. **EN/VI i18n, Accessibility & UI Polish:**
   - Đã đối chiếu trực tiếp toàn bộ khóa i18n tại commit `d0e05a1` trong `frontend/src/shared/i18n/`: `'Submitted'` ⇢ `'Đã nộp'` (`assessmentMessages.js`), `'applicant'` ⇢ `'ứng viên'` (`discoveryMessages.js`), `'4-Pillar ATS Breakdown'` ⇢ `'Phân tích ATS 4 trụ cột'` & `'Manage applicants'` ⇢ `'Quản lý ứng viên'` (`enterpriseAnalyticsMessages.js`), `'Page not found'` / `'Open Admin Studio'` (`coreMessages.js`), `'Send message'` (`agentMessages.js`).
   - Bỏ `<main>` lồng nhau dư thừa tại 5 trang simulation và `ErrorBoundary.jsx` (vì `AppShell.jsx` đã cung cấp `<main id="main-content">`).
   - `formatDeadlineDate` thống nhất `DD/MM/YYYY` có xử lý `UTC` boundary date; modal HR decision gọn trong `85dvh` với footer sticky.

---

## 3. Phát hiện (Findings)
- **P0 / P1 / P2:** Không có lỗi chặn (0 lỗ hổng XSS, 0 hở role guard `404`, 0 hồi quy stage lock, 0 thiếu khóa i18n mới).
- **Ghi nhận không chặn (P3):**
  1. Hàm làm sạch media URL đang lặp nhẹ giữa `ProfileExperienceList.jsx` (chưa `.toLowerCase()` khi so `'null'`/`'undefined'`) và 3 component `DiscoverySection.jsx`, `CompanyAvatar.jsx`, `SimulationCard.jsx`; có thể gộp thành 1 helper dùng chung sau này nếu cần.
  2. Lookbehind Unicode regex trong `HighlightedSnippet.jsx` (`(?<![A-Za-z0-9\p{L}])`) phù hợp trình duyệt hiện đại (Chrome/Edge/Firefox/Safari 16.4+), nhưng nếu chuỗi dùng NFD combining marks chưa chuẩn hóa NFC thì `\p{L}` không bao gồm `\p{M}` (hiện dữ liệu hiển thị web/PostgreSQL đều NFC nên rủi ro rất thấp).

---

## 4. Trạng thái kiểm chứng của Reviewer
- **Đã trực tiếp kiểm tra (`PASS`):**
  - Đọc đầy đủ `git diff e0562ba..d0e05a1` (`35` files `frontend/**`), handoff `b21efe7:.agent/coord/handoffs/TASK-37-dev2.md`, mã nguồn `App.jsx`, `AppShell.jsx`, `StatusStateView.jsx`, `StudentAgentChat.jsx`, `CandidateParticipants.jsx`, `EvidenceEvaluationDrawer.jsx`, và khóa dịch trong `frontend/src/shared/i18n/` tại commit `d0e05a1`.
  - Xác nhận phạm vi file ngoài frontend = `0` (`git diff --name-only e0562ba..d0e05a1 -- ':!frontend/**'`).
- **Chưa chạy lại tại local DEV1 (`NOT_RUN`):**
  - Không chạy `npm run check` trên worktree `jobvibe_dev1_initialization` vì commit `d0e05a1` nằm ở nhánh `dev2_initialization_ready` chưa merge vào worktree DEV1.
- **Kết quả do DEV2 báo cáo trong `TASK-37-dev2.md` (`b21efe7`):**
  - `npm run check`: PASS (`eslint . --max-warnings=0`: `0` warnings; `vitest run`: `64` test files / `618` tests PASS; `vite build`: PASS trong `1.92s`); Playwright Chromium E2E với `/api/**` mocked (`1440x900`, `1280x762`, `1280x800`, Mobile `390x844` EN/VI) PASS; `Check-NoSecrets` PASS (`1423` files). Full-stack E2E cùng backend thật được DEV2 ghi nhận `NOT_RUN`.
