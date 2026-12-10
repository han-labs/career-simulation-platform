package edu.hcmute.careersim.simulation.adapter;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import java.net.http.HttpClient;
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

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final String provider;
    private final String apiKey;
    private final String model;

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
        this(
                objectMapper,
                buildClient(restClientBuilder, baseUrl, timeoutSeconds),
                provider,
                apiKey,
                model);
    }

    ApplicationEvaluationAiAdapter(
            ObjectMapper objectMapper,
            RestClient restClient,
            String provider,
            String apiKey,
            String model) {
        this.objectMapper = objectMapper;
        this.restClient = restClient;
        this.provider = provider == null ? "disabled" : provider.trim();
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model == null || model.isBlank() ? "gemini-2.5-flash" : model.trim();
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
        if (!"gemini".equalsIgnoreCase(provider) || apiKey.isBlank()) {
            return deterministicFallback(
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

            JsonNode response =
                    restClient
                            .post()
                            .uri("/models/{model}:generateContent", model)
                            .header("x-goog-api-key", apiKey)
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

            String rawText =
                    response.path("candidates")
                            .path(0)
                            .path("content")
                            .path("parts")
                            .path(0)
                            .path("text")
                            .asText("");
            JsonNode parsed = objectMapper.readTree(rawText);
            if (!parsed.isObject()) {
                throw new IllegalStateException("Malformed AI JSON payload.");
            }
            int match = Math.max(0, Math.min(100, parsed.path("cvMatchPercent").asInt(0)));
            var breakdown =
                    new CvMatchBreakdown(
                            stringList(parsed.path("matchedOnCv")),
                            stringList(parsed.path("missingOnCvOrVerifyInWorkSample")));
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
            return new ApplicationEvaluation(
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
                    originalWorkSample == null ? List.of() : List.copyOf(originalWorkSample),
                    hasCv,
                    cvFileName,
                    null,
                    null);
        } catch (Exception ex) {
            log.warn(
                    "AI evaluation unavailable, falling back deterministically: {}",
                    ex.getMessage());
            return deterministicFallback(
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
        String normalizedEvidence =
                (nonNull(cvEvidenceText) + " " + nonNull(workSampleText)).toLowerCase(Locale.ROOT);
        String cvOnlyLower = nonNull(cvEvidenceText).toLowerCase(Locale.ROOT);

        List<String> matched = new ArrayList<>();
        List<String> gaps = new ArrayList<>();
        for (String skill : targetSkills) {
            if (containsSkillKeyword(cvOnlyLower, skill)) {
                matched.add(skill);
            } else {
                gaps.add(skill);
            }
        }
        Integer cvMatchPercent = null;
        if (!targetSkills.isEmpty() && !cvOnlyLower.isBlank()) {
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
        List<String> common =
                List.of(
                        "Java",
                        "Spring Boot",
                        "PostgreSQL",
                        "SQL",
                        "REST API",
                        "React",
                        "TypeScript",
                        "Python",
                        "FastAPI",
                        "Docker",
                        "Git",
                        "RAG");
        String jdLower = nonNull(jdText).toLowerCase(Locale.ROOT);
        List<String> inferred = new ArrayList<>();
        for (String skill : common) {
            if (jdLower.contains(skill.toLowerCase(Locale.ROOT))) {
                inferred.add(skill);
            }
        }
        return inferred;
    }

    private static boolean containsSkillKeyword(String haystackLower, String skill) {
        if (haystackLower.isBlank() || skill == null || skill.isBlank()) return false;
        String clean = skill.trim().toLowerCase(Locale.ROOT);
        if (haystackLower.contains(clean)) return true;
        String[] parts = clean.split("[/&,]");
        for (String part : parts) {
            String p = part.trim();
            if (p.length() >= 3 && haystackLower.contains(p)) {
                return true;
            }
        }
        return false;
    }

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
