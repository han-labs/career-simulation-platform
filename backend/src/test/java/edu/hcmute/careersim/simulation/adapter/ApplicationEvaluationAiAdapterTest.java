package edu.hcmute.careersim.simulation.adapter;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class ApplicationEvaluationAiAdapterTest {
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    @Test
    void stripPiiRedactsEmailsAndVietnamesePhoneNumbers() {
        String raw = "Contact me at nguyen.an@example.com or 0901234567 / +84 912 345 678.";
        String cleaned = ApplicationEvaluationAiAdapter.stripPii(raw);

        assertThat(cleaned).doesNotContain("nguyen.an@example.com");
        assertThat(cleaned).doesNotContain("0901234567");
        assertThat(cleaned).contains("[EMAIL_REDACTED]");
        assertThat(cleaned).contains("[PHONE_REDACTED]");
    }

    @Test
    void disabledProviderFallsBackDeterministicallyWithoutVerdict() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        var eval =
                adapter.evaluate(
                        "88",
                        "Backend Engineer",
                        "Spring Boot API",
                        "Implemented idempotency key.",
                        "[]");

        assertThat(eval.provenance()).isEqualTo("FALLBACK");
        assertThat(eval.hrDecision()).isEqualTo("PENDING");
        assertThat(eval.objectiveWorkSummary()).isNotEmpty();
    }

    @Test
    void draftFeedbackSupportsShortlistedAndNotSuitable() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        assertThat(adapter.draftFeedback("Java Engineer", "SHORTLISTED"))
                .contains("invite you to an interview");
        assertThat(adapter.draftFeedback("Java Engineer", "NOT_SUITABLE"))
                .contains("moving forward with other candidates");
    }
}
