package edu.hcmute.careersim.simulation.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.simulation.dto.ExperienceGeneratorContracts.GenerateExperienceDraftRequest;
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
}
