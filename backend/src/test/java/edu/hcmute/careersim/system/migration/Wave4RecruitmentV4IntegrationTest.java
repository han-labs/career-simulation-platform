package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.identity.service.impl.ConsentServiceImpl;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Finalize;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Item;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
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
class Wave4RecruitmentV4IntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    private static HttpServer mockResendServer;
    private static final List<String> SENT_EMAIL_PAYLOADS = new CopyOnWriteArrayList<>();

    static {
        try {
            mockResendServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            mockResendServer.createContext(
                    "/emails",
                    exchange -> {
                        SENT_EMAIL_PAYLOADS.add(
                                new String(
                                        exchange.getRequestBody().readAllBytes(),
                                        StandardCharsets.UTF_8));
                        byte[] resp = "{\"id\":\"resend_wave4\"}".getBytes(StandardCharsets.UTF_8);
                        exchange.sendResponseHeaders(200, resp.length);
                        exchange.getResponseBody().write(resp);
                        exchange.close();
                    });
            mockResendServer.start();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @AfterAll
    static void stopMockResend() {
        if (mockResendServer != null) {
            mockResendServer.stop(0);
        }
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", PG::getUsername);
        r.add("spring.datasource.password", PG::getPassword);
        r.add("app.storage.root", () -> storage.toString());
        r.add(
                "app.email.resend-base-url",
                () -> "http://127.0.0.1:" + mockResendServer.getAddress().getPort());
    }

    @LocalServerPort private int port;
    @Autowired private ObjectMapper json;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private IdentityService identity;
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

    private String[] fetchCsrf(HttpClient http) throws Exception {
        var req =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + "/v2/auth/csrf"))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(10))
                        .GET()
                        .build();
        var resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode data = json.readTree(resp.body()).path("data");
        return new String[] {
            data.path("headerName").asText("X-CSRF-TOKEN"), data.path("token").asText("")
        };
    }

    private HttpResponse<String> send(HttpClient http, String method, String path, Object body)
            throws Exception {
        return send(http, method, path, body, Map.of());
    }

    private HttpResponse<String> send(
            HttpClient http, String method, String path, Object body, Map<String, String> headers)
            throws Exception {
        String payload = body == null ? null : json.writeValueAsString(body);
        var builder =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + path))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(15));
        if (!"GET".equalsIgnoreCase(method)) {
            String[] csrf = fetchCsrf(http);
            builder.header(csrf[0], csrf[1]);
        }
        if (payload != null) {
            builder.header("Content-Type", "application/json");
        }
        headers.forEach(builder::header);
        builder.method(
                method,
                payload == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8));
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<byte[]> sendBytes(HttpClient http, String path) throws Exception {
        var req =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + path))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(10))
                        .GET()
                        .build();
        return http.send(req, HttpResponse.BodyHandlers.ofByteArray());
    }

    private HttpResponse<String> uploadPdf(HttpClient http, String filename, byte[] bytes)
            throws Exception {
        String[] csrf = fetchCsrf(http);
        String boundary = "----JobVibeBoundary" + UUID.randomUUID();
        var baos = new ByteArrayOutputStream();
        baos.write(
                ("--"
                                + boundary
                                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\""
                                + filename
                                + "\"\r\nContent-Type: application/pdf\r\n\r\n")
                        .getBytes(StandardCharsets.UTF_8));
        baos.write(bytes);
        baos.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        var req =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + "/v2/files"))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(15))
                        .header(csrf[0], csrf[1])
                        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                        .POST(HttpRequest.BodyPublishers.ofByteArray(baos.toByteArray()))
                        .build();
        return http.send(req, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void v51ToV52UpgradeApprovesDemoCompanySeeds3JobsPhoneAndTemplates() throws Exception {
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v51_upgrade_check");
        String upgradeUrl =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v51_upgrade_check";
        Flyway.configure()
                .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                .locations("classpath:db/migration")
                .target("51")
                .load()
                .migrate();
        var db =
                new JdbcTemplate(
                        new DriverManagerDataSource(
                                upgradeUrl, PG.getUsername(), PG.getPassword()));

        long entId =
                db.queryForObject(
                        "INSERT INTO public.enterprise(name, verification_status, publishing_status) VALUES ('JobVibe Demo Company', 'PENDING', 'DISABLED') RETURNING id",
                        Long.class);
        long hrUserId =
                db.queryForObject(
                        "INSERT INTO public.app_users(email, display_name, role, status) VALUES ('hr@jobvibe.test', 'JobVibe HR', 'ENTERPRISE', 'ACTIVE') RETURNING id",
                        Long.class);
        db.update(
                "INSERT INTO public.enterprise_representative(user_id, enterprise_id, membership_status, publishing_permission) VALUES (?, ?, 'ACTIVE', false)",
                hrUserId,
                entId);
        long stId =
                db.queryForObject(
                        "INSERT INTO public.app_users(email, display_name, role, status) VALUES ('student@jobvibe.test', 'Demo Student', 'STUDENT', 'ACTIVE') RETURNING id",
                        Long.class);
        db.update("INSERT INTO public.student_profiles(user_id) VALUES (?)", stId);
        db.update("INSERT INTO public.candidate_profile(student_id) VALUES (?)", stId);

        var flyway52 =
                Flyway.configure()
                        .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                        .locations("classpath:db/migration")
                        .target("52")
                        .load();
        assertThat(flyway52.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway52.migrate().migrationsExecuted).isZero();
        flyway52.validate();

        assertThat(
                        db.queryForMap(
                                "SELECT verification_status, publishing_status FROM public.enterprise WHERE id = ?",
                                entId))
                .containsEntry("verification_status", "VERIFIED")
                .containsEntry("publishing_status", "ENABLED");
        assertThat(
                        db.queryForObject(
                                "SELECT publishing_permission FROM public.enterprise_representative WHERE user_id = ?",
                                Boolean.class,
                                hrUserId))
                .isTrue();
        assertThat(
                        db.queryForObject(
                                "SELECT phone FROM public.candidate_profile WHERE student_id = ?",
                                String.class,
                                stId))
                .isEqualTo("0908 123 456");
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.scenario WHERE enterprise_id = ? AND slug IN ('jobvibe-demo-backend-developer-intern','jobvibe-demo-ai-engineer-intern','jobvibe-demo-ai-engineer-senior')",
                                Integer.class,
                                entId))
                .isEqualTo(3);
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.simulation_enrollment e JOIN public.scenario_version v ON v.id = e.scenario_version_id JOIN public.scenario s ON s.id = v.scenario_id WHERE s.slug IN ('jobvibe-demo-ai-engineer-intern','jobvibe-demo-ai-engineer-senior')",
                                Integer.class))
                .isZero();
        assertThat(
                        db.queryForObject(
                                "SELECT count(*) FROM public.enterprise_email_template WHERE enterprise_id = ?",
                                Integer.class,
                                entId))
                .isEqualTo(2);
    }

    @Test
    void fullWave4EndToEndWorkflowWorksAcrossBackendAnalyticsEvalEmailNotificationsAndReapply()
            throws Exception {
        SENT_EMAIL_PAYLOADS.clear();
        var hrAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "hr@jobvibe.test",
                                "JobVibeDemo!2026",
                                "JobVibe Demo HR",
                                "ENTERPRISE",
                                "JobVibe Demo Company"));
        var studentAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "student@jobvibe.test",
                                "JobVibeDemo!2026",
                                "JobVibe Demo Student",
                                "STUDENT",
                                null));
        long studentId = Long.parseLong(studentAcc.id());

        String demoSql;
        try (var input = getClass().getResourceAsStream("/jobvibe/demo-participation.sql")) {
            demoSql =
                    new String(
                            Objects.requireNonNull(input).readAllBytes(), StandardCharsets.UTF_8);
        }
        jdbc.execute(demoSql);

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

        // 1. Candidate Profile phone update + read back (Published link never exposes phone)
        var mineBefore = candidateProfiles.mine(studentId);
        assertThat(mineBefore.details().phone()).isEqualTo("0908 123 456");
        var putProfile =
                send(
                        studentHttp,
                        "PUT",
                        "/v2/me/candidate-profile",
                        Map.of(
                                "displayName",
                                "JobVibe Demo Student",
                                "headline",
                                "Backend Developer Intern Candidate",
                                "about",
                                "Focused on Java, Spring Boot & PostgreSQL.",
                                "skills",
                                List.of("Java", "Spring Boot", "PostgreSQL"),
                                "projects",
                                mineBefore.details().projects(),
                                "education",
                                Map.of(
                                        "schoolName", "HCM-UTE",
                                        "educationLevel", "Bachelor",
                                        "graduationYear", 2026,
                                        "major", "Software Engineering",
                                        "careerGoal", "Backend Intern",
                                        "declaredInterests", List.of("Backend")),
                                "phone",
                                "0919 888 777",
                                "shared",
                                true,
                                "showActivity",
                                true,
                                "showQuizzes",
                                true),
                        Map.of(
                                "If-Match",
                                "\"" + mineBefore.details().revision() + "\"",
                                "X-Education-Revision",
                                mineBefore.education().path("revision").asText()));
        assertThat(putProfile.statusCode()).isEqualTo(200);
        assertThat(
                        json.readTree(putProfile.body())
                                .path("data")
                                .path("details")
                                .path("phone")
                                .asText())
                .isEqualTo("0919 888 777");
        String publicKey =
                json.readTree(putProfile.body())
                        .path("data")
                        .path("details")
                        .path("publicKey")
                        .asText();
        var pubProfileResp =
                send(client(), "GET", "/v2/public/candidate-profiles/" + publicKey, null);
        assertThat(pubProfileResp.statusCode()).isEqualTo(200);
        assertThat(pubProfileResp.body()).doesNotContain("0919 888 777");

        // 2. Delete empty job succeeds (200), delete job with enrollments fails (409)
        String demoEnterpriseId =
                jdbc.queryForObject(
                        "SELECT enterprise_id::text FROM public.enterprise_representative WHERE user_id = ?",
                        String.class,
                        Long.parseLong(hrAcc.id()));
        String aiSeniorScenarioId =
                jdbc.queryForObject(
                        "SELECT id::text FROM public.scenario WHERE slug = 'jobvibe-demo-ai-engineer-senior'",
                        String.class);
        var deleteEmptyResp =
                send(hrHttp, "DELETE", "/v2/enterprise/scenarios/" + aiSeniorScenarioId, null);
        assertThat(deleteEmptyResp.statusCode())
                .withFailMessage(
                        "DELETE returned %s: %s",
                        deleteEmptyResp.statusCode(), deleteEmptyResp.body())
                .isEqualTo(200);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM public.scenario WHERE slug = 'jobvibe-demo-ai-engineer-senior'",
                                Integer.class))
                .isZero();

        String demoScenarioId =
                jdbc.queryForObject(
                        "SELECT id::text FROM public.scenario WHERE slug = 'jobvibe-local-demo'",
                        String.class);
        var deleteNonEmptyResp =
                send(hrHttp, "DELETE", "/v2/enterprise/scenarios/" + demoScenarioId, null);
        assertThat(deleteNonEmptyResp.statusCode()).isEqualTo(409);

        // 3. Student uploads real PDF CV parsed by PDFBox, applies via POST /v2/enrollments,
        // completes tasks + screening quiz
        byte[] pdfBytes =
                buildPdfBytes(
                        "Nguyen Van An - Software Engineering Candidate",
                        "Core Skills: Java, Spring Boot, PostgreSQL, REST API, Docker, Git");
        var uploadResp = uploadPdf(studentHttp, "backend_cv.pdf", pdfBytes);
        assertThat(uploadResp.statusCode()).isEqualTo(200);
        String uploadedFileId = json.readTree(uploadResp.body()).path("data").path("id").asText();
        var addCvResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/me/cvs",
                        Map.of(
                                "title",
                                "Backend Intern CV",
                                "fileId",
                                uploadedFileId,
                                "visible",
                                true,
                                "defaultCv",
                                true));
        assertThat(addCvResp.statusCode()).isEqualTo(200);
        String cvId = json.readTree(addCvResp.body()).path("data").path("id").asText();

        String backendScenarioId =
                jdbc.queryForObject(
                        "SELECT id::text FROM public.scenario WHERE slug = 'jobvibe-demo-backend-developer-intern'",
                        String.class);
        String backendVersionId =
                jdbc.queryForObject(
                        "SELECT current_version_id::text FROM public.scenario WHERE id = ?",
                        String.class,
                        Long.parseLong(backendScenarioId));

        var applyResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/enrollments",
                        Map.of(
                                "scenarioVersionId", backendVersionId,
                                "cvId", cvId,
                                "applicantName", "Nguyen Van An",
                                "applicantEmail", "an.backend@jobvibe.test",
                                "applicantPhone", "0919 888 777",
                                "applicantNote", "Available for immediate Hybrid internship."));
        assertThat(applyResp.statusCode())
                .withFailMessage(
                        "POST /v2/enrollments failed %s: %s",
                        applyResp.statusCode(), applyResp.body())
                .isEqualTo(200);
        JsonNode enrolledData = json.readTree(applyResp.body()).path("data");
        String enrollmentId = enrolledData.path("id").asText();
        assertThat(enrolledData.path("attemptNumber").asInt()).isEqualTo(1);
        assertThat(enrolledData.path("applicantPhone").asText()).isEqualTo("0919 888 777");

        for (JsonNode taskNode : enrolledData.path("tasks")) {
            long taskId = Long.parseLong(taskNode.path("id").asText());
            List<Item> items = new ArrayList<>();
            for (JsonNode defNode : taskNode.path("definitions")) {
                String defId = defNode.path("id").asText();
                if ("JSON".equals(defNode.path("format").asText())) {
                    var obj = json.createObjectNode();
                    obj.put("q1", "409 Conflict");
                    obj.put("q2", "SELECT ... FOR UPDATE");
                    obj.put("q3", "Service implementation layer");
                    items.add(new Item(defId, null, null, null, obj));
                } else {
                    items.add(
                            new Item(
                                    defId,
                                    "Designed POST /orders with Idempotency-Key unique constraint, SELECT FOR UPDATE locking, and JOIN fetch optimization.",
                                    null,
                                    null,
                                    null));
                }
            }
            submissions.finalizeTask(
                    studentId,
                    Long.parseLong(enrollmentId),
                    taskId,
                    0,
                    new Finalize(UUID.randomUUID(), items));
        }

        for (String purpose : List.of("COMPLETION_SHARE", "PROFILE_SHARE", "SUBMISSION_SHARE")) {
            consent.grant(
                    studentId,
                    new IdentityContracts.Grant(
                            purpose,
                            demoEnterpriseId,
                            "enterprise:" + demoEnterpriseId,
                            ConsentServiceImpl.POLICY,
                            true));
        }
        consent.grantRecruitmentContact(studentId, Long.parseLong(demoEnterpriseId));

        // 4. HR checks Analytics Overview & Participants (OLDEST default, size=10, totalCount,
        // enriched fields)
        var programsResp =
                send(hrHttp, "GET", "/v2/enterprises/" + demoEnterpriseId + "/analytics", null);
        assertThat(programsResp.statusCode()).isEqualTo(200);
        JsonNode programs = json.readTree(programsResp.body()).path("data").path("programs");
        JsonNode backendProgram = null;
        for (JsonNode p : programs) {
            if ("jobvibe-demo-backend-developer-intern"
                    .equals(
                            jdbc.queryForObject(
                                    "SELECT slug FROM public.scenario WHERE id = ?",
                                    String.class,
                                    Long.parseLong(p.path("scenarioId").asText())))) {
                backendProgram = p;
            }
        }
        assertThat(backendProgram).isNotNull();
        assertThat(backendProgram.path("applicantsCount").asLong()).isEqualTo(1L);
        assertThat(backendProgram.path("companyName").asText()).isEqualTo("JobVibe Demo Company");
        assertThat(backendProgram.path("status").asText()).isEqualTo("AVAILABLE");

        var participantsResp =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprises/"
                                + demoEnterpriseId
                                + "/analytics/participants?scenarioId="
                                + backendScenarioId
                                + "&size=10",
                        null);
        assertThat(participantsResp.statusCode()).isEqualTo(200);
        JsonNode pageNode = json.readTree(participantsResp.body()).path("data");
        assertThat(pageNode.path("totalCount").asLong()).isEqualTo(1L);
        JsonNode applicant = pageNode.path("items").get(0);
        assertThat(applicant.path("reference").asText()).isEqualTo(enrollmentId);
        assertThat(applicant.path("applicantPhone").asText()).isEqualTo("0919 888 777");
        assertThat(applicant.path("hasExploreWork").asBoolean()).isTrue();
        assertThat(applicant.path("hasCv").asBoolean()).isTrue();
        assertThat(applicant.path("cvFileName").asText()).isEqualTo("backend_cv.pdf");

        // 5. HR downloads CV via GET /v2/enterprise/applications/{enrollmentId}/cv
        var cvDownloadResp =
                sendBytes(hrHttp, "/v2/enterprise/applications/" + enrollmentId + "/cv");
        assertThat(cvDownloadResp.statusCode()).isEqualTo(200);
        assertThat(cvDownloadResp.body()).isEqualTo(pdfBytes);

        // 6. HR opens Evaluation -> fixes submitted_deliverable P0, parses PDFBox text,
        // auto-records REVIEWING
        var evalResp =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprise/applications/" + enrollmentId + "/evaluation",
                        null);
        assertThat(evalResp.statusCode()).isEqualTo(200);
        JsonNode evalNode = json.readTree(evalResp.body()).path("data");
        assertThat(evalNode.path("cvMatchPercent").asInt()).isGreaterThanOrEqualTo(60);
        assertThat(evalNode.path("cvMatchBreakdown").path("matchedOnCv").toString())
                .contains("Java", "Spring Boot", "PostgreSQL");
        assertThat(evalNode.path("originalWorkSample").size()).isEqualTo(2);
        assertThat(evalNode.path("quizAnswers").size()).isEqualTo(1);
        assertThat(evalNode.path("quizAnswers").get(0).path("questions").size()).isEqualTo(3);
        assertThat(evalNode.path("fitSignal").asText()).isIn("HIGH_FIT", "MODERATE_FIT");
        assertThat(evalNode.path("fitSummary").asText()).contains("Reference-only");

        // Auto-REVIEWING reflected in /v2/me/applications
        var myAppsResp = send(studentHttp, "GET", "/v2/me/applications", null);
        assertThat(myAppsResp.statusCode()).isEqualTo(200);
        JsonNode matchedApp = null;
        for (JsonNode app : json.readTree(myAppsResp.body()).path("data").path("items")) {
            if (enrollmentId.equals(app.path("reference").asText())) {
                matchedApp = app;
                break;
            }
        }
        assertThat(matchedApp).isNotNull();
        assertThat(matchedApp.path("reviewStartedAt").isNull()).isFalse();

        // 7. HR configures Resend email + tests + updates templates + sends SHORTLISTED decision
        var putEmailCfg =
                send(
                        hrHttp,
                        "PUT",
                        "/v2/enterprise/email-config",
                        Map.of(
                                "provider", "RESEND",
                                "fromName", "JobVibe Demo HR",
                                "fromEmail", "talent@jobvibe.test",
                                "resendApiKey", "re_live_demo_key"));
        assertThat(putEmailCfg.statusCode()).isEqualTo(200);
        assertThat(putEmailCfg.body()).doesNotContain("re_live_demo_key");
        assertThat(json.readTree(putEmailCfg.body()).path("data").path("configured").asBoolean())
                .isTrue();

        var templatesResp = send(hrHttp, "GET", "/v2/enterprise/email-templates", null);
        assertThat(templatesResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(templatesResp.body()).path("data").size()).isEqualTo(2);

        var decisionResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/applications/" + enrollmentId + "/decision",
                        Map.of(
                                "decision", "SHORTLISTED",
                                "feedbackText", "Clear N+1 fix and solid Spring Boot schema.",
                                "sendEmail", true));
        assertThat(decisionResp.statusCode()).isEqualTo(200);
        JsonNode decisionData = json.readTree(decisionResp.body()).path("data");
        assertThat(decisionData.path("emailStatus").asText()).isEqualTo("SENT");
        assertThat(decisionData.path("reviewStage").asText()).isEqualTo("INVITED");
        assertThat(SENT_EMAIL_PAYLOADS).hasSize(1);
        assertThat(SENT_EMAIL_PAYLOADS.get(0))
                .contains("an.backend@jobvibe.test")
                .contains("Nguyen Van An")
                .contains("Clear N+1 fix and solid Spring Boot schema.");

        // 8. Student sees notification & reads it, and sees decision + feedback in
        // /v2/me/applications
        var notifResp = send(studentHttp, "GET", "/v2/me/notifications", null);
        assertThat(notifResp.statusCode()).isEqualTo(200);
        JsonNode notifData = json.readTree(notifResp.body()).path("data");
        assertThat(notifData.path("unreadCount").asLong()).isGreaterThanOrEqualTo(1L);
        String notifId = notifData.path("items").get(0).path("id").asText();
        assertThat(notifData.path("items").get(0).path("emailDeliveryStatus").asText())
                .isEqualTo("SENT");

        assertThat(
                        send(studentHttp, "POST", "/v2/me/notifications/" + notifId + "/read", null)
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        json.readTree(
                                        send(
                                                        studentHttp,
                                                        "POST",
                                                        "/v2/me/notifications/read-all",
                                                        null)
                                                .body())
                                .path("data")
                                .path("unreadCount")
                                .asLong())
                .isZero();

        // 9. Bulk decision with 1 valid enrollment & 1 missing ID returns accurate per-item
        // breakdown
        var bulkResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/applications/bulk-decision",
                        Map.of(
                                "enrollmentIds",
                                List.of(enrollmentId, "99999999"),
                                "decision",
                                "NOT_SUITABLE",
                                "feedbackText",
                                "Bulk check feedback.",
                                "sendEmail",
                                false,
                                "skipAlreadyDecided",
                                false));
        assertThat(bulkResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(bulkResp.body()).path("data").path("succeededCount").asInt())
                .isEqualTo(1);
        assertThat(json.readTree(bulkResp.body()).path("data").path("failedCount").asInt())
                .isEqualTo(1);

        // 10. Student re-applies after review (`resubmit: true`) and filters GET
        // /v2/enrollments?scenarioVersionId=
        var reapplyResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/enrollments",
                        Map.of(
                                "scenarioVersionId",
                                backendVersionId,
                                "cvId",
                                cvId,
                                "resubmit",
                                true,
                                "applicantName",
                                "Nguyen Van An",
                                "applicantEmail",
                                "an.backend@jobvibe.test",
                                "applicantPhone",
                                "0919 888 777"));
        assertThat(reapplyResp.statusCode()).isEqualTo(200);
        JsonNode attempt2 = json.readTree(reapplyResp.body()).path("data");
        assertThat(attempt2.path("attemptNumber").asInt()).isEqualTo(2);
        assertThat(attempt2.path("resubmittedAfterReview").asBoolean()).isTrue();
        assertThat(attempt2.path("id").asText()).isNotEqualTo(enrollmentId);

        var filteredEnrollmentsResp =
                send(
                        studentHttp,
                        "GET",
                        "/v2/enrollments?scenarioVersionId=" + backendVersionId,
                        null);
        assertThat(filteredEnrollmentsResp.statusCode()).isEqualTo(200);
        JsonNode filteredArr = json.readTree(filteredEnrollmentsResp.body()).path("data");
        assertThat(filteredArr.size()).isEqualTo(2);
        assertThat(filteredArr.get(0).path("attemptNumber").asInt()).isEqualTo(2);
    }

    @Test
    void applyWithRecruitmentConsentCoversCvOnlyAndRecruitmentAndRevokingContactStopsExternalEmail()
            throws Exception {
        SENT_EMAIL_PAYLOADS.clear();
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        var hrAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "hr-consent-" + suffix + "@jobvibe.test",
                                "JobVibeDemo!2026",
                                "Consent HR " + suffix,
                                "ENTERPRISE",
                                "Consent Corp " + suffix));
        var studentAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "student-consent-" + suffix + "@jobvibe.test",
                                "JobVibeDemo!2026",
                                "Consent Student " + suffix,
                                "STUDENT",
                                null));
        long hrUserId = Long.parseLong(hrAcc.id());
        long entId =
                jdbc.queryForObject(
                        "SELECT enterprise_id FROM public.enterprise_representative WHERE user_id = ?",
                        Long.class,
                        hrUserId);
        jdbc.update(
                "UPDATE public.enterprise SET verification_status = 'VERIFIED', publishing_status = 'ENABLED' WHERE id = ?",
                entId);
        jdbc.update(
                "UPDATE public.enterprise_representative SET publishing_permission = true WHERE enterprise_id = ?",
                entId);

        var hrHttp = client();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                "hr-consent-" + suffix + "@jobvibe.test",
                                                "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);

        var studentHttp = client();
        assertThat(
                        send(
                                        studentHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                "student-consent-" + suffix + "@jobvibe.test",
                                                "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);

        // Configure Resend email on this isolated enterprise
        assertThat(
                        send(
                                        hrHttp,
                                        "PUT",
                                        "/v2/enterprise/email-config",
                                        Map.of(
                                                "provider",
                                                "RESEND",
                                                "fromName",
                                                "Consent HR",
                                                "fromEmail",
                                                "hr-" + suffix + "@jobvibe.test",
                                                "resendApiKey",
                                                "re_test_consent_key"))
                                .statusCode())
                .isEqualTo(200);

        // HR creates and publishes a 0-task CV_ONLY job
        var cvOnlyDraft =
                Map.of(
                        "slug",
                        "cv-only-java-" + suffix,
                        "draft",
                        Map.of(
                                "metadata",
                                Map.ofEntries(
                                        Map.entry("title", "Senior Java Backend (" + suffix + ")"),
                                        Map.entry("targetRole", "Senior Java Backend"),
                                        Map.entry("careerTrack", "Backend"),
                                        Map.entry("summary", "CV-only Senior Java opening"),
                                        Map.entry("introduction", "Submit your CV directly."),
                                        Map.entry("learningObjectives", "Direct CV evaluation."),
                                        Map.entry("difficulty", "INTERMEDIATE"),
                                        Map.entry("estimatedMinutes", 15),
                                        Map.entry("translations", Map.of()),
                                        Map.entry(
                                                "provenance",
                                                Map.of(
                                                        "schemaVersion", 1,
                                                        "origin", "ORIGINAL",
                                                        "sourceUrl", "",
                                                        "license", "Internal enterprise",
                                                        "reviewedByUserId", hrAcc.id(),
                                                        "reviewedAt", "2026-12-01T00:00:00Z",
                                                        "notes", "CV-only test")),
                                        Map.entry("researchAllowed", true),
                                        Map.entry("experienceLevel", "Senior"),
                                        Map.entry("workMode", "HYBRID"),
                                        Map.entry("location", "Ho Chi Minh City"),
                                        Map.entry("salaryNegotiable", true),
                                        Map.entry(
                                                "jobDescription",
                                                "Required skills: Java, Spring Boot, PostgreSQL, Docker."),
                                        Map.entry("experienceMode", "CV_ONLY"),
                                        Map.entry(
                                                "skills",
                                                List.of("Java", "Spring Boot", "PostgreSQL"))),
                                "tasks",
                                List.of()));
        var createCvOnlyResp = send(hrHttp, "POST", "/v2/enterprise/scenarios", cvOnlyDraft);
        assertThat(createCvOnlyResp.statusCode())
                .withFailMessage("Create CV_ONLY failed: %s", createCvOnlyResp.body())
                .isEqualTo(200);
        JsonNode createdCvOnly = json.readTree(createCvOnlyResp.body()).path("data");
        String cvOnlyVersionId = createdCvOnly.path("id").asText();
        String cvOnlyScenarioId = createdCvOnly.path("scenarioId").asText();
        long cvOnlyRev = createdCvOnly.path("revision").asLong();

        var pubCvOnly =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/scenario-versions/" + cvOnlyVersionId + "/publish",
                        Map.of(),
                        Map.of("If-Match", String.valueOf(cvOnlyRev)));
        assertThat(pubCvOnly.statusCode()).isEqualTo(200);
        long cvOnlyScenarioRev =
                json.readTree(pubCvOnly.body()).path("data").path("scenarioRevision").asLong();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/enterprise/scenarios/"
                                                + cvOnlyScenarioId
                                                + "/availability",
                                        Map.of("status", "AVAILABLE"),
                                        Map.of("If-Match", String.valueOf(cvOnlyScenarioRev)))
                                .statusCode())
                .isEqualTo(200);

        // HR creates and publishes a RECRUITMENT job with 1 practical task
        var recDraft =
                Map.of(
                        "slug",
                        "rec-java-" + suffix,
                        "draft",
                        Map.of(
                                "metadata",
                                Map.ofEntries(
                                        Map.entry("title", "Backend Explore (" + suffix + ")"),
                                        Map.entry("targetRole", "Backend Explore"),
                                        Map.entry("careerTrack", "Backend"),
                                        Map.entry("summary", "Explore task role"),
                                        Map.entry("introduction", "Solve a small REST bug."),
                                        Map.entry("learningObjectives", "API debugging"),
                                        Map.entry("difficulty", "INTERMEDIATE"),
                                        Map.entry("estimatedMinutes", 30),
                                        Map.entry("translations", Map.of()),
                                        Map.entry(
                                                "provenance",
                                                Map.of(
                                                        "schemaVersion", 1,
                                                        "origin", "ORIGINAL",
                                                        "sourceUrl", "",
                                                        "license", "Internal enterprise",
                                                        "reviewedByUserId", hrAcc.id(),
                                                        "reviewedAt", "2026-12-01T00:00:00Z",
                                                        "notes", "Explore test")),
                                        Map.entry("researchAllowed", true),
                                        Map.entry("experienceLevel", "Junior"),
                                        Map.entry("workMode", "ONSITE"),
                                        Map.entry("location", "Ho Chi Minh City"),
                                        Map.entry("salaryNegotiable", true),
                                        Map.entry(
                                                "jobDescription", "Java and PostgreSQL REST role."),
                                        Map.entry("experienceMode", "RECRUITMENT"),
                                        Map.entry("skills", List.of("Java", "PostgreSQL"))),
                                "tasks",
                                List.of(
                                        Map.ofEntries(
                                                Map.entry("position", 1),
                                                Map.entry("title", "Design idempotent webhook"),
                                                Map.entry(
                                                        "workplaceContext",
                                                        "Webhook retries twice."),
                                                Map.entry("instructions", "Propose DB lock."),
                                                Map.entry("required", true),
                                                Map.entry("taskType", "PRACTICAL"),
                                                Map.entry("translations", Map.of()),
                                                Map.entry(
                                                        "definitions",
                                                        List.of(
                                                                Map.of(
                                                                        "position",
                                                                        1,
                                                                        "name",
                                                                        "Response",
                                                                        "format",
                                                                        "TEXT",
                                                                        "required",
                                                                        true,
                                                                        "validationConfig",
                                                                        Map.of(
                                                                                "schemaVersion", 1,
                                                                                "minLength", 1,
                                                                                "maxLength",
                                                                                        2000)))),
                                                Map.entry("resources", List.of()),
                                                Map.entry("skillIds", List.of())))));
        var createRecResp = send(hrHttp, "POST", "/v2/enterprise/scenarios", recDraft);
        assertThat(createRecResp.statusCode()).isEqualTo(200);
        JsonNode createdRec = json.readTree(createRecResp.body()).path("data");
        String recVersionId = createdRec.path("id").asText();
        String recScenarioId = createdRec.path("scenarioId").asText();
        long recRev = createdRec.path("revision").asLong();
        var pubRec =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/scenario-versions/" + recVersionId + "/publish",
                        Map.of(),
                        Map.of("If-Match", String.valueOf(recRev)));
        assertThat(pubRec.statusCode()).isEqualTo(200);
        long recScenarioRev =
                json.readTree(pubRec.body()).path("data").path("scenarioRevision").asLong();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/enterprise/scenarios/"
                                                + recScenarioId
                                                + "/availability",
                                        Map.of("status", "AVAILABLE"),
                                        Map.of("If-Match", String.valueOf(recScenarioRev)))
                                .statusCode())
                .isEqualTo(200);

        // Student uploads CV
        byte[] cvPdf = buildPdfBytes("Le Minh Hoa", "Java, Spring Boot, PostgreSQL, Docker");
        var uploadResp = uploadPdf(studentHttp, "minhhoa_cv.pdf", cvPdf);
        assertThat(uploadResp.statusCode()).isEqualTo(200);
        String fileId = json.readTree(uploadResp.body()).path("data").path("id").asText();
        var addCvResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/me/cvs",
                        Map.of(
                                "title",
                                "Minh Hoa CV",
                                "fileId",
                                fileId,
                                "visible",
                                true,
                                "defaultCv",
                                true));
        assertThat(addCvResp.statusCode()).isEqualTo(200);
        String cvId = json.readTree(addCvResp.body()).path("data").path("id").asText();

        // 1) Student applies to CV_ONLY with recruitmentConsentAccepted=true (NO manual consent
        // calls!)
        var cvOnlyApplyResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/scenario-versions/" + cvOnlyVersionId + "/enrollments",
                        Map.of(
                                "cvId", cvId,
                                "applicantName", "Le Minh Hoa",
                                "applicantEmail", "hoa.cvonly@jobvibe.test",
                                "applicantPhone", "0903 555 888",
                                "applicantNote", "Ready immediately.",
                                "recruitmentConsentAccepted", true));
        assertThat(cvOnlyApplyResp.statusCode()).isEqualTo(200);
        JsonNode cvOnlyEnrollment = json.readTree(cvOnlyApplyResp.body()).path("data");
        String cvOnlyEnrollmentId = cvOnlyEnrollment.path("id").asText();
        String cvOnlyCompletionId = cvOnlyEnrollment.path("completionId").asText();
        assertThat(cvOnlyEnrollment.path("status").asText()).isEqualTo("COMPLETED");

        // HR immediately sees CV_ONLY applicant in Candidates & evaluation + downloads CV
        var cvOnlyParts =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprises/"
                                + entId
                                + "/analytics/participants?scenarioId="
                                + cvOnlyScenarioId,
                        null);
        assertThat(cvOnlyParts.statusCode()).isEqualTo(200);
        JsonNode cvOnlyItems = json.readTree(cvOnlyParts.body()).path("data").path("items");
        assertThat(cvOnlyItems.size()).isEqualTo(1);
        assertThat(cvOnlyItems.get(0).path("applicantName").asText()).isEqualTo("Le Minh Hoa");
        assertThat(cvOnlyItems.get(0).path("applicantPhone").asText()).isEqualTo("0903 555 888");
        assertThat(cvOnlyItems.get(0).path("hasCv").asBoolean()).isTrue();
        assertThat(cvOnlyItems.get(0).path("hasExploreWork").asBoolean()).isFalse();
        assertThat(
                        sendBytes(
                                        hrHttp,
                                        "/v2/enterprise/applications/" + cvOnlyEnrollmentId + "/cv")
                                .body())
                .isEqualTo(cvPdf);

        // Student immediately sees CV_ONLY in /v2/me/applications
        var studentAppsResp = send(studentHttp, "GET", "/v2/me/applications", null);
        assertThat(studentAppsResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(studentAppsResp.body()).path("data").path("items").toString())
                .contains(cvOnlyEnrollmentId);

        // 2) Student applies to RECRUITMENT job with recruitmentConsentAccepted=true and finalizes
        // task
        var recApplyResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/enrollments",
                        Map.of(
                                "scenarioVersionId",
                                recVersionId,
                                "cvId",
                                cvId,
                                "applicantName",
                                "Le Minh Hoa",
                                "applicantEmail",
                                "hoa.rec@jobvibe.test",
                                "applicantPhone",
                                "0903 555 888",
                                "recruitmentConsentAccepted",
                                true));
        assertThat(recApplyResp.statusCode()).isEqualTo(200);
        JsonNode recEnrollment = json.readTree(recApplyResp.body()).path("data");
        String recEnrollmentId = recEnrollment.path("id").asText();
        String taskId = recEnrollment.path("tasks").get(0).path("id").asText();
        String defId =
                recEnrollment.path("tasks").get(0).path("definitions").get(0).path("id").asText();
        var finalizeResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/enrollments/"
                                + recEnrollmentId
                                + "/tasks/"
                                + taskId
                                + "/submission/finalize",
                        Map.of(
                                "requestId",
                                UUID.randomUUID().toString(),
                                "items",
                                List.of(
                                        Map.of(
                                                "definitionId",
                                                defId,
                                                "contentText",
                                                "Use a unique idempotency_key constraint in PostgreSQL."))),
                        Map.of("If-Match", "0"));
        assertThat(finalizeResp.statusCode()).isEqualTo(200);

        // HR sees RECRUITMENT applicant immediately without any extra manual consent grant calls
        var recParts =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprises/"
                                + entId
                                + "/analytics/participants?scenarioId="
                                + recScenarioId,
                        null);
        assertThat(recParts.statusCode()).isEqualTo(200);
        assertThat(json.readTree(recParts.body()).path("data").path("items").size()).isEqualTo(1);
        assertThat(
                        json.readTree(recParts.body())
                                .path("data")
                                .path("items")
                                .get(0)
                                .path("hasExploreWork")
                                .asBoolean())
                .isTrue();

        // 3) Student revokes RECRUITMENT_CONTACT -> HR decision with sendEmail=true MUST NOT send
        // external email
        assertThat(
                        send(
                                        studentHttp,
                                        "PUT",
                                        "/v2/completions/"
                                                + cvOnlyCompletionId
                                                + "/recruitment-consent",
                                        Map.of("purpose", "RECRUITMENT_CONTACT", "enabled", false))
                                .statusCode())
                .isEqualTo(200);

        int payloadsBefore = SENT_EMAIL_PAYLOADS.size();
        var noContactDecision =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/applications/" + cvOnlyEnrollmentId + "/decision",
                        Map.of(
                                "decision",
                                "SHORTLISTED",
                                "feedbackText",
                                "Strong CV skills match.",
                                "sendEmail",
                                true));
        assertThat(noContactDecision.statusCode()).isEqualTo(200);
        assertThat(
                        json.readTree(noContactDecision.body())
                                .path("data")
                                .path("emailStatus")
                                .asText())
                .isEqualTo("IN_APP_ONLY");
        assertThat(SENT_EMAIL_PAYLOADS).hasSize(payloadsBefore);

        var bulkNoContact =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/applications/bulk-decision",
                        Map.of(
                                "enrollmentIds",
                                List.of(recEnrollmentId),
                                "decision",
                                "NOT_SUITABLE",
                                "feedbackText",
                                "Keeping profile on file.",
                                "sendEmail",
                                true));
        assertThat(bulkNoContact.statusCode()).isEqualTo(200);
        assertThat(
                        json.readTree(bulkNoContact.body())
                                .path("data")
                                .path("results")
                                .get(0)
                                .path("emailStatus")
                                .asText())
                .isEqualTo("IN_APP_ONLY");
        assertThat(SENT_EMAIL_PAYLOADS).hasSize(payloadsBefore);
    }

    private static byte[] buildPdfBytes(String line1, String line2) throws Exception {
        try (var doc = new PDDocument();
                var out = new ByteArrayOutputStream()) {
            var page = new PDPage();
            doc.addPage(page);
            try (var cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                cs.newLineAtOffset(50, 700);
                cs.showText(line1);
                cs.newLineAtOffset(0, -18);
                cs.showText(line2);
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
