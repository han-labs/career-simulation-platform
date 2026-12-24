# TASK-27 (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-27` — Wave 8 Gói B Round 3 (Customizable IT Profile Links, Public Quiz Conclusions & Profile Skills + Default/Visible Shared CV Primary Matching)
- **Branch:** `jobvibe_dev1_initialization` (merged `feature/wave8-pack-b-kanban-talent-discovery@10d4bef`)
- **Code Commit SHA:** `4757d22` (`14 files changed`, strictly within `backend/**`, `0` Flyway migrations)
- **Trạng thái:** `DONE (Unit / Controller / ArchUnit / MigrationInventory / Spotless / PG17 Integration Verified — Ready for Review)`

---

## 2. Nội dung đã làm

### 1. Customizable IT Profile Links (`CandidateProfileContracts`, `CandidateProfileServiceImpl`, `CandidateProfileDao`, `EnterpriseTalentDiscovery*`)
- **Zero-migration JSONB persistence (`candidate_profile.extra_sections`, V37 `CHECK <= 6`):**
  - Thêm `ProfileLink(@NotBlank @Size(max = 40) label, @NotBlank @Size(max = 500) url, @Size(max = 30) platform)` vào `CandidateProfileContracts.java`.
  - Mở rộng `Edit` (`links`, giữ đủ overload 11/15/16 tham số mặc định `null`), `Details` (`links`, giữ overload 14/15 tham số mặc định `List.of()`), `Published` (`links`, `quizHighlights`, giữ overload 18 tham số mặc định `List.of()`), và `EnterpriseTalentDiscoveryContracts.CandidateCard` (`links`, giữ overload 17 tham số mặc định `List.of()`).
  - Trong `CandidateProfileServiceImpl`: kiểm tra nghiêm ngặt `links.size() <= 8`, `label` 1–40 ký tự, URL trim không chứa whitespace/control chars và bắt buộc scheme `http`/`https` cùng host hợp lệ qua `URI.create(...)` (từ chối `javascript:`, `data:`, `vbscript:`, `file:` với `422 DOMAIN_VALIDATION`). Chuẩn hóa `platform` về danh sách 15 khóa cho phép (`github`, `linkedin`, `portfolio`, `gitlab`, `kaggle`, `huggingface`, `figma`, `dribbble`, `behance`, `leetcode`, `stackoverflow`, `devto`, `medium`, `website`, fallback `other`).
  - Bảo toàn `current.links()` khi `edit.links() == null` (các request cũ không làm mất links); chặn vượt `5` custom `extraSections` khi có lưu links để không vi phạm DB `CHECK (jsonb_array_length <= 6)`.
  - `CandidateProfileContracts.splitExtraSections(...)` tách dùng chung cho cả `CandidateProfileDao` và `EnterpriseTalentDiscoveryDao`: đọc/ẩn hoàn toàn object nội bộ `{"kind":"PROFILE_LINKS","items":[...]}` khỏi `extraSections`.

### 2. Real Public Quiz Conclusions (`QuizHighlight` trên `ProfileActivityAccess` & `ProfileActivityProjection`)
- Thêm `QuizHighlight(String typeCode, String headline, String summary, Instant calculatedAt)` trên `CandidateProfileContracts` và phương thức `default List<QuizHighlight> quizHighlights(long student)` trên `ProfileActivityAccess` (bảo toàn 100% luật ArchUnit `identity_is_foundational`).
- `ProfileActivityProjection.quizHighlights(student)` đọc `assessment.readOwned(student)` (đã sort mới nhất trước), lấy 1 kết luận mới nhất mỗi `assessmentTypeCode` (tối đa `8` loại), tóm tắt qua `AssessmentEvaluatorRegistry.summarizeResult(...)` + diễn giải gọn `RIASEC` (`"I · R · A"` / `"Investigative · Realistic · Artistic (I-R-A) — ..."`), `INTERESTS`, `ABILITIES`, `WORK_ACTIVITIES` — tuyệt đối không lộ câu trả lời hay trọng số riêng tư.
- `CandidateProfileServiceImpl.shared(...)` chỉ trả `quizHighlights` khi `details.showQuizzes() == true` (trả `[]` khi `false`).

### 3. Profile Skills + Default/Visible Shared CV Primary Matching (`EnterpriseTalentDiscoveryDao`, `TalentDiscoveryMatcher`, `EnterpriseTalentDiscoveryServiceImpl`)
- `EnterpriseTalentDiscoveryDao` tiêm `@Autowired(required = false) FileAssetService` (giữ nguyên constructor 2 tham số tương thích ngược), đọc CV ưu tiên `is_default = true` (fallback CV visible mới nhất `ORDER BY is_default DESC, id DESC`), trích xuất text thuần giới hạn `<= 4000` ký tự bằng PDFBox `Loader.loadPDF` + `PDFTextStripper` (hoặc UTF-8 an toàn cho `text/*`), lỗi file/binary trả `""` an toàn. Raw CV text chỉ lưu trên `OptInCandidateRow` trong bộ nhớ để match/filter, không bao giờ serialize ra `CandidateCard`.
- `TalentDiscoveryMatcher`: nâng cấp `matchesQuery`, `matchesSkill`, `evaluateMatch` xem **Profile Skills + Default/Visible Shared CV** là nguồn chính (`60 pts` skill coverage + `10 pts` Readiness khi có Shared CV), còn Job Explore `practicedSkills` là **huy hiệu bổ trợ** (`+2.5/+5 pts` thưởng kỹ năng + `5 pts` Readiness, không khóa hay hạ thấp ứng viên có Profile + Shared CV mạnh). `cvContainsSkill` dùng whole-term boundary + `SKILL_SYNONYMS` nên `"Java"` vẫn không match nhầm `"JavaScript"` ngay cả trong text CV PDF; cập nhật `reasons` minh bạch khi kỹ năng được tìm thấy từ Shared CV và bảo đảm `ScoreBreakdown` cộng khớp 100% với `matchPercent`.

---

## 3. File thay đổi
Tổng **14 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/identity/dto/CandidateProfileContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/identity/access/ProfileActivityAccess.java`
- `backend/src/main/java/edu/hcmute/careersim/identity/dao/CandidateProfileDao.java`
- `backend/src/main/java/edu/hcmute/careersim/identity/service/impl/CandidateProfileServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/profiles/ProfileActivityProjection.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/EnterpriseTalentDiscoveryContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDao.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcher.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImpl.java`
- `backend/src/test/java/edu/hcmute/careersim/identity/service/impl/CandidateProfileCustomizationTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/profiles/ProfileActivityProjectionTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/enterprise/controller/EnterpriseTalentDiscoveryControllerTest.java`
- `backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImplTest.java`
- `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave8PackBTalentDiscoveryIntegrationTest.java`

---

## 4. AC đã đáp ứng
- `ProfileLink` lưu tới 8 links trong `candidate_profile.extra_sections` (`"kind":"PROFILE_LINKS"`, tối đa 5 custom sections khi có links), validate `http/https` chặt chẽ (`422` khi gặp `javascript:`/`data:`/host rỗng), ẩn khỏi `extraSections`, giữ nguyên khi `edit.links() == null`, và đồng bộ ra `Details.links`, `Published.links`, `CandidateCard.links`.
- `Published.quizHighlights` trả kết luận quiz thật cho từng loại khi `showQuizzes=true` và `[]` khi `showQuizzes=false`.
- Talent Discovery & JD Match dùng **Profile Skills + Default/Visible Shared CV PDF text** làm nền tảng chính (`60 + 10 pts`), giữ `practicedSkills` là điểm/huy hiệu bổ trợ (`+5 + 5 pts`), tách tách whole-term không nhầm `Java`/`JavaScript`.
- `LayerDependencyTest` (`10/10`) và `MigrationInventoryTest` (`0` migrations mới, `V1–V55` nguyên vẹn) đều đạt.

---

## 5. Lệnh & bài test đã chạy (Post-Final-Edit `@ 4757d22`)
1. **Secret Hygiene Scan:**
   `.\scripts\Check-NoSecrets.ps1`
2. **Spotless Apply & Check + Targeted Unit/Controller/ArchUnit/Migration/PG17 Suite (`task-6086`):**
   `cd backend; .\mvnw.cmd spotless:apply; .\mvnw.cmd -o spotless:check test "-Dtest=Wave8PackBTalentDiscoveryIntegrationTest,CandidateProfile*Test,ProfileActivityProjectionTest,EnterpriseTalentDiscovery*Test,LayerDependencyTest,MigrationInventoryTest,Wave2FollowAndProjectionsIntegrationTest"`

---

## 6. Kết quả & evidence (gồm browser user-test)
- **Check-NoSecrets (`task-6086`):** `PASS` — zero real secrets or `.env` files found across `1392` files.
- **Spotless (`spotless:check`):** `PASS` — keeping `524` files clean (`0` changes needed).
- **Targeted + PG17 Integration Suite (`task-6086`):** `26 run, 0 failures, 0 errors, 0 skipped` (`BUILD SUCCESS`, PostgreSQL `17.10` Testcontainers):
  - `EnterpriseTalentDiscoveryControllerTest`: `1/1` PASS (`links` JSON on `CandidateCard`, `openJobs`, `breakdown`, 1500-char invites)
  - `EnterpriseTalentDiscoveryServiceImplTest`: `6/6` PASS (Profile + CV primary matching with `0` practicedSkills, Job Explore bonus, synonym & whole-term isolation)
  - `CandidateProfilePublicCvControllerTest`: `1/1` PASS
  - `CandidateProfileCustomizationTest`: `2/2` PASS (`ProfileLink` validation, preservation, `extraSections <= 5` with links, `PROFILE_LINKS` isolation, `showQuizzes` gate)
  - `ProfileActivityProjectionTest`: `1/1` PASS (latest `QuizHighlight` per type for `RIASEC` & `INTERESTS`)
  - `MigrationInventoryTest`: `1/1` PASS
  - `Wave2FollowAndProjectionsIntegrationTest`: `3/3` PASS (PG `17.10`)
  - `Wave8PackBTalentDiscoveryIntegrationTest`: `1/1` PASS (PG `17.10` + real Tomcat + real PDFBox parsing `Khoa_Backend_2026.pdf`, HTTP `PUT /v2/me/candidate-profile` `422` & `200`, `GET /v2/public/candidate-profiles/{key}` `links` + `quizHighlights` toggle)
  - `LayerDependencyTest`: `10/10` PASS
- **Browser User-Test:** `NOT_RUN` (frontend `TASK-28` do DEV2 triển khai song song; kiểm thử full-stack browser thực hiện sau khi Coordinator gộp PR).

---

## 7. Phần chưa chạy (nếu có)
- Toàn bộ non-Docker regression suite (`~545` tests) và các Wave PG17 IT khác (`Wave3*`, `Wave4*`, `Wave5*`, `CorePackageA*`) chưa chạy lại riêng ở lượt này (đã chạy đầy đủ `Wave2FollowAndProjectionsIntegrationTest` + `Wave8PackBTalentDiscoveryIntegrationTest` + `MigrationInventoryTest` + `LayerDependencyTest` + unit/controller tests).

---

## 8. Known issues / rủi ro
- Không có migration DB mới nên tổng số phần tử ở cột JSONB `candidate_profile.extra_sections` bị giới hạn cứng `<= 6` (V37 CHECK constraint): khi có `links`, số custom `extraSections` tối đa là `5` (1 slot dành cho `"PROFILE_LINKS"`), khi `links` rỗng có thể dùng đủ `6` slots; đã chặn `422` ở service thay vì lỗi SQL `500`.
- Trích xuất text từ Shared CV PDF trên `findOptInCandidates()` giới hạn `<= 4000` ký tự để tránh quá tải bộ nhớ và không trả ra API ngoài để bảo đảm zero PII leakage.

---

## 9. Ảnh hưởng module liên quan
- `TASK-28` (Frontend / DEV2): sử dụng trực tiếp `details.links`, `published.links`, `published.quizHighlights` (`typeCode`, `headline`, `summary`, `calculatedAt`), `PUT /v2/me/candidate-profile` (`links` list hoặc `null`), và `card.links` + cải tiến matching CV/Profile trên `/v2/enterprise/talent-discovery`.

---

## 10. Đề xuất tiếp theo
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) / DEV2 cross-review `TASK-27` (`4757d22` + handoff commit), sau đó ghép cùng `TASK-28` lên `feature/wave8-pack-b-kanban-talent-discovery` để chạy CI & Playwright/browser E2E full-stack trước khi merge vào `main`.
