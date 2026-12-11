package edu.hcmute.careersim.simulation.adapter;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiProviderHttpClient;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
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
                    "Scrum");

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final RestClient.Builder restClientBuilder;
    private final String provider;
    private final String apiKey;
    private final String model;
    private AiFeatureRegionAccess aiRegions;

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

    public int estimateDeterministicCvMatch(
            List<String> jdSkills, String jobDescription, String cvEvidenceText) {
        List<String> targetSkills = resolveTargetSkills(jdSkills, jobDescription);
        String cvNorm = normalizeForMatch(cvEvidenceText);
        if (targetSkills.isEmpty() || cvNorm.isBlank()) {
            return 0;
        }
        int hits = 0;
        for (String skill : targetSkills) {
            if (containsSkillKeyword(cvNorm, skill)) {
                hits++;
            }
        }
        return (int) Math.round((hits * 100.0) / targetSkills.size());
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
        long startedAtNanos = System.nanoTime();
        Optional<AiRegionRuntimeConfig> regionConfig =
                aiRegions == null
                        ? Optional.empty()
                        : aiRegions.runtimeConfig(AiRegionKey.HR_FIT_EVALUATION);
        EffectiveRuntime runtime = resolveRuntime(regionConfig);
        if (!runtime.enabled() || runtime.apiKey().isBlank()) {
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
                    "deterministic-rubric-v2",
                    "FALLBACK",
                    elapsedMs(startedAtNanos),
                    enrollmentId,
                    "3-pillar fit evaluation (CV match "
                            + (fallback.cvMatchPercent() == null
                                    ? "N/A"
                                    : fallback.cvMatchPercent() + "%")
                            + ")");
            return fallback;
        }
        try {
            String safeCv = stripPii(cvEvidenceText);
            String safeWork = stripPii(workSampleText);
            String safeQuiz = stripPii(formatQuizAnswers(quizAnswers));
            String prompt =
                    """
                    You are an objective, anti-bias technical recruitment evaluator.
                    Synthesize three pillars against the JD & Rubric: (1) CV vs JD, (2) Practical Job Explore deliverables, and (3) HR Screening Quiz answers.
                    Do NOT make a hiring decision; provide evidence-grounded signals only.
                    Return ONLY a valid JSON object matching this schema:
                    {
                      "cvMatchPercent": 78,
                      "matchedOnCv": ["Java", "Spring Boot"],
                      "missingOnCvOrVerifyInWorkSample": ["Distributed tracing"],
                      "workTakeaway": "2-3 sentence objective takeaway on the practical deliverables.",
                      "objectiveWorkSummary": ["factual observation 1", "factual observation 2"],
                      "rubricAssessment": [
                        {
                          "criterionName": "criterion",
                          "weightPercent": 40,
                          "suggestedScore": "Strong / Adequate / Needs probe",
                          "evidenceQuote": "verbatim observation or quote",
                          "gapNote": "gap or follow-up area"
                        }
                      ],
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
                                                        2200)))
                                .retrieve()
                                .body(JsonNode.class);

                rawText =
                        response.path("candidates")
                                .path(0)
                                .path("content")
                                .path("parts")
                                .path(0)
                                .path("text")
                                .asText("");
            } else {
                rawText =
                        AiProviderHttpClient.generateContent(
                                restClientBuilder,
                                runtime.provider(),
                                runtime.baseUrl(),
                                runtime.apiKey(),
                                runtime.modelName(),
                                prompt,
                                true,
                                0.2,
                                2200,
                                runtime.timeoutMs());
            }
            JsonNode parsed = objectMapper.readTree(AiProviderHttpClient.stripCodeFence(rawText));
            if (!parsed.isObject()) {
                throw new IllegalStateException("Malformed AI JSON payload.");
            }
            int match = Math.max(0, Math.min(100, parsed.path("cvMatchPercent").asInt(0)));
            var breakdown =
                    new CvMatchBreakdown(
                            stringList(parsed.path("matchedOnCv")),
                            stringList(parsed.path("missingOnCvOrVerifyInWorkSample")));
            if (hasCv && cvEvidenceText != null && !cvEvidenceText.isBlank()) {
                int detMatch =
                        estimateDeterministicCvMatch(jdSkills, jobDescription, cvEvidenceText);
                if (match == 0 && detMatch > 0) {
                    ApplicationEvaluation detEval =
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
                    match = detEval.cvMatchPercent() == null ? detMatch : detEval.cvMatchPercent();
                    breakdown = detEval.cvMatchBreakdown();
                }
            }
            List<RubricAssessmentItem> rubricItems = new ArrayList<>();
            if (parsed.path("rubricAssessment").isArray()) {
                for (JsonNode r : parsed.path("rubricAssessment")) {
                    rubricItems.add(
                            new RubricAssessmentItem(
                                    r.path("criterionName").asText(""),
                                    r.path("weightPercent").asInt(0),
                                    r.path("suggestedScore").asText(""),
                                    r.path("evidenceQuote").asText(""),
                                    r.path("gapNote").asText("")));
                }
            }
            String fitSignal = normalizeFitSignal(parsed.path("fitSignal").asText(""), match);
            String fitSummary = parsed.path("fitSummary").asText("").strip();
            if (fitSummary.isBlank()) {
                fitSummary =
                        "Reference-only evaluation combining CV coverage ("
                                + match
                                + "%), submitted deliverables, and screening quiz signals.";
            }
            var result =
                    new ApplicationEvaluation(
                            enrollmentId,
                            match,
                            breakdown,
                            stringList(parsed.path("objectiveWorkSummary")),
                            rubricItems,
                            stringList(parsed.path("suggestedInterviewQuestions")),
                            null,
                            "PENDING",
                            null,
                            "AI",
                            Instant.now(),
                            fitSignal,
                            fitSummary,
                            parsed.path("workTakeaway").asText("").strip(),
                            parsed.path("quizTakeaway").asText("").strip(),
                            quizAnswers == null ? List.of() : List.copyOf(quizAnswers),
                            originalWorkSample == null
                                    ? List.of()
                                    : List.copyOf(originalWorkSample),
                            hasCv,
                            cvFileName,
                            null,
                            null);
            recordTelemetry(
                    runtime.provider(),
                    runtime.modelName(),
                    "SUCCEEDED",
                    elapsedMs(startedAtNanos),
                    enrollmentId,
                    "AI 3-pillar fit evaluation (CV match " + match + "%)");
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
                            + ")");
            return fallback;
        }
    }

    public String draftFeedback(String targetRole, String hrDecision) {
        if ("SHORTLISTED".equals(hrDecision)) {
            return "Thank you for completing the practical job experience for "
                    + (targetRole == null ? "this role" : targetRole)
                    + ". Our recruitment team appreciated your submitted work sample and would like to invite you to an interview to discuss your approach in more detail.";
        }
        return "Thank you for taking the time to complete the practical job experience for "
                + (targetRole == null ? "this role" : targetRole)
                + ". While we are moving forward with other candidates for this opening, we encourage you to keep practicing system design and clear trade-off documentation for future opportunities.";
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
        List<String> targetSkills = resolveTargetSkills(jdSkills, jobDescription);
        String cvOnlyNorm = normalizeForMatch(cvEvidenceText);
        String normalizedEvidence =
                normalizeForMatch(nonNull(cvEvidenceText) + " " + nonNull(workSampleText));

        List<String> matched = new ArrayList<>();
        List<String> gaps = new ArrayList<>();
        for (String skill : targetSkills) {
            if (containsSkillKeyword(cvOnlyNorm, skill)) {
                matched.add(skill);
            } else {
                gaps.add(skill);
            }
        }
        Integer cvMatchPercent = null;
        if (!targetSkills.isEmpty() && !cvOnlyNorm.isBlank()) {
            cvMatchPercent = (int) Math.round((matched.size() * 100.0) / targetSkills.size());
        } else if (!targetSkills.isEmpty() && !normalizedEvidence.isBlank()) {
            int workHits = 0;
            for (String skill : targetSkills) {
                if (containsSkillKeyword(normalizedEvidence, skill)) {
                    matched.add(skill);
                    workHits++;
                }
            }
            gaps.removeAll(matched);
            cvMatchPercent = (int) Math.round((workHits * 100.0) / targetSkills.size());
        } else if (hasCv && !cvOnlyNorm.isBlank()) {
            cvMatchPercent = 0;
        }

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

        String workTakeaway =
                "CV_ONLY".equals(experienceMode)
                        ? "CV-only role: evaluate CV experience directly."
                        : practicalTaskCount > 0
                                ? "Candidate completed "
                                        + practicalTaskCount
                                        + " practical task(s); inspect submitted work below alongside rubric weights."
                                : "No practical work deliverables recorded yet.";

        int totalQuizQuestions =
                quizAnswers == null
                        ? 0
                        : quizAnswers.stream()
                                .mapToInt(q -> q.questions() == null ? 0 : q.questions().size())
                                .sum();
        String quizTakeaway =
                totalQuizQuestions > 0
                        ? "Recorded "
                                + totalQuizQuestions
                                + " Screening Quiz response(s); review exact answers below."
                        : "No Screening Quiz attached to this job.";

        List<RubricAssessmentItem> rubricItems = parseRubricItems(rubricJson, workSampleText);
        int effMatch = cvMatchPercent == null ? 0 : cvMatchPercent;
        String fitSignal = "NEEDS_REVIEW";
        if (effMatch >= 65 && (practicalTaskCount > 0 || "CV_ONLY".equals(experienceMode))) {
            fitSignal = "HIGH_FIT";
        } else if (effMatch >= 40 || practicalTaskCount > 0) {
            fitSignal = "MODERATE_FIT";
        }

        String fitSummary =
                "Reference-only synthesis (deterministic fallback): "
                        + (cvMatchPercent != null
                                ? cvMatchPercent + "% JD skill match"
                                : "CV excerpt checked")
                        + (practicalTaskCount > 0
                                ? ", " + practicalTaskCount + " practical work task(s)"
                                : "")
                        + (totalQuizQuestions > 0
                                ? ", " + totalQuizQuestions + " screening answer(s)"
                                : "")
                        + ". HR review governs the final hiring decision.";

        List<String> probes = new ArrayList<>();
        if (!gaps.isEmpty()) {
            probes.add(
                    "Ask the candidate for practical examples or project tradeoffs involving: "
                            + String.join(", ", gaps.subList(0, Math.min(3, gaps.size())))
                            + ".");
        }
        if (practicalTaskCount > 0) {
            probes.add(
                    "Walk through architecture and edge-case tradeoffs in \""
                            + originalWorkSample.get(0).taskTitle()
                            + "\".");
        }

        return new ApplicationEvaluation(
                enrollmentId,
                cvMatchPercent,
                new CvMatchBreakdown(List.copyOf(matched), List.copyOf(gaps)),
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
                null);
    }

    private List<RubricAssessmentItem> parseRubricItems(String rubricJson, String workSampleText) {
        if (rubricJson == null || rubricJson.isBlank()) {
            return List.of();
        }
        try {
            JsonNode arr = objectMapper.readTree(rubricJson);
            if (!arr.isArray()) return List.of();
            List<RubricAssessmentItem> items = new ArrayList<>();
            boolean hasWork = workSampleText != null && !workSampleText.isBlank();
            for (JsonNode n : arr) {
                String title = n.path("name").asText(n.path("title").asText("Criterion"));
                int weight = n.path("weightPercent").asInt(n.path("weight").asInt(0));
                String desc = n.path("description").asText("");
                items.add(
                        new RubricAssessmentItem(
                                title,
                                weight,
                                hasWork ? "Verify in work sample" : "No sample",
                                hasWork ? truncate(workSampleText.strip(), 180) : "",
                                desc));
            }
            return items;
        } catch (Exception ex) {
            return List.of();
        }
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
            String summary) {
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
                        summary));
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
