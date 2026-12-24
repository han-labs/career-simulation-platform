package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.sun.net.httpserver.HttpServer;
import edu.hcmute.careersim.guidance.agent.infrastructure.NativeAgentModelProvider;
import edu.hcmute.careersim.guidance.agent.service.AgentModelProvider;
import edu.hcmute.careersim.guidance.service.*;
import java.net.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.atomic.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.client.RestClient;

class NativeAgentModelProviderTest {
    final ObjectMapper json = new ObjectMapper();

    @org.junit.jupiter.api.Test
    void exposesOnlyConfiguredBooleansAndRejectsModelProviderMismatchBeforeDispatch() {
        var adapter =
                new NativeAgentModelProvider(
                        json,
                        RestClient.builder(),
                        "gemini",
                        "SYNTHETIC_PRIVATE_KEY",
                        "",
                        "synthetic",
                        "synthetic",
                        "http://127.0.0.1:1",
                        "http://127.0.0.1:1");
        assertThat(adapter.state())
                .containsEntry("geminiCredentialConfigured", true)
                .containsEntry("adapterInstantiated", true);
        assertThat(adapter.state().toString()).doesNotContain("SYNTHETIC_PRIVATE_KEY", "http://");
        assertThatThrownBy(() -> adapter.requireAvailable("openai/synthetic"))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        e -> {
                            assertThat(e.kind())
                                    .isEqualTo(SynGuidanceProvider.FailureKind.PROVIDER_DISABLED);
                            assertThat(e.diagnostics()).containsEntry("outboundAttempted", false);
                        });
        assertThatThrownBy(() -> adapter.requireAvailable("gemini/unsupported"))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        e ->
                                assertThat(e.kind())
                                        .isEqualTo(
                                                SynGuidanceProvider.FailureKind
                                                        .PROVIDER_MODEL_UNAVAILABLE));
        var missing =
                new NativeAgentModelProvider(
                        json,
                        RestClient.builder(),
                        "gemini",
                        "",
                        "",
                        "synthetic",
                        "synthetic",
                        "http://127.0.0.1:1",
                        "http://127.0.0.1:1");
        assertThatThrownBy(() -> missing.requireAvailable("gemini/synthetic"))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        e -> {
                            assertThat(e.kind())
                                    .isEqualTo(
                                            SynGuidanceProvider.FailureKind
                                                    .PROVIDER_NOT_CONFIGURED);
                            assertThat(e.diagnostics())
                                    .containsEntry("geminiCredentialConfigured", false);
                        });
    }

    @org.junit.jupiter.api.Test
    void modelProbeSendsOnlySyntheticInputAndRedactsProviderErrors() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var request = new AtomicReference<String>();
        var authorization = new AtomicReference<String>();
        var userAgent = new AtomicReference<String>();
        var status = new AtomicInteger(200);
        server.createContext(
                "/chat/completions",
                exchange -> {
                    request.set(
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    java.nio.charset.StandardCharsets.UTF_8));
                    authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
                    userAgent.set(exchange.getRequestHeaders().getFirst("User-Agent"));
                    var payload =
                            status.get() == 200
                                    ? "{\"choices\":[{\"message\":{\"content\":\"OK\"}}]}"
                                    : "{\"error\":\"synthetic private upstream data\"}";
                    byte[] data = payload.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().set("Content-Type", "application/json");
                    exchange.sendResponseHeaders(status.get(), data.length);
                    try (var result = exchange.getResponseBody()) {
                        result.write(data);
                    }
                });
        server.start();
        try {
            String base = "http://127.0.0.1:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            "openai",
                            "",
                            "synthetic-credential",
                            "unused",
                            "probe-fixture",
                            base,
                            base);
            adapter.testModel("openai/probe-fixture", null, null, null);
            assertThat(authorization.get()).isEqualTo("Bearer synthetic-credential");
            assertThat(userAgent.get()).isEqualTo("JobVibe-AI/1.0");
            var sent = json.readTree(request.get());
            assertThat(sent.path("model").asText()).isEqualTo("probe-fixture");
            assertThat(sent.has("max_completion_tokens")).isTrue();
            assertThat(sent.at("/messages/0/content").asText())
                    .isEqualTo("Reply with the word OK.");
            assertThat(sent.has("tools")).isFalse();
            assertThat(request.get()).doesNotContain("synthetic-credential");

            var groqAdapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            "groq",
                            "",
                            "",
                            "synthetic-groq-key",
                            "unused",
                            "unused",
                            "llama-3.3-70b-versatile",
                            base,
                            base,
                            base,
                            null);
            groqAdapter.testModel("groq/llama-3.3-70b-versatile", null, null, null);
            assertThat(userAgent.get()).isEqualTo("JobVibe-AI/1.0");
            var groqSent = json.readTree(request.get());
            assertThat(groqSent.has("max_tokens")).isTrue();
            assertThat(groqSent.has("max_completion_tokens")).isFalse();
            status.set(401);
            assertThatThrownBy(() -> adapter.testModel("openai/probe-fixture", null, null, null))
                    .isInstanceOfSatisfying(
                            SynGuidanceProvider.ProviderException.class,
                            failure -> {
                                assertThat(failure.kind())
                                        .isEqualTo(
                                                SynGuidanceProvider.FailureKind
                                                        .PROVIDER_AUTH_REJECTED);
                                assertThat(failure.toString())
                                        .doesNotContain("synthetic private upstream data");
                            });
        } finally {
            server.stop(0);
        }
    }

    @org.junit.jupiter.api.Test
    void managedGeminiKeyUsesOfficialOriginEvenWhenLegacyProviderIsDisabled() throws Exception {
        var managed =
                org.mockito.Mockito.mock(
                        edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels.class);
        var model =
                new AgentModelProvider.Model(
                        "gemini/managed-00000000-0000-0000-0000-000000000001",
                        "gemini",
                        "synthetic-model",
                        true,
                        true);
        org.mockito.Mockito.when(managed.models()).thenReturn(List.of(model));
        org.mockito.Mockito.when(managed.apiKey(model)).thenReturn("synthetic-managed-key");
        var requests = new ArrayList<URI>();
        String answer =
                json.writeValueAsString(
                        Map.of("outcome", "ANSWER", "text", "OK", "citations", List.of()));
        byte[] response =
                json.writeValueAsBytes(
                        Map.of(
                                "candidates",
                                List.of(
                                        Map.of(
                                                "content",
                                                Map.of(
                                                        "parts",
                                                        List.of(Map.of("text", answer)))))));
        var builder =
                RestClient.builder()
                        .requestInterceptor(
                                (request, body, execution) -> {
                                    requests.add(request.getURI());
                                    assertThat(request.getHeaders().getFirst("x-goog-api-key"))
                                            .isEqualTo("synthetic-managed-key");
                                    var fixture =
                                            new org.springframework.mock.http.client
                                                    .MockClientHttpResponse(
                                                    response,
                                                    org.springframework.http.HttpStatus.OK);
                                    fixture.getHeaders()
                                            .setContentType(
                                                    org.springframework.http.MediaType
                                                            .APPLICATION_JSON);
                                    return fixture;
                                });
        var adapter =
                new NativeAgentModelProvider(
                        json,
                        builder,
                        "disabled",
                        "",
                        "",
                        "unused",
                        "unused",
                        "http://127.0.0.1:1",
                        "http://127.0.0.1:1",
                        managed);
        adapter.testModel(model.key(), null, null, null);
        assertThat(
                        adapter.decide(
                                        model.key(),
                                        "Synthetic instructions",
                                        "Synthetic question",
                                        List.of(),
                                        false)
                                .output()
                                .path("text")
                                .asText())
                .isEqualTo("OK");
        assertThat(requests)
                .hasSize(2)
                .allSatisfy(
                        uri -> {
                            assertThat(uri.getScheme()).isEqualTo("https");
                            assertThat(uri.getHost())
                                    .isEqualTo("generativelanguage.googleapis.com");
                            assertThat(uri.getPath())
                                    .endsWith("/models/synthetic-model:generateContent");
                        });
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({
        "401,PROVIDER_AUTH_REJECTED",
        "403,PROVIDER_PERMISSION_REJECTED",
        "402,PROVIDER_PAYMENT_REQUIRED",
        "408,PROVIDER_TRANSPORT_DEADLINE",
        "404,PROVIDER_MODEL_UNAVAILABLE",
        "429,PROVIDER_RATE_LIMITED",
        "503,PROVIDER_HTTP_UNAVAILABLE"
    })
    void streamingPreviewPreservesSafeHttpCategoryWithoutRetainingProviderBody(
            int status, String category) throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    exchange.getRequestBody().readAllBytes();
                    byte[] body = "PRIVATE_REMOTE_BODY".getBytes();
                    exchange.sendResponseHeaders(status, body.length);
                    exchange.getResponseBody().write(body);
                    exchange.close();
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(10), () -> true)) {
            String url = "http://127.0.0.1:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            "gemini",
                            "synthetic-only",
                            "",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            assertThatThrownBy(
                            () ->
                                    adapter.stream(
                                            "gemini/synthetic",
                                            "Instructions",
                                            "Question",
                                            List.of(),
                                            List.of(),
                                            delta -> {}))
                    .isInstanceOfSatisfying(
                            SynGuidanceProvider.ProviderException.class,
                            e -> {
                                assertThat(e.kind().name()).isEqualTo(category);
                                assertThat(e.diagnostics())
                                        .containsEntry("outboundAttempted", true)
                                        .containsEntry("providerHttpStatus", status);
                                assertThat(e.toString() + e.diagnostics())
                                        .doesNotContain("PRIVATE_REMOTE_BODY", "synthetic-only");
                            });
        } finally {
            server.stop(0);
        }
    }

    @org.junit.jupiter.api.Test
    void refusedLocalConnectionIsNetworkFailureNotBadCredentials() throws Exception {
        int port;
        try (var socket = new java.net.ServerSocket(0)) {
            port = socket.getLocalPort();
        }
        String url = "http://127.0.0.1:" + port;
        var adapter =
                new NativeAgentModelProvider(
                        json,
                        RestClient.builder(),
                        "gemini",
                        "synthetic-only",
                        "",
                        "synthetic",
                        "synthetic",
                        url,
                        url);
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(10), () -> true)) {
            assertThatThrownBy(
                            () ->
                                    adapter.stream(
                                            "gemini/synthetic",
                                            "Instructions",
                                            "Question",
                                            List.of(),
                                            List.of(),
                                            delta -> {}))
                    .isInstanceOfSatisfying(
                            SynGuidanceProvider.ProviderException.class,
                            e -> {
                                assertThat(e.kind())
                                        .isEqualTo(
                                                SynGuidanceProvider.FailureKind
                                                        .PROVIDER_NETWORK_UNAVAILABLE);
                                assertThat(e.diagnostics())
                                        .containsEntry("networkCategory", "CONNECT");
                            });
        }
        assertThat(
                        edu.hcmute.careersim.guidance.infrastructure.SynHttpRequests
                                .networkCategory(new java.net.UnknownHostException()))
                .isEqualTo("DNS");
        assertThat(
                        edu.hcmute.careersim.guidance.infrastructure.SynHttpRequests
                                .networkCategory(
                                        new javax.net.ssl.SSLHandshakeException("synthetic")))
                .isEqualTo("TLS");
    }

    @org.junit.jupiter.api.Test
    void nativeAgentCanReceiveAResponseBeyondTheFormerTwelveSecondDeadline() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    try {
                        exchange.getRequestBody().readAllBytes();
                        Thread.sleep(13000);
                        byte[] body =
                                json.writeValueAsBytes(
                                        Map.of(
                                                "candidates",
                                                List.of(
                                                        Map.of(
                                                                "content",
                                                                Map.of(
                                                                        "parts",
                                                                        List.of(
                                                                                Map.of(
                                                                                        "text",
                                                                                        "{\"schemaVersion\":1,\"outcome\":\"REFUSED\",\"text\":\"Synthetic response\",\"citations\":[],\"suggestions\":[]}")))))));
                        exchange.getResponseHeaders().add("Content-Type", "application/json");
                        exchange.sendResponseHeaders(200, body.length);
                        exchange.getResponseBody().write(body);
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                    } finally {
                        exchange.close();
                    }
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(30), () -> true)) {
            String url = "http://127.0.0.1:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            "gemini",
                            "synthetic-only",
                            "",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            assertThat(
                            adapter.decide(
                                            "gemini/synthetic",
                                            "Synthetic instructions",
                                            "Synthetic query",
                                            List.of(),
                                            false)
                                    .output()
                                    .path("text")
                                    .asText())
                    .isEqualTo("Synthetic response");
        } finally {
            server.stop(0);
        }
    }

    @ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({
        "400,PROVIDER_REJECTED",
        "401,PROVIDER_AUTH_REJECTED",
        "403,PROVIDER_PERMISSION_REJECTED",
        "429,PROVIDER_RATE_LIMITED",
        "500,PROVIDER_HTTP_UNAVAILABLE",
        "503,PROVIDER_HTTP_UNAVAILABLE"
    })
    void safeHttpStatusTaxonomyDoesNotExposePrivateResponseBody(int status, String category)
            throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    exchange.getRequestBody().readAllBytes();
                    byte[] body = "PRIVATE_RESPONSE_DO_NOT_EXPOSE".getBytes();
                    exchange.sendResponseHeaders(status, body.length);
                    exchange.getResponseBody().write(body);
                    exchange.close();
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(10), () -> true)) {
            String url = "http://127.0.0.1:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            "gemini",
                            "synthetic-only",
                            "",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            assertThatThrownBy(
                            () ->
                                    adapter.decide(
                                            "gemini/synthetic",
                                            "Synthetic instructions",
                                            "Synthetic query",
                                            List.of(),
                                            false))
                    .isInstanceOfSatisfying(
                            SynGuidanceProvider.ProviderException.class,
                            e -> {
                                assertThat(e.kind().name()).isEqualTo(category);
                                assertThat(e.getMessage()).doesNotContain("PRIVATE_RESPONSE");
                            });
        } finally {
            server.stop(0);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"gemini", "openai"})
    void actualNativeProtocolRoundTripPreservesCorrelationButNotPrivateThoughtInOutput(
            String provider) throws Exception {
        var requests = new ArrayList<JsonNode>();
        var round = new AtomicInteger();
        var server =
                HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    try {
                        var request = json.readTree(exchange.getRequestBody());
                        requests.add(request);
                        boolean first = round.getAndIncrement() == 0;
                        Object body;
                        if (provider.equals("gemini")) {
                            Object parts =
                                    first
                                            ? List.of(
                                                    Map.of(
                                                            "thoughtSignature",
                                                            "synthetic-private-signature",
                                                            "functionCall",
                                                            Map.of(
                                                                    "id",
                                                                    "call-one",
                                                                    "name",
                                                                    "kb_search",
                                                                    "args",
                                                                    Map.of(
                                                                            "query",
                                                                            "synthetic practice"))))
                                            : List.of(
                                                    Map.of(
                                                            "thought",
                                                            true,
                                                            "text",
                                                            "private protocol thought"),
                                                    Map.of(
                                                            "text",
                                                            "{\"schemaVersion\":1,\"outcome\":\"REFUSED\",\"text\":\"No evidence.\",\"citations\":[],\"suggestions\":[]}"));
                            body =
                                    Map.of(
                                            "candidates",
                                            List.of(
                                                    Map.of(
                                                            "content",
                                                            Map.of(
                                                                    "role", "model", "parts",
                                                                    parts))),
                                            "usageMetadata",
                                            Map.of(
                                                    "promptTokenCount",
                                                    12,
                                                    "candidatesTokenCount",
                                                    3,
                                                    "thoughtsTokenCount",
                                                    2));
                        } else {
                            Object message =
                                    first
                                            ? Map.of(
                                                    "role",
                                                    "assistant",
                                                    "tool_calls",
                                                    List.of(
                                                            Map.of(
                                                                    "id",
                                                                    "call-one",
                                                                    "type",
                                                                    "function",
                                                                    "function",
                                                                    Map.of(
                                                                            "name",
                                                                            "kb_search",
                                                                            "arguments",
                                                                            "{\"query\":\"synthetic practice\"}"))))
                                            : Map.of(
                                                    "role",
                                                    "assistant",
                                                    "content",
                                                    "{\"schemaVersion\":1,\"outcome\":\"REFUSED\",\"text\":\"No evidence.\",\"citations\":[],\"suggestions\":[]}");
                            body =
                                    Map.of(
                                            "choices",
                                            List.of(Map.of("message", message)),
                                            "usage",
                                            Map.of("prompt_tokens", 12, "completion_tokens", 5));
                        }
                        byte[] bytes = json.writeValueAsBytes(body);
                        exchange.getResponseHeaders().add("Content-Type", "application/json");
                        exchange.sendResponseHeaders(200, bytes.length);
                        exchange.getResponseBody().write(bytes);
                    } finally {
                        exchange.close();
                    }
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(10), () -> true)) {
            String url = "http://localhost:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            provider,
                            "synthetic-not-a-credential",
                            "synthetic-not-a-credential",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            var first =
                    SynExecutionScope.observe(
                            "AGENT_MODEL",
                            () ->
                                    adapter.decide(
                                            provider + "/synthetic",
                                            "Synthetic system",
                                            "Synthetic question",
                                            List.of(),
                                            true));
            assertThat(first.calls())
                    .singleElement()
                    .satisfies(
                            call -> {
                                assertThat(call.id()).isEqualTo("call-one");
                                assertThat(call.name()).isEqualTo("kb.search");
                            });
            var second =
                    SynExecutionScope.observe(
                            "AGENT_MODEL",
                            () ->
                                    adapter.decide(
                                            provider + "/synthetic",
                                            "Synthetic system",
                                            "Synthetic question",
                                            List.of(
                                                    new AgentModelProvider.Exchange(
                                                            first,
                                                            List.of(
                                                                    json.valueToTree(
                                                                            Map.of(
                                                                                    "status",
                                                                                    "SUCCEEDED",
                                                                                    "passages",
                                                                                    List.of()))))),
                                            false));
            assertThat(second.output().path("text").asText()).isEqualTo("No evidence.");
            assertThat(second.output().toString()).doesNotContain("private", "Signature");
            assertThat(requests.get(0).toString()).contains("kb_search");
            var parameters =
                    provider.equals("gemini")
                            ? requests.get(0).at("/tools/0/functionDeclarations/0/parameters")
                            : requests.get(0).at("/tools/0/function/parameters");
            assertThat(parameters.path("type").asText()).isEqualTo("object");
            assertThat(parameters.path("properties").size()).isEqualTo(2);
            assertThat(parameters.at("/properties/query/type").asText()).isEqualTo("string");
            assertThat(parameters.at("/properties/topK/type").asText()).isEqualTo("integer");
            assertThat(parameters.path("required")).isEqualTo(json.valueToTree(List.of("query")));
            if (provider.equals("gemini"))
                assertThat(parameters.has("additionalProperties")).isFalse();
            else assertThat(parameters.path("additionalProperties").isBoolean()).isTrue();
            if (provider.equals("openai"))
                assertThat(parameters.path("additionalProperties").asBoolean()).isFalse();
            assertThat(requests.get(1).toString()).contains("call-one");
            assertThat(requests.get(1).has("tools")).isFalse();
            if (provider.equals("gemini"))
                assertThat(requests.get(1).toString())
                        .contains("thoughtSignature", "functionResponse");
            else assertThat(requests.get(1).toString()).contains("tool_call_id");
            assertThat(SynExecutionScope.trace().toString())
                    .contains("inputTokens=12", "outputTokens=5")
                    .doesNotContain("synthetic-private-signature");
        } finally {
            server.stop(0);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"gemini", "openai"})
    void nestedToolSchemaProjectionIsProviderSpecificAndNeverMutatesCanonicalSchema(String provider)
            throws Exception {
        var canonical =
                json.readTree(
                        """
                        {"type":"object","additionalProperties":false,"required":["query","filters"],
                         "properties":{
                           "query":{"type":"string"},
                           "filters":{"type":"object","additionalProperties":false,
                             "required":["items"],"properties":{
                               "items":{"type":"array","items":{"type":"object",
                                 "additionalProperties":false,"required":["track"],
                                 "properties":{"track":{"type":"string","enum":["BACKEND"]}}}},
                               "additionalProperties":{"type":"string","description":"A property name, not a keyword"}
                             }}
                         }}
                        """);
        JsonNode original = canonical.deepCopy();
        var captured = new AtomicReference<JsonNode>();
        var server =
                HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    try {
                        captured.set(json.readTree(exchange.getRequestBody()));
                        String text =
                                "{\"schemaVersion\":1,\"outcome\":\"REFUSED\",\"text\":\"No evidence.\",\"citations\":[],\"suggestions\":[]}";
                        Object event =
                                provider.equals("gemini")
                                        ? Map.of(
                                                "candidates",
                                                List.of(
                                                        Map.of(
                                                                "content",
                                                                Map.of(
                                                                        "parts",
                                                                        List.of(
                                                                                Map.of(
                                                                                        "text",
                                                                                        text))))))
                                        : Map.of(
                                                "choices",
                                                List.of(Map.of("delta", Map.of("content", text))));
                        byte[] response =
                                ("data: " + json.writeValueAsString(event) + "\n\ndata: [DONE]\n\n")
                                        .getBytes(java.nio.charset.StandardCharsets.UTF_8);
                        exchange.getResponseHeaders().add("Content-Type", "text/event-stream");
                        exchange.sendResponseHeaders(200, response.length);
                        exchange.getResponseBody().write(response);
                    } finally {
                        exchange.close();
                    }
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(10), () -> true)) {
            String base = "http://localhost:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            provider,
                            "synthetic-only",
                            "synthetic-only",
                            "synthetic",
                            "synthetic",
                            base,
                            base);
            var decision =
                    adapter.stream(
                            provider + "/synthetic",
                            "Synthetic instructions",
                            "Synthetic query",
                            List.of(),
                            List.of(
                                    new AgentModelProvider.Tool(
                                            "kb.search", "Synthetic tool", canonical)),
                            delta -> {});
            assertThat(decision.output().path("text").asText()).isEqualTo("No evidence.");
            var transported =
                    provider.equals("gemini")
                            ? captured.get().at("/tools/0/functionDeclarations/0/parameters")
                            : captured.get().at("/tools/0/function/parameters");
            JsonNode expected = original.deepCopy();
            if (provider.equals("gemini")) {
                ((com.fasterxml.jackson.databind.node.ObjectNode) expected)
                        .remove("additionalProperties");
                ((com.fasterxml.jackson.databind.node.ObjectNode)
                                expected.at("/properties/filters"))
                        .remove("additionalProperties");
                ((com.fasterxml.jackson.databind.node.ObjectNode)
                                expected.at("/properties/filters/properties/items/items"))
                        .remove("additionalProperties");
            }
            assertThat(transported).isEqualTo(expected);
            assertThat(canonical).isEqualTo(original);
        } finally {
            server.stop(0);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"gemini", "openai"})
    void disabledProvidersAndOversizedRequestsNeverDispatch(String provider) throws Exception {
        var count = new AtomicInteger();
        var server =
                HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext(
                "/",
                e -> {
                    count.incrementAndGet();
                    e.sendResponseHeaders(500, -1);
                    e.close();
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(3), () -> true)) {
            String url = "http://localhost:" + server.getAddress().getPort();
            var disabled =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            "disabled",
                            "",
                            "",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            assertThatThrownBy(
                            () ->
                                    disabled.decide(
                                            provider + "/synthetic",
                                            "Synthetic",
                                            "Question",
                                            List.of(),
                                            false))
                    .isInstanceOf(SynGuidanceProvider.ProviderException.class);
            var enabled =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            provider,
                            "synthetic-only",
                            "synthetic-only",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            assertThatThrownBy(
                            () ->
                                    enabled.decide(
                                            provider + "/synthetic",
                                            "x".repeat(65000),
                                            "Question",
                                            List.of(),
                                            false))
                    .isInstanceOf(SynGuidanceProvider.ProviderException.class);
            assertThat(count).hasValue(0);
        } finally {
            server.stop(0);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"gemini", "openai"})
    void classifiesRateLimitAndRejectsTrailingNonJsonAtRealWireBoundary(String provider)
            throws Exception {
        var count = new AtomicInteger();
        var server =
                HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext(
                "/",
                exchange -> {
                    try {
                        // Drain the request before closing an empty HTTP response; otherwise
                        // the fixture can reset the socket before the client observes status429.
                        exchange.getRequestBody().readAllBytes();
                        if (count.getAndIncrement() == 0) {
                            exchange.sendResponseHeaders(429, -1);
                            return;
                        }
                        String invalid =
                                "{\"schemaVersion\":1,\"outcome\":\"REFUSED\",\"text\":\"No evidence.\",\"citations\":[],\"suggestions\":[]} trailing";
                        Object body =
                                provider.equals("gemini")
                                        ? Map.of(
                                                "candidates",
                                                List.of(
                                                        Map.of(
                                                                "content",
                                                                Map.of(
                                                                        "role",
                                                                        "model",
                                                                        "parts",
                                                                        List.of(
                                                                                Map.of(
                                                                                        "text",
                                                                                        invalid))))))
                                        : Map.of(
                                                "choices",
                                                List.of(
                                                        Map.of(
                                                                "message",
                                                                Map.of(
                                                                        "role",
                                                                        "assistant",
                                                                        "content",
                                                                        invalid))));
                        byte[] bytes = json.writeValueAsBytes(body);
                        exchange.getResponseHeaders().add("Content-Type", "application/json");
                        exchange.sendResponseHeaders(200, bytes.length);
                        exchange.getResponseBody().write(bytes);
                    } finally {
                        exchange.close();
                    }
                });
        server.start();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(10), () -> true)) {
            String url = "http://localhost:" + server.getAddress().getPort();
            var adapter =
                    new NativeAgentModelProvider(
                            json,
                            RestClient.builder(),
                            provider,
                            "synthetic-only",
                            "synthetic-only",
                            "synthetic",
                            "synthetic",
                            url,
                            url);
            for (var expected :
                    List.of(
                            SynGuidanceProvider.FailureKind.PROVIDER_RATE_LIMITED,
                            SynGuidanceProvider.FailureKind.MALFORMED_OUTPUT))
                assertThatThrownBy(
                                () ->
                                        adapter.decide(
                                                provider + "/synthetic",
                                                "Synthetic system",
                                                "Synthetic question",
                                                List.of(),
                                                false))
                        .isInstanceOfSatisfying(
                                SynGuidanceProvider.ProviderException.class,
                                e -> assertThat(e.kind()).isEqualTo(expected));
            assertThat(count).hasValue(2);
        } finally {
            server.stop(0);
        }
    }

    @org.junit.jupiter.api.Test
    void connectTimeoutMapsToNetworkUnavailableWhileTransportDeadlineStaysDeadline() {
        var managed =
                org.mockito.Mockito.mock(
                        edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels.class);
        var model =
                new AgentModelProvider.Model(
                        "gemini/managed-00000000-0000-0000-0000-000000000002",
                        "gemini",
                        "gemini-4-hydrogen",
                        true,
                        true);
        org.mockito.Mockito.when(managed.models()).thenReturn(List.of(model));
        org.mockito.Mockito.when(managed.apiKey(model)).thenReturn("synthetic-managed-key");

        var nextCause = new AtomicReference<Throwable>();
        var builder =
                RestClient.builder()
                        .requestInterceptor(
                                (request, body, execution) -> {
                                    throw new org.springframework.web.client
                                            .ResourceAccessException(
                                            "simulated I/O failure",
                                            new java.io.IOException(nextCause.get()));
                                });
        var adapter =
                new NativeAgentModelProvider(
                        json,
                        builder,
                        "disabled",
                        "",
                        "",
                        "unused",
                        "unused",
                        "http://127.0.0.1:1",
                        "http://127.0.0.1:1",
                        managed);

        nextCause.set(new java.net.http.HttpConnectTimeoutException("HTTP connect timed out"));
        assertThatThrownBy(
                        () ->
                                adapter.decide(
                                        model.key(),
                                        "Synthetic instructions",
                                        "Synthetic query",
                                        List.of(),
                                        false))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        e -> {
                            assertThat(e.kind())
                                    .isEqualTo(
                                            SynGuidanceProvider.FailureKind
                                                    .PROVIDER_NETWORK_UNAVAILABLE);
                            assertThat(e.diagnostics())
                                    .containsEntry("networkCategory", "CONNECT_TIMEOUT");
                        });

        nextCause.set(new java.net.http.HttpTimeoutException("request timed out"));
        assertThatThrownBy(
                        () ->
                                adapter.decide(
                                        model.key(),
                                        "Synthetic instructions",
                                        "Synthetic query",
                                        List.of(),
                                        false))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        e -> {
                            assertThat(e.kind())
                                    .isEqualTo(
                                            SynGuidanceProvider.FailureKind
                                                    .PROVIDER_TRANSPORT_DEADLINE);
                            assertThat(e.diagnostics())
                                    .containsEntry("networkCategory", "TRANSPORT_DEADLINE");
                        });
    }

    @org.junit.jupiter.api.Test
    void geminiFourHydrogenReceivesLowThinkingConfigAndResponseJsonSchema() throws Exception {
        var managed =
                org.mockito.Mockito.mock(
                        edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels.class);
        var model =
                new AgentModelProvider.Model(
                        "gemini/managed-00000000-0000-0000-0000-000000000003",
                        "gemini",
                        "gemini-4-hydrogen",
                        true,
                        true);
        org.mockito.Mockito.when(managed.models()).thenReturn(List.of(model));
        org.mockito.Mockito.when(managed.apiKey(model)).thenReturn("synthetic-managed-key");

        var requests = new ArrayList<JsonNode>();
        String answer =
                json.writeValueAsString(
                        Map.of("outcome", "ANSWER", "text", "OK", "citations", List.of()));
        byte[] response =
                json.writeValueAsBytes(
                        Map.of(
                                "candidates",
                                List.of(
                                        Map.of(
                                                "content",
                                                Map.of(
                                                        "parts",
                                                        List.of(Map.of("text", answer)))))));
        var builder =
                RestClient.builder()
                        .requestInterceptor(
                                (request, body, execution) -> {
                                    requests.add(json.readTree(body));
                                    var fixture =
                                            new org.springframework.mock.http.client
                                                    .MockClientHttpResponse(
                                                    response,
                                                    org.springframework.http.HttpStatus.OK);
                                    fixture.getHeaders()
                                            .setContentType(
                                                    org.springframework.http.MediaType
                                                            .APPLICATION_JSON);
                                    return fixture;
                                });
        var adapter =
                new NativeAgentModelProvider(
                        json,
                        builder,
                        "disabled",
                        "",
                        "",
                        "unused",
                        "unused",
                        "http://127.0.0.1:1",
                        "http://127.0.0.1:1",
                        managed);

        var schema =
                edu.hcmute.careersim.guidance.agent.domain.AgentResponseSchema.forTask(
                        "CHAT",
                        edu.hcmute.careersim.common.value.CoreValues.tree(
                                Map.of("maxCharacters", 4000)));
        var streamed =
                adapter.streamStructured(
                        model.key(),
                        "Synthetic instructions",
                        "Synthetic query",
                        List.of(),
                        List.of(
                                new AgentModelProvider.Tool(
                                        "kb.search",
                                        "Search KB",
                                        edu.hcmute.careersim.common.value.CoreValues.tree(
                                                Map.of(
                                                        "type",
                                                        "object",
                                                        "properties",
                                                        Map.of("query", Map.of("type", "string")),
                                                        "required",
                                                        List.of("query"))))),
                        schema,
                        null);
        assertThat(streamed.output().path("text").asText()).isEqualTo("OK");
        assertThat(requests).hasSize(1);
        JsonNode generationConfig = requests.get(0).path("generationConfig");
        assertThat(generationConfig.has("temperature")).isFalse();
        assertThat(generationConfig.path("thinkingConfig").path("thinkingLevel").asText())
                .isEqualTo("LOW");
        assertThat(generationConfig.path("responseMimeType").asText())
                .isEqualTo("application/json");
        assertThat(generationConfig.path("responseJsonSchema").path("properties").has("outcome"))
                .isTrue();
    }
}
