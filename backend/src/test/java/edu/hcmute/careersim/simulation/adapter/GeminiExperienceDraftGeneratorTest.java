package edu.hcmute.careersim.simulation.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.simulation.dto.ExperienceGeneratorContracts.GenerateExperienceDraftRequest;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class GeminiExperienceDraftGeneratorTest {
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    private GenerateExperienceDraftRequest sampleRequest() {
        return new GenerateExperienceDraftRequest(
                "Looking for a Backend Java Engineer experienced with Spring Boot and PostgreSQL.",
                "Backend Java Engineer",
                "Backend",
                "Mid-level",
                "INTERMEDIATE",
                30,
                2,
                null);
    }

    @Test
    void disabledProviderReturnsDeterministicFallbackWithDefaultScreeningQuestions() {
        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid/v1beta").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        var draft = generator.generate(sampleRequest());

        assertThat(draft.status()).isEqualTo("FALLBACK");
        assertThat(draft.fallbackReason()).isEqualTo("AI_DISABLED");
        assertThat(draft.tasks()).hasSize(2);
        assertThat(draft.tasks().get(0).title()).isNotEqualTo(draft.tasks().get(1).title());
        assertThat(draft.tasks().get(0).deliverableFormat()).isEqualTo("TEXT");
        assertThat(draft.tasks().get(1).deliverableFormat()).isEqualTo("URL");
        assertThat(draft.screeningQuestions()).hasSize(3);
        assertThat(
                        draft.experienceRubric().criteria().stream()
                                .mapToInt(c -> c.weightPercent())
                                .sum())
                .isEqualTo(100);
    }

    @Test
    void validGeminiJsonIsValidatedAndReturned() throws Exception {
        var builder =
                RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        var server = MockRestServiceServer.bindTo(builder).build();

        String innerJson =
                """
                {
                  "title": "Handle Duplicate Payment Webhooks",
                  "summary": "Implement idempotent webhook handling in Spring Boot.",
                  "introduction": "Your payment gateway sends duplicate webhook events.",
                  "learningObjectives": "Idempotency keys and PostgreSQL transactions.",
                  "tasks": [
                    {
                      "position": 1,
                      "title": "Design idempotent endpoint",
                      "workplaceContext": "Orders are being charged twice.",
                      "instructions": "Explain and implement an idempotency guard.",
                      "deliverableName": "Architecture note",
                      "deliverableFormat": "TEXT"
                    }
                  ],
                  "screeningQuestions": [
                    {
                      "id": "q1",
                      "question": "When can you start?",
                      "type": "SINGLE_CHOICE",
                      "options": ["Immediately", "2 weeks"],
                      "required": true
                    }
                  ],
                  "criteria": [
                    {"name": "Correctness", "description": "Handles duplicates", "weightPercent": 60},
                    {"name": "Clarity", "description": "Clear explanation", "weightPercent": 40}
                  ],
                  "jdMapping": [
                    {"jdRequirement": "Spring Boot & PostgreSQL", "taskOrDeliverable": "Task 1"}
                  ],
                  "assumptions": ["No live payment gateway credentials required."]
                }
                """;
        String geminiEnvelope =
                objectMapper.writeValueAsString(
                        java.util.Map.of(
                                "candidates",
                                java.util.List.of(
                                        java.util.Map.of(
                                                "content",
                                                java.util.Map.of(
                                                        "parts",
                                                        java.util.List.of(
                                                                java.util.Map.of(
                                                                        "text", innerJson)))))));

        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(geminiEnvelope, MediaType.APPLICATION_JSON));

        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper, builder.build(), "gemini", "test-key", "gemini-2.5-flash");

        var draft = generator.generate(sampleRequest());
        server.verify();

        assertThat(draft.status()).isEqualTo("AI");
        assertThat(draft.modelName()).isEqualTo("gemini-2.5-flash");
        assertThat(draft.title()).isEqualTo("Handle Duplicate Payment Webhooks");
        assertThat(draft.tasks()).hasSize(1);
        assertThat(draft.experienceRubric().source()).isEqualTo("AI");
        assertThat(draft.experienceRubric().criteria()).hasSize(2);
    }

    @Test
    void invalidRubricSumTriggersFallback() throws Exception {
        var builder =
                RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        var server = MockRestServiceServer.bindTo(builder).build();

        String badWeightJson =
                """
                {
                  "title": "Bad Weights",
                  "summary": "Summary",
                  "introduction": "Intro",
                  "learningObjectives": "Obj",
                  "tasks": [
                    {
                      "position": 1,
                      "title": "Task 1",
                      "workplaceContext": "Context",
                      "instructions": "Instructions",
                      "deliverableName": "Note",
                      "deliverableFormat": "TEXT"
                    }
                  ],
                  "criteria": [
                    {"name": "Only", "description": "Not 100", "weightPercent": 50}
                  ]
                }
                """;
        String geminiEnvelope =
                objectMapper.writeValueAsString(
                        java.util.Map.of(
                                "candidates",
                                java.util.List.of(
                                        java.util.Map.of(
                                                "content",
                                                java.util.Map.of(
                                                        "parts",
                                                        java.util.List.of(
                                                                java.util.Map.of(
                                                                        "text",
                                                                        badWeightJson)))))));

        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withSuccess(geminiEnvelope, MediaType.APPLICATION_JSON));

        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper, builder.build(), "gemini", "test-key", "gemini-2.5-flash");

        var draft = generator.generate(sampleRequest());
        assertThat(draft.status()).isEqualTo("FALLBACK");
        assertThat(draft.fallbackReason()).isEqualTo("SCHEMA_INVALID");
    }

    @Test
    void providerHttpFailureFallsBackGracefully() {
        var builder =
                RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        var server = MockRestServiceServer.bindTo(builder).build();

        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withServerError());

        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper, builder.build(), "gemini", "test-key", "gemini-2.5-flash");

        var draft = generator.generate(sampleRequest());
        assertThat(draft.status()).isEqualTo("FALLBACK");
        assertThat(draft.fallbackReason()).isEqualTo("PROVIDER_ERROR");
    }

    @Test
    void attachesTaskFocusedGroundedResourcesAndStripsFragmentsAndUnsafeLinks() throws Exception {
        var builder =
                RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        var server = MockRestServiceServer.bindTo(builder).build();

        String innerJson =
                """
                {
                  "title": "Design Idempotent Payment API",
                  "summary": "Build reliable webhook processing.",
                  "introduction": "Your checkout team processes payment webhooks.",
                  "learningObjectives": "Idempotency keys and SQL safety.",
                  "tasks": [
                    {
                      "position": 1,
                      "title": "Implement idempotent webhook handler",
                      "workplaceContext": "Orders are being charged twice when payment providers retry webhooks during transient network drops.",
                      "instructions": "Objective:\\nProtect order creation.\\n\\nStep-by-step Guide:\\nStep 1: Add unique idempotency constraint.",
                      "deliverableName": "Design specification",
                      "deliverableFormat": "TEXT",
                      "searchQuery": "Spring Boot idempotency REST API PostgreSQL"
                    }
                  ],
                  "criteria": [
                    {"name": "Correctness", "description": "Safe retries", "weightPercent": 100}
                  ]
                }
                """;
        String generationEnvelope =
                objectMapper.writeValueAsString(
                        java.util.Map.of(
                                "candidates",
                                java.util.List.of(
                                        java.util.Map.of(
                                                "content",
                                                java.util.Map.of(
                                                        "parts",
                                                        java.util.List.of(
                                                                java.util.Map.of(
                                                                        "text", innerJson)))))));

        String groundingEnvelope =
                """
                {
                  "candidates": [
                    {
                      "finishReason": "STOP",
                      "groundingMetadata": {
                        "webSearchQueries": ["Spring Boot idempotency REST API"],
                        "groundingChunks": [
                          {"web": {"uri": "https://spring.io/guides/gs/rest-service/#step-1", "title": "Building a RESTful Web Service"}},
                          {"web": {"uri": "https://www.postgresql.org/docs/current/sql-insert.html", "title": "PostgreSQL INSERT ON CONFLICT"}},
                          {"web": {"uri": "http://localhost:8080/internal", "title": "Unsafe Local"}},
                          {"web": {"uri": "https://facebook.com/random-post", "title": "Social Noise"}}
                        ],
                        "groundingSupports": [
                          {"segment": {"text": "Use Spring Boot REST controllers and PostgreSQL unique constraints for idempotency."}, "groundingChunkIndices": [0, 1]}
                        ]
                      }
                    }
                  ]
                }
                """;

        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(generationEnvelope, MediaType.APPLICATION_JSON));
        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(
                        org.springframework.test.web.client.match.MockRestRequestMatchers.content()
                                .string(org.hamcrest.Matchers.containsString("google_search")))
                .andRespond(withSuccess(groundingEnvelope, MediaType.APPLICATION_JSON));

        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper,
                        builder.build(),
                        "gemini",
                        "test-key",
                        "gemini-2.5-flash",
                        true);

        var draft = generator.generate(sampleRequest());
        server.verify();

        assertThat(draft.status()).isEqualTo("AI");
        assertThat(draft.tasks()).hasSize(1);
        var resources = draft.tasks().get(0).resources();
        assertThat(resources).hasSize(2);
        assertThat(resources)
                .extracting("externalUrl")
                .containsExactlyInAnyOrder(
                        "https://spring.io/guides/gs/rest-service/",
                        "https://www.postgresql.org/docs/current/sql-insert.html");
        assertThat(resources)
                .allSatisfy(
                        res -> {
                            assertThat(res.releasePolicy()).isEqualTo("TASK_ACCESS");
                            assertThat(res.externalUrl()).doesNotContain("#");
                            edu.hcmute.careersim.common.value.CoreValues.https(res.externalUrl());
                        });
    }

    @Test
    void webSearchFailurePreservesGeneratedDraftWithFallbackReferences() throws Exception {
        var builder =
                RestClient.builder().baseUrl("https://generativelanguage.googleapis.com/v1beta");
        var server = MockRestServiceServer.bindTo(builder).build();

        String innerJson =
                """
                {
                  "title": "Spring Boot Triage",
                  "summary": "Fix timeout.",
                  "introduction": "Service latency spiked.",
                  "learningObjectives": "Diagnostics",
                  "tasks": [
                    {
                      "position": 1,
                      "title": "Analyze Spring Boot timeout",
                      "workplaceContext": "Checkout requests exceed SLA under load.",
                      "instructions": "Step 1: Inspect DB locks.",
                      "deliverableName": "Report",
                      "deliverableFormat": "TEXT"
                    }
                  ],
                  "criteria": [
                    {"name": "Depth", "description": "Root cause", "weightPercent": 100}
                  ]
                }
                """;
        String generationEnvelope =
                objectMapper.writeValueAsString(
                        java.util.Map.of(
                                "candidates",
                                java.util.List.of(
                                        java.util.Map.of(
                                                "content",
                                                java.util.Map.of(
                                                        "parts",
                                                        java.util.List.of(
                                                                java.util.Map.of(
                                                                        "text", innerJson)))))));

        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withSuccess(generationEnvelope, MediaType.APPLICATION_JSON));
        server.expect(
                        requestTo(
                                "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"))
                .andRespond(withServerError());

        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper,
                        builder.build(),
                        "gemini",
                        "test-key",
                        "gemini-2.5-flash",
                        true);

        var draft = generator.generate(sampleRequest());
        server.verify();

        assertThat(draft.status()).isEqualTo("AI");
        assertThat(draft.tasks().get(0).resources()).isNotEmpty();
        assertThat(draft.tasks().get(0).resources().get(0).externalUrl())
                .startsWith("https://spring.io/");
        assertThat(draft.suggestedSkills()).contains("Java", "Spring Boot", "PostgreSQL");
    }

    @Test
    void acquisitionKeywordDoesNotTriggerFrontendReactResourcesAndSuggestsMarketingDocs() {
        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid/v1beta").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");
        var marketingRequest =
                new GenerateExperienceDraftRequest(
                        "Manage mobile User Acquisition campaigns on Google Ads, Meta Ads, ASO, and AppsFlyer MMP attribution. Requirements: analyze cohort ROAS.",
                        "User Acquisition (UA) Marketing",
                        "Marketing",
                        "Fresher",
                        "INTRODUCTORY",
                        30,
                        2,
                        null);

        var draft = generator.generate(marketingRequest);

        assertThat(draft.suggestedSkills())
                .contains("User Acquisition", "Google Ads", "Meta Ads", "AppsFlyer", "ASO");
        assertThat(draft.tasks().get(0).resources())
                .extracting("externalUrl")
                .noneMatch(u -> String.valueOf(u).contains("react.dev"))
                .anyMatch(u -> String.valueOf(u).contains("support.google.com"));
    }

    @Test
    void disabledAiRegionForcesFallbackAndLogsTelemetry() {
        var generator =
                new GeminiExperienceDraftGenerator(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid/v1beta").build(),
                        "gemini",
                        "dummy-key-unused",
                        "gemini-2.5-flash");
        List<AiRegionUsageRecord> records = new ArrayList<>();
        generator.setAiRegions(
                new AiFeatureRegionAccess() {
                    @Override
                    public Optional<AiRegionRuntimeConfig> runtimeConfig(String regionKey) {
                        return Optional.of(
                                new AiRegionRuntimeConfig(
                                        AiRegionKey.ENTERPRISE_JD_GENERATOR,
                                        "DISABLED",
                                        "gemini-2.5-flash",
                                        "",
                                        "",
                                        false,
                                        25000));
                    }

                    @Override
                    public void recordUsage(AiRegionUsageRecord record) {
                        records.add(record);
                    }
                });

        var draft = generator.generate(sampleRequest());

        assertThat(draft.status()).isEqualTo("FALLBACK");
        assertThat(draft.fallbackReason()).isEqualTo("AI_DISABLED");
        assertThat(records).hasSize(1);
        assertThat(records.get(0).regionKey()).isEqualTo(AiRegionKey.ENTERPRISE_JD_GENERATOR);
        assertThat(records.get(0).outcome()).isEqualTo("FALLBACK");
    }
}
