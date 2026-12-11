package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.enterprise.dao.CompanyFollowDao;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.identity.service.impl.ConsentServiceImpl;
import edu.hcmute.careersim.simulation.dto.ApplicationTrackingContracts;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Finalize;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Item;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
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
class Wave3DemoAndPolishIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    private static final byte[] PNG_1X1 =
            Base64.getDecoder()
                    .decode(
                            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=");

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
    @Autowired private CompanyFollowDao companyFollows;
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
    void v50ToV51UpgradeEnrichesDemoAccountsNonDestructivelyAndFixesDatacomCopy() throws Exception {
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v50_upgrade_check");
        String upgradeUrl =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v50_upgrade_check";
        Flyway.configure()
                .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                .locations("classpath:db/migration")
                .target("50")
                .load()
                .migrate();
        var db =
                new JdbcTemplate(
                        new DriverManagerDataSource(
                                upgradeUrl, PG.getUsername(), PG.getPassword()));

        // Verify Datacom JD still contains the pre-V51 TP. Hồ Chí Minh phrase before upgrade
        assertThat(
                        db.queryForObject(
                                "SELECT job_description FROM public.scenario_version v JOIN public.scenario s ON s.current_version_id=v.id WHERE s.slug='datacom-software-development'",
                                String.class))
                .contains("Binh Thanh District, TP. Hồ Chí Minh");

        // Pre-existing blank student@jobvibe.test without candidate_profile row yet
        long demoStudentId =
                db.queryForObject(
                        "INSERT INTO public.app_users(email,display_name,role,status) VALUES ('student@jobvibe.test','JobVibe Demo Student','STUDENT','ACTIVE') RETURNING id",
                        Long.class);
        db.update("INSERT INTO public.student_profiles(user_id) VALUES (?)", demoStudentId);

        // Pre-existing student01@gmail.com with partial custom edits + 1 saved job + 1 followed
        // company
        long student01Id =
                db.queryForObject(
                        "INSERT INTO public.app_users(email,display_name,role,status) VALUES ('student01@gmail.com','Student 01','STUDENT','ACTIVE') RETURNING id",
                        Long.class);
        db.update(
                "INSERT INTO public.student_profiles(user_id, school_name) VALUES (?, 'Custom University')",
                student01Id);
        db.update(
                "INSERT INTO public.candidate_profile(student_id, headline, skills, revision) VALUES (?, 'Custom User Headline', '[\"Go\", \"Rust\"]'::jsonb, 3)",
                student01Id);
        db.update(
                "INSERT INTO public.candidate_saved_scenario(student_id, scenario_id) SELECT ?, id FROM public.scenario WHERE slug='hpe-presales'",
                student01Id);
        db.update(
                "INSERT INTO public.student_company_follow(student_id, enterprise_id) SELECT ?, id FROM public.enterprise WHERE name='Hewlett Packard Enterprise'",
                student01Id);

        // Pre-existing blank JobVibe Demo Company
        long demoCompanyId =
                db.queryForObject(
                        "INSERT INTO public.enterprise(name,verification_status,publishing_status) VALUES ('JobVibe Demo Company','PENDING','DISABLED') RETURNING id",
                        Long.class);

        var flyway51 =
                Flyway.configure()
                        .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                        .locations("classpath:db/migration")
                        .target("51")
                        .load();
        assertThat(flyway51.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway51.migrate().migrationsExecuted).isZero();
        flyway51.validate();

        // 1. Blank student@jobvibe.test enriched completely + 2 saved + 2 followed + null
        // public_key
        var demoSp =
                db.queryForMap(
                        "SELECT school_name, major, education_level, graduation_year, career_goal, declared_interests::text AS interests FROM public.student_profiles WHERE user_id=?",
                        demoStudentId);
        assertThat(demoSp.get("school_name").toString()).contains("HCM-UTE");
        assertThat(demoSp.get("major")).isEqualTo("Software Engineering");
        assertThat(demoSp.get("education_level").toString()).contains("GPA 3.55");
        assertThat(((Number) demoSp.get("graduation_year")).intValue()).isEqualTo(2026);
        assertThat(demoSp.get("career_goal").toString()).isNotBlank();
        assertThat(json.readTree(demoSp.get("interests").toString()).size()).isEqualTo(3);

        var demoCp =
                db.queryForMap(
                        "SELECT headline, about, skills::text AS skills, projects::text AS projects, location, public_key FROM public.candidate_profile WHERE student_id=?",
                        demoStudentId);
        assertThat(demoCp.get("headline").toString()).contains("Software Engineering Student");
        assertThat(demoCp.get("about").toString()).contains("\n\n");
        assertThat(demoCp.get("location")).isEqualTo("TP. Hồ Chí Minh");
        assertThat(demoCp.get("public_key")).isNull();
        assertThat(json.readTree(demoCp.get("skills").toString()).size()).isEqualTo(8);
        JsonNode projectsNode = json.readTree(demoCp.get("projects").toString());
        assertThat(projectsNode.size()).isEqualTo(2);
        for (JsonNode prj : projectsNode) {
            // Strict CandidateProfileContracts.Project schema check (only title + description)
            assertThat(prj.fieldNames())
                    .toIterable()
                    .containsExactlyInAnyOrder("title", "description");
        }
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.candidate_saved_scenario WHERE student_id=?",
                                Integer.class,
                                demoStudentId))
                .isEqualTo(2);
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.student_company_follow WHERE student_id=?",
                                Integer.class,
                                demoStudentId))
                .isEqualTo(2);

        // 2. Existing custom user edits & saved/followed rows on student01@gmail.com are preserved
        assertThat(
                        db.queryForObject(
                                "SELECT school_name FROM public.student_profiles WHERE user_id=?",
                                String.class,
                                student01Id))
                .isEqualTo("Custom University");
        assertThat(
                        db.queryForObject(
                                "SELECT major FROM public.student_profiles WHERE user_id=?",
                                String.class,
                                student01Id))
                .isEqualTo("Software Engineering");
        var customCp =
                db.queryForMap(
                        "SELECT headline, about, skills::text AS skills, projects::text AS projects FROM public.candidate_profile WHERE student_id=?",
                        student01Id);
        assertThat(customCp.get("headline")).isEqualTo("Custom User Headline");
        assertThat(json.readTree(customCp.get("skills").toString()))
                .extracting(JsonNode::asText)
                .containsExactly("Go", "Rust");
        assertThat(customCp.get("about").toString()).contains("HCM-UTE");
        assertThat(json.readTree(customCp.get("projects").toString()).size()).isEqualTo(2);
        assertThat(
                        db.queryForList(
                                "SELECT s.slug FROM public.candidate_saved_scenario b JOIN public.scenario s ON s.id=b.scenario_id WHERE b.student_id=?",
                                String.class,
                                student01Id))
                .containsExactly("hpe-presales");
        assertThat(
                        db.queryForList(
                                "SELECT e.name FROM public.student_company_follow f JOIN public.enterprise e ON e.id=f.enterprise_id WHERE f.student_id=?",
                                String.class,
                                student01Id))
                .containsExactly("Hewlett Packard Enterprise");

        // 3. JobVibe Demo Company enriched
        var demoCompany =
                db.queryForMap(
                        "SELECT about, industry, company_size, location, website FROM public.company_profile WHERE enterprise_id=?",
                        demoCompanyId);
        assertThat(demoCompany.get("about").toString()).contains("\n\n");
        assertThat(demoCompany.get("industry")).isEqualTo("Software & Digital Product Engineering");
        assertThat(demoCompany.get("company_size")).isEqualTo("120–200 employees");
        assertThat(demoCompany.get("location").toString()).contains("Ho Chi Minh City, Vietnam");
        assertThat(demoCompany.get("website")).isEqualTo("https://demo.jobvibe.example.vn");

        // 4. Datacom EN JD copy fix: zero "TP. Hồ Chí Minh" remaining
        assertThat(
                        db.queryForObject(
                                "SELECT job_description FROM public.scenario_version v JOIN public.scenario s ON s.current_version_id=v.id WHERE s.slug='datacom-software-development'",
                                String.class))
                .contains("Binh Thanh District, Ho Chi Minh City")
                .contains("in Ho Chi Minh City")
                .doesNotContain("TP. Hồ Chí Minh");
    }

    @Test
    void bootstrapEnrichesFreshDemoHttpApisAndApplicationsIncludeSanitizedTranslationsAndLogo()
            throws Exception {
        // Fresh bootstrap flow: register hr@jobvibe.test & student@jobvibe.test AFTER Flyway V51
        var hrAccount =
                identity.register(
                        new IdentityContracts.Registration(
                                "hr@jobvibe.test",
                                "JobVibeDemo!2026",
                                "JobVibe Demo HR",
                                "ENTERPRISE",
                                "JobVibe Demo Company"));
        var studentAccount =
                identity.register(
                        new IdentityContracts.Registration(
                                "student@jobvibe.test",
                                "JobVibeDemo!2026",
                                "JobVibe Demo Student",
                                "STUDENT",
                                null));
        long studentId = Long.parseLong(studentAccount.id());

        String demoSql;
        try (var input = getClass().getResourceAsStream("/jobvibe/demo-participation.sql")) {
            demoSql =
                    new String(
                            Objects.requireNonNull(input).readAllBytes(), StandardCharsets.UTF_8);
        }
        jdbc.execute(demoSql);
        // Re-running demo-participation.sql remains idempotent even after early return
        jdbc.execute(demoSql);

        // HTTP verification: strict ObjectMapper deserialization on CandidateProfile &
        // CompanyProfile
        var studentHttp = client();
        assertThat(
                        send(
                                        studentHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                "student@jobvibe.test", "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);

        var profileResp = send(studentHttp, "GET", "/v2/me/candidate-profile", null);
        assertThat(profileResp.statusCode()).isEqualTo(200);
        JsonNode profile = json.readTree(profileResp.body()).path("data");
        assertThat(profile.path("education").path("schoolName").asText()).contains("HCM-UTE");
        assertThat(profile.path("education").path("major").asText())
                .isEqualTo("Software Engineering");
        assertThat(profile.path("details").path("headline").asText())
                .contains("Software Engineering Student");
        assertThat(profile.path("details").path("location").asText()).isEqualTo("TP. Hồ Chí Minh");
        assertThat(profile.path("details").path("skills").size()).isEqualTo(8);
        assertThat(profile.path("details").path("projects").size()).isEqualTo(2);
        assertThat(profile.path("details").path("publicKey").isNull()).isTrue();

        var savedResp = send(studentHttp, "GET", "/v2/me/saved-scenarios", null);
        assertThat(savedResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(savedResp.body()).path("data").size()).isEqualTo(2);

        var followedResp = send(studentHttp, "GET", "/v2/me/followed-companies", null);
        assertThat(followedResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(followedResp.body()).path("data").size()).isEqualTo(2);

        var hrHttp = client();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                "hr@jobvibe.test", "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);
        var entResp = send(hrHttp, "GET", "/v2/enterprises/me/profile", null);
        assertThat(entResp.statusCode()).isEqualTo(200);
        JsonNode entProfile = json.readTree(entResp.body()).path("data");
        assertThat(entProfile.path("name").asText()).isEqualTo("JobVibe Demo Company");
        assertThat(entProfile.path("industry").asText())
                .isEqualTo("Software & Digital Product Engineering");
        assertThat(entProfile.path("companySize").asText()).isEqualTo("120–200 employees");
        assertThat(entProfile.path("website").asText())
                .isEqualTo("https://demo.jobvibe.example.vn");

        // Ensure custom student edits survive a subsequent demoSql execution
        long customStudentId = studentId;
        var current = candidateProfiles.mine(customStudentId);
        candidateProfiles.update(
                customStudentId,
                current.details().revision(),
                current.education().path("revision").asLong(),
                new CandidateProfileContracts.Edit(
                        current.displayName(),
                        "Student Edited Headline",
                        current.details().about(),
                        List.of("Custom Skill"),
                        current.details().projects(),
                        new IdentityContracts.Profile(
                                "Student Edited School",
                                "Bachelor",
                                (short) 2026,
                                "Computer Science",
                                "Goal",
                                json.createArrayNode()),
                        null,
                        null,
                        false,
                        false,
                        false));
        jdbc.execute(demoSql);
        var afterBootstrap = candidateProfiles.mine(customStudentId);
        assertThat(afterBootstrap.details().headline()).isEqualTo("Student Edited Headline");
        assertThat(afterBootstrap.details().skills()).containsExactly("Custom Skill");
        assertThat(afterBootstrap.education().path("schoolName").asText())
                .isEqualTo("Student Edited School");

        // Verify CompanyFollowDao.followedCount matches list(student) by ignoring
        // non-VERIFIED/DISABLED enterprises
        long disabledEntId =
                jdbc.queryForObject(
                        "INSERT INTO public.enterprise(name,verification_status,publishing_status) VALUES ('Suspended Follow Corp','VERIFIED','SUSPENDED') RETURNING id",
                        Long.class);
        jdbc.update(
                "INSERT INTO public.student_company_follow(student_id,enterprise_id) VALUES (?, ?)",
                customStudentId,
                disabledEntId);
        assertThat(companyFollows.list(customStudentId)).hasSize(2);
        assertThat(companyFollows.followedCount(customStudentId)).isEqualTo(2);

        // Verify ApplicationTrackingContracts.Entry translations + companyHasLogo
        long hrUserId = Long.parseLong(hrAccount.id());
        var logoAsset = files.upload(hrUserId, "datacom-logo.png", "image/png", PNG_1X1);
        long datacomId =
                jdbc.queryForObject(
                        "SELECT id FROM public.enterprise WHERE name='Datacom' ORDER BY id LIMIT 1",
                        Long.class);
        jdbc.update(
                "UPDATE public.company_profile SET logo_id=? WHERE enterprise_id=?",
                Long.parseLong(logoAsset.id()),
                datacomId);

        long hpeId =
                jdbc.queryForObject(
                        "SELECT id FROM public.enterprise WHERE name='Hewlett Packard Enterprise' ORDER BY id LIMIT 1",
                        Long.class);
        jdbc.update("UPDATE public.company_profile SET logo_id=NULL WHERE enterprise_id=?", hpeId);

        enrollFinalizeAndShare(customStudentId, datacomId, "datacom-software-development");
        enrollFinalizeAndShare(customStudentId, hpeId, "hpe-software-engineering");

        var appsResp = send(studentHttp, "GET", "/v2/me/applications", null);
        assertThat(appsResp.statusCode()).isEqualTo(200);
        JsonNode apps = json.readTree(appsResp.body()).path("data").path("items");
        assertThat(apps.size()).isEqualTo(3);

        JsonNode datacomApp = null;
        JsonNode hpeApp = null;
        JsonNode demoApp = null;
        for (JsonNode entry : apps) {
            String slug = entry.path("slug").asText();
            if ("datacom-software-development".equals(slug)) {
                datacomApp = entry;
            } else if ("hpe-software-engineering".equals(slug)) {
                hpeApp = entry;
            } else if ("jobvibe-local-demo".equals(slug)) {
                demoApp = entry;
            }
        }
        assertThat(demoApp).isNotNull();
        assertThat(demoApp.path("translations").isObject()).isTrue();
        assertThat(demoApp.path("translations").isEmpty()).isTrue();
        assertThat(demoApp.path("companyHasLogo").asBoolean()).isFalse();
        assertThat(datacomApp).isNotNull();
        assertThat(datacomApp.path("companyHasLogo").asBoolean()).isTrue();
        assertThat(datacomApp.path("companyLogoUrl").isNull()).isTrue();
        assertThat(datacomApp.path("translations").path("vi").path("title").asText())
                .isEqualTo("Lập trình viên Phần mềm Junior (Web & Xử lý lỗi)");
        assertThat(datacomApp.path("translations").path("vi").path("targetRole").asText())
                .isEqualTo("Lập trình viên Phần mềm Junior");
        assertThat(datacomApp.path("translations").path("vi").fieldNames())
                .toIterable()
                .containsExactlyInAnyOrder("title", "targetRole");
        assertThat(appsResp.body())
                .doesNotContain("jobDescription", "instructions", "modelAnswer", "rubric");

        assertThat(hpeApp).isNotNull();
        assertThat(hpeApp.path("companyHasLogo").asBoolean()).isFalse();
        assertThat(hpeApp.path("companyLogoUrl").asText()).startsWith("https://");
        assertThat(hpeApp.path("translations").path("vi").path("title").asText()).isNotBlank();
        assertThat(hpeApp.path("translations").path("vi").fieldNames())
                .toIterable()
                .containsExactlyInAnyOrder("title", "targetRole");

        // Verify backward-compatible 9-arg and 19-arg constructors
        var now = Instant.now();
        var nineArg =
                new ApplicationTrackingContracts.Entry(
                        "1", "Title", "Co", 1, now, true, null, null, null);
        assertThat(nineArg.translations()).isNull();
        assertThat(nineArg.companyHasLogo()).isFalse();

        var nineteenArg =
                new ApplicationTrackingContracts.Entry(
                        "2", "Title", "Co", 1, now, true, null, null, null, "slug", "3", null,
                        "Hanoi", "HYBRID", 10L, 20L, "VND", false, "CV_ONLY");
        assertThat(nineteenArg.translations()).isNull();
        assertThat(nineteenArg.companyHasLogo()).isFalse();
    }

    private void enrollFinalizeAndShare(long studentId, long enterpriseId, String slug) {
        long versionId =
                jdbc.queryForObject(
                        "SELECT current_version_id FROM public.scenario WHERE slug=?",
                        Long.class,
                        slug);
        var enrolled = enrollments.enroll(studentId, versionId);
        long enrollmentId = Long.parseLong(enrolled.id());
        var firstTask = enrolled.tasks().get(0);
        List<Item> items = new ArrayList<>();
        for (var def : firstTask.definitions()) {
            items.add(buildItem(studentId, def));
        }
        submissions.finalizeTask(
                studentId,
                enrollmentId,
                Long.parseLong(firstTask.id()),
                0,
                new Finalize(UUID.randomUUID(), items));
        consent.grant(
                studentId,
                new IdentityContracts.Grant(
                        "SUBMISSION_SHARE",
                        Long.toString(enterpriseId),
                        "enterprise:" + enterpriseId,
                        ConsentServiceImpl.POLICY,
                        true));
    }

    private Item buildItem(
            long studentId, edu.hcmute.careersim.simulation.dto.ScenarioContracts.Definition def) {
        return switch (def.format()) {
            case "FILE" -> {
                String mime = "application/pdf";
                var allowed = def.validationConfig().path("allowedMimeTypes");
                if (allowed.isArray() && !allowed.isEmpty()) {
                    mime = allowed.get(0).asText("application/pdf");
                }
                byte[] content =
                        "image/png".equals(mime)
                                ? PNG_1X1
                                : "application/pdf".equals(mime)
                                        ? "%PDF-1.4\nwave3".getBytes(StandardCharsets.UTF_8)
                                        : "Wave 3 sample file content"
                                                .getBytes(StandardCharsets.UTF_8);
                String name =
                        "image/png".equals(mime)
                                ? "work.png"
                                : "application/pdf".equals(mime) ? "work.pdf" : "work.txt";
                var uploaded = files.upload(studentId, name, mime, content);
                yield new Item(def.id(), null, null, uploaded.id(), null);
            }
            case "URL" -> new Item(def.id(), null, "https://example.com/solution", null, null);
            case "JSON" -> {
                var obj = json.createObjectNode();
                var props = def.validationConfig().path("jsonSchema").path("properties");
                props.fields()
                        .forEachRemaining(
                                e -> {
                                    var enumNode = e.getValue().path("enum");
                                    if (enumNode.isArray() && !enumNode.isEmpty()) {
                                        obj.put(e.getKey(), enumNode.get(0).asText());
                                    } else {
                                        obj.put(e.getKey(), "Sample answer");
                                    }
                                });
                yield new Item(def.id(), null, null, null, obj);
            }
            default ->
                    new Item(
                            def.id(),
                            "Structured engineering analysis response covering root cause and verification steps.",
                            null,
                            null,
                            null);
        };
    }
}
