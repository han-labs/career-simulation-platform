# Cross-Review Report — `TASK-05` (Backend Wave 3: `V51` Demo Enrichment & Wave 2 P2 Polish)

- **Reviewer:** DEV2 (`dev2_initialization_ready` @ `05fc7ef`)
- **Reviewed Target:** `jobvibe_dev1_initialization` @ `aad75da` (`git diff 89c27c9..aad75da`, 10 files changed)
- **Aligned Frontend Target:** `TASK-06` (`dev2_initialization_ready` @ `05fc7ef`)
- **Verdict:** **`PASS`** *(0 P0, 0 P1; 2 minor non-blocking P2 notes documented below)*

---

## 1. Executive Summary

Kiểm tra độc lập toàn bộ `git diff 89c27c9..aad75da` (không chỉnh sửa mã DEV1, không merge vào `dev2_initialization_ready`) đối chiếu với `.agent/coord/BOARD.md`, `.agent/coord/tasks/TASK-05-backend-demo-enrichment-wave3-polish.md`, schema Flyway gốc (`V1`, `V15`, `V17`, `V35`, `V37`, `V49`, `V50`), `CandidateProfileContracts` và frontend `TASK-06@05fc7ef` (`Applications.jsx`) cho thấy **0 lỗi P0/P1** và **100% tương thích hợp đồng**.

Toàn bộ yêu cầu cốt lõi — tính bất biến của `V1–V50`, làm giàu non-destructive + idempotent cho `student@jobvibe.test` / `student01@gmail.com` / `JobVibe Demo Company` qua cả `V51` lẫn `demo-participation.sql`, sửa sạch EN JD trên `datacom-software-development`, chuẩn hóa `CompanyFollowDao.followedCount` và hợp đồng JSON `ApplicationTrackingContracts.Entry` — đều được triển khai chặt chẽ, bảo toàn tương thích ngược.

---

## 2. Contract & Functional Alignment Matrix (`TASK-05@aad75da` × `TASK-06@05fc7ef`)

| Hạng mục / Hợp đồng | Vị trí trong `aad75da` | Trạng thái Review | Đối chiếu chi tiết |
| --- | --- | --- | --- |
| `V1–V50` bất biến & `V51` append-only | `backend/src/main/resources/db/migration/V51__enrich_demo_student_and_wave3_polish.sql:1-230` | `PASS` | `git diff --name-status 89c27c9..aad75da -- backend/src/main/resources/db/migration/` chỉ có `A V51__enrich_demo_student_and_wave3_polish.sql`. |
| Làm giàu non-destructive + idempotent cho Demo Student & bảo toàn custom edits / `public_key` | `V51:6-162`, `CandidateProfileContracts.java:13-15`, `V1__init_schema.sql:14-16`, `V15:10-12`, `V35:1-13` | `PASS` | `student_profiles`: chỉ điền từng cột còn trống (`school_name`, `major`, `education_level` dài `50 <= 80` ký tự, `graduation_year`, `career_goal`, `declared_interests` array). `candidate_profile`: `projects` dùng đúng 2 khóa `{"title","description"}` khớp `CandidateProfileContracts.Project`; `public_key` giữ nguyên (`NULL`). `candidate_saved_scenario` & `student_company_follow` chỉ chèn khi `NOT EXISTS` (`0` dòng hiện hữu). |
| Fresh Compose bootstrap parity (`student@jobvibe.test` & `JobVibe Demo Company` tạo sau `V51`) | `backend/src/test/resources/jobvibe/demo-participation.sql:20-108` | `PASS` | Đặt khối làm giàu có điều kiện idempotent ngay trước `IF EXISTS (... 'jobvibe-local-demo' ...) THEN RETURN;` nên xử lý đúng trường hợp `LocalCareerQuizBootstrapTest` chạy sau `V51` mà vẫn bảo toàn mọi chỉnh sửa hiện hữu. |
| Làm giàu `JobVibe Demo Company` | `V51:167-213`, `V35:39-48` | `PASS` | Điền `about` (2 đoạn), `industry`, `company_size`, `location`, `website` chỉ khi trống (`COALESCE(..., '') = ''`) và chỉ tăng `revision` khi có cột được cập nhật. |
| Sửa dòng EN cuối trên `datacom-software-development` | `V51:218-230`, `V49:127`, `V50:148-158` | `PASS` | `V50:151` đã thay `'in TP. Hồ Chí Minh'` → `'in Ho Chi Minh City'`; `V51:221-225` thay nốt `'Binh Thanh District, TP. Hồ Chí Minh'` → `'Binh Thanh District, Ho Chi Minh City'` trong cặp `DISABLE/ENABLE TRIGGER guard_scenario_version`, loại bỏ hoàn toàn `'TP. Hồ Chí Minh'` khỏi `job_description`. |
| `CompanyFollowDao.followedCount` đồng bộ `list(student)` | `CompanyFollowDao.java:80-95` (đối chiếu `:17-62`) | `PASS` | Join `public.enterprise e ON e.id = f.enterprise_id` và lọc `e.verification_status = 'VERIFIED' AND e.publishing_status = 'ENABLED'`, khớp hoàn toàn điều kiện của `list(long student)`. |
| `ApplicationTrackingContracts.Entry` (`translations`, `companyHasLogo`, `companyLogoUrl`) & sanitize whitelist | `ApplicationTrackingContracts.java:29-108`, `ApplicationTrackingDao.java:21, 60-66, 103-106`, `ScenarioDao.java:656-698` | `PASS` | Whitelist `PUBLIC_TRANSLATION_FIELDS = Set.of("title", "targetRole")` loại bỏ toàn bộ `jobDescription`, `instructions`, `modelAnswer`, `rubric`. Khi `cp.logo_id IS NOT NULL`, trả `companyHasLogo = true` và `companyLogoUrl = null`, khớp 100% logic ưu tiên avatar công ty ở `frontend/src/features/profiles/Applications.jsx:24-29`. Bảo toàn nguyên vẹn constructor `9` và `19` tham số. |
| Migration preflight & Upgrade/Integration tests | `MigrationPreflightService.java:40-43`, `AgentExperienceUpgradeTest.java:119-120`, `Wave3DemoAndPolishIntegrationTest.java:1-584` | `PASS` | Cập nhật `V20–V51`, test nâng cấp `"50" -> "51"`, test HTTP live cho cả 2 nhánh (`V50->V51` & `demo-participation.sql`), giữ custom edits, `followedCount` bỏ qua enterprise `SUSPENDED`, và `/v2/me/applications` JSON assertions. |
| Scope Isolation (`backend/**` only) | `git diff --name-only 89c27c9..aad75da` | `PASS` | Chỉ chạm 9 file trong `backend/**` và `.agent/coord/handoffs/TASK-05-dev1.md`; `0` thay đổi trong `frontend/**` hay `V1–V50`. |

---

## 3. Detailed Findings

Không phát hiện vấn đề **`P0`** hay **`P1`**. Dưới đây là **2 ghi chú `P2` nhẹ (non-blocking)** để tham khảo nếu muốn làm phòng thủ chặt hơn về sau:

### [P2-1] `ApplicationTrackingDao.list` gọi `CoreValues.json(row.getString("translations"))` mà chưa bọc null guard ở tầng Java
- **Vị trí:** `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationTrackingDao.java:104` & `edu/hcmute/careersim/common/value/CoreValues.java:63-69`
- **Chi tiết:** Hiện tại schema `V17__versioned_simulation_and_completion.sql:17` định nghĩa `scenario_version.translations jsonb NOT NULL DEFAULT '{}'` nên giá trị luôn hợp lệ và không trả `NULL` trong truy vấn hiện hành. Tuy nhiên `CoreValues.json(String value)` gọi thẳng `JSON.readTree(value)` sẽ ném `IllegalStateException` nếu nhận `null`; nếu sau này câu query cho phép `LEFT JOIN scenario_version` hoặc cột `translations` nullable, nên bọc helper kiểm tra `String` null/blank trước khi parse.

### [P2-2] `demo-participation.sql` giả định bản ghi `student_profiles` của `student@jobvibe.test` đã tồn tại trước khi chạy `UPDATE`
- **Vị trí:** `backend/src/test/resources/jobvibe/demo-participation.sql:18-29` (so với `V51:6-11`)
- **Chi tiết:** Trong `V51:6-11`, DEV1 có `INSERT INTO public.student_profiles (user_id) ... ON CONFLICT (user_id) DO NOTHING` trước khi `UPDATE`, còn trong `demo-participation.sql:20` chạy thẳng `UPDATE public.student_profiles`. Trong luồng bootstrap thật (`IdentityService.register`), `student_profiles` đã được tạo tự động cho tài khoản `STUDENT` (và `Wave3DemoAndPolishIntegrationTest:308-326` đã kiểm chứng thành công), nên không ảnh hưởng runtime. Thêm dòng `INSERT ... ON CONFLICT DO NOTHING` tương tự `V51` sẽ giúp `demo-participation.sql` phòng thủ hơn nếu có script test chèn trực tiếp vào `app_users`.

---

## 4. Verification Basis Observed by DEV2

1. **Đọc & đối chiếu độc lập bởi DEV2 (`PASS`):**
   - `git diff 89c27c9..aad75da` trên toàn bộ 10 file (bao gồm `V51`, `demo-participation.sql`, `CompanyFollowDao.java`, `ScenarioDao.java`, `ApplicationTrackingDao.java`, `ApplicationTrackingContracts.java`, `MigrationPreflightService.java`, `AgentExperienceUpgradeTest.java`, `Wave3DemoAndPolishIntegrationTest.java`, `.agent/coord/handoffs/TASK-05-dev1.md`).
   - Đối chiếu chéo trực tiếp với schema `V1`, `V15`, `V17`, `V35`, `V37`, `V49`, `V50`, `CandidateProfileContracts.java`, `CandidateProfileDao.java`, `CoreValues.java` và `frontend/src/features/profiles/Applications.jsx` (`TASK-06@05fc7ef`).
2. **Kết quả build/runtime backend được ghi nhận từ báo cáo của DEV1 (`.agent/coord/handoffs/TASK-05-dev1.md`, DEV2 chưa tự chạy Maven/PG17 trên nhánh `aad75da` do giữ nguyên ranh giới nhánh):**
   - DEV1 báo cáo: `.\mvnw.cmd spotless:apply verify` (`Tests run: 653, Failures: 0, Errors: 0, Skipped: 7`, `LayerDependencyTest: 10/10`, `Spotless` 451 files clean), `docker compose config --quiet` exit `0`, và live PG17 `V50 → V51` + Playwright pass (`PageErrors: 0`, `Server5xx: 0`).
   - Kiểm thử full-stack tích hợp trực tiếp giữa `TASK-05@aad75da` + `TASK-06@05fc7ef` cần chạy lại ở bước hợp nhất sau khi Coordinator merge cả hai nhánh.

---

## 5. Verdict

**`PASS` — Sẵn sàng để Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) merge `TASK-05` (`jobvibe_dev1_initialization@aad75da`) cùng `TASK-06` (`dev2_initialization_ready@05fc7ef`) và chạy smoke test tích hợp cuối.**
