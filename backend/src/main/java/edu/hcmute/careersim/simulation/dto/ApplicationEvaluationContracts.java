package edu.hcmute.careersim.simulation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

public final class ApplicationEvaluationContracts {
    private ApplicationEvaluationContracts() {}

    public record CvMatchBreakdown(
            List<String> matchedOnCv, List<String> missingOnCvOrVerifyInWorkSample) {}

    public record RubricAssessmentItem(
            String criterionName,
            int weightPercent,
            String suggestedScore,
            String evidenceQuote,
            String gapNote) {}

    public record ApplicationEvaluation(
            String enrollmentId,
            Integer cvMatchPercent,
            CvMatchBreakdown cvMatchBreakdown,
            List<String> objectiveWorkSummary,
            List<RubricAssessmentItem> rubricAssessment,
            List<String> suggestedInterviewQuestions,
            String feedbackDraft,
            String hrDecision,
            Instant feedbackSentAt,
            String provenance,
            Instant updatedAt) {}

    public record FeedbackDraftRequest(
            @Pattern(regexp = "PENDING|SHORTLISTED|NOT_SUITABLE") String hrDecision) {}

    public record SaveFeedbackRequest(
            @NotBlank @Size(max = 5000) String feedbackText,
            @Pattern(regexp = "PENDING|SHORTLISTED|NOT_SUITABLE") String hrDecision,
            boolean sendEmail) {}
}
