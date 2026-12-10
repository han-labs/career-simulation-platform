package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.identity.service.impl.ConsentServiceImpl;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Finalize;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Item;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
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
@Testcontainers
class Wave2FollowAndProjectionsIntegrationTest {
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

    @LocalServerPort private int port;
    @Autowired private ObjectMapper json;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private IdentityService identity;
    @Autowired private FileAssetService files;
    @Autowired private CandidateProfileService candidateProfiles;
    @Autowired private EnrollmentService enrollments;
    @Autowired private TaskSubmissionService submissions;
    @Autowired private ConsentService consent;

    private String baseUrl() {
        return "http://127.0.0.1:" + port + "/api";
    }

    private HttpClient client() {
        return HttpClient.newBuilder()
                .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
                .connectTimeout(Duration.ofSeconds(5))
                .build();
    }

    private HttpResponse<String> send(HttpClient http, String method, String path, Object body)
            throws Exception {
        var builder =
                HttpRequest.newBuilder(URI.create(baseUrl() + path))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(15));
        if (!"GET".equals(method)) {
            var csrfResp =
                    http.send(
                            HttpRequest.newBuilder(URI.create(baseUrl() + "/v2/auth/csrf")).build(),
                            HttpResponse.BodyHandlers.ofString());
            String csrfToken = json.readTree(csrfResp.body()).path("data").path("token").asText();
            builder.header("X-CSRF-TOKEN", csrfToken);
        }
        builder.header("Content-Type", "application/json")
                .method(
                        method,
                        body == null
                                ? HttpRequest.BodyPublishers.noBody()
                                : HttpRequest.BodyPublishers.ofString(
                                        json.writeValueAsString(body)));
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void v50EnrichesSixCompaniesFixesCopyAndPopulatesRichProjections() throws Exception {
        var http = client();
        List<String> expectedCompanies =
                List.of(
                        "Hewlett Packard Enterprise",
                        "Datacom",
                        "VietCloud Systems",
                        "FinPulse Tech Vietnam",
                        "NovaAI Labs",
                        "HanRiver Digital");
        for (String name : expectedCompanies) {
            long entId =
                    jdbc.queryForObject(
                            "SELECT id FROM public.enterprise WHERE lower(name)=lower(?) ORDER BY id LIMIT 1",
                            Long.class,
                            name);
            var resp = send(http, "GET", "/v2/public/company-profiles/" + entId, null);
            assertThat(resp.statusCode()).isEqualTo(200);
            JsonNode data = json.readTree(resp.body()).path("data");
            assertThat(data.path("enterpriseId").asText()).isEqualTo(Long.toString(entId));
            assertThat(data.path("followerCount").asLong()).isGreaterThanOrEqualTo(0L);
            assertThat(data.path("about").asText()).contains("\n\n");
            assertThat(data.path("industry").asText()).isNotBlank();
            assertThat(data.path("companySize").asText()).isNotBlank();
            assertThat(data.path("location").asText()).contains("Vietnam");
            assertThat(data.path("website").asText()).startsWith("https://");
            assertThat(data.path("about").asText().toLowerCase(Locale.ROOT))
                    .doesNotContain("forage", "job simulation");
            assertThat(data.path("experiences").size()).isGreaterThanOrEqualTo(1);
        }

        // Verify enriched VietCloud company profile experiences & taskOutline public translations
        long vietcloudId =
                jdbc.queryForObject(
                        "SELECT id FROM public.enterprise WHERE lower(name)=lower('VietCloud Systems') ORDER BY id LIMIT 1",
                        Long.class);
        var vcResp = send(http, "GET", "/v2/public/company-profiles/" + vietcloudId, null);
        JsonNode vcData = json.readTree(vcResp.body()).path("data");
        assertThat(vcData.path("experiences").size()).isEqualTo(2);
        JsonNode feExp = null;
        JsonNode devopsExp = null;
        for (JsonNode exp : vcData.path("experiences")) {
            if ("vietcloud-frontend-react-engineer".equals(exp.path("slug").asText())) feExp = exp;
            if ("vietcloud-senior-devops-engineer".equals(exp.path("slug").asText()))
                devopsExp = exp;
        }
        assertThat(feExp).isNotNull();
        assertThat(devopsExp).isNotNull();
        assertThat(feExp.path("enterpriseId").asText()).isEqualTo(Long.toString(vietcloudId));
        assertThat(feExp.path("enterpriseName").asText()).isEqualTo("VietCloud Systems");
        assertThat(feExp.path("taskOutline").size()).isEqualTo(2);
        assertThat(
                        feExp.path("taskOutline")
                                .get(0)
                                .path("translations")
                                .path("vi")
                                .path("title")
                                .asText())
                .isNotBlank();
        assertThat(
                        feExp.path("taskOutline")
                                .get(0)
                                .path("translations")
                                .path("vi")
                                .path("workplaceContext")
                                .asText())
                .isNotBlank();
        assertThat(vcResp.body()).doesNotContain("instructions", "modelAnswer", "rubric");

        JsonNode feMeta = feExp.path("metadata");
        assertThat(feMeta.path("experienceLevel").asText()).isEqualTo("Junior");
        assertThat(feMeta.path("workMode").asText()).isEqualTo("HYBRID");
        assertThat(feMeta.path("location").asText()).isEqualTo("TP. Hồ Chí Minh");
        assertThat(feMeta.path("salaryMin").asLong()).isEqualTo(18_000_000L);
        assertThat(feMeta.path("salaryMax").asLong()).isEqualTo(28_000_000L);
        assertThat(feMeta.path("salaryCurrency").asText()).isEqualTo("VND");
        assertThat(feMeta.path("salaryNegotiable").asBoolean()).isFalse();
        assertThat(feMeta.path("experienceMode").asText()).isEqualTo("RECRUITMENT");
        assertThat(feMeta.path("applicationDeadline").asText()).isNotBlank();
        assertThat(feMeta.path("skills").size()).isGreaterThanOrEqualTo(5);
        assertThat(devopsExp.path("metadata").path("experienceMode").asText()).isEqualTo("CV_ONLY");
        assertThat(devopsExp.path("taskOutline").size()).isZero();

        // Verify EN JD copy fix on datacom-software-development & public-only
        // TaskOutline.translations on /v2/scenarios/{slug}
        var datacomDetail = send(http, "GET", "/v2/scenarios/datacom-software-development", null);
        assertThat(datacomDetail.statusCode()).isEqualTo(200);
        String jd =
                json.readTree(datacomDetail.body())
                        .path("data")
                        .path("metadata")
                        .path("jobDescription")
                        .asText();
        assertThat(jd).contains("in Ho Chi Minh City").doesNotContain("in TP. Hồ Chí Minh");

        var feDetail = send(http, "GET", "/v2/scenarios/vietcloud-frontend-react-engineer", null);
        assertThat(feDetail.statusCode()).isEqualTo(200);
        assertThat(feDetail.body()).doesNotContain("instructions", "modelAnswer", "rubric");
        JsonNode outlineVi =
                json.readTree(feDetail.body())
                        .path("data")
                        .path("taskOutline")
                        .get(0)
                        .path("translations")
                        .path("vi");
        assertThat(outlineVi.path("title").asText()).contains("tiếp cận");
        assertThat(outlineVi.path("workplaceContext").asText()).isNotBlank();
    }

    @Test
    void followLifecycleOwnerFollowerCount100CapApplicationsAndPrivacyWorkEndToEnd()
            throws Exception {
        long vietcloudId =
                jdbc.queryForObject(
                        "SELECT id FROM public.enterprise WHERE lower(name)=lower('VietCloud Systems') ORDER BY id LIMIT 1",
                        Long.class);
        long datacomId =
                jdbc.queryForObject(
                        "SELECT id FROM public.enterprise WHERE lower(name)=lower('Datacom') ORDER BY id LIMIT 1",
                        Long.class);
        long unverifiedId =
                jdbc.queryForObject(
                        "INSERT INTO public.enterprise(name, verification_status, publishing_status) VALUES ('Pending Corp','PENDING','DISABLED') RETURNING id",
                        Long.class);

        // Guest blocked with 401
        var guest = client();
        assertThat(send(guest, "GET", "/v2/me/followed-companies", null).statusCode())
                .isEqualTo(401);
        assertThat(
                        send(guest, "PUT", "/v2/me/followed-companies/" + vietcloudId, null)
                                .statusCode())
                .isEqualTo(401);
        assertThat(
                        send(guest, "DELETE", "/v2/me/followed-companies/" + vietcloudId, null)
                                .statusCode())
                .isEqualTo(401);

        // Enterprise rep blocked from student follow APIs (403) and sees live followerCount on own
        // profile
        String repEmail = "hr-" + UUID.randomUUID() + "@example.test";
        identity.register(
                new IdentityContracts.Registration(
                        repEmail,
                        "EnterprisePass2026!",
                        "HR Partner",
                        "ENTERPRISE",
                        "Partner Lab"));
        long partnerEntId =
                jdbc.queryForObject(
                        "SELECT id FROM public.enterprise WHERE name='Partner Lab' ORDER BY id LIMIT 1",
                        Long.class);
        jdbc.update(
                "UPDATE public.enterprise SET verification_status='VERIFIED', publishing_status='ENABLED' WHERE id=?",
                partnerEntId);
        var repHttp = client();
        assertThat(
                        send(
                                        repHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                repEmail, "EnterprisePass2026!"))
                                .statusCode())
                .isEqualTo(200);
        assertThat(send(repHttp, "GET", "/v2/me/followed-companies", null).statusCode())
                .isEqualTo(403);
        assertThat(
                        send(repHttp, "PUT", "/v2/me/followed-companies/" + vietcloudId, null)
                                .statusCode())
                .isEqualTo(403);

        // Register & login Student
        String studentEmail = "student-wave2-" + UUID.randomUUID() + "@example.test";
        long studentId =
                Long.parseLong(
                        identity.register(
                                        new IdentityContracts.Registration(
                                                studentEmail,
                                                "StudentPass2026!",
                                                "Minh Candidate",
                                                "STUDENT",
                                                null))
                                .id());
        var studentHttp = client();
        assertThat(
                        send(
                                        studentHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                studentEmail, "StudentPass2026!"))
                                .statusCode())
                .isEqualTo(200);

        // 404 on nonexistent or unverified enterprise
        assertThat(send(studentHttp, "PUT", "/v2/me/followed-companies/9999999", null).statusCode())
                .isEqualTo(404);
        assertThat(
                        send(studentHttp, "PUT", "/v2/me/followed-companies/" + unverifiedId, null)
                                .statusCode())
                .isEqualTo(404);

        // Follow VietCloud (idempotent) + Partner Lab + Datacom
        assertThat(
                        send(studentHttp, "PUT", "/v2/me/followed-companies/" + vietcloudId, null)
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(studentHttp, "PUT", "/v2/me/followed-companies/" + vietcloudId, null)
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        json.readTree(
                                        send(
                                                        studentHttp,
                                                        "GET",
                                                        "/v2/public/company-profiles/"
                                                                + vietcloudId,
                                                        null)
                                                .body())
                                .path("data")
                                .path("followerCount")
                                .asLong())
                .isEqualTo(1L);

        assertThat(
                        send(studentHttp, "PUT", "/v2/me/followed-companies/" + partnerEntId, null)
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        json.readTree(
                                        send(repHttp, "GET", "/v2/enterprises/me/profile", null)
                                                .body())
                                .path("data")
                                .path("followerCount")
                                .asLong())
                .isEqualTo(1L);

        assertThat(
                        send(studentHttp, "PUT", "/v2/me/followed-companies/" + datacomId, null)
                                .statusCode())
                .isEqualTo(200);

        // Verify GET /v2/me/followed-companies ordering & fallback companyLogoUrl + openJobCount
        var listResp = send(studentHttp, "GET", "/v2/me/followed-companies", null);
        assertThat(listResp.statusCode()).isEqualTo(200);
        JsonNode followedList = json.readTree(listResp.body()).path("data");
        assertThat(followedList.size()).isEqualTo(3);
        JsonNode first = followedList.get(0);
        assertThat(first.path("name").asText()).isEqualTo("Datacom");
        assertThat(first.path("logo").asBoolean()).isFalse();
        assertThat(first.path("companyLogoUrl").asText()).startsWith("https://");
        assertThat(first.path("openJobCount").asLong()).isEqualTo(6L);
        assertThat(first.path("followedAt").asText()).isNotBlank();

        JsonNode vcFollow = followedList.get(2);
        assertThat(vcFollow.path("name").asText()).isEqualTo("VietCloud Systems");
        assertThat(vcFollow.path("logo").asBoolean()).isFalse();
        assertThat(vcFollow.path("companyLogoUrl").isNull()).isTrue();
        assertThat(vcFollow.path("openJobCount").asLong()).isEqualTo(2L);

        // Public candidate profile privacy guarantee: NEVER include followed companies or saved
        // jobs
        var profileOwner =
                candidateProfiles.update(
                        studentId,
                        0L,
                        0L,
                        new CandidateProfileContracts.Edit(
                                "Minh Candidate",
                                "Frontend Learner",
                                "Building accessible React UI",
                                List.of("React"),
                                List.of(),
                                new IdentityContracts.Profile(
                                        "HCMUTE",
                                        "Bachelor",
                                        (short) 2026,
                                        "SE",
                                        "Frontend",
                                        json.createArrayNode()),
                                null,
                                null,
                                true,
                                true,
                                true));
        long hpeScenarioId =
                jdbc.queryForObject(
                        "SELECT id FROM public.scenario WHERE slug='hpe-software-engineering'",
                        Long.class);
        assertThat(
                        send(studentHttp, "PUT", "/v2/me/saved-scenarios/" + hpeScenarioId, null)
                                .statusCode())
                .isEqualTo(200);

        String publicKey = profileOwner.details().publicKey().toString();
        var publicProfileResp =
                send(guest, "GET", "/v2/public/candidate-profiles/" + publicKey, null);
        assertThat(publicProfileResp.statusCode()).isEqualTo(200);
        assertThat(publicProfileResp.body())
                .doesNotContain(
                        "followedCompanies", "savedScenarios", "VietCloud Systems", "Datacom");

        // Enriched GET /v2/me/applications with recruitment metadata
        var uploaded =
                files.upload(studentId, "cv.pdf", "application/pdf", "%PDF-1.4\nwave2".getBytes());
        var cv =
                candidateProfiles.addCv(
                        studentId,
                        new CandidateProfileContracts.CvEdit(
                                "Wave2 CV", uploaded.id(), true, true));
        long feVersionId =
                jdbc.queryForObject(
                        "SELECT current_version_id FROM public.scenario WHERE slug='vietcloud-frontend-react-engineer'",
                        Long.class);
        var enrollment = enrollments.enroll(studentId, feVersionId, Long.parseLong(cv.id()));
        for (var task : enrollment.tasks()) {
            submissions.finalizeTask(
                    studentId,
                    Long.parseLong(enrollment.id()),
                    Long.parseLong(task.id()),
                    0,
                    new Finalize(
                            UUID.randomUUID(),
                            List.of(
                                    new Item(
                                            task.definitions().get(0).id(),
                                            "Structured frontend engineering answer for task "
                                                    + task.position()
                                                    + ".",
                                            null,
                                            null,
                                            null))));
        }
        consent.grant(
                studentId,
                new IdentityContracts.Grant(
                        "SUBMISSION_SHARE",
                        Long.toString(vietcloudId),
                        "enterprise:" + vietcloudId,
                        ConsentServiceImpl.POLICY,
                        true));

        var appsResp = send(studentHttp, "GET", "/v2/me/applications", null);
        assertThat(appsResp.statusCode()).isEqualTo(200);
        JsonNode appsItems = json.readTree(appsResp.body()).path("data").path("items");
        assertThat(appsItems.size()).isEqualTo(1);
        JsonNode appEntry = appsItems.get(0);
        assertThat(appEntry.path("slug").asText()).isEqualTo("vietcloud-frontend-react-engineer");
        assertThat(appEntry.path("enterpriseId").asText()).isEqualTo(Long.toString(vietcloudId));
        assertThat(appEntry.path("company").asText()).isEqualTo("VietCloud Systems");
        assertThat(appEntry.path("location").asText()).isEqualTo("TP. Hồ Chí Minh");
        assertThat(appEntry.path("workMode").asText()).isEqualTo("HYBRID");
        assertThat(appEntry.path("salaryMin").asLong()).isEqualTo(18_000_000L);
        assertThat(appEntry.path("salaryMax").asLong()).isEqualTo(28_000_000L);
        assertThat(appEntry.path("salaryCurrency").asText()).isEqualTo("VND");
        assertThat(appEntry.path("salaryNegotiable").asBoolean()).isFalse();
        assertThat(appEntry.path("experienceMode").asText()).isEqualTo("RECRUITMENT");
        assertThat(appEntry.path("companyLogoUrl").isNull()).isTrue();

        // Unfollow idempotently + decremented followerCount
        assertThat(
                        send(
                                        studentHttp,
                                        "DELETE",
                                        "/v2/me/followed-companies/" + vietcloudId,
                                        null)
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(
                                        studentHttp,
                                        "DELETE",
                                        "/v2/me/followed-companies/" + vietcloudId,
                                        null)
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        json.readTree(
                                        send(
                                                        studentHttp,
                                                        "GET",
                                                        "/v2/public/company-profiles/"
                                                                + vietcloudId,
                                                        null)
                                                .body())
                                .path("data")
                                .path("followerCount")
                                .asLong())
                .isZero();

        // Enforce 100-company limit (currently following 2: Partner Lab & Datacom)
        List<Long> extraEnts = new ArrayList<>();
        for (int i = 0; i < 99; i++) {
            extraEnts.add(
                    jdbc.queryForObject(
                            "INSERT INTO public.enterprise(name, verification_status, publishing_status) VALUES (?, 'VERIFIED', 'ENABLED') RETURNING id",
                            Long.class,
                            "Follow Cap Co " + i + "-" + UUID.randomUUID()));
        }
        for (int i = 0; i < 98; i++) {
            assertThat(
                            send(
                                            studentHttp,
                                            "PUT",
                                            "/v2/me/followed-companies/" + extraEnts.get(i),
                                            null)
                                    .statusCode())
                    .isEqualTo(200);
        }
        var capExceeded =
                send(studentHttp, "PUT", "/v2/me/followed-companies/" + extraEnts.get(98), null);
        assertThat(capExceeded.statusCode()).isEqualTo(422);
        assertThat(capExceeded.body()).contains("100");
    }

    @Test
    void symmetricHcmAliasesMatchVariantsAndV49ToV50UpgradePreservesCustomEdits() throws Exception {
        long entId =
                jdbc.queryForObject(
                        "INSERT INTO public.enterprise(name, verification_status, publishing_status) VALUES ('HCM Alias Test Corp', 'VERIFIED', 'ENABLED') RETURNING id",
                        Long.class);
        insertPublishedLocationScenario(entId, "hcm-english-city-alias", "Ho Chi Minh City");
        insertPublishedLocationScenario(entId, "hcm-abbrev-alias", "TP.HCM");

        var http = client();
        List<String> hcmQueries =
                List.of(
                        "TP. Hồ Chí Minh",
                        "Ho Chi Minh City",
                        "Ho Chi Minh",
                        "HCM",
                        "TP.HCM",
                        "tphcm");
        for (String loc : hcmQueries) {
            String encoded = URLEncoder.encode(loc, StandardCharsets.UTF_8);
            var resp =
                    send(
                            http,
                            "GET",
                            "/v2/scenarios?paged=true&limit=30&location=" + encoded,
                            null);
            assertThat(resp.statusCode()).isEqualTo(200);
            JsonNode pageData = json.readTree(resp.body()).path("data");
            assertThat(pageData.path("totalCount").asLong()).isGreaterThanOrEqualTo(10L);
            List<String> slugs = new ArrayList<>();
            for (JsonNode item : pageData.path("items")) {
                slugs.add(item.path("slug").asText());
            }
            assertThat(slugs)
                    .contains(
                            "hpe-software-engineering",
                            "vietcloud-frontend-react-engineer",
                            "hcm-english-city-alias",
                            "hcm-abbrev-alias");
        }

        // Clean isolated V49 -> V50 upgrade preserving custom company edits & enrollments
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v49_upgrade_check");
        String upgradeUrl =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v49_upgrade_check";
        Flyway.configure()
                .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                .locations("classpath:db/migration")
                .target("49")
                .load()
                .migrate();
        var db =
                new JdbcTemplate(
                        new DriverManagerDataSource(
                                upgradeUrl, PG.getUsername(), PG.getPassword()));
        db.update(
                "UPDATE public.company_profile SET about='Custom HR edited HPE about' WHERE enterprise_id=(SELECT id FROM public.enterprise WHERE name='Hewlett Packard Enterprise')");

        var flyway50 =
                Flyway.configure()
                        .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                        .locations("classpath:db/migration")
                        .target("50")
                        .load();
        assertThat(flyway50.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway50.migrate().migrationsExecuted).isZero();
        flyway50.validate();

        assertThat(
                        db.queryForObject(
                                "SELECT about FROM public.company_profile WHERE enterprise_id=(SELECT id FROM public.enterprise WHERE name='Hewlett Packard Enterprise')",
                                String.class))
                .isEqualTo("Custom HR edited HPE about");
        assertThat(
                        db.queryForObject(
                                "SELECT about FROM public.company_profile WHERE enterprise_id=(SELECT id FROM public.enterprise WHERE name='Datacom')",
                                String.class))
                .contains("\n\n");
        assertThat(
                        db.queryForObject(
                                "SELECT job_description FROM public.scenario_version v JOIN public.scenario s ON s.current_version_id=v.id WHERE s.slug='datacom-software-development'",
                                String.class))
                .contains("in Ho Chi Minh City")
                .doesNotContain("in TP. Hồ Chí Minh");
        assertThat(
                        db.queryForObject(
                                "SELECT to_regclass('public.student_company_follow') IS NOT NULL",
                                Boolean.class))
                .isTrue();
    }

    private void insertPublishedLocationScenario(long enterpriseId, String slug, String location) {
        long scenarioId =
                jdbc.queryForObject(
                        "INSERT INTO public.scenario(enterprise_id, slug, availability_status, industry_code) VALUES (?, ?, 'AVAILABLE', 'IT') RETURNING id",
                        Long.class,
                        enterpriseId,
                        slug);
        long versionId =
                jdbc.queryForObject(
                        "INSERT INTO public.scenario_version(scenario_id, version_number, status, title, target_role, career_track, summary, introduction, learning_objectives, difficulty, estimated_minutes, provenance, content_hash, published_at, experience_mode, location) VALUES (?, 1, 'PUBLISHED', ?, 'Backend Dev', 'Backend Engineering', 'Summary', 'Intro', 'Objectives', 'INTERMEDIATE', 60, '{}', ?, CURRENT_TIMESTAMP, 'CV_ONLY', ?) RETURNING id",
                        Long.class,
                        scenarioId,
                        "Location Alias Test " + location,
                        "c".repeat(63) + (location.length() % 10),
                        location);
        jdbc.update(
                "UPDATE public.scenario SET current_version_id=? WHERE id=?",
                versionId,
                scenarioId);
    }
}
