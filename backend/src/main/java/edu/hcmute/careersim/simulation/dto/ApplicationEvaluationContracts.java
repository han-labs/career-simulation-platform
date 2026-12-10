package edu.hcmute.careersim.simulation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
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

    public record DeliverableEvidence(
            String definitionName,
            String format,
            String contentText,
            String contentUrl,
            String fileAssetId,
            String fileName,
            String mimeType) {}

    public record SubmittedTaskEvidence(
            String taskId,
            int position,
            String taskTitle,
            String taskType,
            List<DeliverableEvidence> deliverables) {}

    public record QuizQuestionAnswer(
            String questionId, String questionText, List<String> options, String selectedAnswer) {}

    public record QuizAnswerEvidence(String taskTitle, List<QuizQuestionAnswer> questions) {}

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
            Instant updatedAt,
            String fitSignal,
            String fitSummary,
            String workTakeaway,
            String quizTakeaway,
            List<QuizAnswerEvidence> quizAnswers,
            List<SubmittedTaskEvidence> originalWorkSample,
            boolean hasCv,
            String cvFileName,
            String emailDeliveryStatus,
            String emailDeliveryError) {
        public ApplicationEvaluation(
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
                Instant updatedAt) {
            this(
                    enrollmentId,
                    cvMatchPercent,
                    cvMatchBreakdown,
                    objectiveWorkSummary,
                    rubricAssessment,
                    suggestedInterviewQuestions,
                    feedbackDraft,
                    hrDecision,
                    feedbackSentAt,
                    provenance,
                    updatedAt,
                    null,
                    null,
                    null,
                    null,
                    List.of(),
                    List.of(),
                    false,
                    null,
                    null,
                    null);
        }
    }

    public record FeedbackDraftRequest(
            @Pattern(regexp = "PENDING|SHORTLISTED|NOT_SUITABLE") String hrDecision) {}

    public record SaveFeedbackRequest(
            @NotBlank @Size(max = 5000) String feedbackText,
            @Pattern(regexp = "PENDING|SHORTLISTED|NOT_SUITABLE") String hrDecision,
            boolean sendEmail) {}

    public record StageUpdateRequest(
            @NotBlank @Pattern(regexp = "REVIEWING|REVIEWED|INVITED|NOT_SUITABLE") String stage) {}

    public record StageUpdateResult(
            String enrollmentId, String stage, Instant reviewStartedAt, Instant reviewedAt) {}

    public record ApplicationDecisionRequest(
            @NotBlank @Pattern(regexp = "SHORTLISTED|NOT_SUITABLE") String decision,
            @NotBlank @Size(max = 5000) String feedbackText,
            boolean sendEmail,
            String templateId,
            @Size(max = 300) String customSubject,
            @Size(max = 10000) String customBody) {}

    public record BulkDecisionRequest(
            @NotEmpty @Size(max = 50) List<@NotBlank String> enrollmentIds,
            @NotBlank @Pattern(regexp = "SHORTLISTED|NOT_SUITABLE") String decision,
            @NotBlank @Size(max = 5000) String feedbackText,
            boolean sendEmail,
            String templateId,
            @Size(max = 300) String customSubject,
            @Size(max = 10000) String customBody) {}

    public record ApplicationDecisionResult(
            String enrollmentId,
            String hrDecision,
            String reviewStage,
            String emailStatus,
            String emailError,
            String notificationId,
            ApplicationEvaluation evaluation) {}

    public record BulkDecisionItemResult(
            String enrollmentId,
            boolean succeeded,
            String status,
            String emailStatus,
            String message) {}

    public record BulkDecisionResponse(
            int total, int succeededCount, int failedCount, List<BulkDecisionItemResult> results) {}
}
