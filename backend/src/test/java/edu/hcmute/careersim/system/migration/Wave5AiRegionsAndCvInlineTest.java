package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.IdentityService;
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
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
            "app.ai.allow-local-base-url=true",
            "server.servlet.session.cookie.secure=false"
        })
@Testcontainers
class Wave5AiRegionsAndCvInlineTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    private static HttpServer mockOpenAiServer;
    private static final List<String> OPENAI_AUTH_HEADERS = new CopyOnWriteArrayList<>();
    private static final List<String> OPENAI_BODIES = new CopyOnWriteArrayList<>();

    static {
        try {
            mockOpenAiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            mockOpenAiServer.createContext(
                    "/v1/chat/completions",
                    exchange -> {
                        OPENAI_AUTH_HEADERS.add(
                                exchange.getRequestHeaders().getFirst("Authorization"));
                        String reqBody =
                                new String(
                                        exchange.getRequestBody().readAllBytes(),
                                        StandardCharsets.UTF_8);
                        OPENAI_BODIES.add(reqBody);
                        String replyJson;
                        if (reqBody.contains("rubric") || reqBody.contains("cvMatchPercent")) {
                            String evalContent =
                                    """
                                    {
                                      "cvMatchPercent": 96,
                                      "matchedOnCv": ["Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation"],
                                      "missingOnCvOrVerifyInWorkSample": [],
                                      "workTakeaway": "Strong RAG grounding and deterministic fallback spec.",
                                      "objectiveWorkSummary": ["Completed RAG citation architecture and 20-case eval suite."],
                                      "rubricAssessment": [
                                        {
                                          "criterionName": "RAG Grounding & Chunking Strategy",
                                          "weightPercent": 40,
                                          "suggestedScore": "Strong",
                                          "evidenceQuote": "Proposed hybrid BM25 + pgvector chunk retrieval.",
                                          "gapNote": "Probe production latency targets."
                                        }
                                      ],
                                      "quizTakeaway": "All 3 AI screening responses are sound.",
                                      "fitSignal": "HIGH_FIT",
                                      "fitSummary": "96% CV coverage backed by concrete RAG work sample and screening quiz.",
                                      "suggestedInterviewQuestions": ["How do you tune HNSW selectivity filters?"]
                                    }
                                    """;
                            String escaped =
                                    evalContent
                                            .replace("\\", "\\\\")
                                            .replace("\"", "\\\"")
                                            .replace("\n", "\\n");
                            replyJson =
                                    "{\"choices\":[{\"message\":{\"content\":\""
                                            + escaped
                                            + "\"}}]}";
                        } else {
                            replyJson = "{\"choices\":[{\"message\":{\"content\":\"OK\"}}]}";
                        }
                        byte[] resp = replyJson.getBytes(StandardCharsets.UTF_8);
                        exchange.getResponseHeaders().add("Content-Type", "application/json");
                        exchange.sendResponseHeaders(200, resp.length);
                        exchange.getResponseBody().write(resp);
                        exchange.close();
                    });
            mockOpenAiServer.start();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @AfterAll
    static void stopMockOpenAi() {
        if (mockOpenAiServer != null) {
            mockOpenAiServer.stop(0);
        }
    }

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
        String boundary = "----Wave5Boundary" + UUID.randomUUID();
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
    void v52ToV53UpgradeSeedsAll5AiFeatureRegionsIdempotently() throws Exception {
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v52_upgrade_check");
        String upgradeUrl =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v52_upgrade_check";
        Flyway.configure()
                .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                .target("52")
                .load()
                .migrate();

        Flyway flyway53 =
                Flyway.configure()
                        .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                        .target("53")
                        .load();
        assertThat(flyway53.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway53.migrate().migrationsExecuted).isZero();
        flyway53.validate();

        var db =
                new JdbcTemplate(
                        new DriverManagerDataSource(
                                upgradeUrl, PG.getUsername(), PG.getPassword()));
        Integer regionCount =
                db.queryForObject(
                        "SELECT count(*) FROM public.ai_feature_region_config", Integer.class);
        assertThat(regionCount).isEqualTo(5);
    }

    @Test
    void inlineCvPdfBoxAiEngineerInternAndAdminAiRegionsEndToEnd() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String studentEmail = "student-w5-" + suffix + "@jobvibe.test";
        String adminEmail = "admin-w5-" + suffix + "@jobvibe.test";

        identity.register(
                new IdentityContracts.Registration(
                        studentEmail, "JobVibeDemo!2026", "Le Minh Hoa", "STUDENT", null));
        var adminAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                adminEmail, "JobVibeDemo!2026", "Wave5 Admin", "STUDENT", null));
        jdbc.update(
                "UPDATE public.app_users SET role = 'ADMINISTRATOR' WHERE id = ?",
                Long.parseLong(adminAcc.id()));

        // Register and approve isolated Wave5 HR enterprise & publish AI Engineer Intern scenario
        String hrEmail = "hr-w5-" + suffix + "@jobvibe.test";
        var hrAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                hrEmail,
                                "JobVibeDemo!2026",
                                "Wave5 HR",
                                "ENTERPRISE",
                                "Wave5 AI Org " + suffix));
        long entId =
                jdbc.queryForObject(
                        "SELECT enterprise_id FROM public.enterprise_representative WHERE user_id = ?",
                        Long.class,
                        Long.parseLong(hrAcc.id()));
        jdbc.update(
                "UPDATE public.enterprise SET verification_status = 'VERIFIED', publishing_status = 'ENABLED' WHERE id = ?",
                entId);
        jdbc.update(
                "UPDATE public.enterprise_representative SET membership_status = 'ACTIVE', publishing_permission = true WHERE enterprise_id = ?",
                entId);

        var studentHttp = client();
        var hrHttp = client();
        var adminHttp = client();

        assertThat(
                        send(
                                        studentHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                studentEmail, "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(hrEmail, "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(
                                        adminHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(adminEmail, "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);

        String quizInstructions =
                """
                [{"id":"q1","type":"SINGLE_CHOICE","question":"Why combine lexical search and vector retrieval?","options":["Exact acronyms and framework names (e.g., RAG, FastAPI, C#) are preserved alongside semantic meaning","Skip chunking"],"required":true},{"id":"q2","type":"SINGLE_CHOICE","question":"What should happen on LLM timeout?","options":["Validate against schema, record provenance as FALLBACK, and serve deterministic rules cleanly","Expose stack trace"],"required":true},{"id":"q3","type":"SINGLE_CHOICE","question":"How to protect PII before calling LLM?","options":["Strip unnecessary PII/contact strings and send minimized task context only","Log raw PDF bytes"],"required":true}]
                """;
        var aiInternDraft =
                Map.of(
                        "slug",
                        "wave5-ai-intern-" + suffix,
                        "draft",
                        Map.of(
                                "metadata",
                                Map.ofEntries(
                                        Map.entry("title", "AI Engineer Intern (" + suffix + ")"),
                                        Map.entry("targetRole", "AI Engineer Intern"),
                                        Map.entry("careerTrack", "Applied AI"),
                                        Map.entry("summary", "Python RAG and evaluation intern"),
                                        Map.entry("introduction", "Build grounded RAG pipelines."),
                                        Map.entry("learningObjectives", "Python, RAG, LLM eval"),
                                        Map.entry("difficulty", "INTRODUCTORY"),
                                        Map.entry("estimatedMinutes", 90),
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
                                                        "notes", "Wave 5 AI intern")),
                                        Map.entry("researchAllowed", true),
                                        Map.entry("experienceLevel", "Intern"),
                                        Map.entry("workMode", "HYBRID"),
                                        Map.entry("location", "Ho Chi Minh City"),
                                        Map.entry("salaryNegotiable", true),
                                        Map.entry(
                                                "jobDescription",
                                                "Build Python/FastAPI RAG services with LLM prompting and evaluation benchmarks."),
                                        Map.entry("experienceMode", "RECRUITMENT"),
                                        Map.entry(
                                                "skills",
                                                List.of(
                                                        "Python",
                                                        "LLM & Prompting",
                                                        "RAG",
                                                        "FastAPI",
                                                        "Evaluation"))),
                                "tasks",
                                List.of(
                                        Map.ofEntries(
                                                Map.entry("position", 1),
                                                Map.entry("title", "Improve RAG Grounding"),
                                                Map.entry(
                                                        "workplaceContext", "Chunking fix needed."),
                                                Map.entry(
                                                        "instructions",
                                                        "Propose RAG architecture."),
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
                                                                        "RAG Design",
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
                                                Map.entry("skillIds", List.of())),
                                        Map.ofEntries(
                                                Map.entry("position", 2),
                                                Map.entry("title", "Design Eval Suite"),
                                                Map.entry(
                                                        "workplaceContext",
                                                        "Measure schema validity."),
                                                Map.entry(
                                                        "instructions", "Propose eval assertions."),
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
                                                                        "Eval Spec",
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
                                                Map.entry("skillIds", List.of())),
                                        Map.ofEntries(
                                                Map.entry("position", 3),
                                                Map.entry("title", "AI Screening Quiz"),
                                                Map.entry("workplaceContext", "3 quick questions."),
                                                Map.entry("instructions", quizInstructions),
                                                Map.entry("required", true),
                                                Map.entry("taskType", "SCREENING_QUIZ"),
                                                Map.entry("translations", Map.of()),
                                                Map.entry(
                                                        "definitions",
                                                        List.of(
                                                                Map.of(
                                                                        "position",
                                                                        1,
                                                                        "name",
                                                                        "Screening Answers",
                                                                        "format",
                                                                        "JSON",
                                                                        "required",
                                                                        true,
                                                                        "validationConfig",
                                                                        Map.of(
                                                                                "schemaVersion",
                                                                                1,
                                                                                "jsonSchema",
                                                                                Map.of(
                                                                                        "type",
                                                                                        "object",
                                                                                        "properties",
                                                                                        Map.of(
                                                                                                "q1",
                                                                                                Map
                                                                                                        .of(
                                                                                                                "type",
                                                                                                                "string"),
                                                                                                "q2",
                                                                                                Map
                                                                                                        .of(
                                                                                                                "type",
                                                                                                                "string"),
                                                                                                "q3",
                                                                                                Map
                                                                                                        .of(
                                                                                                                "type",
                                                                                                                "string")),
                                                                                        "required",
                                                                                        List.of(
                                                                                                "q1",
                                                                                                "q2",
                                                                                                "q3"),
                                                                                        "additionalProperties",
                                                                                        false))))),
                                                Map.entry("resources", List.of()),
                                                Map.entry("skillIds", List.of())))));
        var createAiResp = send(hrHttp, "POST", "/v2/enterprise/scenarios", aiInternDraft);
        assertThat(createAiResp.statusCode()).isEqualTo(200);
        JsonNode createdAi = json.readTree(createAiResp.body()).path("data");
        String aiInternVersionId = createdAi.path("id").asText();
        String aiInternScenarioId = createdAi.path("scenarioId").asText();
        var pubAiResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/scenario-versions/" + aiInternVersionId + "/publish",
                        Map.of(),
                        Map.of("If-Match", String.valueOf(createdAi.path("revision").asLong())));
        assertThat(pubAiResp.statusCode()).isEqualTo(200);
        long aiScenarioRev =
                json.readTree(pubAiResp.body()).path("data").path("scenarioRevision").asLong();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/enterprise/scenarios/"
                                                + aiInternScenarioId
                                                + "/availability",
                                        Map.of("status", "AVAILABLE"),
                                        Map.of("If-Match", String.valueOf(aiScenarioRev)))
                                .statusCode())
                .isEqualTo(200);

        // 1) Student uploads realistic PDF CV matching AI Engineer Intern compound skills
        byte[] cvPdf =
                buildPdfBytes(
                        List.of(
                                "Le Minh Hoa - Applied AI Intern",
                                "Core Stack: Python 3.11, Fast API, PostgreSQL, Docker",
                                "AI Focus: Prompt Engineering, Retrieval-Augmented Generation, Offline Model Eval"));
        var upResp = uploadPdf(studentHttp, "minh_hoa_ai_cv.pdf", cvPdf);
        assertThat(upResp.statusCode()).isEqualTo(200);
        String fileId = json.readTree(upResp.body()).path("data").path("id").asText();
        var cvResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/me/cvs",
                        Map.of(
                                "title",
                                "Minh Hoa AI CV",
                                "fileId",
                                fileId,
                                "visible",
                                true,
                                "defaultCv",
                                true));
        assertThat(cvResp.statusCode()).isEqualTo(200);
        String cvId = json.readTree(cvResp.body()).path("data").path("id").asText();

        // Student applies with recruitmentConsentAccepted=true and completes 2 practical + 1 quiz
        // tasks
        var applyResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/scenario-versions/" + aiInternVersionId + "/enrollments",
                        Map.of(
                                "cvId",
                                cvId,
                                "applicantName",
                                "Le Minh Hoa",
                                "applicantEmail",
                                studentEmail,
                                "applicantPhone",
                                "0908 111 222",
                                "recruitmentConsentAccepted",
                                true));
        assertThat(applyResp.statusCode()).isEqualTo(200);
        JsonNode enrolled = json.readTree(applyResp.body()).path("data");
        String enrollmentId = enrolled.path("id").asText();
        JsonNode tasks = enrolled.path("tasks");
        assertThat(tasks.size()).isEqualTo(3);

        // Task 1 & 2 (PRACTICAL TEXT) + Task 3 (SCREENING_QUIZ JSON)
        for (int i = 0; i < 2; i++) {
            JsonNode task = tasks.get(i);
            String tid = task.path("id").asText();
            String did = task.path("definitions").get(0).path("id").asText();
            var fin =
                    send(
                            studentHttp,
                            "POST",
                            "/v2/enrollments/"
                                    + enrollmentId
                                    + "/tasks/"
                                    + tid
                                    + "/submission/finalize",
                            Map.of(
                                    "requestId",
                                    UUID.randomUUID().toString(),
                                    "items",
                                    List.of(
                                            Map.of(
                                                    "definitionId",
                                                    did,
                                                    "contentText",
                                                    "Use hybrid BM25 + pgvector RAG chunking with strict JSON schema validation and 20 benchmark cases."))),
                            Map.of("If-Match", "0"));
            assertThat(fin.statusCode()).isEqualTo(200);
        }
        JsonNode quizTask = tasks.get(2);
        var finQuiz =
                send(
                        studentHttp,
                        "POST",
                        "/v2/enrollments/"
                                + enrollmentId
                                + "/tasks/"
                                + quizTask.path("id").asText()
                                + "/submission/finalize",
                        Map.of(
                                "requestId",
                                UUID.randomUUID().toString(),
                                "items",
                                List.of(
                                        Map.of(
                                                "definitionId",
                                                quizTask.path("definitions")
                                                        .get(0)
                                                        .path("id")
                                                        .asText(),
                                                "contentJson",
                                                Map.of(
                                                        "q1",
                                                        "Exact acronyms and framework names (e.g., RAG, FastAPI, C#) are preserved alongside semantic meaning",
                                                        "q2",
                                                        "Validate against schema, record provenance as FALLBACK, and serve deterministic rules cleanly",
                                                        "q3",
                                                        "Strip unnecessary PII/contact strings and send minimized task context only")))),
                        Map.of("If-Match", "0"));
        assertThat(finQuiz.statusCode()).isEqualTo(200);
        assertThat(json.readTree(finQuiz.body()).path("data").path("completionId").asText())
                .isNotBlank();

        // 2) Verify inline=false vs inline=true on /v2/enterprise/applications/{id}/cv
        var downloadBytes =
                sendBytes(hrHttp, "/v2/enterprise/applications/" + enrollmentId + "/cv");
        assertThat(downloadBytes.statusCode()).isEqualTo(200);
        assertThat(downloadBytes.headers().firstValue("Content-Disposition").orElse(""))
                .contains("attachment");
        assertThat(downloadBytes.headers().firstValue("Content-Type").orElse(""))
                .contains("application/octet-stream");
        assertThat(downloadBytes.body()).isEqualTo(cvPdf);

        var inlineBytes =
                sendBytes(
                        hrHttp, "/v2/enterprise/applications/" + enrollmentId + "/cv?inline=true");
        assertThat(inlineBytes.statusCode()).isEqualTo(200);
        assertThat(inlineBytes.headers().firstValue("Content-Disposition").orElse(""))
                .contains("inline");
        assertThat(inlineBytes.headers().firstValue("Content-Type").orElse(""))
                .contains("application/pdf");
        assertThat(inlineBytes.headers().firstValue("X-Content-Type-Options").orElse(""))
                .isEqualTo("nosniff");
        assertThat(inlineBytes.body()).isEqualTo(cvPdf);

        // 3) Simulate stale cached row (cv_match_percent=NULL, hr_decision=SHORTLISTED) ->
        // self-heals via PDFBox!
        jdbc.update(
                """
                INSERT INTO public.application_ai_evaluation(
                    enrollment_id, cv_match_percent, hr_decision, provenance
                ) VALUES (?, NULL, 'SHORTLISTED', 'FALLBACK')
                """,
                Long.parseLong(enrollmentId));

        var evalResp =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprise/applications/" + enrollmentId + "/evaluation",
                        null);
        assertThat(evalResp.statusCode()).isEqualTo(200);
        JsonNode evalData = json.readTree(evalResp.body()).path("data");
        assertThat(evalData.path("cvMatchPercent").asInt()).isBetween(50, 99);
        assertThat(evalData.path("cvMatchDetails").path("requiredSkillsScore").asInt())
                .isGreaterThan(0);
        assertThat(evalData.path("fitSignal").asText()).isIn("HIGH_FIT", "MODERATE_FIT");
        assertThat(evalData.path("hrDecision").asText()).isEqualTo("SHORTLISTED");
        assertThat(evalData.path("hasCv").asBoolean()).isTrue();
        assertThat(evalData.path("cvFileName").asText()).isEqualTo("minh_hoa_ai_cv.pdf");
        assertThat(evalData.path("originalWorkSample").size()).isEqualTo(2);
        assertThat(evalData.path("quizAnswers").size()).isEqualTo(1);

        // 4) Verify RBAC + Admin AI Regions GET + range validation
        assertThat(send(studentHttp, "GET", "/v2/admin/ai-regions", null).statusCode())
                .isEqualTo(403);
        assertThat(send(hrHttp, "GET", "/v2/admin/ai-regions", null).statusCode()).isEqualTo(403);
        assertThat(send(adminHttp, "GET", "/v2/admin/ai-regions?range=99d", null).statusCode())
                .isEqualTo(422);

        var regionsResp = send(adminHttp, "GET", "/v2/admin/ai-regions?range=7d", null);
        assertThat(regionsResp.statusCode())
                .as("GET /v2/admin/ai-regions?range=7d body=%s", regionsResp.body())
                .isEqualTo(200);
        JsonNode items = json.readTree(regionsResp.body()).path("data").path("items");
        assertThat(items.size()).isEqualTo(5);

        // 5) Configure HR_FIT_EVALUATION with custom OPENAI mock server + encrypted key
        String mockBase = "http://127.0.0.1:" + mockOpenAiServer.getAddress().getPort() + "/v1";
        var badUrlResp =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                        Map.of(
                                "provider",
                                "OPENAI",
                                "modelName",
                                "gpt-4o-mini",
                                "baseUrl",
                                "file:///etc/passwd",
                                "enabled",
                                true,
                                "timeoutMs",
                                15000));
        assertThat(badUrlResp.statusCode()).isEqualTo(422);

        var unknownFieldResp =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                        Map.of("provider", "OPENAI", "bogusField", true));
        assertThat(unknownFieldResp.statusCode()).isEqualTo(422);

        var putOpenAiResp =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                        Map.of(
                                "provider",
                                "OPENAI",
                                "modelName",
                                "gpt-4o-mini",
                                "baseUrl",
                                mockBase,
                                "apiKey",
                                "sk-wave5-secret",
                                "clearApiKey",
                                false,
                                "enabled",
                                true,
                                "timeoutMs",
                                15000));
        assertThat(putOpenAiResp.statusCode()).isEqualTo(200);
        assertThat(putOpenAiResp.body()).doesNotContain("sk-wave5-secret");
        assertThat(json.readTree(putOpenAiResp.body()).path("data").path("hasApiKey").asBoolean())
                .isTrue();

        String storedCipher =
                jdbc.queryForObject(
                        "SELECT api_key_ciphertext FROM public.ai_feature_region_config WHERE region_key = 'HR_FIT_EVALUATION'",
                        String.class);
        assertThat(storedCipher).isNotBlank().isNotEqualTo("sk-wave5-secret");

        // Blank apiKey on update MUST preserve stored encrypted key
        var preserveKeyResp =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                        Map.of(
                                "provider",
                                "OPENAI",
                                "modelName",
                                "gpt-4o-mini",
                                "baseUrl",
                                mockBase,
                                "apiKey",
                                "",
                                "clearApiKey",
                                false,
                                "enabled",
                                true,
                                "timeoutMs",
                                20000));
        assertThat(preserveKeyResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(preserveKeyResp.body()).path("data").path("hasApiKey").asBoolean())
                .isTrue();

        // Test all 5 regions' /logs endpoints execute cleanly against PG17
        for (String regionKey :
                List.of(
                        "JOBI_AGENT",
                        "ENTERPRISE_JD_GENERATOR",
                        "HR_FIT_EVALUATION",
                        "JOBI_VOICE",
                        "CAREER_GUIDANCE")) {
            assertThat(
                            send(
                                            adminHttp,
                                            "GET",
                                            "/v2/admin/ai-regions/" + regionKey + "/logs?limit=25",
                                            null)
                                    .statusCode())
                    .isEqualTo(200);
        }

        // Test connection against live local mock OpenAI endpoint
        var testOpenAiResp =
                send(
                        adminHttp,
                        "POST",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/test",
                        Map.of("samplePrompt", "Health check"));
        assertThat(testOpenAiResp.statusCode()).isEqualTo(200);
        JsonNode testData = json.readTree(testOpenAiResp.body()).path("data");
        assertThat(testData.path("ok").asBoolean()).isTrue();
        assertThat(testData.path("provider").asText()).isEqualTo("OPENAI");
        assertThat(OPENAI_AUTH_HEADERS).contains("Bearer sk-wave5-secret");

        // Trigger live runtime evaluation via custom OPENAI config -> logs SUCCEEDED in usage log!
        jdbc.update(
                "DELETE FROM public.application_ai_evaluation WHERE enrollment_id = ?",
                Long.parseLong(enrollmentId));
        var aiEvalResp =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprise/applications/" + enrollmentId + "/evaluation",
                        null);
        assertThat(aiEvalResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(aiEvalResp.body()).path("data").path("provenance").asText())
                .isEqualTo("AI");
        assertThat(json.readTree(aiEvalResp.body()).path("data").path("cvMatchPercent").asInt())
                .isEqualTo(96);

        var logsResp =
                send(
                        adminHttp,
                        "GET",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/logs?limit=25",
                        null);
        assertThat(logsResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(logsResp.body()).path("data").path("items").toString())
                .contains("SUCCEEDED");

        // Test clearing key -> missing key returns ok=false cleanly
        var clearedResp =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                        Map.of(
                                "provider",
                                "GEMINI",
                                "modelName",
                                "gemini-2.5-flash",
                                "baseUrl",
                                "",
                                "apiKey",
                                "",
                                "clearApiKey",
                                true,
                                "enabled",
                                true,
                                "timeoutMs",
                                25000));
        assertThat(clearedResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(clearedResp.body()).path("data").path("hasApiKey").asBoolean())
                .isFalse();

        var missingKeyTestResp =
                send(adminHttp, "POST", "/v2/admin/ai-regions/HR_FIT_EVALUATION/test", Map.of());
        assertThat(missingKeyTestResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(missingKeyTestResp.body()).path("data").path("ok").asBoolean())
                .isFalse();
        assertThat(json.readTree(missingKeyTestResp.body()).path("data").path("message").asText())
                .isEqualTo("API key is required for custom provider.");
    }

    private static byte[] buildPdfBytes(List<String> lines) throws Exception {
        try (var doc = new PDDocument();
                var out = new ByteArrayOutputStream()) {
            var page = new PDPage();
            doc.addPage(page);
            try (var cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 11);
                cs.newLineAtOffset(50, 720);
                for (String line : lines) {
                    cs.showText(line);
                    cs.newLineAtOffset(0, -18);
                }
                cs.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
