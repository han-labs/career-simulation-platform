package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Finalize;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Item;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.nio.file.Path;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "app.core-v2-enabled=true",
            "app.legacy-write-enabled=false",
            "app.ai.provider=disabled",
            "app.syn.cleanup-enabled=false",
            "server.servlet.session.cookie.secure=false"
        })
@AutoConfigureMockMvc
@Testcontainers
class VnItRecruitmentCatalogV49IntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", PG::getUsername);
        r.add("spring.datasource.password", PG::getPassword);
        r.add("app.storage.root", () -> storage.toString());
    }

    @Autowired private TestRestTemplate http;
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private IdentityService identity;
    @Autowired private FileAssetService files;
    @Autowired private CandidateProfileService candidateProfiles;
    @Autowired private EnrollmentService enrollments;
    @Autowired private TaskSubmissionService submissions;

    private static final List<String> NEW_RECRUITMENT_SLUGS =
            List.of(
                    "vietcloud-frontend-react-engineer",
                    "novaai-ml-engineer-intern",
                    "hanriver-qa-automation-engineer",
                    "finpulse-data-bi-analyst");

    private static final List<String> NEW_CV_ONLY_SLUGS =
            List.of("vietcloud-senior-devops-engineer", "finpulse-product-manager-fintech");

    @Test
    void enrichedCatalogFiltersSortingPaginationAndDetailMeetAllContracts() throws Exception {
        // 1. Live HTTP GET /api/v2/scenarios (TestRestTemplate prepends context-path /api)
        String rawList = http.getForObject("/v2/scenarios", String.class);
        JsonNode listBody = json.readTree(rawList);
        assertThat(listBody.path("success").asBoolean())
                .as("Unexpected /api/v2/scenarios response: " + rawList)
                .isTrue();
        JsonNode items = listBody.path("data");
        assertThat(items.isArray()).isTrue();
        assertThat(items.size()).isEqualTo(15);

        for (JsonNode item : items) {
            assertThat(item.path("industryCode").asText()).isEqualTo("IT");
            JsonNode meta = item.path("metadata");
            assertThat(meta.path("title").asText()).isNotBlank();
            assertThat(meta.path("location").asText()).isNotBlank();
            assertThat(meta.path("workMode").asText()).isIn("ONSITE", "HYBRID", "REMOTE");
            assertThat(meta.path("experienceLevel").asText()).isNotBlank();
            assertThat(meta.path("experienceMode").asText()).isIn("RECRUITMENT", "CV_ONLY");
            assertThat(meta.path("jobDescription").asText()).contains("## ");
            assertThat(meta.path("translations").path("vi").path("jobDescription").asText())
                    .contains("## ");
            assertThat(item.path("skills").size()).isGreaterThanOrEqualTo(5);

            String publicText =
                    (meta.path("title").asText()
                                    + " "
                                    + meta.path("targetRole").asText()
                                    + " "
                                    + meta.path("careerTrack").asText()
                                    + " "
                                    + meta.path("summary").asText()
                                    + " "
                                    + meta.path("introduction").asText()
                                    + " "
                                    + meta.path("learningObjectives").asText()
                                    + " "
                                    + meta.path("jobDescription").asText()
                                    + " "
                                    + meta.path("translations").toString())
                            .toLowerCase(Locale.ROOT);
            assertThat(publicText).doesNotContain("forage", "job simulation");
        }

        // 2. Location filters (TP. HCM ASCII + accented, Ha Noi, Da Nang, Remote)
        JsonNode hcmAscii = paged("location=Ho Chi Minh&limit=20");
        JsonNode hcmAccented = paged("location=TP. Hồ Chí Minh&limit=20");
        assertThat(hcmAscii.path("totalCount").asLong()).isGreaterThanOrEqualTo(7L);
        assertThat(slugs(hcmAscii)).containsExactlyInAnyOrderElementsOf(slugs(hcmAccented));
        assertThat(slugs(hcmAscii))
                .contains(
                        "hpe-software-engineering",
                        "vietcloud-frontend-react-engineer",
                        "finpulse-data-bi-analyst",
                        "vietcloud-senior-devops-engineer");

        JsonNode haNoi = paged("location=Ha Noi&limit=20");
        assertThat(slugs(haNoi))
                .contains(
                        "datacom-introduction-to-cloud",
                        "datacom-cyber-security-operations",
                        "hpe-presales",
                        "novaai-ml-engineer-intern",
                        "finpulse-product-manager-fintech");

        JsonNode daNang = paged("location=Da Nang&limit=20");
        assertThat(slugs(daNang))
                .containsExactlyInAnyOrder(
                        "datacom-partnering-with-ai", "hanriver-qa-automation-engineer");

        JsonNode remote = paged("location=Remote&limit=20");
        assertThat(slugs(remote))
                .containsExactlyInAnyOrder(
                        "datacom-automation-ai-accelerator",
                        "hanriver-qa-automation-engineer",
                        "vietcloud-senior-devops-engineer");

        // 3. hasExplore & maxMinutes filters
        JsonNode exploreOnly = paged("hasExplore=true&limit=20");
        assertThat(exploreOnly.path("totalCount").asLong()).isEqualTo(13L);
        assertThat(exploreOnly.path("items").size()).isEqualTo(13);

        JsonNode cvOnly = paged("hasExplore=false&limit=20");
        assertThat(cvOnly.path("totalCount").asLong()).isEqualTo(2L);
        assertThat(slugs(cvOnly)).containsExactlyInAnyOrderElementsOf(NEW_CV_ONLY_SLUGS);

        JsonNode under90 = paged("maxMinutes=90&limit=20");
        assertThat(under90.path("totalCount").asLong()).isEqualTo(9L);
        assertThat(slugs(under90))
                .doesNotContainAnyElementsOf(NEW_CV_ONLY_SLUGS)
                .doesNotContain("hpe-software-engineering", "hpe-presales");

        // 4. Keyword q search across skills, company name, and Vietnamese words (without JSON key
        // leaks)
        assertThat(slugs(paged("q=React&limit=20"))).contains("vietcloud-frontend-react-engineer");
        assertThat(slugs(paged("q=VietCloud&limit=20")))
                .containsExactlyInAnyOrder(
                        "vietcloud-frontend-react-engineer", "vietcloud-senior-devops-engineer");
        assertThat(slugs(paged("q=Kỹ sư Frontend&limit=20")))
                .contains("vietcloud-frontend-react-engineer");
        assertThat(paged("q=targetRole&limit=20").path("totalCount").asLong()).isZero();

        // 5. SALARY_DESC, NEWEST, DEADLINE_ASC sorts & multi-page cursor stability
        List<String> salaryOrderedSlugs = new ArrayList<>();
        String cursor = null;
        do {
            String qs = "sort=SALARY_DESC&limit=5" + (cursor == null ? "" : "&cursor=" + cursor);
            JsonNode page = paged(qs);
            assertThat(page.path("totalCount").asLong()).isEqualTo(15L);
            for (JsonNode item : page.path("items")) {
                salaryOrderedSlugs.add(item.path("slug").asText());
            }
            cursor = page.path("nextCursor").isNull() ? null : page.path("nextCursor").asText();
        } while (cursor != null);

        assertThat(salaryOrderedSlugs).hasSize(15);
        assertThat(new LinkedHashSet<>(salaryOrderedSlugs)).hasSize(15);
        // Highest: $3,400 USD = 85M VND; lowest: Negotiable (-1)
        assertThat(salaryOrderedSlugs.get(0)).isEqualTo("vietcloud-senior-devops-engineer");
        assertThat(salaryOrderedSlugs.get(1)).isEqualTo("hpe-presales");
        assertThat(salaryOrderedSlugs.get(2)).isEqualTo("datacom-automation-ai-accelerator");
        assertThat(salaryOrderedSlugs.subList(13, 15))
                .containsExactlyInAnyOrder("hpe-digital-sales", "finpulse-product-manager-fintech");

        JsonNode newestPage = paged("sort=NEWEST&limit=6");
        assertThat(newestPage.path("totalCount").asLong()).isEqualTo(15L);
        assertThat(slugs(newestPage))
                .containsExactly(
                        "finpulse-product-manager-fintech",
                        "vietcloud-senior-devops-engineer",
                        "finpulse-data-bi-analyst",
                        "hanriver-qa-automation-engineer",
                        "novaai-ml-engineer-intern",
                        "vietcloud-frontend-react-engineer");

        JsonNode deadlinePage = paged("sort=DEADLINE_ASC&limit=5");
        assertThat(deadlinePage.path("totalCount").asLong()).isEqualTo(15L);
        assertThat(slugs(deadlinePage).get(0)).isEqualTo("datacom-service-desk");

        // 6. Invalid queries return 400 BAD_REQUEST
        for (String badQuery :
                List.of(
                        "maxMinutes=0",
                        "maxMinutes=-5",
                        "maxMinutes=1441",
                        "sort=INVALID_SORT",
                        "location=" + "a".repeat(121))) {
            mvc.perform(get("/v2/scenarios?paged=true&" + badQuery))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
        }

        // Cursor mismatch across new filters returns 400 BAD_REQUEST
        String hcmCursor = paged("location=Ho Chi Minh&limit=2").path("nextCursor").asText();
        assertThat(hcmCursor).isNotBlank();
        mvc.perform(
                        get("/v2/scenarios")
                                .param("paged", "true")
                                .param("location", "Ha Noi")
                                .param("cursor", hcmCursor)
                                .param("limit", "2"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));

        // 7. Job Detail & Public Company Profile endpoints for all 6 new jobs (no locked fields)
        Set<String> newEnterpriseIds = new LinkedHashSet<>();
        for (String slug : NEW_RECRUITMENT_SLUGS) {
            String detailRaw = http.getForObject("/v2/scenarios/" + slug, String.class);
            JsonNode detail = json.readTree(detailRaw);
            assertThat(detail.path("success").asBoolean()).isTrue();
            assertThat(detail.path("data").path("taskOutline").size()).isEqualTo(2);
            assertThat(detailRaw).doesNotContain("instructions", "modelAnswer", "rubric");
            newEnterpriseIds.add(detail.path("data").path("enterpriseId").asText());
        }
        for (String slug : NEW_CV_ONLY_SLUGS) {
            String detailRaw = http.getForObject("/v2/scenarios/" + slug, String.class);
            JsonNode detail = json.readTree(detailRaw);
            assertThat(detail.path("success").asBoolean()).isTrue();
            assertThat(detail.path("data").path("taskOutline").size()).isZero();
            newEnterpriseIds.add(detail.path("data").path("enterpriseId").asText());
        }
        assertThat(newEnterpriseIds).hasSize(4);
        for (String enterpriseId : newEnterpriseIds) {
            String companyRaw =
                    http.getForObject("/v2/public/company-profiles/" + enterpriseId, String.class);
            JsonNode company = json.readTree(companyRaw);
            assertThat(company.path("success").asBoolean()).isTrue();
            assertThat(company.path("data").path("about").asText()).isNotBlank();
            assertThat(company.path("data").path("experiences").size()).isGreaterThanOrEqualTo(1);
        }

        System.out.println(
                "V49_HTTP_API_VERIFIED "
                        + "all="
                        + items.size()
                        + " hcm="
                        + hcmAscii.path("totalCount").asLong()
                        + " remote="
                        + remote.path("totalCount").asLong()
                        + " explore="
                        + exploreOnly.path("totalCount").asLong()
                        + " cvOnly="
                        + cvOnly.path("totalCount").asLong()
                        + " max90="
                        + under90.path("totalCount").asLong()
                        + " salaryTop="
                        + salaryOrderedSlugs.get(0)
                        + " salaryLast="
                        + salaryOrderedSlugs.get(14)
                        + " react="
                        + paged("q=React&limit=20").path("totalCount").asLong()
                        + " vietcloud="
                        + paged("q=VietCloud&limit=20").path("totalCount").asLong());
    }

    @Test
    void newRecruitmentAndCvOnlyJobsCompleteEndToEndWithoutErrors() {
        long studentId =
                Long.parseLong(
                        identity.register(
                                        new IdentityContracts.Registration(
                                                "candidate-" + UUID.randomUUID() + "@example.test",
                                                "CandidatePass2026!",
                                                "Candidate VN",
                                                "STUDENT",
                                                null))
                                .id());

        // Upload & attach a CV for student
        var uploaded =
                files.upload(
                        studentId, "cv.pdf", "application/pdf", "%PDF-1.4\nsynthetic".getBytes());
        var cv =
                candidateProfiles.addCv(
                        studentId,
                        new CandidateProfileContracts.CvEdit(
                                "Frontend CV", uploaded.id(), true, true));

        // Complete ALL 4 new RECRUITMENT jobs (2 tasks each -> COMPLETED)
        for (String slug : NEW_RECRUITMENT_SLUGS) {
            long recruitmentVersionId =
                    jdbc.queryForObject(
                            "SELECT current_version_id FROM public.scenario WHERE slug=?",
                            Long.class,
                            slug);
            var enrollment =
                    enrollments.enroll(studentId, recruitmentVersionId, Long.parseLong(cv.id()));
            assertThat(enrollment.tasks()).as("Tasks for " + slug).hasSize(2);
            assertThat(enrollment.progressionMode()).isEqualTo("RECRUITMENT");

            for (var task : enrollment.tasks()) {
                var def = task.definitions().get(0);
                submissions.finalizeTask(
                        studentId,
                        Long.parseLong(enrollment.id()),
                        Long.parseLong(task.id()),
                        0,
                        new Finalize(
                                UUID.randomUUID(),
                                List.of(
                                        new Item(
                                                def.id(),
                                                "Detailed structured engineering solution for "
                                                        + slug
                                                        + " task "
                                                        + task.position()
                                                        + ".",
                                                null,
                                                null,
                                                null))));
            }
            var completedRecruitment = enrollments.read(studentId, Long.parseLong(enrollment.id()));
            assertThat(completedRecruitment.status())
                    .as("Status for " + slug)
                    .isEqualTo("COMPLETED");
            assertThat(completedRecruitment.completionId()).isNotBlank();
        }

        // Apply to BOTH new CV_ONLY jobs -> immediately COMPLETED
        for (String slug : NEW_CV_ONLY_SLUGS) {
            long cvOnlyVersionId =
                    jdbc.queryForObject(
                            "SELECT current_version_id FROM public.scenario WHERE slug=?",
                            Long.class,
                            slug);
            var cvOnlyEnrollment =
                    enrollments.enroll(studentId, cvOnlyVersionId, Long.parseLong(cv.id()));
            assertThat(cvOnlyEnrollment.status()).as("Status for " + slug).isEqualTo("COMPLETED");
            assertThat(cvOnlyEnrollment.completionId()).isNotBlank();
        }
    }

    @Test
    void upgradingFromV48ToV49PreservesEnrollmentsCustomScenariosAndCompanyEdits()
            throws Exception {
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v48_upgrade_check");
        String url =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v48_upgrade_check";

        Flyway.configure()
                .dataSource(url, PG.getUsername(), PG.getPassword())
                .locations("classpath:db/migration")
                .target("48")
                .load()
                .migrate();

        var db =
                new JdbcTemplate(
                        new DriverManagerDataSource(url, PG.getUsername(), PG.getPassword()));

        // Seed realistic local state on V48 before V49 runs:
        // 1. User-edited HPE company profile
        db.update(
                "UPDATE public.company_profile SET about='Custom HR edited HPE about' WHERE enterprise_id=1");
        // 2. Existing student enrollment + draft submission on hpe-software-engineering
        long studentId =
                db.queryForObject(
                        "INSERT INTO public.app_users(email,password_hash,display_name,role,status) VALUES ('existing-student@example.test','hash','Existing Student','STUDENT','ACTIVE') RETURNING id",
                        Long.class);
        db.update("INSERT INTO public.student_profiles(user_id) VALUES (?)", studentId);
        long hpeVersionId =
                db.queryForObject(
                        "SELECT current_version_id FROM public.scenario WHERE slug='hpe-software-engineering'",
                        Long.class);
        long hpeEnrollmentId =
                db.queryForObject(
                        "INSERT INTO public.simulation_enrollment(student_id,scenario_version_id,status,started_at) VALUES (?,?, 'IN_PROGRESS', CURRENT_TIMESTAMP) RETURNING id",
                        Long.class,
                        studentId,
                        hpeVersionId);
        long hpeTaskId =
                db.queryForObject(
                        "SELECT id FROM public.simulation_task WHERE scenario_version_id=? AND position=1",
                        Long.class,
                        hpeVersionId);
        db.update(
                "INSERT INTO public.task_submission(enrollment_id,task_id,scenario_version_id,status) VALUES (?,?,?,'DRAFT')",
                hpeEnrollmentId,
                hpeTaskId,
                hpeVersionId);
        // 3. Custom HR-authored scenario
        long hrEntId =
                db.queryForObject(
                        "INSERT INTO public.enterprise(name,verification_status,publishing_status) VALUES ('Local HR Studio','VERIFIED','ENABLED') RETURNING id",
                        Long.class);
        long customScenarioId =
                db.queryForObject(
                        "INSERT INTO public.scenario(enterprise_id,slug,availability_status,industry_code) VALUES (?,'custom-hr-role','AVAILABLE','IT') RETURNING id",
                        Long.class,
                        hrEntId);
        long customVersionId =
                db.queryForObject(
                        "INSERT INTO public.scenario_version(scenario_id,version_number,status,title,target_role,career_track,summary,introduction,learning_objectives,difficulty,estimated_minutes,provenance,content_hash,published_at,experience_mode) VALUES (?,1,'PUBLISHED','Custom HR Role','Custom Dev','Backend Engineering','Custom summary','Custom intro','Custom obj','INTRODUCTORY',45,'{}',repeat('b',64),CURRENT_TIMESTAMP,'CV_ONLY') RETURNING id",
                        Long.class,
                        customScenarioId);
        db.update(
                "UPDATE public.scenario SET current_version_id=? WHERE id=?",
                customVersionId,
                customScenarioId);

        String hpeLogoBefore =
                db.queryForObject(
                        "SELECT company_logo_url FROM public.scenario_version WHERE id=?",
                        String.class,
                        hpeVersionId);
        int hpeTasksBefore =
                db.queryForObject(
                        "SELECT count(*) FROM public.simulation_task WHERE scenario_version_id=?",
                        Integer.class,
                        hpeVersionId);

        // Run V49 upgrade and verify idempotency + validation
        var flyway49 =
                Flyway.configure()
                        .dataSource(url, PG.getUsername(), PG.getPassword())
                        .locations("classpath:db/migration")
                        .target("49")
                        .load();
        assertThat(flyway49.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway49.migrate().migrationsExecuted).isZero();
        flyway49.validate();

        // Assertions: preserved + enriched
        assertThat(
                        db.queryForObject(
                                "SELECT about FROM public.company_profile WHERE enterprise_id=1",
                                String.class))
                .isEqualTo("Custom HR edited HPE about");
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.task_submission WHERE enrollment_id=? AND task_id=?",
                                Integer.class,
                                hpeEnrollmentId,
                                hpeTaskId))
                .isOne();
        assertThat(
                        db.queryForObject(
                                "SELECT title FROM public.scenario_version WHERE id=?",
                                String.class,
                                customVersionId))
                .isEqualTo("Custom HR Role");
        assertThat(
                        db.queryForObject(
                                "SELECT company_logo_url FROM public.scenario_version WHERE id=?",
                                String.class,
                                hpeVersionId))
                .isEqualTo(hpeLogoBefore);
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.simulation_task WHERE scenario_version_id=?",
                                Integer.class,
                                hpeVersionId))
                .isEqualTo(hpeTasksBefore);
        assertThat(db.queryForObject("SELECT count(*) FROM public.scenario", Integer.class))
                .isEqualTo(16);
    }

    private JsonNode paged(String queryString) throws Exception {
        String raw = http.getForObject("/v2/scenarios?paged=true&" + queryString, String.class);
        JsonNode root = json.readTree(raw);
        assertThat(root.path("success").asBoolean())
                .as("Query failed: " + queryString + " -> " + raw)
                .isTrue();
        return root.path("data");
    }

    private List<String> slugs(JsonNode pageData) {
        var list = new ArrayList<String>();
        for (JsonNode item : pageData.path("items")) {
            list.add(item.path("slug").asText());
        }
        return list;
    }
}
