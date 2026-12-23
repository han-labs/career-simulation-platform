package edu.hcmute.careersim.profiles;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.assessment.access.VersionedAssessmentAccess;
import edu.hcmute.careersim.assessment.domain.AssessmentEvaluatorRegistry;
import edu.hcmute.careersim.assessment.dto.VersionedAssessmentContracts.Result;
import edu.hcmute.careersim.identity.access.ProfileActivityAccess;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.QuizHighlight;
import edu.hcmute.careersim.simulation.access.ParticipationEvidenceAccess;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Participation;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ProfileActivityProjection implements ProfileActivityAccess {
    private static final Map<String, String> RIASEC_LABELS =
            Map.of(
                    "R", "Realistic",
                    "I", "Investigative",
                    "A", "Artistic",
                    "S", "Social",
                    "E", "Enterprising",
                    "C", "Conventional");

    private final ParticipationEvidenceAccess evidence;
    private final VersionedAssessmentAccess assessment;

    public List<String> completedExperiences(long student) {
        return evidence.completions(student).stream()
                .map(c -> c.certificateSnapshot().path("scenarioTitle").asText(""))
                .filter(title -> !title.isBlank())
                .distinct()
                .limit(12)
                .toList();
    }

    public List<String> practicedSkills(long student) {
        return evidence.readOwned(student, 100).stream()
                .map(Participation::skillNameSnapshot)
                .distinct()
                .limit(24)
                .toList();
    }

    public List<String> assessmentTypes(long student) {
        return assessment.readOwned(student).stream()
                .map(Result::assessmentTypeCode)
                .distinct()
                .limit(12)
                .toList();
    }

    @Override
    public List<QuizHighlight> quizHighlights(long student) {
        Set<String> seenTypes = new HashSet<>();
        List<QuizHighlight> highlights = new ArrayList<>();
        for (Result result : assessment.readOwned(student)) {
            String typeCode = result.assessmentTypeCode();
            if (typeCode == null || typeCode.isBlank() || !seenTypes.add(typeCode)) {
                continue;
            }
            highlights.add(toHighlight(result));
            if (highlights.size() >= 8) {
                break;
            }
        }
        return List.copyOf(highlights);
    }

    private static QuizHighlight toHighlight(Result result) {
        String typeCode = result.assessmentTypeCode();
        JsonNode data = result.resultData();
        String rawSummary = AssessmentEvaluatorRegistry.summarizeResult(typeCode, data);
        String headline = extractHeadline(typeCode, rawSummary);
        String summary = buildSummary(typeCode, data, headline);
        return new QuizHighlight(typeCode, headline, summary, result.calculatedAt());
    }

    private static String extractHeadline(String typeCode, String rawSummary) {
        if (rawSummary == null || rawSummary.isBlank()) {
            return typeCode;
        }
        String clean = rawSummary.strip();
        if (clean.startsWith("Holland:")) {
            return clean.substring("Holland:".length()).strip();
        }
        if (clean.startsWith("Top:")) {
            return clean.substring("Top:".length()).strip();
        }
        return clean;
    }

    private static String buildSummary(String typeCode, JsonNode data, String headline) {
        if ("RIASEC".equalsIgnoreCase(typeCode)) {
            List<String> topCodes = new ArrayList<>();
            JsonNode topDims = data == null ? null : data.path("topDimensions");
            if (topDims != null && topDims.isArray()) {
                for (JsonNode n : topDims) {
                    String c = n.asText("").strip();
                    if (!c.isEmpty()) {
                        topCodes.add(c);
                    }
                }
            }
            if (!topCodes.isEmpty()) {
                List<String> expanded =
                        topCodes.stream().map(c -> RIASEC_LABELS.getOrDefault(c, c)).toList();
                return String.join(" · ", expanded)
                        + " ("
                        + String.join("-", topCodes)
                        + ") — self-reported career exploration interests.";
            }
        }
        if (headline == null || headline.isBlank() || headline.equalsIgnoreCase(typeCode)) {
            return "Completed career exploration assessment.";
        }
        return switch (typeCode.toUpperCase(Locale.ROOT)) {
            case "INTERESTS" -> "Strongest work-activity interests: " + headline + ".";
            case "ABILITIES" -> "Top self-rated ability strengths: " + headline + ".";
            case "WORK_ACTIVITIES" -> "Preferred daily work focus: " + headline + ".";
            default -> headline + " — exploratory self-assessment profile.";
        };
    }
}
