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
                        "Build Python RAG and FastAPI services with Prompt Engineering, Docker, and offline eval benchmarks.",
                        "Le Minh Hoa - AI Intern. Skills: Python, FastAPI, RAG, LLM & Prompting, Evaluation.",
                        "Designed hybrid BM25 + pgvector RAG pipeline.",
                        "[]",
                        List.of(),
                        List.of(),
                        true,
                        "minhhoa_cv.pdf");

        // Bare keyword list without action/project depth must NOT blindly score 100%
        assertThat(eval.cvMatchPercent()).isBetween(50, 88);
        assertThat(eval.cvMatchDetails()).isNotNull();
        assertThat(eval.cvMatchDetails().requiredSkillsScore()).isEqualTo(100);
        assertThat(eval.cvMatchDetails().evidenceDepthScore()).isLessThan(40);
        assertThat(eval.cvMatchBreakdown().matchedOnCv())
                .contains("Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation");

        var evidenceRich =
                adapter.evaluateRich(
                        "92",
                        "AI Engineer Intern",
                        "RECRUITMENT",
                        List.of("Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation"),
                        "AI Engineer Intern role: build Python RAG and FastAPI services with Prompt Engineering, Docker, and offline eval benchmarks.",
                        """
                        Le Minh Hoa - AI Engineer Intern (B.Sc. Computer Science, GPA 3.7/4.0)
                        Built a hybrid BM25 and pgvector RAG assistant using Python, FastAPI, Docker, and LLM Prompt Engineering.
                        Evaluated 150 benchmark queries and reduced hallucination rate by 38% via offline faithfulness evals.
                        """,
                        "Designed hybrid BM25 + pgvector RAG pipeline.",
                        "[]",
                        List.of(),
                        List.of(),
                        true,
                        "minhhoa_rich_cv.pdf");

        assertThat(evidenceRich.cvMatchPercent()).isGreaterThan(eval.cvMatchPercent());
        assertThat(evidenceRich.cvMatchDetails().evidenceDepthScore()).isGreaterThanOrEqualTo(60);
        assertThat(evidenceRich.cvMatchDetails().jdHighlights()).isNotEmpty();
        assertThat(evidenceRich.cvMatchDetails().cvHighlights()).isNotEmpty();
    }

    @Test
    void sentenceLevelRubricScorerSelectsDistinctQuotesAndHonestRatings() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        String rubric =
                """
                [
                  {"name":"Retrieval Architecture","description":"Hybrid vector and lexical chunking pipeline design","weightPercent":40},
                  {"name":"Citation Grounding","description":"Abstention rule and source snippet verification","weightPercent":35},
                  {"name":"Offline Evaluation","description":"Benchmark dataset latency and faithfulness metrics","weightPercent":25}
                ]
                """;
        var workSample =
                List.of(
                        new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                .SubmittedTaskEvidence(
                                "1",
                                1,
                                "Design RAG & Grounding Pipeline",
                                "PRACTICAL",
                                List.of(
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.DeliverableEvidence(
                                                "Design Doc",
                                                "TEXT",
                                                """
                                                Designed a hybrid retrieval pipeline combining BM25 lexical search with pgvector cosine chunking.
                                                Added strict source citation verification and explicit abstention when supporting evidence is insufficient.
                                                Measured 92% faithfulness on 120 golden dataset benchmark queries at 310ms p95 latency.
                                                """,
                                                null,
                                                null,
                                                null,
                                                null))));

        var eval =
                adapter.evaluateRich(
                        "93",
                        "AI Engineer Intern",
                        "RECRUITMENT",
                        List.of("RAG", "Python"),
                        "Design RAG pipeline with citations and offline eval.",
                        "Python AI Intern built RAG projects.",
                        "Combined summary",
                        rubric,
                        List.of(),
                        workSample,
                        true,
                        "cv.pdf",
                        15L);

        assertThat(eval.rubricAssessment()).hasSize(3);
        assertThat(eval.rubricAssessment())
                .allSatisfy(
                        item -> {
                            assertThat(item.scoreOutOf10()).isBetween(1, 10);
                            assertThat(item.rating())
                                    .isIn("STRONG", "ADEQUATE", "PARTIAL", "MISSING");
                            assertThat(item.suggestedScore())
                                    .doesNotContain("Verify in work sample");
                            assertThat(item.strengthNote()).isNotBlank();
                            assertThat(item.gapNote()).isNotBlank();
                            assertThat(item.evidenceQuote()).isNotBlank();
                        });
        long distinctQuotes =
                eval.rubricAssessment().stream()
                        .map(
                                edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                                .RubricAssessmentItem
                                        ::evidenceQuote)
                        .distinct()
                        .count();
        assertThat(distinctQuotes).isEqualTo(3);
        assertThat(eval.rubricWeightedScore()).isBetween(50, 100);
        assertThat(eval.workExecutiveSummary()).contains("/100");
    }

    @Test
    void quizSummarySeparatesQuickFactsFromKnowledgeChecks() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        var quizzes =
                List.of(
                        new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                .QuizAnswerEvidence(
                                "HR Quick Quiz",
                                List.of(
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.QuizQuestionAnswer(
                                                "q1",
                                                "When are you available to start?",
                                                List.of("Immediately", "2 weeks"),
                                                "Immediately"),
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.QuizQuestionAnswer(
                                                "q2",
                                                "What is your expected allowance or salary?",
                                                List.of(),
                                                "5M VND/month"),
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.QuizQuestionAnswer(
                                                "q3",
                                                "Why combine BM25 with RAG vector search in PostgreSQL?",
                                                List.of(
                                                        "To combine exact keyword precision with semantic vector recall",
                                                        "To avoid writing SQL"),
                                                "To combine exact keyword precision with semantic vector recall",
                                                "To combine exact keyword precision with semantic vector recall"),
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.QuizQuestionAnswer(
                                                "q4",
                                                "Describe your preferred RAG evaluation trade-off.",
                                                List.of("Precision over recall", "Balanced F1"),
                                                "Balanced F1"))));

        var eval =
                adapter.evaluateRich(
                        "94",
                        "AI Engineer Intern",
                        "RECRUITMENT",
                        List.of("RAG", "PostgreSQL"),
                        "Build PostgreSQL RAG systems.",
                        "AI Intern PostgreSQL RAG",
                        "Built RAG",
                        "[]",
                        quizzes,
                        List.of(),
                        false,
                        null);

        assertThat(eval.quizSummary()).isNotNull();
        assertThat(eval.quizSummary().quickFacts()).hasSize(2);
        assertThat(eval.quizSummary().knowledgeTotal()).isEqualTo(1);
        assertThat(eval.quizSummary().knowledgePassed()).isEqualTo(1);
        assertThat(eval.quizSummary().knowledgeNotes()).hasSize(2);
        assertThat(eval.quizSummary().knowledgeNotes().get(0).verdict()).isEqualTo("CORRECT");
        assertThat(eval.quizSummary().knowledgeNotes().get(1).verdict()).isEqualTo("HR_REVIEW");
        assertThat(eval.quizSummary().knowledgeNotes().get(1).note()).contains("No answer key set");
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
                        "Backend Engineer role building Java and Spring Boot APIs.",
                        "Backend Engineer experienced in designing and deploying Java 17 and Spring Boot microservices with PostgreSQL, handling 200 requests/sec.",
                        "Submitted webhook solution.",
                        "[]",
                        List.of(),
                        List.of(),
                        true,
                        "cv.pdf",
                        42L);

        assertThat(eval.provenance()).isEqualTo("FALLBACK");
        assertThat(eval.cvMatchPercent()).isBetween(65, 100);
        assertThat(eval.cvMatchDetails()).isNotNull();
        assertThat(logged).hasSize(1);
        assertThat(logged.get(0).regionKey()).isEqualTo(AiRegionKey.HR_FIT_EVALUATION);
        assertThat(logged.get(0).outcome()).isEqualTo("FALLBACK");
        assertThat(logged.get(0).referenceId()).isEqualTo("enrollment:99");
        assertThat(logged.get(0).enterpriseId()).isEqualTo(42L);
        assertThat(logged.get(0).provenance()).isEqualTo("FALLBACK");
    }

    @Test
    void draftFeedbackIncorporatesPersistedRubricStrengthsGapsAndWorkTakeaway() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");
        var eval =
                new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                        .ApplicationEvaluation(
                        "88",
                        85,
                        new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                .CvMatchBreakdown(List.of("Java"), List.of()),
                        List.of("Submitted backend API"),
                        List.of(
                                new edu.hcmute.careersim.simulation.dto
                                        .ApplicationEvaluationContracts.RubricAssessmentItem(
                                        "API Error Handling",
                                        50,
                                        "9/10",
                                        "Used RFC7807 ProblemDetail",
                                        null,
                                        9,
                                        "STRONG",
                                        "Consistent HTTP status mapping"),
                                new edu.hcmute.careersim.simulation.dto
                                        .ApplicationEvaluationContracts.RubricAssessmentItem(
                                        "Caching Strategy",
                                        50,
                                        "5/10",
                                        null,
                                        "Missing Redis TTL invalidation details",
                                        5,
                                        "PARTIAL",
                                        null)),
                        List.of("Walk through idempotency"),
                        null,
                        "PENDING",
                        null,
                        "AI",
                        java.time.Instant.now(),
                        "HIGH_FIT",
                        "Strong backend candidate",
                        "Strong transactional idempotency implementation",
                        null,
                        List.of(),
                        List.of(),
                        true,
                        "cv.pdf",
                        null,
                        null);

        String shortlistedDraft = adapter.draftFeedback("Backend Engineer", "SHORTLISTED", eval);
        assertThat(shortlistedDraft)
                .contains("invite you to an interview")
                .contains("API Error Handling")
                .contains("Consistent HTTP status mapping")
                .contains("Strong transactional idempotency implementation")
                .contains("Caching Strategy")
                .contains("Missing Redis TTL invalidation details");

        String rejectedDraft = adapter.draftFeedback("Backend Engineer", "NOT_SUITABLE", eval);
        assertThat(rejectedDraft)
                .contains("moving forward with other candidates")
                .contains("API Error Handling")
                .contains("Caching Strategy")
                .contains("Missing Redis TTL invalidation details");
    }

    @Test
    void nonAnswerWorkSamplesNeverMatchTaskTitlesAndScoreZeroToOneMissing() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        String rubric =
                """
                [
                  {"name":"Grounding & validation rigor","description":"Cite source snippets and prevent hallucination","weightPercent":60},
                  {"name":"Schema & edge-case checks","description":"Validate payloads and abstention paths","weightPercent":40}
                ]
                """;
        var workSample =
                List.of(
                        new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                .SubmittedTaskEvidence(
                                "1",
                                1,
                                "Design grounding & schema validation guardrails",
                                "PRACTICAL",
                                List.of(
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.DeliverableEvidence(
                                                "Grounding & Validation Rigor Spec",
                                                "TEXT",
                                                "i dont know",
                                                null,
                                                null,
                                                null,
                                                null))),
                        new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                .SubmittedTaskEvidence(
                                "2",
                                2,
                                "Implement schema & edge-case benchmark checks",
                                "PRACTICAL",
                                List.of(
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.DeliverableEvidence(
                                                "Benchmark Design",
                                                "TEXT",
                                                "không biết",
                                                null,
                                                null,
                                                null,
                                                null))));

        var eval =
                adapter.evaluateRich(
                        "95",
                        "AI Engineer Intern",
                        "RECRUITMENT",
                        List.of("Python", "RAG", "LLM"),
                        "Build grounded Python RAG APIs.",
                        "",
                        "Design grounding & schema validation guardrails (Spec): i dont know",
                        rubric,
                        List.of(),
                        workSample,
                        false,
                        null,
                        15L);

        assertThat(eval.rubricWeightedScore()).isLessThanOrEqualTo(15);
        assertThat(eval.fitSignal()).isEqualTo("NEEDS_REVIEW");
        assertThat(eval.rubricAssessment())
                .hasSize(2)
                .allSatisfy(
                        item -> {
                            assertThat(item.scoreOutOf10()).isLessThanOrEqualTo(1);
                            assertThat(item.rating()).isEqualTo("MISSING");
                            assertThat(item.evidenceQuote()).isEqualTo("i dont know");
                            assertThat(item.strengthNote())
                                    .contains("No substantive technical evidence");
                        });
        assertThat(eval.cvMatchPercent()).isIn(null, 0);
    }

    @Test
    void incorrectKeyedQuizGradeAndUnkeyedQuizNeverInflatesPassedCount() {
        var adapter =
                new ApplicationEvaluationAiAdapter(
                        objectMapper,
                        RestClient.builder().baseUrl("https://example.invalid").build(),
                        "disabled",
                        "",
                        "gemini-2.5-flash");

        var quizzes =
                List.of(
                        new edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                .QuizAnswerEvidence(
                                "Technical & HR Quiz",
                                List.of(
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.QuizQuestionAnswer(
                                                "q1",
                                                "Which PostgreSQL index fits pgvector similarity?",
                                                List.of("HNSW / IVFFlat", "Bitmap-only"),
                                                "Bitmap-only",
                                                "HNSW / IVFFlat"),
                                        new edu.hcmute.careersim.simulation.dto
                                                .ApplicationEvaluationContracts.QuizQuestionAnswer(
                                                "q2",
                                                "Which architecture do you enjoy most and why?",
                                                List.of("Microservices", "Modular Monolith"),
                                                "Modular Monolith for fast iteration"))));

        var eval =
                adapter.evaluateRich(
                        "96",
                        "Backend Engineer",
                        "RECRUITMENT",
                        List.of("PostgreSQL"),
                        "PostgreSQL performance engineering.",
                        "PostgreSQL engineer",
                        "Designed B-tree and HNSW indexing benchmarks with p95 under 20ms.",
                        "[]",
                        quizzes,
                        List.of(),
                        true,
                        "cv.pdf",
                        15L);

        assertThat(eval.quizSummary().knowledgeTotal()).isEqualTo(1);
        assertThat(eval.quizSummary().knowledgePassed()).isZero();
        assertThat(eval.quizSummary().knowledgeNotes())
                .extracting(
                        edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts
                                        .QuizKnowledgeItem
                                ::verdict)
                .containsExactly("INCORRECT", "HR_REVIEW");
    }
}
