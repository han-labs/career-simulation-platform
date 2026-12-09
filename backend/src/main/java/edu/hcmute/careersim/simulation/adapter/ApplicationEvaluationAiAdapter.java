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
 * Anti-bias candidate evaluation adapter: strips PII before calling Gemini, enforces objective
 * evidence-only summaries without pass/fail verdicts, and falls back deterministically.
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
        if (!"gemini".equalsIgnoreCase(provider) || apiKey.isBlank()) {
            return fallbackEvaluation(enrollmentId);
        }
        try {
            String safeWork = stripPii(workSampleText);
            String prompt =
                    """
                    You are an objective, anti-bias recruitment assistant.
                    Evaluate ONLY the submitted work sample against the JD and Rubric.
                    Do NOT make a Pass/Fail or Hire/Reject decision.
                    Return ONLY a valid JSON object:
                    {
                      "cvMatchPercent": 75,
                      "matchedOnCv": ["skill or experience"],
                      "missingOnCvOrVerifyInWorkSample": ["area to verify"],
                      "objectiveWorkSummary": ["factual observation from the work sample"],
                      "rubricAssessment": [
                        {
                          "criterionName": "criterion",
                          "weightPercent": 40,
                          "suggestedScore": "Strong / Adequate / Needs probe",
                          "evidenceQuote": "verbatim quote from work sample",
                          "gapNote": "optional gap to probe"
                        }
                      ],
                      "suggestedInterviewQuestions": ["question 1", "question 2"]
                    }

                    Target role: %s
                    JD: %s
                    Rubric: %s
                    Work sample (PII stripped): %s
                    """
                            .formatted(
                                    targetRole == null ? "" : targetRole,
                                    jobDescription == null ? "" : jobDescription,
                                    rubricJson == null ? "[]" : rubricJson,
                                    safeWork);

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
                                                    1800)))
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
                    Instant.now());
        } catch (Exception ex) {
            log.warn("AI evaluation unavailable, falling back: {}", ex.getMessage());
            return fallbackEvaluation(enrollmentId);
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

    private ApplicationEvaluation fallbackEvaluation(String enrollmentId) {
        return new ApplicationEvaluation(
                enrollmentId,
                null,
                new CvMatchBreakdown(List.of(), List.of()),
                List.of(
                        "AI evaluation is currently unavailable. Review the candidate's original work sample and Quick Quiz responses directly."),
                List.of(),
                List.of(),
                null,
                "PENDING",
                null,
                "FALLBACK",
                Instant.now());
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
