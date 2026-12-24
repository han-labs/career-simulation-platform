# TASK-29 (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-29` — Wave 8 Gói B Final Polish (CV-First ATS Hybrid Matching Engine, Bounded CV Text Cache & Candidate JobRecommendation Symmetry)
- **Branch:** `jobvibe_dev1_initialization` (merged `feature/wave8-pack-b-kanban-talent-discovery@9ebecb8`)
- **Code Commit SHA:** `5a772b3` (`10 files changed`, strictly within `backend/**`, `0` Flyway migrations)
- **Trạng thái:** `DONE (Spotless / Unit / Controller / DAO Cache / Recommendation / ArchUnit / MigrationInventory / PG17 Integration Verified — Ready for Review)`

---

## 2. Nội dung đã làm

### 1. Bounded In-Memory CV Text Cache (`EnterpriseTalentDiscoveryDao`)
- Nâng giới hạn trích xuất văn bản CV thuần từ `4000` lên `6000` ký tự (`MAX_CV_TEXT_CHARS = 6000`) và giữ nguyên nguyên tắc không bao giờ serialize raw CV text ra `CandidateCard`.
- Bổ sung bounded LRU thread-safe cache `cvTextCache` (`max 256` entries qua `Collections.synchronizedMap(new LinkedHashMap<>(64, 0.75f, true))`) đặt khóa `fileId + ":" + checksum`.
- Cập nhật câu truy vấn CV ở `findOptInCandidates()` để `LEFT JOIN public.file_asset fa ON fa.id = cc.file_id` và đọc sẵn `COALESCE(fa.checksum, '') AS file_checksum`:
  - Khi cache HIT trên `(fileId, dbChecksum)`: trả về text đã trích xuất ngay lập tức mà **không gọi `fileAssets.readAssociated(...)`** và không chạy lại PDFBox `Loader.loadPDF`.
  - Khi cache MISS (hoặc checksum DB rỗng, fallback từ `asset.checksum()` hoặc `CoreValues.bytesHash(bytes)`): parse PDF/plain-text ngoài lock cache và lưu vào cache theo `(fileId, effectiveChecksum)`; checksum mới tự động tạo entry mới mà không trả dữ liệu cũ.

### 2. True CV-First ATS Hybrid Matching Engine (`EnterpriseTalentDiscoveryContracts`, `TalentDiscoveryMatcher`, `EnterpriseTalentDiscoveryServiceImpl`)
- **Tương thích ngược & mở rộng DTO (`EnterpriseTalentDiscoveryContracts`):**
  - Thêm `@JsonIgnore String jobDescription` trên `SelectedJob` (giữ nguyên constructor 5 tham số cũ).
  - Thêm 4 trường mở rộng trên `MatchSummary`: `boolean cvAnalyzed`, `List<String> matchedFromCv`, `List<String> matchedFromProfileOnly`, `String summaryLine` (giữ nguyên constructor 5 & 6 tham số cũ).
  - Truyền `scenario.jobDescription()` qua `SelectedJob` và truyền thêm `row.about()` + `row.links()` vào `TalentDiscoveryMatcher.evaluateMatch(...)` từ `EnterpriseTalentDiscoveryServiceImpl`, đồng thời ưu tiên `cvAnalyzed` làm tie-breaker khi bằng `matchPercent` ở mode `match_desc`.
- **Mô hình chấm 3 trụ ATS chuẩn (`70 / 15 / 15 = 100`, 0 LLM calls):**
  - **Pillar 1 — CV ↔ JD Core Fit (`skillMax = 70`):**
    - *Required JD Skills (`45 pts`):* kiểm tra trực tiếp từng kỹ năng JD (có hỗ trợ song hướng `SKILL_SYNONYMS` + ranh giới whole-term) trong `defaultSharedCvText` trước -> `matchedFromCv` (`1.0` credit). Kỹ năng chưa có trong CV mới kiểm tra trên `selfReportedSkills` -> `matchedFromProfileOnly` (`0.65` credit, khử trùng lặp 100% với `matchedFromCv`).
    - *Full JD ↔ CV Lexical/TF-IDF Content Similarity (`25 pts`):* tách từ khóa quan trọng (bỏ stopword EN/VI, chuẩn hóa số nhiều nhẹ, cộng trọng số theo TF & nhóm kỹ thuật `IT_STACK_KEYWORDS`/`SKILL_SYNONYMS`) từ toàn bộ `title + targetRole + careerTrack + jobDescription` so khớp trực tiếp với `defaultSharedCvText`. Khi không có CV đọc được (`cvAnalyzed = false`), điểm lexical là `0` và `reasons` ghi rõ `"No readable shared CV uploaded — preliminary score based on public profile only"`. Khi job không khai báo `requiredSkills`, Pillar 1 dùng độ tương đồng JD↔CV quy đổi trên nền `70` điểm.
  - **Pillar 2 — Non-Duplicated Profile & Projects Complement (`contextMax = 15`):**
    - Loai bỏ hoàn toàn các từ khóa đã được ghi nhận qua CV (`cvCreditedTerms`) trước khi chấm mức bổ trợ từ `headline`, `major`, `educationLevel` và `projects`, bảo đảm không đếm trùng nội dung CV mà vẫn giữ công bằng cho hồ sơ đầy đủ.
  - **Pillar 3 — Professionalism, Readiness & Badges (`readinessMax = 15`):**
    - *Profile Professionalism (`5 pts`):* `headline` (`1.0`) + `about >= 40` ký tự (`1.5`) + `>= 1 project` (`1.5`) + `>= 1 ProfileLink` (`1.0`).
    - *CV Readiness (`5 pts`):* có shared CV hiển thị và đọc được chữ (`!sharedCvs.isEmpty() && cvAnalyzed`).
    - *Job Explore Badge (`5 pts`):* huy hiệu bổ trợ khi ứng viên có hoàn thành trải nghiệm / kỹ năng thực hành Job Explore (`completedExperienceCount > 0 || !practicedSkills.isEmpty()`).
  - Bảo đảm bất biến `skillScore + contextScore + readinessScore == matchPercent` (`0..100`), xuất `summaryLine` ngắn gọn (ví dụ `"CV matches 3/4 JD skills (+1 on profile)"`), và các mốc `STRONG_MATCH` (`>= 75`), `GOOD_FIT` (`>= 50`), `EXPLORING` (`< 50`).

### 3. Candidate-Side Symmetry Upgrade (`JobRecommendationEngine`)
- Đồng bộ hóa trụ **40% Skill & CV Match** trong `JobRecommendationEngine.evaluate(...)`:
  - Tách bạch `cvEvidence` (`signals.hasCv() && !signals.cvText().isBlank()`) và `profileEvidence` (`buildProfileSkillHaystack(signals)`).
  - Ưu tiên kỹ năng xác minh trong CV (`1.0` weight) hơn kỹ năng chỉ khai báo trên hồ sơ (`0.8` weight, không cộng trùng lặp).
  - Phối hợp tỷ lệ trùng khớp từ khóa `jobDescription` ↔ `cvText` (`computeJdCvLexicalRatio`, 12% tỷ trọng trong trụ Skill & CV) khi cả hai trường đều có dữ liệu, giữ nguyên toàn bộ trọng số 5 trụ (`40/20/15/15/10`), logic auto-reweight và cold-start (`25`).

---

## 3. File thay đổi
Tổng **10 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/EnterpriseTalentDiscoveryContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDao.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcher.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/recommendation/domain/JobRecommendationEngine.java`
- `backend/src/test/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDaoCacheTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/enterprise/controller/EnterpriseTalentDiscoveryControllerTest.java`
- `backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImplTest.java`
- `backend/src/test/java/edu/hcmute/careersim/guidance/recommendation/JobRecommendationEngineTest.java`
- `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave8PackBTalentDiscoveryIntegrationTest.java`

---

## 4. AC đã đáp ứng
- Bounded CV cache (`<= 256` entries theo `fileId + ":" + checksum`, text `<= 6000` chars) tránh parse PDFBox / đọc disk lặp lại trên các lần tìm kiếm trùng checksum và tự vô hiệu hóa khi checksum đổi.
- Mô hình ATS 3 trụ (`70/15/15`) xếp hạng ứng viên có Shared CV khớp JD cao hơn rõ rệt ứng viên chỉ khai báo kỹ năng trên hồ sơ; trả `cvAnalyzed`, `matchedFromCv`, `matchedFromProfileOnly` không trùng lặp, `summaryLine`, và lý do khi thiếu CV đọc được; `skillScore + contextScore + readinessScore == matchPercent`.
- `JobRecommendationEngine` chia sẻ cùng nguyên tắc ưu tiên CV-verified (`1.0`) > profile-only (`0.8`) + JD↔CV lexical overlap mà vẫn giữ xanh toàn bộ test hiện có.
- `LayerDependencyTest` (`10/10`) và `MigrationInventoryTest` (`1/1`, `V1–V55` nguyên vẹn) đều đạt.

---

## 5. Lệnh & bài test đã chạy (Post-Final-Edit `@ 5a772b3`)
1. **Secret Hygiene Scan:**
   `.\scripts\Check-NoSecrets.ps1`
2. **Spotless Format & Check + Targeted Unit/Controller/DAO Cache/Recommendation/ArchUnit/Migration/PG17 Suite (`task-6254`):**
   `cd backend; .\mvnw.cmd spotless:apply; .\mvnw.cmd -o spotless:check test "-Dtest=Wave8PackBTalentDiscoveryIntegrationTest,EnterpriseTalentDiscovery*Test,JobRecommendation*Test,LayerDependencyTest,MigrationInventoryTest"`

---

## 6. Kết quả & evidence (gồm browser user-test)
- **Check-NoSecrets (`task-6254`):** `PASS` — zero real secrets or `.env` files found across `1401` files.
- **Spotless (`spotless:check`):** `PASS` — keeping `525` files clean (`0` failures).
- **Targeted + PG17 Integration Suite (`task-6254`):** `25 run, 0 failures, 0 errors, 0 skipped` (`BUILD SUCCESS`, PostgreSQL `17.10` Testcontainers + Flyway V1–V55):
  - `EnterpriseTalentDiscoveryControllerTest`: `1/1` PASS (`cvAnalyzed`, `matchedFromCv`, `matchedFromProfileOnly`, `summaryLine`, `breakdown` `70/15/15`)
  - `EnterpriseTalentDiscoveryDaoCacheTest`: `1/1` PASS (cache hit `readAssociated` 1 lần, checksum rotation invalidation, cap `6000` chars, bounded eviction `256` entries)
  - `EnterpriseTalentDiscoveryServiceImplTest`: `7/7` PASS (ATS CV-first ranking > profile-only, deduplication `matchedFromCv`/`matchedFromProfileOnly`, `"No readable shared CV..."` reason, Pillar 2/3 & `70/15/15` invariants)
  - `JobRecommendationControllerTest`: `1/1` PASS
  - `JobRecommendationEngineTest`: `3/3` PASS (existing ranking + cold-start tests + new CV-first symmetry test)
  - `MigrationInventoryTest`: `1/1` PASS
  - `Wave8PackBTalentDiscoveryIntegrationTest`: `1/1` PASS (PG `17.10` + Tomcat + PDFBox `Khoa_Backend_2026.pdf`, verify `cvAnalyzed=true`, `matchedFromCv`, empty `matchedFromProfileOnly`, `summaryLine`, `70/15/15` sum `== matchPercent`, repeat cached search)
  - `LayerDependencyTest`: `10/10` PASS
- **Browser User-Test:** `NOT_RUN` (frontend `TASK-30` do DEV2 triển khai song song trên `dev2_initialization_ready`; kiểm thử full-stack browser thực hiện sau khi Coordinator ghép 2 nhánh).

---

## 7. Phần chưa chạy (nếu có)
- Toàn bộ non-Docker regression suite (`~545` tests) và các Wave PG17 IT khác (`Wave2*`–`Wave7*`, `CorePackageA*`) chưa chạy lại riêng ở lượt này.

---

## 8. Known issues / rủi ro
- Không có thay đổi DB schema nên cache CV phụ thuộc `file_asset.checksum` từ PostgreSQL; nếu một seed SQL thử nghiệm cố tình chèn `file_asset.checksum` rỗng, DAO fallback sang checksum của `FileAssetService.Asset` / SHA-256 bytes nên cache vẫn an toàn (chỉ cần đọc disk lần đầu để tính checksum).

---

## 9. Ảnh hưởng module liên quan
- `TASK-30` (Frontend / DEV2): sử dụng trực tiếp `match.summaryLine` trên thẻ Discovery, `match.cvAnalyzed`, `match.matchedFromCv`, `match.matchedFromProfileOnly`, `match.missingSkills`, `match.reasons`, và `match.breakdown` (`skillScore/70`, `contextScore/15`, `readinessScore/15`) trong modal `Match details`.
- Không làm đổi hợp đồng `RecommendationContracts` hay breaks với `JobRecommendationController`.

---

## 10. Đề xuất tiếp theo
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) / DEV2 cross-review `TASK-29` (`5a772b3` + handoff commit), sau đó ghép cùng `TASK-30` lên `feature/wave8-pack-b-kanban-talent-discovery` để chạy full-stack Playwright/browser E2E & CI trước khi merge vào `main`.
