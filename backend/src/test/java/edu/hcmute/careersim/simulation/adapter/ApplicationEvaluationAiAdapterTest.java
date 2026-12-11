package edu.hcmute.careersim.simulation.adapter;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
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

    @Test
    void tokenAwareMatchingSupportsAiEngineerInternCompoundSkillsAndSynonyms() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        var eval =
                adapter.evaluateRich(
                        "91",
                        "AI Engineer Intern",
                        "RECRUITMENT",
                        List.of("Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation"),
                        "Build Python RAG and FastAPI services with Prompt Engineering and offline eval benchmarks.",
                        "Le Minh Hoa - Backend/AI Intern. Skills: Python 3.11, Fast API, Prompt Engineering, Retrieval-Augmented Generation, Offline Eval harness, Docker.",
                        "Designed hybrid BM25 + pgvector RAG pipeline.",
                        "[]",
                        List.of(),
                        List.of(),
                        true,
                        "minhhoa_cv.pdf");

        assertThat(eval.cvMatchPercent()).isEqualTo(100);
        assertThat(eval.cvMatchBreakdown().matchedOnCv())
                .containsExactly("Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation");
        assertThat(eval.cvMatchBreakdown().missingOnCvOrVerifyInWorkSample()).isEmpty();
    }

    @Test
    void shortTokenBoundariesPreventFalsePositivesOnEmailOrGood() {
        String norm =
                ApplicationEvaluationAiAdapter.normalizeForMatch(
                        "Send me an email for good feedback.");
        assertThat(ApplicationEvaluationAiAdapter.containsSkillKeyword(norm, "AI")).isFalse();
        assertThat(ApplicationEvaluationAiAdapter.containsSkillKeyword(norm, "Go")).isFalse();

        String techNorm =
                ApplicationEvaluationAiAdapter.normalizeForMatch(
                        "Experienced in Go, AI services, and C# backend APIs.");
        assertThat(ApplicationEvaluationAiAdapter.containsSkillKeyword(techNorm, "AI")).isTrue();
        assertThat(ApplicationEvaluationAiAdapter.containsSkillKeyword(techNorm, "Go")).isTrue();
        assertThat(ApplicationEvaluationAiAdapter.containsSkillKeyword(techNorm, "C#")).isTrue();
    }

    @Test
    void disabledAiRegionForcesFallbackAndLogsTelemetry() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "gemini",
                        "dummy-key-should-not-be-called",
                        "gemini-2.5-flash");
        List<AiRegionUsageRecord> logged = new ArrayList<>();
        adapter.setAiRegions(
                new AiFeatureRegionAccess() {
                    @Override
                    public Optional<AiRegionRuntimeConfig> runtimeConfig(String regionKey) {
                        return Optional.of(
                                new AiRegionRuntimeConfig(
                                        AiRegionKey.HR_FIT_EVALUATION,
                                        "DISABLED",
                                        "gemini-2.5-flash",
                                        "",
                                        "",
                                        false,
                                        25000));
                    }

                    @Override
                    public void recordUsage(AiRegionUsageRecord record) {
                        logged.add(record);
                    }
                });

        var eval =
                adapter.evaluateRich(
                        "99",
                        "Backend Engineer",
                        "RECRUITMENT",
                        List.of("Java", "Spring Boot"),
                        "Java Spring Boot role.",
                        "Java 17 and Spring Boot developer.",
                        "Submitted webhook solution.",
                        "[]",
                        List.of(),
                        List.of(),
                        true,
                        "cv.pdf");

        assertThat(eval.provenance()).isEqualTo("FALLBACK");
        assertThat(eval.cvMatchPercent()).isEqualTo(100);
        assertThat(logged).hasSize(1);
        assertThat(logged.get(0).regionKey()).isEqualTo(AiRegionKey.HR_FIT_EVALUATION);
        assertThat(logged.get(0).outcome()).isEqualTo("FALLBACK");
        assertThat(logged.get(0).referenceId()).isEqualTo("enrollment:99");
    }
}
