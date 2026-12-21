package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.IdentityService;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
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
class Wave6GuardrailsAndMeteringIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    private static HttpServer mockOpenAiServer;

    static {
        try {
            mockOpenAiServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            mockOpenAiServer.createContext(
                    "/v1/chat/completions",
                    exchange -> {
                        String reqBody =
                                new String(
                                        exchange.getRequestBody().readAllBytes(),
                                        StandardCharsets.UTF_8);
                        String contentJson;
                        if (reqBody.contains("rubricAssessment")
                                || reqBody.contains("cvMatchDetails")) {
                            contentJson =
                                    """
                                    {
                                      "cvMatchPercent": 89,
                                      "matchedOnCv": ["Python", "RAG", "FastAPI", "PostgreSQL"],
                                      "missingOnCvOrVerifyInWorkSample": ["Distributed tracing"],
                                      "cvMatchDetails": {
                                        "overallScore": 89,
                                        "requiredSkillsScore": 92,
                                        "secondaryToolsScore": 80,
                                        "roleAlignmentScore": 90,
                                        "evidenceDepthScore": 88,
                                        "matchedKeywords": ["Python", "RAG", "FastAPI", "PostgreSQL"],
                                        "partialKeywords": ["Evaluation"],
                                        "missingKeywords": ["Distributed tracing"],
                                        "jdHighlights": [{"text": "Build Python RAG & FastAPI services.", "matchedTerms": ["Python", "RAG", "FastAPI"]}],
                                        "cvHighlights": [{"text": "Engineered hybrid BM25 + pgvector RAG chatbot cutting errors by 35%.", "matchedTerms": ["RAG"]}],
                                        "methodologyNote": "4-factor hybrid ATS breakdown"
                                      },
                                      "workTakeaway": "Clear hybrid RAG design with quantitative evaluation metrics.",
                                      "workExecutiveSummary": "Weighted rubric scored 87/100 across Retrieval Architecture, Citation Grounding, and Offline Evaluation.",
                                      "objectiveWorkSummary": ["Designed hybrid retrieval and citation abstention safeguards."],
                                      "rubricAssessment": [
                                        {
                                          "criterionName": "Retrieval Architecture",
                                          "weightPercent": 40,
                                          "scoreOutOf10": 9,
                                          "rating": "STRONG",
                                          "suggestedScore": "Strong",
                                          "evidenceQuote": "Built a hybrid BM25 lexical and pgvector semantic chunking retriever.",
                                          "strengthNote": "Concrete hybrid retrieval pipeline detail.",
                                          "gapNote": "Probe index tuning at higher volume."
                                        },
                                        {
                                          "criterionName": "Citation Grounding",
                                          "weightPercent": 35,
                                          "scoreOutOf10": 9,
                                          "rating": "STRONG",
                                          "suggestedScore": "Strong",
                                          "evidenceQuote": "Enforced snippet citation rules and explicit abstention when evidence is missing.",
                                          "strengthNote": "Strong anti-hallucination guardrails.",
                                          "gapNote": "Confirm multilingual citation precision."
                                        },
                                        {
                                          "criterionName": "Offline Evaluation",
                                          "weightPercent": 25,
                                          "scoreOutOf10": 8,
                                          "rating": "STRONG",
                                          "suggestedScore": "Strong",
                                          "evidenceQuote": "Measured 92% faithfulness across 120 golden queries at 310ms p95.",
                                          "strengthNote": "Clear benchmark metrics.",
                                          "gapNote": "Verify dataset curation criteria."
                                        }
                                      ],
                                      "quizSummary": {
                                        "quickFacts": [{"label": "Availability", "value": "Immediately"}],
                                        "knowledgeTotal": 1,
                                        "knowledgePassed": 1,
                                        "knowledgeNotes": [{"question": "Why combine BM25 with pgvector?", "selectedAnswer": "Hybrid recall and exact acronym matching", "verdict": "CORRECT", "note": "Sound technical rationale"}],
                                        "summary": "Captured 1 HR quick fact and 1/1 aligned knowledge check."
                                      },
                                      "quizTakeaway": "Immediately available; aligned hybrid search rationale.",
                                      "fitSignal": "HIGH_FIT",
                                      "fitSummary": "Strong 4-factor ATS match, concrete deliverables, and aligned quiz reasoning.",
                                      "suggestedInterviewQuestions": ["Walk through chunk overlap trade-offs."]
                                    }
                                    """;
                        } else {
                            contentJson =
                                    """
                                    {
                                      "title": "Backend Engineer — Practical Work Experience",
                                      "summary": "Build reliable APIs and persistence flows.",
                                      "introduction": "Step into our engineering team for two focused exercises.",
                                      "learningObjectives": "Design clean REST APIs and transactional queries.",
                                      "skills": ["Java", "Spring Boot", "PostgreSQL", "Docker", "REST API"],
                                      "tasks": [
                                        {
                                          "position": 1,
                                          "title": "Design Idempotent Checkout Endpoint",
                                          "workplaceContext": "Prevent duplicate order charges during client retries.",
                                          "instructions": "Specify table constraints, HTTP status codes, and retry behavior.",
                                          "deliverableName": "Endpoint Spec",
                                          "deliverableFormat": "TEXT"
                                        }
                                      ],
                                      "criteria": [
                                        {"name": "API & Concurrency Design", "description": "Unique key handling and transaction boundaries.", "weightPercent": 60},
                                        {"name": "Failure Recovery", "description": "Timeout and replay safety trade-offs.", "weightPercent": 40}
                                      ],
                                      "jdMapping": [{"jdRequirement": "Java Spring Boot APIs", "taskOrDeliverable": "Endpoint Spec"}],
                                      "assumptions": ["Focused practical sample under 60 minutes."]
                                    }
                                    """;
                        }
                        String escaped =
                                contentJson
                                        .replace("\\", "\\\\")
                                        .replace("\"", "\\\"")
                                        .replace("\n", "\\n");
                        String reply =
                                "{\"choices\":[{\"message\":{\"content\":\""
                                        + escaped
                                        + "\"}}],\"usage\":{\"prompt_tokens\":180,\"completion_tokens\":95,\"total_tokens\":275}}";
                        byte[] bytes = reply.getBytes(StandardCharsets.UTF_8);
                        exchange.getResponseHeaders().add("Content-Type", "application/json");
                        exchange.sendResponseHeaders(200, bytes.length);
                        exchange.getResponseBody().write(bytes);
                        exchange.close();
                    });
            mockOpenAiServer.start();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @AfterAll
    static void stopMock() {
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

    private HttpResponse<String> uploadPdf(HttpClient http, String filename, byte[] bytes)
            throws Exception {
        String[] csrf = fetchCsrf(http);
        String boundary = "----Wave6Boundary" + UUID.randomUUID();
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
    void v53ToV54UpgradeAddsMeteringAndEvaluationDetailsColumnsIdempotently() throws Exception {
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v53_upgrade_check");
        String upgradeUrl =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v53_upgrade_check";
        Flyway.configure()
                .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                .target("53")
                .load()
                .migrate();

        Flyway flyway54 =
                Flyway.configure()
                        .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                        .target("54")
                        .load();
        assertThat(flyway54.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(flyway54.migrate().migrationsExecuted).isZero();
        flyway54.validate();

        var db =
                new JdbcTemplate(
                        new DriverManagerDataSource(
                                upgradeUrl, PG.getUsername(), PG.getPassword()));
        Integer colCount =
                db.queryForObject(
                        """
                        SELECT count(*) FROM information_schema.columns
                        WHERE table_schema = 'public'
                          AND ((table_name = 'ai_feature_usage_log'
                                AND column_name IN ('enterprise_id', 'prompt_tokens', 'completion_tokens', 'estimated_cost_usd', 'provenance'))
                            OR (table_name = 'application_ai_evaluation' AND column_name = 'evaluation_details_json'))
                        """,
                        Integer.class);
        assertThat(colCount).isEqualTo(6);
    }

    @Test
    void wave6EndToEndGuardrailsSubmissionSummaryRubricAtsAndEnterpriseMetering() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String studentAEmail = "student-a-w6-" + suffix + "@jobvibe.test";
        String studentBEmail = "student-b-w6-" + suffix + "@jobvibe.test";
        String adminEmail = "admin-w6-" + suffix + "@jobvibe.test";
        String hrEmail = "hr-w6-" + suffix + "@jobvibe.test";

        identity.register(
                new IdentityContracts.Registration(
                        studentAEmail, "JobVibeDemo!2026", "Nguyen Minh Khoi", "STUDENT", null));
        identity.register(
                new IdentityContracts.Registration(
                        studentBEmail, "JobVibeDemo!2026", "Tran Thi B", "STUDENT", null));
        var adminAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                adminEmail, "JobVibeDemo!2026", "Wave6 Admin", "STUDENT", null));
        jdbc.update(
                "UPDATE public.app_users SET role = 'ADMINISTRATOR' WHERE id = ?",
                Long.parseLong(adminAcc.id()));

        var hrAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                hrEmail,
                                "JobVibeDemo!2026",
                                "Wave6 HR",
                                "ENTERPRISE",
                                "Wave6 Tech " + suffix));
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

        HttpClient studentAHttp = client();
        HttpClient studentBHttp = client();
        HttpClient hrHttp = client();
        HttpClient adminHttp = client();

        assertThat(
                        send(
                                        studentAHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                studentAEmail, "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(
                                        studentBHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        new IdentityContracts.Login(
                                                studentBEmail, "JobVibeDemo!2026"))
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
                [
                  {"id":"q1","type":"SINGLE_CHOICE","question":"When are you available to start if selected?","options":["Immediately","Within 2 weeks"],"required":true},
                  {"id":"q2","type":"SINGLE_CHOICE","question":"Why combine BM25 lexical search with RAG pgvector retrieval?","options":["Exact identifier precision paired with semantic vector recall","To skip schema validation"],"correctOption":"Exact identifier precision paired with semantic vector recall","required":true}
                ]
                """;

        var openScenarioReq =
                buildScenarioPayload(
                        "wave6-open-" + suffix,
                        "AI Engineer Intern (" + suffix + ")",
                        "2027-06-30T16:59:59Z",
                        hrAcc.id(),
                        quizInstructions);
        var createOpenResp = send(hrHttp, "POST", "/v2/enterprise/scenarios", openScenarioReq);
        assertThat(createOpenResp.statusCode()).isEqualTo(200);
        JsonNode createdOpen = json.readTree(createOpenResp.body()).path("data");
        String openVersionId = createdOpen.path("id").asText();
        String openScenarioId = createdOpen.path("scenarioId").asText();
        var pubOpenResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/scenario-versions/" + openVersionId + "/publish",
                        Map.of(),
                        Map.of("If-Match", String.valueOf(createdOpen.path("revision").asLong())));
        assertThat(pubOpenResp.statusCode()).isEqualTo(200);
        long openScenarioRev =
                json.readTree(pubOpenResp.body()).path("data").path("scenarioRevision").asLong();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/enterprise/scenarios/"
                                                + openScenarioId
                                                + "/availability",
                                        Map.of("status", "AVAILABLE"),
                                        Map.of("If-Match", String.valueOf(openScenarioRev)))
                                .statusCode())
                .isEqualTo(200);

        // Publish a second job whose deadline is ALREADY EXPIRED
        var expiredScenarioReq =
                buildScenarioPayload(
                        "wave6-expired-" + suffix,
                        "Expired AI Intern (" + suffix + ")",
                        "2024-12-01T23:59:59Z",
                        hrAcc.id(),
                        quizInstructions);
        var createExpResp = send(hrHttp, "POST", "/v2/enterprise/scenarios", expiredScenarioReq);
        assertThat(createExpResp.statusCode()).isEqualTo(200);
        JsonNode createdExp = json.readTree(createExpResp.body()).path("data");
        String expVersionId = createdExp.path("id").asText();
        String expScenarioId = createdExp.path("scenarioId").asText();
        var pubExpResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/scenario-versions/" + expVersionId + "/publish",
                        Map.of(),
                        Map.of("If-Match", String.valueOf(createdExp.path("revision").asLong())));
        long expScenarioRev =
                json.readTree(pubExpResp.body()).path("data").path("scenarioRevision").asLong();
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/enterprise/scenarios/"
                                                + expScenarioId
                                                + "/availability",
                                        Map.of("status", "AVAILABLE"),
                                        Map.of("If-Match", String.valueOf(expScenarioRev)))
                                .statusCode())
                .isEqualTo(200);

        // Guardrail #3: Applying to an expired job MUST fail with 409 CONFLICT
        byte[] richCvPdf =
                buildPdfBytes(
                        List.of(
                                "Nguyen Minh Khoi - AI Engineer Intern (B.Sc. Computer Science, GPA 3.7/4.0)",
                                "Built and deployed hybrid BM25 + pgvector RAG chatbot using Python, FastAPI, Docker, LLM Prompting.",
                                "Measured 92% faithfulness on 120 offline evaluation benchmarks reducing hallucinations by 35%."));
        var upRespA = uploadPdf(studentAHttp, "khoi_ai_cv.pdf", richCvPdf);
        String fileIdA = json.readTree(upRespA.body()).path("data").path("id").asText();
        var cvRespA =
                send(
                        studentAHttp,
                        "POST",
                        "/v2/me/cvs",
                        Map.of(
                                "title",
                                "Khoi AI CV",
                                "fileId",
                                fileIdA,
                                "visible",
                                true,
                                "defaultCv",
                                true));
        String cvIdA = json.readTree(cvRespA.body()).path("data").path("id").asText();

        var expiredApplyResp =
                send(
                        studentAHttp,
                        "POST",
                        "/v2/scenario-versions/" + expVersionId + "/enrollments",
                        Map.of(
                                "cvId",
                                cvIdA,
                                "applicantName",
                                "Nguyen Minh Khoi",
                                "applicantEmail",
                                studentAEmail,
                                "recruitmentConsentAccepted",
                                true));
        assertThat(expiredApplyResp.statusCode()).isEqualTo(409);
        assertThat(json.readTree(expiredApplyResp.body()).path("message").asText())
                .containsIgnoringCase("deadline");

        // Student A & Student B complete Open Scenario
        String enrollmentIdA =
                completeFullApplication(
                        studentAHttp, openVersionId, cvIdA, "Nguyen Minh Khoi", studentAEmail);
        var upRespB =
                uploadPdf(
                        studentBHttp,
                        "tran_b_cv.pdf",
                        buildPdfBytes(List.of("Tran Thi B - Python Intern")));
        String cvIdB =
                json.readTree(
                                send(
                                                studentBHttp,
                                                "POST",
                                                "/v2/me/cvs",
                                                Map.of(
                                                        "title",
                                                        "B CV",
                                                        "fileId",
                                                        json.readTree(upRespB.body())
                                                                .path("data")
                                                                .path("id")
                                                                .asText(),
                                                        "visible",
                                                        true,
                                                        "defaultCv",
                                                        true))
                                        .body())
                        .path("data")
                        .path("id")
                        .asText();
        String enrollmentIdB =
                completeFullApplication(
                        studentBHttp, openVersionId, cvIdB, "Tran Thi B", studentBEmail);

        // Student Submission Summary + /v2/me/activity + Cross-Student Isolation
        var summaryResp =
                send(
                        studentAHttp,
                        "GET",
                        "/v2/enrollments/" + enrollmentIdA + "/submission-summary",
                        null);
        assertThat(summaryResp.statusCode()).isEqualTo(200);
        JsonNode summaryData = json.readTree(summaryResp.body()).path("data");
        assertThat(summaryData.path("jobSlug").asText()).isEqualTo("wave6-open-" + suffix);
        assertThat(summaryData.path("cvFileName").asText()).isEqualTo("khoi_ai_cv.pdf");
        assertThat(summaryData.path("tasks").size()).isEqualTo(3);
        assertThat(
                        summaryData
                                .path("tasks")
                                .get(0)
                                .path("deliverables")
                                .get(0)
                                .path("contentText")
                                .asText())
                .contains("pgvector");
        assertThat(summaryData.path("tasks").get(2).path("quizAnswers").size()).isEqualTo(2);

        assertThat(
                        send(
                                        studentBHttp,
                                        "GET",
                                        "/v2/enrollments/" + enrollmentIdA + "/submission-summary",
                                        null)
                                .statusCode())
                .isEqualTo(404);

        var activityResp = send(studentAHttp, "GET", "/v2/me/activity", null);
        assertThat(activityResp.statusCode()).isEqualTo(200);
        JsonNode activityData = json.readTree(activityResp.body()).path("data");
        assertThat(activityData.path("summary").path("completed").asLong())
                .isGreaterThanOrEqualTo(1L);
        assertThat(activityData.path("items").size()).isGreaterThanOrEqualTo(1);
        assertThat(activityData.path("items").get(0).path("enrollmentId").asText())
                .isEqualTo(enrollmentIdA);

        // Re-apply MUST also fail with 409 on an already-completed expired job, while reading
        // existing submission-summary / results stays 200!
        Long studentAId =
                jdbc.queryForObject(
                        "SELECT id FROM public.app_users WHERE email = ?",
                        Long.class,
                        studentAEmail);
        Long expExistingEnrollmentId =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.simulation_enrollment(
                            student_id, scenario_version_id, status, cv_file_id, attempt_number,
                            started_at, completed_at
                        ) VALUES (?, ?, 'COMPLETED', ?, 1, CURRENT_TIMESTAMP - INTERVAL '10 days', CURRENT_TIMESTAMP - INTERVAL '9 days')
                        RETURNING id
                        """,
                        Long.class,
                        studentAId,
                        Long.parseLong(expVersionId),
                        Long.parseLong(fileIdA));
        var expiredReapply =
                send(
                        studentAHttp,
                        "POST",
                        "/v2/scenario-versions/" + expVersionId + "/enrollments",
                        Map.of(
                                "cvId",
                                cvIdA,
                                "resubmit",
                                true,
                                "recruitmentConsentAccepted",
                                true));
        assertThat(expiredReapply.statusCode()).isEqualTo(409);
        assertThat(json.readTree(expiredReapply.body()).path("message").asText())
                .containsIgnoringCase("deadline");
        assertThat(
                        send(
                                        studentAHttp,
                                        "GET",
                                        "/v2/enrollments/"
                                                + expExistingEnrollmentId
                                                + "/submission-summary",
                                        null)
                                .statusCode())
                .isEqualTo(200);

        // Legacy Cache Self-Healing + 3-Pillar Weighted ATS / Sentence Rubric / Quiz Split
        jdbc.update(
                """
                INSERT INTO public.application_ai_evaluation(
                    enrollment_id, cv_match_percent, hr_decision, feedback_draft, feedback_sent_at, provenance
                ) VALUES (?, 50, 'SHORTLISTED', 'Legacy preserved HR feedback', CURRENT_TIMESTAMP, 'FALLBACK')
                """,
                Long.parseLong(enrollmentIdA));

        var healedResp =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprise/applications/" + enrollmentIdA + "/evaluation",
                        null);
        assertThat(healedResp.statusCode()).isEqualTo(200);
        JsonNode evalA = json.readTree(healedResp.body()).path("data");
        assertThat(evalA.path("hrDecision").asText()).isEqualTo("SHORTLISTED");
        assertThat(evalA.path("feedbackDraft").asText()).isEqualTo("Legacy preserved HR feedback");
        assertThat(evalA.path("cvMatchDetails").path("overallScore").asInt()).isGreaterThan(60);
        assertThat(evalA.path("cvMatchDetails").path("jdHighlights").size()).isGreaterThan(0);
        assertThat(evalA.path("cvMatchDetails").path("cvHighlights").size()).isGreaterThan(0);
        assertThat(evalA.path("rubricWeightedScore").asInt()).isBetween(40, 100);
        assertThat(evalA.path("workExecutiveSummary").asText()).contains("/100");
        assertThat(evalA.path("rubricAssessment").size()).isEqualTo(3);
        assertThat(
                        List.of(
                                evalA.path("rubricAssessment")
                                        .get(0)
                                        .path("evidenceQuote")
                                        .asText(),
                                evalA.path("rubricAssessment")
                                        .get(1)
                                        .path("evidenceQuote")
                                        .asText(),
                                evalA.path("rubricAssessment")
                                        .get(2)
                                        .path("evidenceQuote")
                                        .asText()))
                .doesNotHaveDuplicates();
        assertThat(evalA.path("quizSummary").path("quickFacts").size()).isEqualTo(1);
        assertThat(evalA.path("quizSummary").path("knowledgeTotal").asInt()).isEqualTo(1);
        assertThat(evalA.path("quizSummary").path("knowledgePassed").asInt()).isEqualTo(1);

        // Guardrail #1: Bulk Safe-Skip skips Candidate A (SHORTLISTED), decides Candidate B
        // (NOT_SUITABLE)
        var bulkSafeResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/applications/bulk-decision",
                        Map.of(
                                "enrollmentIds",
                                List.of(enrollmentIdA, enrollmentIdB),
                                "decision",
                                "NOT_SUITABLE",
                                "feedbackText",
                                "Bulk safe check",
                                "sendEmail",
                                false));
        assertThat(bulkSafeResp.statusCode()).isEqualTo(200);
        JsonNode bulkSafe = json.readTree(bulkSafeResp.body()).path("data");
        assertThat(bulkSafe.path("total").asInt()).isEqualTo(2);
        assertThat(bulkSafe.path("succeededCount").asInt()).isEqualTo(1);
        assertThat(bulkSafe.path("skippedCount").asInt()).isEqualTo(1);
        assertThat(bulkSafe.path("results").get(0).path("status").asText())
                .isEqualTo("SKIPPED_ALREADY_DECIDED");
        assertThat(bulkSafe.path("results").get(0).path("emailStatus").asText())
                .isEqualTo("SKIPPED");
        assertThat(
                        jdbc.queryForObject(
                                "SELECT hr_decision FROM public.application_ai_evaluation WHERE enrollment_id = ?",
                                String.class,
                                Long.parseLong(enrollmentIdA)))
                .isEqualTo("SHORTLISTED");

        // Explicit skipAlreadyDecided=false overrides Candidate A
        var bulkOverrideResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/applications/bulk-decision",
                        Map.of(
                                "enrollmentIds",
                                List.of(enrollmentIdA),
                                "decision",
                                "NOT_SUITABLE",
                                "feedbackText",
                                "Explicit override feedback",
                                "sendEmail",
                                false,
                                "skipAlreadyDecided",
                                false));
        assertThat(bulkOverrideResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(bulkOverrideResp.body()).path("data").path("skippedCount").asInt())
                .isEqualTo(0);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT hr_decision FROM public.application_ai_evaluation WHERE enrollment_id = ?",
                                String.class,
                                Long.parseLong(enrollmentIdA)))
                .isEqualTo("NOT_SUITABLE");

        // Guardrail #2: AnalyticsParticipant carries decisionAt
        var analyticsResp =
                send(
                        hrHttp,
                        "GET",
                        "/v2/enterprises/"
                                + entId
                                + "/analytics/participants?scenarioId="
                                + openScenarioId,
                        null);
        assertThat(analyticsResp.statusCode()).isEqualTo(200);
        JsonNode participants = json.readTree(analyticsResp.body()).path("data").path("items");
        assertThat(participants.size()).isEqualTo(2);
        assertThat(participants.get(0).path("decisionAt").asText()).isNotBlank();

        // Enterprise AI Metering with mock OPENAI server + Admin /v2/admin/ai-regions?range=7d
        String mockBase = "http://127.0.0.1:" + mockOpenAiServer.getAddress().getPort() + "/v1";
        for (String regionKey : List.of("ENTERPRISE_JD_GENERATOR", "HR_FIT_EVALUATION")) {
            assertThat(
                            send(
                                            adminHttp,
                                            "PUT",
                                            "/v2/admin/ai-regions/" + regionKey + "/config",
                                            Map.of(
                                                    "provider",
                                                    "OPENAI",
                                                    "modelName",
                                                    "gpt-4o-mini",
                                                    "baseUrl",
                                                    mockBase,
                                                    "apiKey",
                                                    "sk-wave6-secret",
                                                    "enabled",
                                                    true,
                                                    "timeoutMs",
                                                    15000))
                                    .statusCode())
                    .isEqualTo(200);
        }

        var draftResp =
                send(
                        hrHttp,
                        "POST",
                        "/v2/enterprise/experiences/generate-draft",
                        Map.of(
                                "jobDescription",
                                "Need Java Spring Boot Backend Engineer with PostgreSQL and Docker experience.",
                                "targetRole",
                                "Backend Engineer",
                                "taskCount",
                                1));
        assertThat(draftResp.statusCode()).isEqualTo(200);

        jdbc.update(
                "DELETE FROM public.application_ai_evaluation WHERE enrollment_id = ?",
                Long.parseLong(enrollmentIdB));
        assertThat(
                        send(
                                        hrHttp,
                                        "GET",
                                        "/v2/enterprise/applications/"
                                                + enrollmentIdB
                                                + "/evaluation",
                                        null)
                                .statusCode())
                .isEqualTo(200);

        var regionsResp = send(adminHttp, "GET", "/v2/admin/ai-regions?range=7d", null);
        assertThat(regionsResp.statusCode()).isEqualTo(200);
        JsonNode enterpriseUsage =
                json.readTree(regionsResp.body()).path("data").path("enterpriseUsage");
        assertThat(enterpriseUsage.size()).isGreaterThanOrEqualTo(2);
        List<String> aiMeteredRegions = new java.util.ArrayList<>();
        for (JsonNode row : enterpriseUsage) {
            if (Long.toString(entId).equals(row.path("enterpriseId").asText())) {
                assertThat(row.path("enterpriseName").asText()).contains("Wave6 Tech");
                if (row.path("aiRequests").asLong() > 0) {
                    assertThat(row.path("totalTokens").asLong()).isGreaterThanOrEqualTo(275L);
                    assertThat(new BigDecimal(row.path("estimatedCostUsd").asText()))
                            .isGreaterThan(BigDecimal.ZERO);
                    aiMeteredRegions.add(row.path("regionKey").asText());
                }
            }
        }
        assertThat(aiMeteredRegions).contains("ENTERPRISE_JD_GENERATOR", "HR_FIT_EVALUATION");

        // Guardrail #4: Delete blocked with 409 when applicants exist; Archive excludes catalog but
        // preserves student history!
        assertThat(
                        send(hrHttp, "DELETE", "/v2/enterprise/scenarios/" + openScenarioId, null)
                                .statusCode())
                .isEqualTo(409);

        long latestRev =
                jdbc.queryForObject(
                        "SELECT row_version FROM public.scenario WHERE id = ?",
                        Long.class,
                        Long.parseLong(openScenarioId));
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/enterprise/scenarios/"
                                                + openScenarioId
                                                + "/availability",
                                        Map.of("status", "ARCHIVED"),
                                        Map.of("If-Match", String.valueOf(latestRev)))
                                .statusCode())
                .isEqualTo(200);

        var publicCatalog = send(studentAHttp, "GET", "/v2/scenarios?limit=100", null);
        assertThat(publicCatalog.statusCode()).isEqualTo(200);
        assertThat(publicCatalog.body()).doesNotContain("wave6-open-" + suffix);

        var myApps = send(studentAHttp, "GET", "/v2/me/applications", null);
        assertThat(myApps.statusCode()).isEqualTo(200);
        JsonNode appItems = json.readTree(myApps.body()).path("data").path("items");
        assertThat(appItems)
                .anySatisfy(
                        item -> {
                            assertThat(item.path("slug").asText())
                                    .isEqualTo("wave6-open-" + suffix);
                            assertThat(item.path("jobAvailability").asText()).isEqualTo("ARCHIVED");
                        });

        assertThat(
                        send(
                                        studentAHttp,
                                        "GET",
                                        "/v2/enrollments/" + enrollmentIdA + "/submission-summary",
                                        null)
                                .statusCode())
                .isEqualTo(200);
    }

    private String completeFullApplication(
            HttpClient studentHttp, String versionId, String cvId, String fullName, String email)
            throws Exception {
        var applyResp =
                send(
                        studentHttp,
                        "POST",
                        "/v2/scenario-versions/" + versionId + "/enrollments",
                        Map.of(
                                "cvId",
                                cvId,
                                "applicantName",
                                fullName,
                                "applicantEmail",
                                email,
                                "recruitmentConsentAccepted",
                                true));
        assertThat(applyResp.statusCode()).isEqualTo(200);
        JsonNode enrolled = json.readTree(applyResp.body()).path("data");
        String enrollmentId = enrolled.path("id").asText();
        JsonNode tasks = enrolled.path("tasks");
        assertThat(tasks.size()).isEqualTo(3);

        List<String> taskAnswers =
                List.of(
                        "Built a hybrid BM25 lexical and pgvector semantic chunking retriever pipeline in FastAPI.",
                        "Enforced source snippet citation rules and explicit abstention when supporting evidence lacks. Measured 92% faithfulness on 120 golden benchmark evaluation queries at 310ms p95 latency.");
        for (int i = 0; i < 2; i++) {
            JsonNode task = tasks.get(i);
            String tid = task.path("id").asText();
            String did = task.path("definitions").get(0).path("id").asText();
            assertThat(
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
                                                                    taskAnswers.get(i)))),
                                            Map.of("If-Match", "0"))
                                    .statusCode())
                    .isEqualTo(200);
        }
        JsonNode quizTask = tasks.get(2);
        String qDid = quizTask.path("definitions").get(0).path("id").asText();
        assertThat(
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
                                                                qDid,
                                                                "contentJson",
                                                                Map.of(
                                                                        "q1",
                                                                        "Immediately",
                                                                        "q2",
                                                                        "Exact identifier precision paired with semantic vector recall")))),
                                        Map.of("If-Match", "0"))
                                .statusCode())
                .isEqualTo(200);
        return enrollmentId;
    }

    private Map<String, Object> buildScenarioPayload(
            String slug,
            String title,
            String applicationDeadlineIso,
            String reviewerUserId,
            String quizInstructions) {
        return Map.of(
                "slug",
                slug,
                "draft",
                Map.of(
                        "metadata",
                        Map.ofEntries(
                                Map.entry("title", title),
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
                                                "reviewedByUserId", reviewerUserId,
                                                "reviewedAt", "2026-12-01T00:00:00Z",
                                                "notes", "Wave 6 integration test")),
                                Map.entry("researchAllowed", true),
                                Map.entry("experienceLevel", "Intern"),
                                Map.entry("workMode", "HYBRID"),
                                Map.entry("location", "Ho Chi Minh City"),
                                Map.entry("applicationDeadline", applicationDeadlineIso),
                                Map.entry("salaryNegotiable", true),
                                Map.entry(
                                        "jobDescription",
                                        "Build Python and FastAPI RAG services with Docker, PostgreSQL pgvector, LLM Prompting, and offline faithfulness evaluation."),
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
                                        Map.entry("title", "Retrieval Pipeline Architecture"),
                                        Map.entry("workplaceContext", "Chunking fix needed."),
                                        Map.entry(
                                                "instructions",
                                                "Propose hybrid retrieval architecture."),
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
                                                                "Retrieval Spec",
                                                                "format",
                                                                "TEXT",
                                                                "required",
                                                                true,
                                                                "validationConfig",
                                                                Map.of(
                                                                        "schemaVersion", 1,
                                                                        "minLength", 1,
                                                                        "maxLength", 2000)))),
                                        Map.entry("resources", List.of()),
                                        Map.entry("skillIds", List.of())),
                                Map.ofEntries(
                                        Map.entry("position", 2),
                                        Map.entry("title", "Grounding & Evaluation Design"),
                                        Map.entry(
                                                "workplaceContext", "Verify citations & metrics."),
                                        Map.entry(
                                                "instructions",
                                                "Explain citation abstention & benchmark metrics."),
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
                                                                        "maxLength", 2000)))),
                                        Map.entry("resources", List.of()),
                                        Map.entry("skillIds", List.of())),
                                Map.ofEntries(
                                        Map.entry("position", 3),
                                        Map.entry("title", "Quick Screening Quiz"),
                                        Map.entry("workplaceContext", "2 quick questions."),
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
                                                                "Quiz Answers",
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
                                                                                        Map.of(
                                                                                                "type",
                                                                                                "string"),
                                                                                        "q2",
                                                                                        Map.of(
                                                                                                "type",
                                                                                                "string")),
                                                                                "required",
                                                                                List.of("q1", "q2"),
                                                                                "additionalProperties",
                                                                                false))))),
                                        Map.entry("resources", List.of()),
                                        Map.entry("skillIds", List.of()))),
                        "experienceRubric",
                        Map.of(
                                "criteria",
                                List.of(
                                        Map.of(
                                                "name",
                                                "Retrieval Architecture",
                                                "description",
                                                "Hybrid BM25 lexical and pgvector chunking retriever pipeline.",
                                                "weightPercent",
                                                40),
                                        Map.of(
                                                "name",
                                                "Citation Grounding",
                                                "description",
                                                "Source snippet citation rules and abstention when evidence lacks.",
                                                "weightPercent",
                                                35),
                                        Map.of(
                                                "name",
                                                "Offline Evaluation",
                                                "description",
                                                "Benchmark dataset latency and faithfulness measurement.",
                                                "weightPercent",
                                                25)),
                                "jdMapping",
                                List.of(
                                        Map.of(
                                                "jdRequirement",
                                                "RAG Pipeline",
                                                "taskOrDeliverable",
                                                "Retrieval Spec")),
                                "assumptions",
                                List.of("Candidate has access to synthetic specs."),
                                "source",
                                "MANUAL")));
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
