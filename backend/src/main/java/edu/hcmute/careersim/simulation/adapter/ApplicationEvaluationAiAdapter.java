package edu.hcmute.careersim.simulation.adapter;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiProviderHttpClient;
import edu.hcmute.careersim.common.ai.AiQuotaGuard;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Anti-bias 3-pillar evaluation adapter: strips PII before calling Gemini, evaluates CV-vs-JD,
 * practical work sample, and screening quiz deterministically when AI is unavailable or fails.
 */
@Component
public class ApplicationEvaluationAiAdapter {
    private static final Logger log = LoggerFactory.getLogger(ApplicationEvaluationAiAdapter.class);
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE_PATTERN =
            Pattern.compile("(?:\\+?84|0)(?:[\\s.-]?\\d){8,10}");
    private static final Map<String, List<String>> SKILL_SYNONYMS = buildSkillSynonyms();
    private static final Set<String> SKILL_STOPWORDS =
            Set.of(
                    "and",
                    "or",
                    "with",
                    "the",
                    "for",
                    "of",
                    "in",
                    "to",
                    "a",
                    "an",
                    "on",
                    "at",
                    "by",
                    "from",
                    "using",
                    "based",
                    "basic",
                    "strong",
                    "experience",
                    "skills",
                    "knowledge",
                    "systems",
                    "tools",
                    "engineering",
                    "development");
    private static final List<String> COMMON_IT_SKILLS =
            List.of(
                    "Java",
                    "Spring Boot",
                    "PostgreSQL",
                    "SQL",
                    "MySQL",
                    "MongoDB",
                    "Redis",
                    "REST API",
                    "GraphQL",
                    "Microservices",
                    "React",
                    "Next.js",
                    "TypeScript",
                    "JavaScript",
                    "HTML",
                    "CSS",
                    "Node.js",
                    "NestJS",
                    "Python",
                    "FastAPI",
                    "Django",
                    "Flask",
                    "PyTorch",
                    "TensorFlow",
                    "LLM & Prompting",
                    "RAG",
                    "Evaluation",
                    "MLOps",
                    "Agentic Systems",
                    "Vector DB",
                    "Docker",
                    "Kubernetes",
                    "CI/CD",
                    "Git",
                    "AWS",
                    "GCP",
                    "Azure",
                    "Linux",
                    "JUnit",
                    "Playwright",
                    "Selenium",
                    "Figma",
                    "Scrum",
                    "Pydantic",
                    "LangChain",
                    "LangGraph",
                    "OpenAI",
                    "Gemini",
                    "Chunking",
                    "Reranking",
                    "Hybrid Search",
                    "BM25",
                    "Maven",
                    "Gradle",
                    "Kafka",
                    "RabbitMQ",
                    "JWT",
                    "OAuth",
                    "gRPC",
                    "REST",
                    "pgvector");
    private static final List<String> ROLE_AND_SENIORITY_TOKENS =
            List.of(
                    "intern",
                    "fresher",
                    "junior",
                    "mid",
                    "middle",
                    "senior",
                    "lead",
                    "principal",
                    "ai",
                    "ml",
                    "machine learning",
                    "backend",
                    "frontend",
                    "fullstack",
                    "full-stack",
                    "data",
                    "qa",
                    "devops",
                    "cloud",
                    "mobile",
                    "android",
                    "ios",
                    "security");
    private static final Set<String> EVIDENCE_ACTION_VERBS =
            Set.of(
                    "built",
                    "designed",
                    "implemented",
                    "engineered",
                    "developed",
                    "deployed",
                    "reduced",
                    "improved",
                    "increased",
                    "measured",
                    "evaluated",
                    "benchmarked",
                    "tested",
                    "automated",
                    "architected",
                    "optimized",
                    "integrated",
                    "created",
                    "led",
                    "shipped",
                    "pipeline",
                    "production",
                    "capstone",
                    "thesis",
                    "internship");
    private static final Pattern METRIC_SIGNAL_PATTERN =
            Pattern.compile(
                    "(?:\\b\\d+(?:\\.\\d+)?\\s*(?:[\\p{L}-]{2,15}\\s+)?(?:rps|qps|users|requests|docs|chunks|queries|tests)\\b|\\b\\d+(?:\\.\\d+)?\\s*(?:ms|s|x|k|m)\\b|\\b\\d+(?:\\.\\d+)?%)");

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final RestClient.Builder restClientBuilder;
    private final String provider;
    private final String apiKey;
    private final String model;
    private AiFeatureRegionAccess aiRegions;
    private AiQuotaGuard quotaGuard;

    @Autowired
    public ApplicationEvaluationAiAdapter(
            ObjectMapper objectMapper,
            RestClient.Builder restClientBuilder,
            @Value("${app.ai.provider:disabled}") String provider,
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String model,
            @Value("${app.ai.gemini.base-url:https://generativelanguage.googleapis.com/v1beta}")
                    String baseUrl,
            @Value("${app.ai.timeout-seconds:15}") int timeoutSeconds) {
        this.objectMapper = objectMapper;
        this.restClientBuilder = restClientBuilder;
        this.restClient = buildClient(restClientBuilder, baseUrl, timeoutSeconds);
        this.provider = provider == null ? "disabled" : provider.trim();
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model == null || model.isBlank() ? "gemini-2.5-flash" : model.trim();
    }

    ApplicationEvaluationAiAdapter(
            ObjectMapper objectMapper,
            RestClient restClient,
            String provider,
            String apiKey,
            String model) {
        this.objectMapper = objectMapper;
        this.restClientBuilder = RestClient.builder();
        this.restClient = restClient;
        this.provider = provider == null ? "disabled" : provider.trim();
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model == null || model.isBlank() ? "gemini-2.5-flash" : model.trim();
    }

    @Autowired(required = false)
    public void setAiRegions(AiFeatureRegionAccess aiRegions) {
        this.aiRegions = aiRegions;
    }

    @Autowired(required = false)
    public void setQuotaGuard(AiQuotaGuard quotaGuard) {
        this.quotaGuard = quotaGuard;
    }

    public int estimateDeterministicCvMatch(
            List<String> jdSkills, String jobDescription, String cvEvidenceText) {
        return computeCvMatchDetails("", jdSkills, jobDescription, cvEvidenceText).overallScore();
    }

    public CvMatchDetails computeCvMatchDetails(
            String targetRole,
            List<String> jdSkills,
            String jobDescription,
            String cvEvidenceText) {
        List<String> requiredSkills = resolveRequiredCoreSkills(jdSkills, jobDescription);
        List<String> secondaryTools = extractSecondaryStack(jobDescription, requiredSkills);
        String cvClean = stripPii(nonNull(cvEvidenceText));
        String cvNorm = normalizeForMatch(cvClean);
        if (cvNorm.isBlank()) {
            return new CvMatchDetails(
                    0,
                    0,
                    0,
                    0,
                    0,
                    List.of(),
                    List.of(),
                    List.copyOf(requiredSkills),
                    List.of(),
                    List.of(),
                    "No CV content or profile summary available for ATS comparison.");
        }

        List<String> matched = new ArrayList<>();
        List<String> partial = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        double requiredEarned = 0.0;
        for (String skill : requiredSkills) {
            SkillMatchOutcome outcome = evaluateSkillMatch(cvNorm, skill);
            if (outcome == SkillMatchOutcome.FULL) {
                matched.add(skill);
                requiredEarned += 1.0;
            } else if (outcome == SkillMatchOutcome.PARTIAL) {
                partial.add(skill);
                requiredEarned += 0.6;
            } else {
                missing.add(skill);
            }
        }
        int requiredScore =
                requiredSkills.isEmpty()
                        ? 0
                        : (int) Math.round((requiredEarned * 100.0) / requiredSkills.size());

        List<String> secondaryMatched = new ArrayList<>();
        List<String> secondaryMissing = new ArrayList<>();
        for (String tool : secondaryTools) {
            if (containsSkillKeyword(cvNorm, tool)) {
                secondaryMatched.add(tool);
            } else {
                secondaryMissing.add(tool);
            }
        }
        int secondaryScore =
                secondaryTools.isEmpty()
                        ? requiredScore
                        : (int)
                                Math.round(
                                        (secondaryMatched.size() * 100.0) / secondaryTools.size());

        int roleScore = computeRoleAlignmentScore(targetRole, jobDescription, cvNorm);
        List<String> allMatchedTerms = new ArrayList<>(matched);
        allMatchedTerms.addAll(partial);
        allMatchedTerms.addAll(secondaryMatched);
        int depthScore = computeEvidenceDepthScore(cvClean, cvNorm, allMatchedTerms);

        double weighted =
                requiredSkills.isEmpty() && secondaryTools.isEmpty()
                        ? roleScore * 0.60 + depthScore * 0.40
                        : requiredScore * 0.50
                                + secondaryScore * 0.15
                                + roleScore * 0.20
                                + depthScore * 0.15;
        if (!requiredSkills.isEmpty()
                && matched.isEmpty()
                && partial.isEmpty()
                && secondaryMatched.isEmpty()) {
            weighted = isNonAnswerOrLowEffort(cvClean, targetRole) ? 0.0 : Math.min(weighted, 15.0);
        } else if (depthScore <= 15 && !requiredSkills.isEmpty()) {
            weighted = Math.min(weighted, 82.0);
        }
        int overallScore = Math.max(0, Math.min(100, (int) Math.round(weighted)));

        List<String> jdCheckTerms = new ArrayList<>(requiredSkills);
        jdCheckTerms.addAll(secondaryTools);
        List<HighlightSnippet> jdHighlights =
                extractHighlights(nonNull(jobDescription), jdCheckTerms, 6);
        List<HighlightSnippet> cvHighlights = extractHighlights(cvClean, allMatchedTerms, 6);

        for (String secMiss : secondaryMissing) {
            if (missing.size() < 8) {
                missing.add(secMiss + " (JD stack)");
            }
        }

        String methodology =
                "Weighted 4-factor ATS: 50% Core Skills ("
                        + requiredScore
                        + "%), 15% Secondary Stack ("
                        + secondaryScore
                        + "%), 20% Role & Seniority ("
                        + roleScore
                        + "%), 15% Evidence Depth ("
                        + depthScore
                        + "%).";
        return new CvMatchDetails(
                overallScore,
                requiredScore,
                secondaryScore,
                roleScore,
                depthScore,
                List.copyOf(matched),
                List.copyOf(partial),
                List.copyOf(missing),
                jdHighlights,
                cvHighlights,
                methodology);
    }

    private static RestClient buildClient(
            RestClient.Builder builder, String baseUrl, int timeoutSeconds) {
        var httpClient =
                HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(5))
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
        var rf = new JdkClientHttpRequestFactory(httpClient);
        rf.setReadTimeout(Duration.ofSeconds(Math.max(3, Math.min(timeoutSeconds, 30))));
        return builder.baseUrl(baseUrl == null ? "" : baseUrl.trim()).requestFactory(rf).build();
    }

    public static String stripPii(String input) {
        if (input == null || input.isBlank()) return "";
        String cleaned = EMAIL_PATTERN.matcher(input).replaceAll("[EMAIL_REDACTED]");
        return PHONE_PATTERN.matcher(cleaned).replaceAll("[PHONE_REDACTED]");
    }

    public ApplicationEvaluation evaluate(
            String enrollmentId,
            String targetRole,
            String jobDescription,
            String workSampleText,
            String rubricJson) {
        return evaluateRich(
                enrollmentId,
                targetRole,
                "RECRUITMENT",
                List.of(),
                jobDescription,
                "",
                workSampleText,
                rubricJson,
                List.of(),
                List.of(),
                false,
                null);
    }

    public ApplicationEvaluation evaluateRich(
            String enrollmentId,
            String targetRole,
            String experienceMode,
            List<String> jdSkills,
            String jobDescription,
            String cvEvidenceText,
            String workSampleText,
            String rubricJson,
            List<QuizAnswerEvidence> quizAnswers,
            List<SubmittedTaskEvidence> originalWorkSample,
            boolean hasCv,
            String cvFileName) {
        return evaluateRich(
                enrollmentId,
                targetRole,
                experienceMode,
                jdSkills,
                jobDescription,
                cvEvidenceText,
                workSampleText,
                rubricJson,
                quizAnswers,
                originalWorkSample,
                hasCv,
                cvFileName,
                null);
    }

    public ApplicationEvaluation evaluateRich(
            String enrollmentId,
            String targetRole,
            String experienceMode,
            List<String> jdSkills,
            String jobDescription,
            String cvEvidenceText,
            String workSampleText,
            String rubricJson,
            List<QuizAnswerEvidence> quizAnswers,
            List<SubmittedTaskEvidence> originalWorkSample,
            boolean hasCv,
            String cvFileName,
            Long enterpriseId) {
        long startedAtNanos = System.nanoTime();
        Optional<AiRegionRuntimeConfig> regionConfig =
                aiRegions == null
                        ? Optional.empty()
                        : aiRegions.runtimeConfig(AiRegionKey.HR_FIT_EVALUATION);
        EffectiveRuntime runtime = resolveRuntime(regionConfig);
        if (!runtime.enabled()
                || runtime.apiKey().isBlank()
                || (quotaGuard != null && !quotaGuard.tryConsume(null))) {
            ApplicationEvaluation fallback =
                    deterministicFallback(
                            enrollmentId,
                            targetRole,
                            experienceMode,
                            jdSkills,
                            jobDescription,
                            cvEvidenceText,
                            workSampleText,
                            rubricJson,
                            quizAnswers,
                            originalWorkSample,
                            hasCv,
                            cvFileName);
            recordTelemetry(
                    runtime.disabledByConfig() ? "DISABLED" : "FALLBACK",
                    "deterministic-rubric-v3",
                    "FALLBACK",
                    elapsedMs(startedAtNanos),
                    enrollmentId,
                    "3-pillar fit evaluation (CV match "
                            + (fallback.cvMatchPercent() == null
                                    ? "N/A"
                                    : fallback.cvMatchPercent() + "%")
                            + ")",
                    enterpriseId,
                    null,
                    null,
                    null,
                    "FALLBACK");
            return fallback;
        }
        try {
            String safeCv = stripPii(cvEvidenceText);
            String safeWork = stripPii(workSampleText);
            String safeQuiz = stripPii(formatQuizAnswers(quizAnswers));
            String prompt =
                    """
                    You are an objective, anti-bias technical recruitment evaluator.
                    Synthesize three pillars against the JD & Rubric: (1) Weighted 4-factor CV vs JD match, (2) Practical Job Explore deliverables scored strictly per rubric criterion, and (3) HR Screening Quiz split into logistics quick facts vs knowledge checks.
                    Do NOT make a hiring decision; provide evidence-grounded signals only.
                    CRITICAL RUBRIC RULE: Grade ONLY the candidate's actual written/submitted deliverable body — NEVER award points or quote keywords from task titles, prompt instructions, or boilerplate headers. If the candidate submits blank, placeholder, filler, refusal, or low-effort text (such as "i dont know", "idk", "không biết", "n/a", "test", or repeats the prompt), score strictly 0 or 1 out of 10 with rating "MISSING" and quote the literal filler honestly.
                    Return ONLY a valid JSON object matching this schema:
                    {
                      "cvMatchPercent": 78,
                      "matchedOnCv": ["Python", "RAG"],
                      "missingOnCvOrVerifyInWorkSample": ["Distributed tracing"],
                      "cvMatchDetails": {
                        "overallScore": 78,
                        "requiredSkillsScore": 85,
                        "secondaryToolsScore": 70,
                        "roleAlignmentScore": 80,
                        "evidenceDepthScore": 68,
                        "matchedKeywords": ["Python", "RAG"],
                        "partialKeywords": ["LLM & Prompting"],
                        "missingKeywords": ["Docker"],
                        "jdHighlights": [{"text": "snippet from JD", "matchedTerms": ["Python"]}],
                        "cvHighlights": [{"text": "snippet from CV project", "matchedTerms": ["Python"]}],
                        "methodologyNote": "4-factor hybrid ATS breakdown summary"
                      },
                      "workTakeaway": "1-2 sentence objective summary of completed practical deliverables.",
                      "workExecutiveSummary": "2-3 sentence executive synthesis referencing rubric score, strengths, and probes.",
                      "objectiveWorkSummary": ["factual observation 1", "factual observation 2"],
                      "rubricAssessment": [
                        {
                          "criterionName": "exact criterion name from rubric",
                          "weightPercent": 40,
                          "scoreOutOf10": 8,
                          "rating": "STRONG | ADEQUATE | PARTIAL | MISSING",
                          "suggestedScore": "Strong",
                          "evidenceQuote": "distinct verbatim sentence from candidate work specifically demonstrating this criterion",
                          "strengthNote": "concise strength specifically referencing candidate evidence",
                          "gapNote": "concrete gap or probe question for this criterion"
                        }
                      ],
                      "quizSummary": {
                        "quickFacts": [{"label": "Availability", "value": "Immediately"}],
                        "knowledgeTotal": 1,
                        "knowledgePassed": 1,
                        "knowledgeNotes": [{"question": "question text", "selectedAnswer": "answer", "verdict": "CORRECT | INCORRECT | HR_REVIEW", "note": "brief reasoning note"}],
                        "summary": "1 sentence quiz summary"
                      },
                      "quizTakeaway": "Brief summary of Screening Quiz responses or note if absent.",
                      "fitSignal": "HIGH_FIT | MODERATE_FIT | NEEDS_REVIEW",
                      "fitSummary": "Balanced reference-only synthesis across CV, Explore work, and Quiz.",
                      "suggestedInterviewQuestions": ["question 1", "question 2"]
                    }

                    Target role: %s
                    Experience mode: %s
                    Required JD skills: %s
                    JD: %s
                    Rubric: %s
                    Candidate CV / Profile excerpt (PII stripped): %s
                    Practical Work Sample (PII stripped): %s
                    Screening Quiz answers (PII stripped): %s
                    """
                            .formatted(
                                    nonNull(targetRole),
                                    nonNull(experienceMode),
                                    jdSkills == null ? "[]" : jdSkills.toString(),
                                    truncate(nonNull(jobDescription), 5000),
                                    nonNull(rubricJson).isBlank() ? "[]" : rubricJson,
                                    truncate(safeCv, 8000),
                                    truncate(safeWork, 8000),
                                    truncate(safeQuiz, 3000));

            String rawText;
            Integer promptTokens;
            Integer completionTokens;
            BigDecimal estimatedCostUsd;
            if (runtime.useInjectedDefaultGeminiClient()) {
                JsonNode response =
                        restClient
                                .post()
                                .uri("/models/{model}:generateContent", runtime.modelName())
                                .header("x-goog-api-key", runtime.apiKey())
                                .contentType(MediaType.APPLICATION_JSON)
                                .body(
                                        Map.of(
                                                "contents",
                                                List.of(
                                                        Map.of(
                                                                "role",
                                                                "user",
                                                                "parts",
                                                                List.of(Map.of("text", prompt)))),
                                                "generationConfig",
                                                Map.of(
                                                        "responseMimeType",
                                                        "application/json",
                                                        "temperature",
                                                        0.2,
                                                        "maxOutputTokens",
                                                        3000)))
                                .retrieve()
                                .body(JsonNode.class);

                rawText =
                        response == null
                                ? ""
                                : response.path("candidates")
                                        .path(0)
                                        .path("content")
                                        .path("parts")
                                        .path(0)
                                        .path("text")
                                        .asText("");
                JsonNode usage = response == null ? null : response.path("usageMetadata");
                promptTokens =
                        usage != null && usage.hasNonNull("promptTokenCount")
                                ? usage.path("promptTokenCount").asInt()
                                : AiProviderHttpClient.estimateTokens(prompt);
                completionTokens =
                        usage != null && usage.hasNonNull("candidatesTokenCount")
                                ? usage.path("candidatesTokenCount").asInt()
                                : AiProviderHttpClient.estimateTokens(rawText);
                estimatedCostUsd =
                        AiProviderHttpClient.estimateCostUsd(
                                "GEMINI", runtime.modelName(), promptTokens, completionTokens);
            } else {
                AiProviderHttpClient.CompletionResult completion =
                        AiProviderHttpClient.generateCompletion(
                                restClientBuilder,
                                runtime.provider(),
                                runtime.baseUrl(),
                                runtime.apiKey(),
                                runtime.modelName(),
                                prompt,
                                true,
                                0.2,
                                3000,
                                runtime.timeoutMs());
                rawText = completion.content();
                promptTokens = completion.promptTokens();
                completionTokens = completion.completionTokens();
                estimatedCostUsd = completion.estimatedCostUsd();
            }
            JsonNode parsed = objectMapper.readTree(AiProviderHttpClient.stripCodeFence(rawText));
            if (!parsed.isObject()) {
                throw new IllegalStateException("Malformed AI JSON payload.");
            }
            ApplicationEvaluation detBaseline =
                    deterministicFallback(
                            enrollmentId,
                            targetRole,
                            experienceMode,
                            jdSkills,
                            jobDescription,
                            cvEvidenceText,
                            workSampleText,
                            rubricJson,
                            quizAnswers,
                            originalWorkSample,
                            hasCv,
                            cvFileName);

            CvMatchDetails aiCvDetails = parseAiCvMatchDetails(parsed.path("cvMatchDetails"));
            CvMatchDetails effectiveCvDetails =
                    aiCvDetails != null ? aiCvDetails : detBaseline.cvMatchDetails();

            int match = Math.max(0, Math.min(100, parsed.path("cvMatchPercent").asInt(-1)));
            if (match < 0 && effectiveCvDetails != null) {
                match = effectiveCvDetails.overallScore();
            } else if (match <= 0
                    && hasCv
                    && cvEvidenceText != null
                    && !cvEvidenceText.isBlank()
                    && detBaseline.cvMatchPercent() != null
                    && detBaseline.cvMatchPercent() > 0) {
                match = detBaseline.cvMatchPercent();
                effectiveCvDetails = detBaseline.cvMatchDetails();
            }
            if (match < 0) match = 0;

            List<String> matchedOnCv = stringList(parsed.path("matchedOnCv"));
            List<String> missingOnCv = stringList(parsed.path("missingOnCvOrVerifyInWorkSample"));
            if (matchedOnCv.isEmpty() && effectiveCvDetails != null) {
                matchedOnCv = effectiveCvDetails.matchedKeywords();
            }
            if (missingOnCv.isEmpty() && effectiveCvDetails != null) {
                missingOnCv = effectiveCvDetails.missingKeywords();
            }
            var breakdown = new CvMatchBreakdown(matchedOnCv, missingOnCv);

            List<RubricAssessmentItem> rubricItems =
                    parseAiRubricItems(
                            parsed.path("rubricAssessment"), detBaseline.rubricAssessment());
            boolean enforceNonAnswerCeiling =
                    !"CV_ONLY".equals(experienceMode)
                            && hasWorkEvidenceInputs(originalWorkSample, workSampleText)
                            && areAllDeliverablesNonAnswers(originalWorkSample, workSampleText);
            if (enforceNonAnswerCeiling) {
                rubricItems =
                        applyNonAnswerCeiling(
                                rubricItems,
                                detBaseline.rubricAssessment(),
                                originalWorkSample,
                                workSampleText);
            }
            Integer rubricWeightedScore = computeWeightedRubricScore(rubricItems);
            if (rubricWeightedScore == null) {
                rubricWeightedScore = detBaseline.rubricWeightedScore();
            }

            String workExecutiveSummary = parsed.path("workExecutiveSummary").asText("").strip();
            if (workExecutiveSummary.isBlank() || enforceNonAnswerCeiling) {
                workExecutiveSummary = detBaseline.workExecutiveSummary();
            }

            QuizEvaluationSummary aiQuizSummary =
                    parseAiQuizSummary(parsed.path("quizSummary"), detBaseline.quizSummary());

            String workTakeaway = parsed.path("workTakeaway").asText("").strip();
            if (workTakeaway.isBlank() || enforceNonAnswerCeiling) {
                workTakeaway = detBaseline.workTakeaway();
            }
            String quizTakeaway = parsed.path("quizTakeaway").asText("").strip();
            if (quizTakeaway.isBlank()
                    || (detBaseline.quizSummary() != null
                            && !detBaseline.quizSummary().knowledgeNotes().isEmpty())) {
                quizTakeaway = detBaseline.quizTakeaway();
            }
            List<String> objSummary = stringList(parsed.path("objectiveWorkSummary"));
            if (objSummary.isEmpty()) objSummary = detBaseline.objectiveWorkSummary();
            List<String> probes = stringList(parsed.path("suggestedInterviewQuestions"));
            if (probes.isEmpty()) probes = detBaseline.suggestedInterviewQuestions();

            String fitSignal = normalizeFitSignal(parsed.path("fitSignal").asText(""), match);
            if (enforceNonAnswerCeiling) {
                fitSignal = "NEEDS_REVIEW";
            }
            String fitSummary = parsed.path("fitSummary").asText("").strip();
            if (fitSummary.isBlank()) {
                fitSummary =
                        "Reference-only evaluation combining weighted CV coverage ("
                                + match
                                + "%), submitted deliverables, and screening quiz signals.";
            }
            var result =
                    new ApplicationEvaluation(
                            enrollmentId,
                            match,
                            breakdown,
                            objSummary,
                            rubricItems,
                            probes,
                            null,
                            "PENDING",
                            null,
                            "AI",
                            Instant.now(),
                            fitSignal,
                            fitSummary,
                            workTakeaway,
                            quizTakeaway,
                            quizAnswers == null ? List.of() : List.copyOf(quizAnswers),
                            originalWorkSample == null
                                    ? List.of()
                                    : List.copyOf(originalWorkSample),
                            hasCv,
                            cvFileName,
                            null,
                            null,
                            effectiveCvDetails,
                            rubricWeightedScore,
                            workExecutiveSummary,
                            aiQuizSummary);
            recordTelemetry(
                    runtime.provider(),
                    runtime.modelName(),
                    "SUCCEEDED",
                    elapsedMs(startedAtNanos),
                    enrollmentId,
                    "AI 3-pillar fit evaluation (CV match " + match + "%)",
                    enterpriseId,
                    promptTokens,
                    completionTokens,
                    estimatedCostUsd,
                    "AI");
            return result;
        } catch (Exception ex) {
            log.warn(
                    "AI evaluation unavailable, falling back deterministically: {}",
                    ex.getMessage());
            ApplicationEvaluation fallback =
                    deterministicFallback(
                            enrollmentId,
                            targetRole,
                            experienceMode,
                            jdSkills,
                            jobDescription,
                            cvEvidenceText,
                            workSampleText,
                            rubricJson,
                            quizAnswers,
                            originalWorkSample,
                            hasCv,
                            cvFileName);
            recordTelemetry(
                    runtime.provider(),
                    runtime.modelName(),
                    "FAILED",
                    elapsedMs(startedAtNanos),
                    enrollmentId,
                    "AI error -> deterministic fallback (CV match "
                            + (fallback.cvMatchPercent() == null
                                    ? "N/A"
                                    : fallback.cvMatchPercent() + "%")
                            + ")",
                    enterpriseId,
                    null,
                    null,
                    null,
                    "FALLBACK");
            return fallback;
        }
    }

    public String draftFeedback(String targetRole, String hrDecision) {
        return draftFeedback(targetRole, hrDecision, null);
    }

    public String draftFeedback(
            String targetRole, String hrDecision, ApplicationEvaluation evaluation) {
        String role = targetRole == null || targetRole.isBlank() ? "this role" : targetRole;
        List<String> strengths = new ArrayList<>();
        List<String> gaps = new ArrayList<>();
        if (evaluation != null && evaluation.rubricAssessment() != null) {
            for (RubricAssessmentItem item : evaluation.rubricAssessment()) {
                if (item == null
                        || item.criterionName() == null
                        || item.criterionName().isBlank()) {
                    continue;
                }
                String criterion = item.criterionName().strip();
                Integer score = item.scoreOutOf10();
                String rating =
                        item.rating() == null ? "" : item.rating().trim().toUpperCase(Locale.ROOT);
                boolean isStrong =
                        (score != null && score >= 7)
                                || "STRONG".equals(rating)
                                || "ADEQUATE".equals(rating)
                                || (score == null
                                        && rating.isEmpty()
                                        && item.evidenceQuote() != null
                                        && !item.evidenceQuote().isBlank()
                                        && (item.gapNote() == null || item.gapNote().isBlank()));
                boolean hasGap =
                        (score != null && score <= 6)
                                || "PARTIAL".equals(rating)
                                || "MISSING".equals(rating)
                                || (item.gapNote() != null && !item.gapNote().isBlank());
                if (isStrong && strengths.size() < 2) {
                    String note =
                            item.strengthNote() != null && !item.strengthNote().isBlank()
                                    ? criterion + " (" + trimSnippet(item.strengthNote(), 110) + ")"
                                    : (score != null
                                            ? criterion + " (" + score + "/10)"
                                            : criterion);
                    strengths.add(note);
                }
                if (hasGap && gaps.size() < 2) {
                    String gapDetail =
                            item.gapNote() != null && !item.gapNote().isBlank()
                                    ? criterion + ": " + trimSnippet(item.gapNote(), 140)
                                    : criterion;
                    gaps.add(gapDetail);
                }
            }
        }
        String workTakeaway =
                evaluation == null || evaluation.workTakeaway() == null
                        ? ""
                        : trimSnippet(evaluation.workTakeaway(), 220);

        if (strengths.isEmpty() && gaps.isEmpty() && workTakeaway.isBlank()) {
            if ("SHORTLISTED".equals(hrDecision)) {
                return "Thank you for completing the practical job experience for "
                        + role
                        + ". Our recruitment team appreciated your submitted work sample and would like to invite you to an interview to discuss your approach in more detail.";
            }
            return "Thank you for taking the time to complete the practical job experience for "
                    + role
                    + ". While we are moving forward with other candidates for this opening, we encourage you to keep practicing system design and clear trade-off documentation for future opportunities.";
        }

        StringBuilder sb = new StringBuilder();
        if ("SHORTLISTED".equals(hrDecision)) {
            sb.append("Thank you for completing the practical job experience for ")
                    .append(role)
                    .append(". We would like to invite you to an interview");
            if (!strengths.isEmpty()) {
                sb.append(" after seeing strong evidence in ")
                        .append(String.join("; ", strengths))
                        .append('.');
            } else {
                sb.append(" to discuss your submission in more detail.");
            }
            if (!workTakeaway.isBlank()) {
                sb.append(" Key submission takeaway: ").append(workTakeaway);
                if (!workTakeaway.endsWith(".") && !workTakeaway.endsWith("!")) {
                    sb.append('.');
                }
            }
            if (!gaps.isEmpty()) {
                sb.append(" During the interview, we also look forward to exploring ")
                        .append(String.join("; ", gaps))
                        .append('.');
            }
            return sb.toString();
        }

        sb.append("Thank you for taking the time to complete the practical job experience for ")
                .append(role)
                .append('.');
        if (!strengths.isEmpty()) {
            sb.append(" Strengths observed in your submission included ")
                    .append(String.join("; ", strengths))
                    .append('.');
        } else if (!workTakeaway.isBlank()) {
            sb.append(" Assessment takeaway: ").append(workTakeaway);
            if (!workTakeaway.endsWith(".") && !workTakeaway.endsWith("!")) {
                sb.append('.');
            }
        }
        sb.append(" While we are moving forward with other candidates for this opening, ");
        if (!gaps.isEmpty()) {
            sb.append("we encourage focusing your next steps on ")
                    .append(String.join("; ", gaps))
                    .append('.');
        } else {
            sb.append(
                    "we encourage continuing to deepen concrete technical evidence and clear trade-off documentation.");
        }
        return sb.toString();
    }

    private static String trimSnippet(String text, int maxLen) {
        String clean = text == null ? "" : text.replaceAll("\\s+", " ").strip();
        if (clean.length() <= maxLen) {
            return clean;
        }
        return clean.substring(0, maxLen - 3) + "...";
    }

    private ApplicationEvaluation deterministicFallback(
            String enrollmentId,
            String targetRole,
            String experienceMode,
            List<String> jdSkills,
            String jobDescription,
            String cvEvidenceText,
            String workSampleText,
            String rubricJson,
            List<QuizAnswerEvidence> quizAnswers,
            List<SubmittedTaskEvidence> originalWorkSample,
            boolean hasCv,
            String cvFileName) {
        String cvOnlyNorm = normalizeForMatch(cvEvidenceText);
        String candidateWorkOnly = extractCandidateBodyOnly(originalWorkSample, workSampleText);
        CvMatchDetails cvDetails;
        if (!cvOnlyNorm.isBlank()) {
            cvDetails = computeCvMatchDetails(targetRole, jdSkills, jobDescription, cvEvidenceText);
        } else if (!hasCv
                && candidateWorkOnly != null
                && !candidateWorkOnly.isBlank()
                && !areAllDeliverablesNonAnswers(originalWorkSample, workSampleText)) {
            CvMatchDetails workDerived =
                    computeCvMatchDetails(targetRole, jdSkills, jobDescription, candidateWorkOnly);
            cvDetails =
                    new CvMatchDetails(
                            workDerived.overallScore(),
                            workDerived.requiredSkillsScore(),
                            workDerived.secondaryToolsScore(),
                            workDerived.roleAlignmentScore(),
                            workDerived.evidenceDepthScore(),
                            workDerived.matchedKeywords(),
                            workDerived.partialKeywords(),
                            workDerived.missingKeywords(),
                            workDerived.jdHighlights(),
                            List.of(),
                            "CV unavailable; reference signals derived from practical work sample.");
        } else {
            cvDetails = computeCvMatchDetails(targetRole, jdSkills, jobDescription, "");
        }

        Integer cvMatchPercent =
                hasCv || !cvOnlyNorm.isBlank() || (cvDetails.overallScore() > 0)
                        ? cvDetails.overallScore()
                        : null;
        CvMatchBreakdown breakdown =
                new CvMatchBreakdown(cvDetails.matchedKeywords(), cvDetails.missingKeywords());

        List<String> summaryBullets = new ArrayList<>();
        int practicalTaskCount = originalWorkSample == null ? 0 : originalWorkSample.size();
        if ("CV_ONLY".equals(experienceMode)) {
            summaryBullets.add(
                    "CV-only application submitted"
                            + (cvFileName != null ? " (" + cvFileName + ")" : "")
                            + "; no Job Explore task submission was required.");
        } else if (practicalTaskCount > 0) {
            for (var task : originalWorkSample) {
                int deliverableCount = task.deliverables() == null ? 0 : task.deliverables().size();
                summaryBullets.add(
                        "Submitted task #"
                                + task.position()
                                + " \""
                                + task.taskTitle()
                                + "\" with "
                                + deliverableCount
                                + " deliverable(s).");
            }
        } else if (workSampleText != null && !workSampleText.isBlank()) {
            summaryBullets.add("Submitted written response for " + nonNull(targetRole) + ".");
        } else {
            summaryBullets.add(
                    "Deterministic fallback summary active. Review candidate deliverables and CV directly.");
        }

        List<RubricAssessmentItem> rubricItems =
                evaluateRubricCriteria(rubricJson, originalWorkSample, workSampleText);
        Integer rubricWeightedScore = computeWeightedRubricScore(rubricItems);
        String workExecutiveSummary =
                buildWorkExecutiveSummary(
                        experienceMode, practicalTaskCount, rubricItems, rubricWeightedScore);

        String workTakeaway =
                "CV_ONLY".equals(experienceMode)
                        ? "CV-only role: evaluate CV experience directly."
                        : practicalTaskCount > 0
                                ? "Candidate completed "
                                        + practicalTaskCount
                                        + " practical task(s)"
                                        + (rubricWeightedScore != null
                                                ? " (weighted rubric fit "
                                                        + rubricWeightedScore
                                                        + "/100)."
                                                : "; inspect submitted work alongside rubric weights.")
                                : "No practical work deliverables recorded yet.";

        QuizEvaluationSummary quizSummary =
                evaluateQuiz(quizAnswers, targetRole, jobDescription, rubricJson);
        String quizTakeaway = quizSummary.summary();

        int effMatch = cvMatchPercent == null ? 0 : cvMatchPercent;
        int effWork = rubricWeightedScore == null ? 0 : rubricWeightedScore;
        boolean allWorkNonAnswers =
                !"CV_ONLY".equals(experienceMode)
                        && hasWorkEvidenceInputs(originalWorkSample, workSampleText)
                        && areAllDeliverablesNonAnswers(originalWorkSample, workSampleText);
        String fitSignal = "NEEDS_REVIEW";
        if (!allWorkNonAnswers
                && (effMatch >= 65 || effWork >= 75)
                && (practicalTaskCount > 0 || "CV_ONLY".equals(experienceMode))) {
            fitSignal = "HIGH_FIT";
        } else if (!allWorkNonAnswers
                && (effMatch >= 40 || effWork >= 50 || practicalTaskCount > 0)) {
            fitSignal = "MODERATE_FIT";
        }

        String fitSummary =
                "Reference-only synthesis (4-factor ATS "
                        + effMatch
                        + "%"
                        + (rubricWeightedScore != null
                                ? ", weighted rubric " + rubricWeightedScore + "/100"
                                : "")
                        + (quizSummary.knowledgeTotal() > 0
                                ? ", quiz knowledge "
                                        + quizSummary.knowledgePassed()
                                        + "/"
                                        + quizSummary.knowledgeTotal()
                                : "")
                        + "). HR review governs the final hiring decision.";

        List<String> probes = new ArrayList<>();
        if (!cvDetails.missingKeywords().isEmpty()) {
            probes.add(
                    "Probe practical experience and depth on missing/light skills: "
                            + String.join(
                                    ", ",
                                    cvDetails
                                            .missingKeywords()
                                            .subList(
                                                    0,
                                                    Math.min(
                                                            3, cvDetails.missingKeywords().size())))
                            + ".");
        }
        rubricItems.stream()
                .filter(item -> item.scoreOutOf10() != null && item.scoreOutOf10() <= 6)
                .findFirst()
                .ifPresent(
                        weak ->
                                probes.add(
                                        "Explore criterion \""
                                                + weak.criterionName()
                                                + "\": "
                                                + weak.gapNote()));
        if (probes.isEmpty() && practicalTaskCount > 0) {
            probes.add(
                    "Walk through architecture and edge-case tradeoffs in \""
                            + originalWorkSample.get(0).taskTitle()
                            + "\".");
        }

        return new ApplicationEvaluation(
                enrollmentId,
                cvMatchPercent,
                breakdown,
                List.copyOf(summaryBullets),
                List.copyOf(rubricItems),
                List.copyOf(probes),
                null,
                "PENDING",
                null,
                "FALLBACK",
                Instant.now(),
                fitSignal,
                fitSummary,
                workTakeaway,
                quizTakeaway,
                quizAnswers == null ? List.of() : List.copyOf(quizAnswers),
                originalWorkSample == null ? List.of() : List.copyOf(originalWorkSample),
                hasCv,
                cvFileName,
                null,
                null,
                cvDetails,
                rubricWeightedScore,
                workExecutiveSummary,
                quizSummary);
    }

    private enum SkillMatchOutcome {
        FULL,
        PARTIAL,
        NONE
    }

    private static SkillMatchOutcome evaluateSkillMatch(String cvNorm, String skill) {
        if (cvNorm == null || cvNorm.isBlank() || skill == null || skill.isBlank()) {
            return SkillMatchOutcome.NONE;
        }
        String cleanSkill = normalizeForMatch(skill);
        String[] conjunctiveParts = cleanSkill.split("\\s*(?:&|\\band\\b)\\s*");
        if (conjunctiveParts.length >= 2) {
            int hits = 0;
            int counted = 0;
            for (String part : conjunctiveParts) {
                String trimmed = part.strip();
                if (trimmed.isEmpty() || SKILL_STOPWORDS.contains(trimmed)) continue;
                counted++;
                if (containsSkillKeyword(cvNorm, trimmed)) {
                    hits++;
                }
            }
            if (counted >= 2) {
                if (hits == counted) return SkillMatchOutcome.FULL;
                if (hits > 0) return SkillMatchOutcome.PARTIAL;
                return SkillMatchOutcome.NONE;
            }
        }
        return containsSkillKeyword(cvNorm, skill)
                ? SkillMatchOutcome.FULL
                : SkillMatchOutcome.NONE;
    }

    private static List<String> resolveRequiredCoreSkills(List<String> jdSkills, String jdText) {
        Set<String> resolved = new LinkedHashSet<>();
        if (jdSkills != null) {
            for (String skill : jdSkills) {
                if (skill != null && !skill.isBlank()) {
                    resolved.add(skill.strip());
                }
            }
        }
        if (resolved.isEmpty()) {
            resolved.addAll(resolveTargetSkills(jdSkills, jdText));
        }
        return List.copyOf(resolved);
    }

    private static List<String> extractSecondaryStack(
            String jobDescription, List<String> requiredSkills) {
        if (jobDescription == null || jobDescription.isBlank()) return List.of();
        String jdNorm = normalizeForMatch(jobDescription);
        Set<String> reqNorms = new HashSet<>();
        for (String r : requiredSkills) {
            reqNorms.add(normalizeForMatch(r));
        }
        List<String> secondary = new ArrayList<>();
        for (String candidate : COMMON_IT_SKILLS) {
            String candNorm = normalizeForMatch(candidate);
            boolean overlapsRequired =
                    reqNorms.stream()
                            .anyMatch(
                                    req ->
                                            req.equals(candNorm)
                                                    || req.contains(candNorm)
                                                    || candNorm.contains(req));
            if (overlapsRequired) continue;
            if (containsSkillKeyword(jdNorm, candidate)) {
                secondary.add(candidate);
            }
        }
        return List.copyOf(secondary);
    }

    private static int computeRoleAlignmentScore(
            String targetRole, String jobDescription, String cvNorm) {
        String roleSource = normalizeForMatch(nonNull(targetRole) + " " + nonNull(jobDescription));
        if (roleSource.isBlank()) return 70;
        Set<String> targetSignals = new LinkedHashSet<>();
        for (String tok : ROLE_AND_SENIORITY_TOKENS) {
            if (matchesTokenBounded(roleSource, tok)) {
                targetSignals.add(tok);
            }
        }
        if (targetSignals.isEmpty()) {
            return cvNorm.contains("engineer")
                            || cvNorm.contains("developer")
                            || cvNorm.contains("intern")
                            || cvNorm.contains("software")
                    ? 80
                    : 50;
        }
        int hits = 0;
        for (String sig : targetSignals) {
            if (matchesTokenBounded(cvNorm, sig) || hasRoleSynonymMatch(cvNorm, sig)) {
                hits++;
            }
        }
        double ratio = (double) hits / targetSignals.size();
        boolean hasAcademicOrExpSignal =
                cvNorm.contains("university")
                        || cvNorm.contains("b.sc")
                        || cvNorm.contains("bachelor")
                        || cvNorm.contains("computer science")
                        || cvNorm.contains("software engineering")
                        || cvNorm.contains("gpa")
                        || cvNorm.contains("github")
                        || cvNorm.contains("engineer")
                        || cvNorm.contains("developer");
        int base = (int) Math.round(ratio * 85.0) + (hasAcademicOrExpSignal ? 15 : 0);
        return Math.max(0, Math.min(100, base));
    }

    private static boolean hasRoleSynonymMatch(String cvNorm, String roleSignal) {
        return switch (roleSignal) {
            case "intern" ->
                    cvNorm.contains("internship")
                            || cvNorm.contains("student")
                            || cvNorm.contains("undergraduate");
            case "junior", "fresher" ->
                    cvNorm.contains("graduate")
                            || cvNorm.contains("entry")
                            || cvNorm.contains("intern");
            case "ai", "ml", "machine learning" ->
                    cvNorm.contains("llm")
                            || cvNorm.contains("rag")
                            || cvNorm.contains("deep learning")
                            || cvNorm.contains("artificial intelligence");
            case "backend" ->
                    cvNorm.contains("api")
                            || cvNorm.contains("server")
                            || cvNorm.contains("spring")
                            || cvNorm.contains("fastapi")
                            || cvNorm.contains("database");
            case "frontend" ->
                    cvNorm.contains("react")
                            || cvNorm.contains("typescript")
                            || cvNorm.contains("ui")
                            || cvNorm.contains("css");
            case "fullstack", "full-stack" ->
                    cvNorm.contains("frontend") && cvNorm.contains("backend");
            default -> false;
        };
    }

    private static boolean matchesTokenBounded(String normText, String token) {
        if (normText == null || normText.isBlank() || token == null || token.isBlank())
            return false;
        return Pattern.compile("(?<![\\p{L}\\p{N}])" + Pattern.quote(token) + "(?![\\p{L}\\p{N}])")
                .matcher(normText)
                .find();
    }

    private static int computeEvidenceDepthScore(
            String cvClean, String cvNorm, List<String> matchedTerms) {
        int wordCount = cvNorm.isBlank() ? 0 : cvNorm.split("\\s+").length;
        int verbHits = 0;
        for (String verb : EVIDENCE_ACTION_VERBS) {
            if (matchesTokenBounded(cvNorm, verb)) {
                verbHits++;
            }
        }
        int metricHits = 0;
        var m = METRIC_SIGNAL_PATTERN.matcher(cvNorm);
        while (m.find()) {
            metricHits++;
        }
        int substantiatedLines = 0;
        for (String line : splitRawLines(cvClean)) {
            if (line.length() < 35) continue;
            String lineNorm = normalizeForMatch(line);
            boolean hasVerb =
                    EVIDENCE_ACTION_VERBS.stream().anyMatch(v -> matchesTokenBounded(lineNorm, v));
            boolean hasSkill =
                    matchedTerms.stream().anyMatch(t -> containsSkillKeyword(lineNorm, t));
            if (hasVerb && hasSkill) {
                substantiatedLines++;
            }
        }
        if (wordCount < 25 && verbHits == 0) {
            return 10;
        }
        int score = 0;
        score += Math.min(35, verbHits * 8);
        score += Math.min(35, substantiatedLines * 14);
        score += Math.min(20, metricHits * 10);
        if (wordCount >= 80) score += 10;
        else if (wordCount >= 40) score += 5;
        return Math.max(0, Math.min(100, score));
    }

    private static List<HighlightSnippet> extractHighlights(
            String rawText, List<String> targetTerms, int maxItems) {
        if (rawText == null || rawText.isBlank() || targetTerms == null || targetTerms.isEmpty()) {
            return List.of();
        }
        record RankedSnippet(HighlightSnippet snippet, int hits, int index) {}
        List<RankedSnippet> candidates = new ArrayList<>();
        List<String> lines = splitRawLines(rawText);
        for (int i = 0; i < lines.size(); i++) {
            String line = lines.get(i);
            if (line.length() < 12) continue;
            String lineNorm = normalizeForMatch(line);
            List<String> matchedInLine = new ArrayList<>();
            for (String term : targetTerms) {
                if (term != null && !term.isBlank() && containsSkillKeyword(lineNorm, term)) {
                    if (!matchedInLine.contains(term)) {
                        matchedInLine.add(term);
                    }
                }
            }
            if (!matchedInLine.isEmpty()) {
                String cleanSnippet = truncateAtWordBoundary(line, 220);
                candidates.add(
                        new RankedSnippet(
                                new HighlightSnippet(cleanSnippet, List.copyOf(matchedInLine)),
                                matchedInLine.size(),
                                i));
            }
        }
        candidates.sort(
                Comparator.<RankedSnippet>comparingInt(RankedSnippet::hits)
                        .reversed()
                        .thenComparingInt(RankedSnippet::index));
        List<HighlightSnippet> result = new ArrayList<>(Math.min(maxItems, candidates.size()));
        Set<String> seenText = new HashSet<>();
        for (RankedSnippet c : candidates) {
            if (seenText.add(c.snippet().text())) {
                result.add(c.snippet());
                if (result.size() >= maxItems) break;
            }
        }
        return List.copyOf(result);
    }

    private static List<String> splitRawLines(String rawText) {
        if (rawText == null || rawText.isBlank()) return List.of();
        List<String> lines = new ArrayList<>();
        for (String rawLine : rawText.split("\\r?\\n+")) {
            String cleaned = rawLine.replaceFirst("^[\\s•\\-*\\d.)]+", "").strip();
            if (!cleaned.isBlank()) {
                if (cleaned.length() > 260) {
                    for (String sent : cleaned.split("(?<=[.!?])\\s+")) {
                        String s = sent.strip();
                        if (!s.isBlank()) lines.add(s);
                    }
                } else {
                    lines.add(cleaned);
                }
            }
        }
        return lines;
    }

    private record CandidateDeliverable(
            String taskTitle, String rawBody, boolean artifactPresent, boolean substantive) {}

    private List<RubricAssessmentItem> evaluateRubricCriteria(
            String rubricJson,
            List<SubmittedTaskEvidence> originalWorkSample,
            String workSampleText) {
        if (rubricJson == null || rubricJson.isBlank()) {
            return List.of();
        }
        try {
            JsonNode arr = objectMapper.readTree(rubricJson);
            if (!arr.isArray() || arr.isEmpty()) return List.of();

            List<CandidateDeliverable> deliverables =
                    collectCandidateDeliverables(originalWorkSample, workSampleText);
            boolean hasAnyCandidateText =
                    deliverables.stream()
                            .anyMatch(d -> !d.rawBody().isBlank() || d.artifactPresent());
            boolean allNonAnswers =
                    !hasAnyCandidateText
                            || deliverables.stream().noneMatch(CandidateDeliverable::substantive);
            String firstRawNonAnswer =
                    deliverables.stream()
                            .map(CandidateDeliverable::rawBody)
                            .filter(s -> !s.isBlank())
                            .findFirst()
                            .orElse("");

            record CandidateSentence(String taskTitle, String text, String norm, int index) {}
            List<CandidateSentence> pool = new ArrayList<>();
            if (!allNonAnswers) {
                for (CandidateDeliverable del : deliverables) {
                    if (!del.substantive()) continue;
                    List<String> sents = splitWorkSentences(del.rawBody());
                    if (sents.isEmpty() && !del.rawBody().isBlank()) {
                        sents = List.of(del.rawBody());
                    }
                    for (String sent : sents) {
                        if (isNonAnswerOrLowEffort(sent, del.taskTitle())) continue;
                        pool.add(
                                new CandidateSentence(
                                        del.taskTitle(),
                                        sent,
                                        normalizeForMatch(sent),
                                        pool.size()));
                    }
                }
            }

            Set<Integer> usedSentenceIndices = new HashSet<>();
            List<RubricAssessmentItem> items = new ArrayList<>();

            for (JsonNode n : arr) {
                String title = n.path("name").asText(n.path("title").asText("Criterion"));
                int weight = n.path("weightPercent").asInt(n.path("weight").asInt(0));
                String desc = n.path("description").asText("");
                List<String> keywords = extractCriterionKeywords(title, desc);

                if (!hasAnyCandidateText) {
                    items.add(
                            new RubricAssessmentItem(
                                    title,
                                    weight,
                                    "Missing",
                                    "",
                                    desc.isBlank()
                                            ? "Probe this criterion during live interview."
                                            : "Verify: " + truncateAtWordBoundary(desc, 140),
                                    0,
                                    "MISSING",
                                    "No practical deliverable text was submitted for evaluation."));
                    continue;
                }

                if (allNonAnswers || pool.isEmpty()) {
                    int lowScore = firstRawNonAnswer.isBlank() ? 0 : 1;
                    items.add(
                            new RubricAssessmentItem(
                                    title,
                                    weight,
                                    "Missing",
                                    truncateAtWordBoundary(firstRawNonAnswer, 220),
                                    "Candidate submitted a placeholder/non-answer response; probe fundamentals thoroughly or treat as incomplete.",
                                    lowScore,
                                    "MISSING",
                                    "No substantive technical evidence provided in candidate response."));
                    continue;
                }

                CandidateSentence bestSentence = null;
                int bestRawKeywordScore = -1;
                double bestSelectionScore = -1e9;
                List<String> bestMatchedKeywords = List.of();

                for (CandidateSentence sent : pool) {
                    List<String> matchedTerms = new ArrayList<>();
                    int rawScore = 0;
                    for (String kw : keywords) {
                        if (containsCriterionSignal(sent.norm(), kw)) {
                            matchedTerms.add(kw);
                            rawScore += 3;
                        }
                    }
                    boolean hasMetricOrSpec =
                            METRIC_SIGNAL_PATTERN.matcher(sent.norm()).find()
                                    || sent.text().length() >= 65;
                    double selScore = rawScore + (hasMetricOrSpec ? 1.0 : 0.0);
                    if (usedSentenceIndices.contains(sent.index())) {
                        selScore -= 6.0;
                    }
                    if (selScore > bestSelectionScore) {
                        bestSelectionScore = selScore;
                        bestRawKeywordScore = rawScore;
                        bestSentence = sent;
                        bestMatchedKeywords = List.copyOf(matchedTerms);
                    }
                }

                if (bestSentence != null
                        && pool.size() > usedSentenceIndices.size()
                        && bestMatchedKeywords.isEmpty()) {
                    // Pick an unused sentence so we never repeat Task 1's opening sentence
                    // unnecessarily
                    for (CandidateSentence unused : pool) {
                        if (!usedSentenceIndices.contains(unused.index())) {
                            bestSentence = unused;
                            break;
                        }
                    }
                }
                if (bestSentence != null) {
                    usedSentenceIndices.add(bestSentence.index());
                }

                int totalKW = Math.max(1, keywords.size());
                double coverage = (double) bestMatchedKeywords.size() / totalKW;
                int scoreOutOf10;
                if (bestMatchedKeywords.size() >= 3
                        || (coverage >= 0.45 && bestMatchedKeywords.size() >= 2)) {
                    scoreOutOf10 =
                            bestSentence != null && bestSentence.text().length() >= 70 ? 9 : 8;
                } else if (bestMatchedKeywords.size() >= 2 || coverage >= 0.30) {
                    scoreOutOf10 = 7;
                } else if (bestMatchedKeywords.size() == 1 || bestRawKeywordScore > 0) {
                    scoreOutOf10 = 5;
                } else {
                    scoreOutOf10 = pool.size() >= 2 ? 3 : 2;
                }

                String rating = ratingFromScore(scoreOutOf10);
                String label = suggestedLabelFromRating(rating);
                String quote =
                        bestSentence == null
                                ? ""
                                : truncateAtWordBoundary(bestSentence.text(), 220);

                List<String> missingKeywords = new ArrayList<>();
                for (String kw : keywords) {
                    if (!bestMatchedKeywords.contains(kw)) {
                        missingKeywords.add(kw);
                    }
                }

                String strengthNote;
                if (!bestMatchedKeywords.isEmpty() && bestSentence != null) {
                    strengthNote =
                            "Demonstrated "
                                    + String.join(
                                            ", ",
                                            bestMatchedKeywords.subList(
                                                    0, Math.min(3, bestMatchedKeywords.size())))
                                    + " inside \""
                                    + bestSentence.taskTitle()
                                    + "\".";
                } else {
                    strengthNote =
                            "Practical submission provided, though explicit evidence targeting \""
                                    + title
                                    + "\" is limited.";
                }

                String gapNote;
                if (scoreOutOf10 >= 8) {
                    gapNote =
                            missingKeywords.isEmpty()
                                    ? "Validate latency, cost, and production failure handling in interview."
                                    : "Deep-dive in interview on: "
                                            + String.join(
                                                    ", ",
                                                    missingKeywords.subList(
                                                            0, Math.min(3, missingKeywords.size())))
                                            + ".";
                } else if (!missingKeywords.isEmpty()) {
                    gapNote =
                            "Criterion details to probe/missing: "
                                    + String.join(
                                            ", ",
                                            missingKeywords.subList(
                                                    0, Math.min(4, missingKeywords.size())))
                                    + ".";
                } else {
                    gapNote =
                            desc.isBlank()
                                    ? "Probe depth and trade-offs for \"" + title + "\"."
                                    : truncateAtWordBoundary(desc, 160);
                }

                items.add(
                        new RubricAssessmentItem(
                                title,
                                weight,
                                label,
                                quote,
                                gapNote,
                                scoreOutOf10,
                                rating,
                                strengthNote));
            }
            return List.copyOf(items);
        } catch (Exception ex) {
            return List.of();
        }
    }

    private static List<String> splitWorkSentences(String rawText) {
        if (rawText == null || rawText.isBlank()) return List.of();
        List<String> result = new ArrayList<>();
        for (String line : rawText.split("\\r?\\n+")) {
            String cleanLine = line.replaceFirst("^[\\s•\\-*]+", "").strip();
            if (cleanLine.length() < 12) continue;
            if (cleanLine.matches("^Task\\s*#?\\d+:.*") && cleanLine.length() < 90) continue;
            for (String sent : cleanLine.split("(?<=[.!?])\\s+|\\s*;\\s+")) {
                String trimmed = sent.strip();
                if (trimmed.length() >= 14) {
                    result.add(trimmed);
                }
            }
        }
        return result;
    }

    private static List<String> extractCriterionKeywords(String title, String desc) {
        String combined = normalizeForMatch(nonNull(title) + " " + nonNull(desc));
        Set<String> tokens = new LinkedHashSet<>();
        for (String tok : combined.split("[^\\p{L}\\p{N}+#-]+")) {
            if (tok.length() >= 3
                    && !SKILL_STOPWORDS.contains(tok)
                    && !Set.of("ability", "clear", "with", "from", "that", "this", "across")
                            .contains(tok)) {
                tokens.add(tok);
            }
        }
        return List.copyOf(tokens);
    }

    private static boolean containsCriterionSignal(String sentenceNorm, String kw) {
        if (containsSkillKeyword(sentenceNorm, kw)) return true;
        List<String> rubricAliases = rubricDomainAliases(kw);
        for (String alias : rubricAliases) {
            if (sentenceNorm.contains(alias)) return true;
        }
        return false;
    }

    private static List<String> rubricDomainAliases(String kw) {
        return switch (kw) {
            case "grounding", "citation", "citations" ->
                    List.of(
                            "cit",
                            "abstention",
                            "abstain",
                            "hallucinat",
                            "source",
                            "snippet",
                            "quote",
                            "verify",
                            "evidence",
                            "insufficient");
            case "architecture", "system", "design" ->
                    List.of(
                            "pipeline",
                            "hybrid",
                            "retriever",
                            "rerank",
                            "pgvector",
                            "bm25",
                            "vector",
                            "cache",
                            "schema",
                            "component");
            case "evaluation", "metric", "metrics", "quality" ->
                    List.of(
                            "benchmark",
                            "precision",
                            "recall",
                            "faithfulness",
                            "latency",
                            "dataset",
                            "golden",
                            "test",
                            "f1",
                            "rate");
            case "tradeoff", "tradeoffs", "trade-offs", "reliability", "handling" ->
                    List.of(
                            "latency",
                            "cost",
                            "fallback",
                            "timeout",
                            "retry",
                            "edge",
                            "limit",
                            "risk",
                            "cache");
            case "security", "privacy", "safety" ->
                    List.of(
                            "pii",
                            "redact",
                            "consent",
                            "sanitize",
                            "injection",
                            "guardrail",
                            "token",
                            "auth");
            case "api", "endpoint", "contract" ->
                    List.of(
                            "rest",
                            "http",
                            "json",
                            "dto",
                            "status",
                            "400",
                            "409",
                            "validation",
                            "schema");
            case "database", "sql", "query", "indexing" ->
                    List.of(
                            "postgres",
                            "index",
                            "migration",
                            "transaction",
                            "acid",
                            "constraint",
                            "join",
                            "lock");
            default -> List.of();
        };
    }

    private static String ratingFromScore(int score) {
        if (score >= 8) return "STRONG";
        if (score >= 6) return "ADEQUATE";
        if (score >= 4) return "PARTIAL";
        return "MISSING";
    }

    private static String suggestedLabelFromRating(String rating) {
        return switch (rating) {
            case "STRONG" -> "Strong";
            case "ADEQUATE" -> "Adequate";
            case "PARTIAL" -> "Partial";
            default -> "Missing";
        };
    }

    private static Integer computeWeightedRubricScore(List<RubricAssessmentItem> items) {
        if (items == null || items.isEmpty()) return null;
        double weightedSum = 0.0;
        double totalWeight = 0.0;
        double fallbackSum = 0.0;
        int scoredCount = 0;
        for (RubricAssessmentItem item : items) {
            if (item.scoreOutOf10() == null) continue;
            scoredCount++;
            double score100 = Math.max(0, Math.min(10, item.scoreOutOf10())) * 10.0;
            fallbackSum += score100;
            if (item.weightPercent() > 0) {
                weightedSum += score100 * item.weightPercent();
                totalWeight += item.weightPercent();
            }
        }
        if (scoredCount == 0) return null;
        if (totalWeight > 0) {
            return (int) Math.round(weightedSum / totalWeight);
        }
        return (int) Math.round(fallbackSum / scoredCount);
    }

    private static String buildWorkExecutiveSummary(
            String experienceMode,
            int practicalTaskCount,
            List<RubricAssessmentItem> rubricItems,
            Integer rubricWeightedScore) {
        if ("CV_ONLY".equals(experienceMode)) {
            return "Candidate applied in CV-only mode; no Job Explore deliverables were required. Base initial screening on 4-factor CV–JD match and technical interview probes.";
        }
        if (practicalTaskCount == 0 || rubricItems.isEmpty()) {
            return "Practical work evidence or rubric configuration is minimal. Review submitted files/links manually and verify execution depth during interview.";
        }
        List<String> strongNames =
                rubricItems.stream()
                        .filter(i -> i.scoreOutOf10() != null && i.scoreOutOf10() >= 7)
                        .map(RubricAssessmentItem::criterionName)
                        .toList();
        List<String> probeNames =
                rubricItems.stream()
                        .filter(i -> i.scoreOutOf10() != null && i.scoreOutOf10() < 7)
                        .map(RubricAssessmentItem::criterionName)
                        .toList();
        var sb = new StringBuilder();
        sb.append("Weighted rubric evaluation scored ")
                .append(rubricWeightedScore == null ? 0 : rubricWeightedScore)
                .append("/100 across ")
                .append(rubricItems.size())
                .append(" rubric criteria. ");
        if (!strongNames.isEmpty()) {
            sb.append("Strongest evidence appeared in: ")
                    .append(String.join(", ", strongNames))
                    .append(". ");
        }
        if (!probeNames.isEmpty()) {
            sb.append("Focus follow-up probing on: ")
                    .append(String.join(", ", probeNames))
                    .append(".");
        } else {
            sb.append("All rubric criteria demonstrated solid concrete reasoning.");
        }
        return sb.toString().strip();
    }

    private static QuizEvaluationSummary evaluateQuiz(
            List<QuizAnswerEvidence> quizAnswers,
            String targetRole,
            String jobDescription,
            String rubricJson) {
        if (quizAnswers == null || quizAnswers.isEmpty()) {
            return new QuizEvaluationSummary(
                    List.of(), 0, 0, List.of(), "No Screening Quiz attached to this job.");
        }
        List<QuizQuickFact> quickFacts = new ArrayList<>();
        List<QuizKnowledgeItem> knowledgeNotes = new ArrayList<>();
        int knowledgePassed = 0;
        String domainNorm =
                normalizeForMatch(
                        nonNull(targetRole)
                                + " "
                                + nonNull(jobDescription)
                                + " "
                                + nonNull(rubricJson));

        for (QuizAnswerEvidence section : quizAnswers) {
            if (section.questions() == null) continue;
            for (QuizQuestionAnswer q : section.questions()) {
                String questionText = nonNull(q.questionText()).strip();
                String answer = nonNull(q.selectedAnswer()).strip();
                String correctOption = nonNull(q.correctOption()).strip();
                if (questionText.isBlank()) continue;

                if (!correctOption.isBlank()) {
                    String verdict;
                    String note;
                    if (answer.isBlank()) {
                        verdict = "INCORRECT";
                        note = "Candidate left knowledge check blank (answer key mismatch).";
                    } else if (matchesQuizAnswerKey(answer, correctOption)) {
                        verdict = "CORRECT";
                        knowledgePassed++;
                        note = "Matches configured answer key deterministically.";
                    } else {
                        verdict = "INCORRECT";
                        note = "Selected response does not match configured answer key.";
                    }
                    knowledgeNotes.add(
                            new QuizKnowledgeItem(
                                    questionText,
                                    answer.isBlank() ? "No response" : answer,
                                    verdict,
                                    note));
                } else if (isLogisticsOrOpenQuestion(questionText, q.options(), domainNorm)) {
                    quickFacts.add(
                            new QuizQuickFact(
                                    extractQuickFactLabel(questionText),
                                    answer.isBlank()
                                            ? "No response"
                                            : truncateAtWordBoundary(answer, 140)));
                } else {
                    knowledgeNotes.add(
                            new QuizKnowledgeItem(
                                    questionText,
                                    answer.isBlank() ? "No response" : answer,
                                    "HR_REVIEW",
                                    "No answer key set — informational response for HR review"));
                }
            }
        }
        int keyedTotal =
                (int)
                        knowledgeNotes.stream()
                                .filter(
                                        k ->
                                                "CORRECT".equals(k.verdict())
                                                        || "INCORRECT".equals(k.verdict()))
                                .count();
        int knowledgeTotal = keyedTotal;
        String summary =
                "Captured "
                        + quickFacts.size()
                        + " HR quick fact(s)"
                        + (knowledgeTotal > 0
                                ? " and "
                                        + knowledgePassed
                                        + "/"
                                        + knowledgeTotal
                                        + " graded knowledge check(s)."
                                : !knowledgeNotes.isEmpty()
                                        ? " and "
                                                + knowledgeNotes.size()
                                                + " informational response(s) for HR review."
                                        : " (logistics/open screening only).");
        return new QuizEvaluationSummary(
                List.copyOf(quickFacts),
                knowledgeTotal,
                knowledgePassed,
                List.copyOf(knowledgeNotes),
                summary);
    }

    private static boolean isLogisticsOrOpenQuestion(
            String questionText, List<String> options, String domainNorm) {
        String qNorm = normalizeForMatch(questionText);
        List<String> logisticsMarkers =
                List.of(
                        "availab",
                        "start",
                        "when can",
                        "notice",
                        "work mode",
                        "hybrid",
                        "onsite",
                        "remote",
                        "location",
                        "district",
                        "salary",
                        "allowance",
                        "stipend",
                        "compensation",
                        "interview",
                        "time slot",
                        "schedule",
                        "hours",
                        "github",
                        "portfolio",
                        "linkedin",
                        "questions about",
                        "any questions",
                        "san sang",
                        "nhan viec",
                        "bat dau",
                        "muc luong",
                        "tro cap",
                        "phong van",
                        "cau hoi");
        for (String marker : logisticsMarkers) {
            if (qNorm.contains(marker)) return true;
        }
        boolean hasTechnicalKeyword =
                COMMON_IT_SKILLS.stream().anyMatch(skill -> containsSkillKeyword(qNorm, skill))
                        || qNorm.contains("architecture")
                        || qNorm.contains("grounding")
                        || qNorm.contains("latency")
                        || qNorm.contains("query")
                        || qNorm.contains("database")
                        || qNorm.contains("algorithm")
                        || qNorm.contains("security")
                        || qNorm.contains("api");
        if (hasTechnicalKeyword) return false;
        return options == null || options.isEmpty();
    }

    private static String extractQuickFactLabel(String questionText) {
        String qNorm = normalizeForMatch(questionText);
        if (qNorm.contains("availab")
                || qNorm.contains("start")
                || qNorm.contains("notice")
                || qNorm.contains("nhan viec")) {
            return "Availability";
        }
        if (qNorm.contains("work mode")
                || qNorm.contains("hybrid")
                || qNorm.contains("onsite")
                || qNorm.contains("remote")) {
            return "Work Mode";
        }
        if (qNorm.contains("salary")
                || qNorm.contains("allowance")
                || qNorm.contains("stipend")
                || qNorm.contains("luong")) {
            return "Compensation / Allowance";
        }
        if (qNorm.contains("interview")
                || qNorm.contains("time slot")
                || qNorm.contains("schedule")
                || qNorm.contains("phong van")) {
            return "Interview Slot";
        }
        if (qNorm.contains("github") || qNorm.contains("portfolio") || qNorm.contains("linkedin")) {
            return "Portfolio / Profile";
        }
        if (qNorm.contains("questions about")
                || qNorm.contains("any questions")
                || qNorm.contains("cau hoi")) {
            return "Candidate Questions";
        }
        if (qNorm.contains("location") || qNorm.contains("city") || qNorm.contains("district")) {
            return "Location";
        }
        return truncateAtWordBoundary(questionText.replaceAll("\\?+$", "").strip(), 42);
    }

    private CvMatchDetails parseAiCvMatchDetails(JsonNode node) {
        if (node == null || !node.isObject() || !node.has("overallScore")) {
            return null;
        }
        return new CvMatchDetails(
                clampPercent(node.path("overallScore").asInt(0)),
                clampPercent(node.path("requiredSkillsScore").asInt(0)),
                clampPercent(node.path("secondaryToolsScore").asInt(0)),
                clampPercent(node.path("roleAlignmentScore").asInt(0)),
                clampPercent(node.path("evidenceDepthScore").asInt(0)),
                stringList(node.path("matchedKeywords")),
                stringList(node.path("partialKeywords")),
                stringList(node.path("missingKeywords")),
                parseHighlightList(node.path("jdHighlights")),
                parseHighlightList(node.path("cvHighlights")),
                node.path("methodologyNote").asText("").strip());
    }

    private List<HighlightSnippet> parseHighlightList(JsonNode node) {
        if (node == null || !node.isArray()) return List.of();
        List<HighlightSnippet> list = new ArrayList<>();
        for (JsonNode item : node) {
            String text = item.path("text").asText("").strip();
            if (!text.isBlank()) {
                list.add(new HighlightSnippet(text, stringList(item.path("matchedTerms"))));
            }
        }
        return List.copyOf(list);
    }

    private List<RubricAssessmentItem> parseAiRubricItems(
            JsonNode arrayNode, List<RubricAssessmentItem> fallbackItems) {
        if (arrayNode == null || !arrayNode.isArray() || arrayNode.isEmpty()) {
            return fallbackItems == null ? List.of() : fallbackItems;
        }
        List<RubricAssessmentItem> parsed = new ArrayList<>();
        int idx = 0;
        for (JsonNode r : arrayNode) {
            RubricAssessmentItem fb =
                    fallbackItems != null && idx < fallbackItems.size()
                            ? fallbackItems.get(idx)
                            : null;
            idx++;
            int rawScore = r.path("scoreOutOf10").asInt(-1);
            Integer score;
            if (rawScore >= 0 && rawScore <= 10) {
                score = rawScore;
            } else {
                score = fb != null ? fb.scoreOutOf10() : null;
            }
            String rating = r.path("rating").asText("").trim().toUpperCase(Locale.ROOT);
            if (!Set.of("STRONG", "ADEQUATE", "PARTIAL", "MISSING").contains(rating)) {
                rating =
                        score != null
                                ? ratingFromScore(score)
                                : (fb != null ? fb.rating() : "ADEQUATE");
            }
            String quote = r.path("evidenceQuote").asText("").strip();
            if (quote.isBlank() && fb != null) quote = fb.evidenceQuote();
            String gap = r.path("gapNote").asText("").strip();
            if (gap.isBlank() && fb != null) gap = fb.gapNote();
            String strength = r.path("strengthNote").asText("").strip();
            if (strength.isBlank() && fb != null) strength = fb.strengthNote();
            String suggested = r.path("suggestedScore").asText("").strip();
            if (suggested.isBlank()) suggested = suggestedLabelFromRating(rating);
            parsed.add(
                    new RubricAssessmentItem(
                            r.path("criterionName")
                                    .asText(fb == null ? "Criterion" : fb.criterionName()),
                            r.path("weightPercent").asInt(fb == null ? 0 : fb.weightPercent()),
                            suggested,
                            quote,
                            gap,
                            score,
                            rating,
                            strength));
        }
        return List.copyOf(parsed);
    }

    private QuizEvaluationSummary parseAiQuizSummary(
            JsonNode node, QuizEvaluationSummary fallback) {
        if (fallback != null
                && (!fallback.knowledgeNotes().isEmpty() || !fallback.quickFacts().isEmpty())) {
            // Deterministic answer-key grading & quick-fact classification stay authoritative.
            return fallback;
        }
        if (node == null || !node.isObject() || !node.has("summary")) {
            return fallback;
        }
        List<QuizQuickFact> quickFacts = new ArrayList<>();
        if (node.path("quickFacts").isArray()) {
            for (JsonNode f : node.path("quickFacts")) {
                String label = f.path("label").asText("").strip();
                String value = f.path("value").asText("").strip();
                if (!label.isBlank()) quickFacts.add(new QuizQuickFact(label, value));
            }
        } else if (fallback != null) {
            quickFacts.addAll(fallback.quickFacts());
        }
        List<QuizKnowledgeItem> notes = new ArrayList<>();
        if (node.path("knowledgeNotes").isArray()) {
            for (JsonNode k : node.path("knowledgeNotes")) {
                String q = k.path("question").asText("").strip();
                if (!q.isBlank()) {
                    notes.add(
                            new QuizKnowledgeItem(
                                    q,
                                    k.path("selectedAnswer").asText("").strip(),
                                    k.path("verdict")
                                            .asText("NEEDS_VERIFY")
                                            .trim()
                                            .toUpperCase(Locale.ROOT),
                                    k.path("note").asText("").strip()));
                }
            }
        } else if (fallback != null) {
            notes.addAll(fallback.knowledgeNotes());
        }
        int total =
                node.has("knowledgeTotal")
                        ? node.path("knowledgeTotal").asInt(notes.size())
                        : (fallback == null ? notes.size() : fallback.knowledgeTotal());
        int passed =
                node.has("knowledgePassed")
                        ? node.path("knowledgePassed").asInt(0)
                        : (fallback == null ? 0 : fallback.knowledgePassed());
        String summary = node.path("summary").asText("").strip();
        if (summary.isBlank() && fallback != null) summary = fallback.summary();
        return new QuizEvaluationSummary(
                List.copyOf(quickFacts), total, passed, List.copyOf(notes), summary);
    }

    private static int clampPercent(int val) {
        return Math.max(0, Math.min(100, val));
    }

    private static String truncateAtWordBoundary(String text, int max) {
        if (text == null) return "";
        String trimmed = text.strip();
        if (trimmed.length() <= max) return trimmed;
        int space = trimmed.lastIndexOf(' ', max);
        if (space >= max / 2) {
            return trimmed.substring(0, space).strip() + "...";
        }
        return trimmed.substring(0, max).strip() + "...";
    }

    private static List<String> resolveTargetSkills(List<String> jdSkills, String jdText) {
        if (jdSkills != null && !jdSkills.isEmpty()) {
            return jdSkills.stream().filter(s -> s != null && !s.isBlank()).toList();
        }
        String jdNorm = normalizeForMatch(jdText);
        List<String> inferred = new ArrayList<>();
        for (String skill : COMMON_IT_SKILLS) {
            if (containsSkillKeyword(jdNorm, skill)) {
                inferred.add(skill);
            }
        }
        if (inferred.isEmpty() && !jdNorm.isBlank()) {
            Set<String> tokens = new LinkedHashSet<>();
            for (String tok : jdNorm.split("[^\\p{L}\\p{N}+#.-]+")) {
                if (tok.length() >= 4 && !SKILL_STOPWORDS.contains(tok)) {
                    tokens.add(tok);
                    if (tokens.size() >= 6) break;
                }
            }
            inferred.addAll(tokens);
        }
        return inferred;
    }

    static String normalizeForMatch(String input) {
        if (input == null || input.isBlank()) return "";
        return Normalizer.normalize(input, Normalizer.Form.NFKC)
                .toLowerCase(Locale.ROOT)
                .replace('\u00A0', ' ')
                .replaceAll("\\s+", " ")
                .strip();
    }

    static boolean containsSkillKeyword(String haystackNorm, String skill) {
        if (haystackNorm == null || haystackNorm.isBlank() || skill == null || skill.isBlank()) {
            return false;
        }
        String cleanSkill = normalizeForMatch(skill);
        String spacedHaystack =
                haystackNorm.replaceAll("[^\\p{L}\\p{N}+#.]", " ").replaceAll("\\s+", " ").strip();
        String spacedSkill =
                cleanSkill.replaceAll("[^\\p{L}\\p{N}+#.]", " ").replaceAll("\\s+", " ").strip();

        if (matchesPhraseOrBounded(haystackNorm, spacedHaystack, cleanSkill)
                || matchesPhraseOrBounded(haystackNorm, spacedHaystack, spacedSkill)) {
            return true;
        }

        // Split compound skills like "LLM & Prompting", "RAG (Retrieval)", "PostgreSQL / SQL"
        String[] segments = cleanSkill.split("[&,|()]");
        for (String seg : segments) {
            String trimmedSeg = seg.trim();
            if (trimmedSeg.isEmpty() || SKILL_STOPWORDS.contains(trimmedSeg)) continue;
            if (matchesSegmentOrSynonyms(haystackNorm, spacedHaystack, trimmedSeg)) {
                return true;
            }
            // Split slashes if the compound itself didn't match as "ci/cd"
            if (trimmedSeg.contains("/")) {
                for (String sub : trimmedSeg.split("/")) {
                    String s = sub.trim();
                    if (!s.isEmpty() && matchesSegmentOrSynonyms(haystackNorm, spacedHaystack, s)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private static boolean matchesSegmentOrSynonyms(
            String rawNorm, String spacedNorm, String segment) {
        if (matchesPhraseOrBounded(rawNorm, spacedNorm, segment)) {
            return true;
        }
        String noVersion = segment.replaceAll("\\s+\\d+(?:\\.\\d+)*$", "").trim();
        if (!noVersion.equals(segment)
                && !noVersion.isEmpty()
                && matchesPhraseOrBounded(rawNorm, spacedNorm, noVersion)) {
            return true;
        }
        List<String> aliases = SKILL_SYNONYMS.get(segment);
        if (aliases != null) {
            for (String alias : aliases) {
                if (matchesPhraseOrBounded(rawNorm, spacedNorm, alias)) {
                    return true;
                }
            }
        }
        // Check stems / aliases per significant word inside multi-word segments (e.g., "LLM &
        // Prompting" -> "prompting" -> "prompt")
        String[] words = segment.split("\\s+");
        for (String w : words) {
            if (w.isEmpty() || SKILL_STOPWORDS.contains(w)) continue;
            List<String> wordAliases = SKILL_SYNONYMS.get(w);
            if (wordAliases != null) {
                for (String alias : wordAliases) {
                    if (matchesPhraseOrBounded(rawNorm, spacedNorm, alias)) {
                        return true;
                    }
                }
            }
            String stem = stemWord(w);
            if (stem != null && stem.length() >= 4) {
                Pattern stemPattern = Pattern.compile("(?<![\\p{L}\\p{N}])" + Pattern.quote(stem));
                if (stemPattern.matcher(rawNorm).find() || stemPattern.matcher(spacedNorm).find()) {
                    return true;
                }
            }
        }
        return false;
    }

    private static boolean matchesPhraseOrBounded(
            String rawNorm, String spacedNorm, String candidate) {
        if (candidate == null || candidate.isBlank()) return false;
        String c = candidate.trim();
        if (c.length() >= 3 && !c.matches("[a-z]{1,2}")) {
            if (rawNorm.contains(c) || spacedNorm.contains(c)) {
                return true;
            }
            String spacedCandidate =
                    c.replaceAll("[^\\p{L}\\p{N}+#.]", " ").replaceAll("\\s+", " ").strip();
            return !spacedCandidate.isEmpty() && spacedNorm.contains(spacedCandidate);
        }
        Pattern bounded =
                Pattern.compile(
                        "(?<![\\p{L}\\p{N}+#])" + Pattern.quote(c) + "(?![\\p{L}\\p{N}+#])");
        return bounded.matcher(rawNorm).find() || bounded.matcher(spacedNorm).find();
    }

    private static String stemWord(String w) {
        if (w == null || w.length() < 5) return null;
        if (w.endsWith("ation") && w.length() >= 8) return w.substring(0, w.length() - 5);
        if (w.endsWith("tion") && w.length() >= 7) return w.substring(0, w.length() - 4);
        if (w.endsWith("ing") && w.length() >= 6) return w.substring(0, w.length() - 3);
        if (w.endsWith("ment") && w.length() >= 8) return w.substring(0, w.length() - 4);
        if (w.endsWith("ed") && w.length() >= 6) return w.substring(0, w.length() - 2);
        if (w.endsWith("es") && w.length() >= 6) return w.substring(0, w.length() - 2);
        if (w.endsWith("s") && !w.endsWith("ss") && w.length() >= 5)
            return w.substring(0, w.length() - 1);
        return null;
    }

    private static Map<String, List<String>> buildSkillSynonyms() {
        Map<String, List<String>> map = new HashMap<>();
        map.put(
                "llm",
                List.of(
                        "large language model",
                        "large language models",
                        "generative ai",
                        "gpt",
                        "gemini",
                        "langchain"));
        map.put(
                "prompting",
                List.of("prompt", "prompt engineering", "prompt design", "system prompt"));
        map.put(
                "prompt",
                List.of("prompting", "prompt engineering", "prompt design", "system prompt"));
        map.put(
                "rag",
                List.of(
                        "retrieval-augmented generation",
                        "retrieval augmented generation",
                        "hybrid retrieval",
                        "vector search"));
        map.put(
                "vector db",
                List.of(
                        "vector database",
                        "pgvector",
                        "pinecone",
                        "qdrant",
                        "milvus",
                        "weaviate",
                        "chroma"));
        map.put(
                "evaluation",
                List.of("evaluate", "evaluating", "eval", "evals", "benchmark", "benchmarking"));
        map.put(
                "agentic",
                List.of(
                        "ai agent",
                        "ai agents",
                        "multi-agent",
                        "tool calling",
                        "tool-calling",
                        "langgraph"));
        map.put(
                "agentic systems",
                List.of(
                        "agentic",
                        "ai agent",
                        "ai agents",
                        "multi-agent",
                        "tool calling",
                        "langgraph"));
        map.put("mlops", List.of("ml ops", "model deployment", "model monitoring", "mlflow"));
        map.put(
                "system design",
                List.of("distributed systems", "microservices", "scalable architecture"));
        map.put("postgresql", List.of("postgres", "pgvector"));
        map.put("spring boot", List.of("springboot", "spring mvc", "spring framework"));
        map.put("rest api", List.of("restful", "rest apis", "openapi", "swagger"));
        map.put("rest apis", List.of("rest api", "restful", "openapi"));
        map.put("ci/cd", List.of("cicd", "github actions", "gitlab ci", "jenkins"));
        map.put("fastapi", List.of("fast api"));
        map.put("node.js", List.of("nodejs", "node js"));
        map.put("next.js", List.of("nextjs", "next js"));
        return Map.copyOf(map);
    }

    private EffectiveRuntime resolveRuntime(Optional<AiRegionRuntimeConfig> regionOpt) {
        if (regionOpt.isPresent()) {
            AiRegionRuntimeConfig cfg = regionOpt.get();
            if (cfg.isExplicitlyDisabled()) {
                return new EffectiveRuntime(
                        false, true, true, "DISABLED", "", "", cfg.modelName(), cfg.timeoutMs());
            }
            if (!cfg.isSystemDefault()) {
                String p = cfg.provider().toUpperCase(Locale.ROOT);
                String resolvedKey =
                        cfg.apiKey() != null && !cfg.apiKey().isBlank()
                                ? cfg.apiKey().strip()
                                : ("GEMINI".equals(p) ? apiKey : "");
                String resolvedModel =
                        cfg.modelName() != null && !cfg.modelName().isBlank()
                                ? cfg.modelName().strip()
                                : AiProviderHttpClient.defaultModel(p);
                return new EffectiveRuntime(
                        true,
                        false,
                        false,
                        p,
                        resolvedKey,
                        cfg.baseUrl(),
                        resolvedModel,
                        cfg.timeoutMs());
            }
            boolean sysEnabled = "gemini".equalsIgnoreCase(provider) && !apiKey.isBlank();
            String sysModel =
                    cfg.modelName() != null
                                    && !cfg.modelName().isBlank()
                                    && !"Agent Builder Managed".equals(cfg.modelName())
                            ? cfg.modelName().strip()
                            : model;
            return new EffectiveRuntime(
                    sysEnabled,
                    false,
                    true,
                    "GEMINI",
                    apiKey,
                    cfg.baseUrl(),
                    sysModel,
                    cfg.timeoutMs());
        }
        boolean defaultEnabled = "gemini".equalsIgnoreCase(provider) && !apiKey.isBlank();
        return new EffectiveRuntime(
                defaultEnabled, false, true, "GEMINI", apiKey, "", model, 15000);
    }

    private void recordTelemetry(
            String usedProvider,
            String usedModel,
            String outcome,
            int latencyMs,
            String enrollmentId,
            String summary,
            Long enterpriseId,
            Integer promptTokens,
            Integer completionTokens,
            BigDecimal estimatedCostUsd,
            String provenance) {
        if (aiRegions == null) return;
        aiRegions.recordBestEffort(
                new AiRegionUsageRecord(
                        AiRegionKey.HR_FIT_EVALUATION,
                        usedProvider,
                        usedModel,
                        outcome,
                        latencyMs,
                        null,
                        enrollmentId == null ? null : "enrollment:" + enrollmentId,
                        summary,
                        enterpriseId,
                        promptTokens,
                        completionTokens,
                        estimatedCostUsd,
                        provenance));
    }

    private static int elapsedMs(long startedAtNanos) {
        return (int) Math.max(0L, (System.nanoTime() - startedAtNanos) / 1_000_000L);
    }

    private record EffectiveRuntime(
            boolean enabled,
            boolean disabledByConfig,
            boolean useInjectedDefaultGeminiClient,
            String provider,
            String apiKey,
            String baseUrl,
            String modelName,
            int timeoutMs) {}

    private static String normalizeFitSignal(String raw, int matchPercent) {
        String clean = raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
        if (Set.of("HIGH_FIT", "MODERATE_FIT", "NEEDS_REVIEW").contains(clean)) {
            return clean;
        }
        if (matchPercent >= 70) return "HIGH_FIT";
        if (matchPercent >= 45) return "MODERATE_FIT";
        return "NEEDS_REVIEW";
    }

    private static String formatQuizAnswers(List<QuizAnswerEvidence> quizAnswers) {
        if (quizAnswers == null || quizAnswers.isEmpty()) return "";
        var sb = new StringBuilder();
        for (var quiz : quizAnswers) {
            sb.append("Quiz: ").append(quiz.taskTitle()).append('\n');
            for (var q : quiz.questions()) {
                sb.append("- ")
                        .append(q.questionText())
                        .append(": ")
                        .append(q.selectedAnswer())
                        .append('\n');
            }
        }
        return sb.toString();
    }

    public boolean hasStaleNonAnswerInflation(
            ApplicationEvaluation cached,
            List<SubmittedTaskEvidence> originalWorkSample,
            String workSampleText) {
        if (cached == null
                || cached.rubricAssessment() == null
                || cached.rubricAssessment().isEmpty()
                || !hasWorkEvidenceInputs(originalWorkSample, workSampleText)
                || !areAllDeliverablesNonAnswers(originalWorkSample, workSampleText)) {
            return false;
        }
        return cached.rubricAssessment().stream()
                .anyMatch(
                        item ->
                                (item.scoreOutOf10() != null && item.scoreOutOf10() > 2)
                                        || "STRONG".equalsIgnoreCase(item.rating())
                                        || "ADEQUATE".equalsIgnoreCase(item.rating()));
    }

    public boolean hasStaleQuizVerdicts(
            ApplicationEvaluation cached, List<QuizAnswerEvidence> quizAnswers) {
        if (cached == null
                || cached.quizSummary() == null
                || cached.quizSummary().knowledgeNotes() == null
                || quizAnswers == null
                || quizAnswers.isEmpty()) {
            return false;
        }
        return cached.quizSummary().knowledgeNotes().stream()
                .anyMatch(
                        note ->
                                "ALIGNED".equalsIgnoreCase(note.verdict())
                                        || "MISALIGNED".equalsIgnoreCase(note.verdict())
                                        || "NEEDS_VERIFY".equalsIgnoreCase(note.verdict()));
    }

    private static boolean hasWorkEvidenceInputs(
            List<SubmittedTaskEvidence> originalWorkSample, String workSampleText) {
        return (originalWorkSample != null && !originalWorkSample.isEmpty())
                || (workSampleText != null && !workSampleText.isBlank());
    }

    private static boolean areAllDeliverablesNonAnswers(
            List<SubmittedTaskEvidence> originalWorkSample, String workSampleText) {
        List<CandidateDeliverable> deliverables =
                collectCandidateDeliverables(originalWorkSample, workSampleText);
        if (deliverables.isEmpty()) {
            return true;
        }
        return deliverables.stream().noneMatch(CandidateDeliverable::substantive);
    }

    private static String extractCandidateBodyOnly(
            List<SubmittedTaskEvidence> originalWorkSample, String workSampleText) {
        List<CandidateDeliverable> deliverables =
                collectCandidateDeliverables(originalWorkSample, workSampleText);
        return deliverables.stream()
                .filter(CandidateDeliverable::substantive)
                .map(CandidateDeliverable::rawBody)
                .filter(s -> !s.isBlank())
                .collect(java.util.stream.Collectors.joining("\n"));
    }

    private static List<CandidateDeliverable> collectCandidateDeliverables(
            List<SubmittedTaskEvidence> originalWorkSample, String workSampleText) {
        List<CandidateDeliverable> deliverables = new ArrayList<>();
        if (originalWorkSample != null && !originalWorkSample.isEmpty()) {
            for (SubmittedTaskEvidence task : originalWorkSample) {
                if (task.deliverables() == null) continue;
                for (DeliverableEvidence del : task.deliverables()) {
                    String body = stripPii(nonNull(del.contentText())).strip();
                    boolean hasUrl = del.contentUrl() != null && !del.contentUrl().isBlank();
                    boolean hasFile = del.fileName() != null && !del.fileName().isBlank();
                    if (!body.isBlank()) {
                        boolean nonAnswer = isNonAnswerOrLowEffort(body, task.taskTitle());
                        deliverables.add(
                                new CandidateDeliverable(
                                        task.taskTitle(), body, hasUrl || hasFile, !nonAnswer));
                    } else if (hasUrl) {
                        String url = del.contentUrl().strip();
                        deliverables.add(
                                new CandidateDeliverable(task.taskTitle(), url, true, true));
                    } else if (hasFile) {
                        String fname = del.fileName().strip();
                        deliverables.add(
                                new CandidateDeliverable(task.taskTitle(), fname, true, true));
                    } else {
                        deliverables.add(
                                new CandidateDeliverable(task.taskTitle(), "", false, false));
                    }
                }
            }
            return deliverables;
        }
        if (workSampleText != null && !workSampleText.isBlank()) {
            String body = extractBodyOnlyFromPlainSample(stripPii(workSampleText));
            deliverables.add(
                    new CandidateDeliverable(
                            "Practical Submission",
                            body,
                            false,
                            !isNonAnswerOrLowEffort(body, null)));
        }
        return deliverables;
    }

    private static String extractBodyOnlyFromPlainSample(String workSample) {
        if (workSample == null || workSample.isBlank()) {
            return "";
        }
        String trimmed = workSample.strip();
        int colon = trimmed.indexOf(':');
        if (colon > 0 && colon < 90) {
            String prefix = trimmed.substring(0, colon).strip();
            String remainder = trimmed.substring(colon + 1).strip();
            if (!remainder.isBlank()
                    && (prefix.startsWith("Task")
                            || prefix.contains("(")
                            || remainder.length() <= 60)) {
                return remainder;
            }
        }
        return trimmed;
    }

    static boolean isNonAnswerOrLowEffort(String rawBody, String taskTitleOrPrompt) {
        if (rawBody == null || rawBody.isBlank()) {
            return true;
        }
        String clean = stripPii(rawBody).strip();
        if (clean.isBlank()) {
            return true;
        }
        String folded = foldVietnameseForQuiz(clean).replaceAll("\\s+", " ").strip();
        String strippedEdges =
                folded.replaceAll("^[^\\p{Alnum}]+|[^\\p{Alnum}]+$", "")
                        .replaceAll("[^\\p{Alnum}'\\s-]+", " ")
                        .replaceAll("\\s+", " ")
                        .strip();
        if (strippedEdges.isEmpty()) {
            return true;
        }
        String collapsedQuotes = strippedEdges.replace("'", "");
        Set<String> fillerPhrases =
                Set.of(
                        "i dont know",
                        "dont know",
                        "idk",
                        "no idea",
                        "not sure",
                        "na",
                        "n a",
                        "none",
                        "nothing",
                        "null",
                        "empty",
                        "skip",
                        "skipped",
                        "pass",
                        "tbd",
                        "todo",
                        "test",
                        "testing",
                        "asdf",
                        "qwerty",
                        "khong biet",
                        "chua biet",
                        "em khong biet",
                        "minh khong biet",
                        "toi khong biet",
                        "ko biet",
                        "k biet",
                        "k bit",
                        "bo qua",
                        "bo trong",
                        "khong ro",
                        "chua lam",
                        "chua ro");
        if (fillerPhrases.contains(collapsedQuotes) || fillerPhrases.contains(strippedEdges)) {
            return true;
        }
        String alphaNumericOnly = collapsedQuotes.replaceAll("[^\\p{Alnum}]", "");
        if (alphaNumericOnly.length() < 20) {
            return true;
        }
        List<String> words =
                Arrays.stream(collapsedQuotes.split("\\s+")).filter(w -> w.length() >= 2).toList();
        if (words.size() >= 2 && new HashSet<>(words).size() == 1) {
            return true;
        }
        if (taskTitleOrPrompt != null && !taskTitleOrPrompt.isBlank()) {
            Set<String> promptTokens =
                    Arrays.stream(foldVietnameseForQuiz(taskTitleOrPrompt).split("[^\\p{Alnum}]+"))
                            .filter(w -> w.length() >= 3)
                            .collect(java.util.stream.Collectors.toSet());
            List<String> bodyTokens =
                    Arrays.stream(collapsedQuotes.split("[^\\p{Alnum}]+"))
                            .filter(w -> w.length() >= 3)
                            .toList();
            if (!promptTokens.isEmpty()
                    && !bodyTokens.isEmpty()
                    && bodyTokens.size() <= promptTokens.size() + 4) {
                long overlap = bodyTokens.stream().filter(promptTokens::contains).count();
                if ((double) overlap / bodyTokens.size() >= 0.70) {
                    return true;
                }
            }
        }
        return false;
    }

    private static List<RubricAssessmentItem> applyNonAnswerCeiling(
            List<RubricAssessmentItem> aiItems,
            List<RubricAssessmentItem> detItems,
            List<SubmittedTaskEvidence> originalWorkSample,
            String workSampleText) {
        String honestQuote =
                collectCandidateDeliverables(originalWorkSample, workSampleText).stream()
                        .map(CandidateDeliverable::rawBody)
                        .filter(s -> !s.isBlank())
                        .findFirst()
                        .orElse("");
        int maxScore = honestQuote.isBlank() ? 0 : 1;
        List<RubricAssessmentItem> source =
                aiItems == null || aiItems.isEmpty() ? detItems : aiItems;
        if (source == null || source.isEmpty()) {
            return List.of();
        }
        List<RubricAssessmentItem> clamped = new ArrayList<>(source.size());
        for (int i = 0; i < source.size(); i++) {
            RubricAssessmentItem item = source.get(i);
            RubricAssessmentItem det =
                    detItems != null && i < detItems.size() ? detItems.get(i) : null;
            int bounded =
                    item.scoreOutOf10() == null
                            ? maxScore
                            : Math.min(maxScore, Math.max(0, item.scoreOutOf10()));
            String quote =
                    !honestQuote.isBlank()
                            ? truncateAtWordBoundary(honestQuote, 220)
                            : (det == null ? "" : det.evidenceQuote());
            clamped.add(
                    new RubricAssessmentItem(
                            item.criterionName(),
                            item.weightPercent(),
                            "Missing",
                            quote,
                            "Candidate submitted a placeholder/non-answer response; probe fundamentals thoroughly or treat as incomplete.",
                            bounded,
                            "MISSING",
                            "No substantive technical evidence provided in candidate response."));
        }
        return List.copyOf(clamped);
    }

    private static boolean matchesQuizAnswerKey(String selectedAnswer, String correctOption) {
        String sel = foldVietnameseForQuiz(selectedAnswer).replaceAll("\\s+", " ").strip();
        String key = foldVietnameseForQuiz(correctOption).replaceAll("\\s+", " ").strip();
        if (sel.equals(key)) {
            return true;
        }
        String selNorm = normalizeForMatch(selectedAnswer);
        String keyNorm = normalizeForMatch(correctOption);
        return !keyNorm.isBlank() && selNorm.equals(keyNorm);
    }

    private static String foldVietnameseForQuiz(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String decomposed = Normalizer.normalize(input, Normalizer.Form.NFD);
        return decomposed
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase(Locale.ROOT);
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String nonNull(String s) {
        return s == null ? "" : s;
    }

    private List<String> stringList(JsonNode node) {
        if (!node.isArray()) return List.of();
        List<String> list = new ArrayList<>();
        for (JsonNode item : node) {
            if (item.isTextual() && !item.asText().isBlank()) list.add(item.asText());
        }
        return list;
    }
}
