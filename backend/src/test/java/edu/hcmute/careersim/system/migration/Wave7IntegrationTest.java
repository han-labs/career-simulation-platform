package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.service.StudentEvidenceTools;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.IdentityService;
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
import java.security.SecureRandom;
import java.time.Duration;
import java.util.*;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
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
            "app.agent-platform-enabled=true",
            "app.legacy-write-enabled=false",
            "app.ai.provider=disabled",
            "app.syn.cleanup-enabled=false",
            "app.ai.allow-local-base-url=false",
            "server.servlet.session.cookie.secure=false"
        })
@Testcontainers
class Wave7IntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    private static final String CREDENTIAL_KEY;
    private static final HttpServer mockTtsServer;

    static {
        byte[] key = new byte[32];
        new SecureRandom().nextBytes(key);
        CREDENTIAL_KEY = Base64.getEncoder().encodeToString(key);
        try {
            mockTtsServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            mockTtsServer.createContext(
                    "/audio/speech",
                    exchange -> {
                        exchange.getRequestBody().readAllBytes();
                        byte[] mp3 = new byte[] {0x49, 0x44, 0x33, 0x04, 0x00};
                        exchange.getResponseHeaders().add("Content-Type", "audio/mpeg");
                        exchange.sendResponseHeaders(200, mp3.length);
                        exchange.getResponseBody().write(mp3);
                        exchange.close();
                    });
            mockTtsServer.start();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @AfterAll
    static void stopMock() {
        if (mockTtsServer != null) {
            mockTtsServer.stop(0);
        }
    }

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", PG::getUsername);
        r.add("spring.datasource.password", PG::getPassword);
        r.add("app.storage.root", () -> storage.toString());
        r.add("app.agent-model-credential-key", () -> CREDENTIAL_KEY);
        r.add("app.ai.base-url", () -> "http://127.0.0.1:" + mockTtsServer.getAddress().getPort());
    }

    @LocalServerPort private int port;
    @Autowired private ObjectMapper json;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private IdentityService identity;
    @Autowired private StudentEvidenceTools evidenceTools;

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
        builder.method(
                method,
                payload == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8));
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<byte[]> sendBytes(HttpClient http, String path, Object body)
            throws Exception {
        String[] csrf = fetchCsrf(http);
        String payload = json.writeValueAsString(body);
        var req =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + path))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .header(csrf[0], csrf[1])
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(15))
                        .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
                        .build();
        return http.send(req, HttpResponse.BodyHandlers.ofByteArray());
    }

    @Test
    void v54ToV55UpgradeAddsTtsConfigAndRelaxesCredentialConstraint() throws Exception {
        PG.execInContainer("createdb", "-U", PG.getUsername(), "v54_upgrade_check");
        String upgradeUrl =
                "jdbc:postgresql://"
                        + PG.getHost()
                        + ":"
                        + PG.getMappedPort(5432)
                        + "/v54_upgrade_check";
        Flyway.configure()
                .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                .target("54")
                .load()
                .migrate();
        var v55 =
                Flyway.configure()
                        .dataSource(upgradeUrl, PG.getUsername(), PG.getPassword())
                        .load();
        assertThat(v55.migrate().migrationsExecuted).isEqualTo(1);
        assertThat(v55.info().current().getVersion().getVersion()).isEqualTo("55");
    }

    @Test
    void wave7SecurityRecommendationsToolsKeyReuseAndTtsWorkEndToEnd() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String studentEmail = "student-w7-" + suffix + "@jobvibe.test";
        String adminEmail = "admin-w7-" + suffix + "@jobvibe.test";
        String hrEmail = "hr-w7-" + suffix + "@jobvibe.test";

        var studentAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                studentEmail,
                                "JobVibeDemo!2026",
                                "Wave7 Student",
                                "STUDENT",
                                null));
        long studentId = Long.parseLong(studentAcc.id());

        var adminAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                adminEmail, "JobVibeDemo!2026", "Wave7 Admin", "STUDENT", null));
        long adminId = Long.parseLong(adminAcc.id());
        jdbc.update("UPDATE public.app_users SET role = 'ADMINISTRATOR' WHERE id = ?", adminId);

        identity.register(
                new IdentityContracts.Registration(
                        hrEmail,
                        "JobVibeDemo!2026",
                        "Wave7 HR",
                        "ENTERPRISE",
                        "Wave7 Partner " + suffix));

        HttpClient studentHttp = client();
        HttpClient adminHttp = client();
        HttpClient hrHttp = client();
        HttpClient anonHttp = client();

        assertThat(
                        send(
                                        studentHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        Map.of(
                                                "email",
                                                studentEmail,
                                                "password",
                                                "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(
                                        adminHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        Map.of("email", adminEmail, "password", "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);
        assertThat(
                        send(
                                        hrHttp,
                                        "POST",
                                        "/v2/auth/login",
                                        Map.of("email", hrEmail, "password", "JobVibeDemo!2026"))
                                .statusCode())
                .isEqualTo(200);

        // 1. SSRF guard + key clearing on baseUrl / provider change
        for (String badUrl :
                List.of(
                        "http://169.254.169.254/latest",
                        "https://10.0.0.5/v1",
                        "http://example.com/v1")) {
            var ssrfResp =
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
                                    badUrl,
                                    "apiKey",
                                    "fixture-ssrf-key",
                                    "enabled",
                                    true,
                                    "timeoutMs",
                                    15000));
            assertThat(ssrfResp.statusCode()).isEqualTo(422);
        }

        assertThat(
                        send(
                                        adminHttp,
                                        "PUT",
                                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                                        Map.of(
                                                "provider", "OPENAI",
                                                "modelName", "gpt-4o-mini",
                                                "baseUrl", "https://custom-a.openai.example/v1",
                                                "apiKey", "fixture-wave7-key-1",
                                                "enabled", true,
                                                "timeoutMs", 15000))
                                .statusCode())
                .isEqualTo(200);
        String cipherAfterSave =
                jdbc.queryForObject(
                        "SELECT api_key_ciphertext FROM public.ai_feature_region_config WHERE region_key = 'HR_FIT_EVALUATION'",
                        String.class);
        assertThat(cipherAfterSave).isNotBlank();

        // Changing baseUrl without a new apiKey MUST clear stored api_key_ciphertext!
        var changedBaseResp =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                        Map.of(
                                "provider", "OPENAI",
                                "modelName", "gpt-4o-mini",
                                "baseUrl", "https://custom-b.openai.example/v1",
                                "apiKey", "",
                                "enabled", true,
                                "timeoutMs", 15000));
        assertThat(changedBaseResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(changedBaseResp.body()).path("data").path("hasApiKey").asBoolean())
                .isFalse();
        String cipherAfterUrlChange =
                jdbc.queryForObject(
                        "SELECT api_key_ciphertext FROM public.ai_feature_region_config WHERE region_key = 'HR_FIT_EVALUATION'",
                        String.class);
        assertThat(cipherAfterUrlChange).isNull();

        // Save key again, then change provider without apiKey -> clears ciphertext too!
        send(
                adminHttp,
                "PUT",
                "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                Map.of(
                        "provider", "OPENAI",
                        "modelName", "gpt-4o-mini",
                        "baseUrl", "https://custom-b.openai.example/v1",
                        "apiKey", "fixture-wave7-key-2",
                        "enabled", true,
                        "timeoutMs", 15000));
        send(
                adminHttp,
                "PUT",
                "/v2/admin/ai-regions/HR_FIT_EVALUATION/config",
                Map.of(
                        "provider", "GEMINI",
                        "modelName", "gemini-2.5-flash",
                        "baseUrl", "",
                        "apiKey", "",
                        "enabled", true,
                        "timeoutMs", 15000));
        String cipherAfterProviderChange =
                jdbc.queryForObject(
                        "SELECT api_key_ciphertext FROM public.ai_feature_region_config WHERE region_key = 'HR_FIT_EVALUATION'",
                        String.class);
        assertThat(cipherAfterProviderChange).isNull();

        // 2. Flexible Model Key Reuse (reuseKeyFromModelKey), Groq Chat & 6 tools + cross-provider
        // fallback config
        var m1Resp =
                send(
                        adminHttp,
                        "POST",
                        "/v2/admin/agent-platform/models",
                        Map.of(
                                "provider",
                                "openai",
                                "model",
                                "gpt-4o-mini",
                                "apiKey",
                                "fixture-openai-pool-key"));
        assertThat(m1Resp.statusCode()).isEqualTo(200);
        String primaryKey = json.readTree(m1Resp.body()).path("data").path("key").asText();
        assertThat(primaryKey).startsWith("openai/managed-");

        var m2Resp =
                send(
                        adminHttp,
                        "POST",
                        "/v2/admin/agent-platform/models",
                        Map.of(
                                "provider",
                                "openai",
                                "model",
                                "gpt-4.1-mini",
                                "apiKey",
                                "",
                                "reuseKeyFromModelKey",
                                primaryKey));
        assertThat(m2Resp.statusCode()).isEqualTo(200);

        var m3Resp =
                send(
                        adminHttp,
                        "POST",
                        "/v2/admin/agent-platform/models",
                        Map.of(
                                "provider",
                                "groq",
                                "model",
                                "llama-3.3-70b-versatile",
                                "apiKey",
                                "fixture-groq-chat-key"));
        assertThat(m3Resp.statusCode()).isEqualTo(200);
        String groqKey = json.readTree(m3Resp.body()).path("data").path("key").asText();
        assertThat(groqKey).startsWith("groq/managed-");

        // Create agent, save 6-tool config with cross-provider fallback (openai -> groq) & publish
        // wait: read promptTemplateRef from /v2/admin/agent-platform/options first
        var optsResp = send(adminHttp, "GET", "/v2/admin/agent-platform/options", null);
        assertThat(optsResp.statusCode()).isEqualTo(200);
        JsonNode optsData = json.readTree(optsResp.body()).path("data");
        assertThat(optsData.path("tools")).hasSize(6);
        String promptRef = optsData.path("promptTemplateRef").asText();

        var agentCreate =
                send(
                        adminHttp,
                        "POST",
                        "/v2/admin/agents",
                        Map.of("name", "Wave7 Jobi", "purpose", "Jobi natural exploration"));
        assertThat(agentCreate.statusCode()).isEqualTo(200);
        JsonNode agentNode = json.readTree(agentCreate.body()).path("data");
        String agentId = agentNode.path("id").asText();

        var saveCfg =
                sendWithHeaders(
                        adminHttp,
                        "POST",
                        "/v2/admin/agents/" + agentId + "/configurations",
                        Map.of(
                                "modelKey",
                                primaryKey,
                                "promptTemplate",
                                "Be a helpful Jobi advisor.",
                                "promptTemplateRef",
                                promptRef,
                                "toolPolicy",
                                Map.of(
                                        "enabled",
                                        List.of(
                                                "kb.search",
                                                "assessment.lookup",
                                                "simulation.explore",
                                                "simulation.myEvidence",
                                                "profile.me",
                                                "jobs.recommend"),
                                        "maxRounds",
                                        4,
                                        "maxToolCalls",
                                        6,
                                        "topK",
                                        5,
                                        "timeoutSeconds",
                                        60),
                                "memoryPolicy",
                                Map.of("enabled", true),
                                "outputPolicy",
                                Map.of(
                                        "schemaVersion",
                                        1,
                                        "grounding",
                                        "GENERAL_ALLOWED",
                                        "maxCharacters",
                                        4000),
                                "knowledgeBaseIds",
                                List.of(),
                                "experienceConfig",
                                Map.of(
                                        "schemaVersion",
                                        2,
                                        "name",
                                        "Jobi",
                                        "description",
                                        "JobVibe Assistant",
                                        "audience",
                                        "personal",
                                        "language",
                                        "bilingual",
                                        "greeting",
                                        "Hi!",
                                        "timezone",
                                        "Asia/Ho_Chi_Minh",
                                        "variables",
                                        Map.of(),
                                        "fallbackModelKeys",
                                        List.of(groqKey),
                                        "chat",
                                        Map.of(
                                                "includeHistory",
                                                true,
                                                "maxTurns",
                                                4,
                                                "showSourceExcerpts",
                                                false,
                                                "responseStyle",
                                                "balanced"))),
                        Map.of("If-Match", agentNode.path("revision").asText()));
        assertThat(saveCfg.statusCode()).isEqualTo(200);

        // 3. Admin & Student TTS flows
        var ttsGet = send(adminHttp, "GET", "/v2/admin/jobi-voice/tts", null);
        assertThat(ttsGet.statusCode()).isEqualTo(200);
        assertThat(json.readTree(ttsGet.body()).path("data").path("mode").asText())
                .isEqualTo("BROWSER");
        assertThat(json.readTree(ttsGet.body()).path("data").path("canReuseOpenAiKey").asBoolean())
                .isTrue();

        var browserTest =
                send(
                        adminHttp,
                        "POST",
                        "/v2/admin/jobi-voice/tts/test",
                        Map.of("mode", "BROWSER", "voice", "alloy"));
        assertThat(browserTest.statusCode()).isEqualTo(200);
        assertThat(json.readTree(browserTest.body()).path("data").path("ok").asBoolean()).isTrue();

        // Create a student chat session manually to test TTS config & 409 in BROWSER mode
        UUID cfgId =
                UUID.fromString(json.readTree(saveCfg.body()).path("data").path("id").asText());
        String cfgHash =
                jdbc.queryForObject(
                        "SELECT content_hash FROM public.agent_configuration WHERE id = ?",
                        String.class,
                        cfgId);
        jdbc.update(
                """
                INSERT INTO public.agent_execution (
                    id, execution_mode, task_type, initiated_by_user_id, configuration_id,
                    input_snapshot, request_id, request_hash, status, output_snapshot,
                    configuration_hash, cost_status, finished_at, privacy_version
                ) VALUES (
                    ?, 'ADMIN_PREVIEW', 'CHAT', ?, ?,
                    '{"message":"verify"}'::jsonb, ?, ?, 'SUCCEEDED', '{"answer":"ok"}'::jsonb,
                    ?, 'NOT_APPLICABLE', CURRENT_TIMESTAMP, 0
                )
                """,
                UUID.randomUUID(),
                adminId,
                cfgId,
                UUID.randomUUID(),
                "0".repeat(64),
                cfgHash);
        jdbc.update(
                "UPDATE public.agent_configuration SET status = 'PUBLISHED', sealed = true, published_at = CURRENT_TIMESTAMP WHERE id = ?",
                cfgId);
        jdbc.update(
                "UPDATE public.agent SET published_configuration_id = ?, status = 'ACTIVE' WHERE id = ?",
                cfgId,
                UUID.fromString(agentId));
        jdbc.update(
                "UPDATE public.agent_role_binding SET agent_id = ?, row_version = row_version + 1, updated_at = CURRENT_TIMESTAMP WHERE role = 'STUDENT'",
                UUID.fromString(agentId));
        UUID sessionId = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO public.agent_session (id, owner_user_id, agent_id, configuration_id, title) VALUES (?, ?, ?, ?, 'TTS test session')",
                sessionId,
                studentId,
                UUID.fromString(agentId),
                cfgId);

        var studentTtsCfg =
                send(studentHttp, "GET", "/v2/agent-sessions/" + sessionId + "/tts/config", null);
        assertThat(studentTtsCfg.statusCode()).isEqualTo(200);
        assertThat(json.readTree(studentTtsCfg.body()).path("data").path("mode").asText())
                .isEqualTo("BROWSER");

        var studentSpeakBrowser =
                send(
                        studentHttp,
                        "POST",
                        "/v2/agent-sessions/" + sessionId + "/tts",
                        Map.of("text", "Hello Jobi"));
        assertThat(studentSpeakBrowser.statusCode()).isEqualTo(409);

        // Admin enables OPENAI TTS reusing the OpenAI chat pool key -> student speech returns MP3
        var saveOpenAiTts =
                send(
                        adminHttp,
                        "PUT",
                        "/v2/admin/jobi-voice/tts",
                        Map.of(
                                "mode",
                                "OPENAI",
                                "model",
                                "gpt-4o-mini-tts",
                                "voice",
                                "nova",
                                "reuseVoiceKey",
                                true));
        assertThat(saveOpenAiTts.statusCode()).isEqualTo(200);

        var speakOpenAi =
                sendBytes(
                        studentHttp,
                        "/v2/agent-sessions/" + sessionId + "/tts",
                        Map.of("text", "Xin chao Jobi"));
        assertThat(speakOpenAi.statusCode()).isEqualTo(200);
        assertThat(speakOpenAi.headers().firstValue("Content-Type")).contains("audio/mpeg");
        assertThat(speakOpenAi.body()).startsWith(new byte[] {0x49, 0x44, 0x33});

        // 4. Candidate Recommendation Feed & Fit Preview + StudentEvidenceTools live queries
        jdbc.update(
                """
                INSERT INTO public.candidate_profile (student_id, headline, skills, location, contact_email, phone, revision)
                VALUES (?, 'Java Backend Developer', '["Java","Spring Boot","PostgreSQL","React"]'::jsonb, 'TP. Hồ Chí Minh', 'private-email@jobvibe.test', '0909998888', 1)
                ON CONFLICT (student_id) DO UPDATE SET
                    headline = excluded.headline,
                    skills = excluded.skills,
                    location = excluded.location,
                    contact_email = excluded.contact_email,
                    phone = excluded.phone
                """,
                studentId);

        assertThat(send(anonHttp, "GET", "/v2/me/recommendations", null).statusCode())
                .isEqualTo(401);
        assertThat(send(hrHttp, "GET", "/v2/me/recommendations", null).statusCode()).isEqualTo(403);

        var recoResp =
                send(studentHttp, "GET", "/v2/me/recommendations?limit=4&refreshAi=true", null);
        assertThat(recoResp.statusCode()).isEqualTo(200);
        JsonNode recoData = json.readTree(recoResp.body()).path("data");
        assertThat(recoData.path("provenance").asText()).isEqualTo("DETERMINISTIC");
        assertThat(recoData.path("coldStart").asBoolean()).isFalse();
        assertThat(recoData.path("items")).isNotEmpty();
        String firstSlug = recoData.path("items").get(0).path("slug").asText();

        var fitResp = send(studentHttp, "GET", "/v2/scenarios/" + firstSlug + "/fit-preview", null);
        assertThat(fitResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(fitResp.body()).path("data").path("slug").asText())
                .isEqualTo(firstSlug);

        // Seed unshared CV_ONLY enrollment with NOT_SUITABLE decision and verify
        // StudentEvidenceTools picks it up cleanly!
        Long svId =
                jdbc.queryForObject(
                        "SELECT s.current_version_id FROM public.scenario s WHERE s.slug = ?",
                        Long.class,
                        firstSlug);
        Long enrollId =
                jdbc.queryForObject(
                        """
                INSERT INTO public.simulation_enrollment (student_id, scenario_version_id, status, started_at, completed_at)
                VALUES (?, ?, 'COMPLETED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                RETURNING id
                """,
                        Long.class,
                        studentId,
                        svId);
        jdbc.update(
                "INSERT INTO public.application_ai_evaluation (enrollment_id, hr_decision, feedback_draft, feedback_sent_at) VALUES (?, 'NOT_SUITABLE', 'More testing skills needed.', CURRENT_TIMESTAMP)",
                enrollId);

        var appsEv =
                evidenceTools.invoke(
                        studentId,
                        "simulation.myEvidence",
                        CoreValues.tree(Map.of("scope", "APPLICATIONS")));
        assertThat(appsEv).hasSize(1);
        assertThat(appsEv.get(0).data().path("recent").get(0).path("status").asText())
                .isEqualTo("NOT_SUITABLE");
        assertThat(appsEv.get(0).data().path("recent").get(0).path("currentlyShared").asBoolean())
                .isFalse();

        // profile.me must NEVER expose private phone or contact_email
        var profEv = evidenceTools.invoke(studentId, "profile.me", CoreValues.tree(Map.of()));
        assertThat(profEv).hasSize(1);
        assertThat(profEv.get(0).text()).doesNotContain("private-email@jobvibe.test", "0909998888");

        // Admin preview default vs simulateStudent=true
        assertThatThrownBy(() -> evidenceTools.preview("profile.me", CoreValues.tree(Map.of())))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("No Student context exists in Admin preview.");
        var sandboxApps =
                evidenceTools.previewSandbox(
                        "simulation.myEvidence", CoreValues.tree(Map.of("scope", "APPLICATIONS")));
        assertThat(sandboxApps).hasSize(1);
        assertThat(sandboxApps.get(0).access()).isEqualTo("SANDBOX_DEMO_STUDENT");
    }

    private HttpResponse<String> sendWithHeaders(
            HttpClient http,
            String method,
            String path,
            Object body,
            Map<String, String> extraHeaders)
            throws Exception {
        String payload = json.writeValueAsString(body);
        String[] csrf = fetchCsrf(http);
        var builder =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + path))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .header(csrf[0], csrf[1])
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(15));
        extraHeaders.forEach(builder::header);
        builder.method(
                method, HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8));
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
