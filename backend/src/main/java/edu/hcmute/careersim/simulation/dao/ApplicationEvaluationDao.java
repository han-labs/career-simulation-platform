package edu.hcmute.careersim.simulation.dao;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class ApplicationEvaluationDao {
    private final JdbcTemplate jdbc;

    public record EnrollmentContext(
            long enrollmentId,
            long enterpriseId,
            long scenarioVersionId,
            String targetRole,
            String jobDescription,
            String workSampleText,
            String rubricJson) {}

    public EnrollmentContext loadOwnedContext(long enrollmentId, long enterpriseId) {
        return jdbc
                .query(
                        """
                        SELECT e.id, s.enterprise_id, v.id AS version_id, v.target_role,
                               COALESCE(v.job_description, v.introduction, v.summary) AS jd,
                               COALESCE(r.criteria_json::text, '[]') AS rubric_json
                        FROM public.simulation_enrollment e
                        JOIN public.scenario_version v ON v.id = e.scenario_version_id
                        JOIN public.scenario s ON s.id = v.scenario_id
                        LEFT JOIN public.scenario_experience_rubric r ON r.scenario_version_id = v.id
                        WHERE e.id = ? AND s.enterprise_id = ?
                        """,
                        (rs, n) ->
                                new EnrollmentContext(
                                        rs.getLong("id"),
                                        rs.getLong("enterprise_id"),
                                        rs.getLong("version_id"),
                                        rs.getString("target_role"),
                                        rs.getString("jd"),
                                        loadWorkSampleText(rs.getLong("id")),
                                        rs.getString("rubric_json")),
                        enrollmentId,
                        enterpriseId)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Application enrollment not found."));
    }

    private String loadWorkSampleText(long enrollmentId) {
        List<String> parts =
                jdbc.query(
                        """
                        SELECT t.title, COALESCE(i.content_text, i.content_url, i.content_json::text, '') AS val
                        FROM public.task_submission s
                        JOIN public.simulation_task t ON t.id = s.task_id
                        JOIN public.task_submission_item i ON i.submission_id = s.id
                        WHERE s.enrollment_id = ? AND s.status = 'FINAL'
                        ORDER BY t.position, i.id
                        """,
                        (rs, n) -> rs.getString(1) + ": " + rs.getString(2),
                        enrollmentId);
        return String.join("\n", parts);
    }

    public Optional<ApplicationEvaluation> findByEnrollment(long enrollmentId) {
        return jdbc
                .query(
                        """
                        SELECT enrollment_id, cv_match_percent, cv_match_breakdown_json::text,
                               work_summary_json::text, rubric_evidence_json::text,
                               interview_probes_json::text, feedback_draft, hr_decision,
                               feedback_sent_at, provenance, updated_at
                        FROM public.application_ai_evaluation
                        WHERE enrollment_id = ?
                        """,
                        (rs, n) -> {
                            Timestamp sentTs = rs.getTimestamp("feedback_sent_at");
                            Timestamp updatedTs = rs.getTimestamp("updated_at");
                            return new ApplicationEvaluation(
                                    Long.toString(rs.getLong("enrollment_id")),
                                    rs.getObject("cv_match_percent", Integer.class),
                                    CoreValues.convert(
                                            CoreValues.json(rs.getString(3)),
                                            CvMatchBreakdown.class),
                                    readList(rs.getString(4), String.class),
                                    readList(rs.getString(5), RubricAssessmentItem.class),
                                    readList(rs.getString(6), String.class),
                                    rs.getString("feedback_draft"),
                                    rs.getString("hr_decision"),
                                    sentTs == null ? null : sentTs.toInstant(),
                                    rs.getString("provenance"),
                                    updatedTs == null ? Instant.now() : updatedTs.toInstant());
                        },
                        enrollmentId)
                .stream()
                .findFirst();
    }

    public ApplicationEvaluation upsert(ApplicationEvaluation eval) {
        long enrollmentId = CoreValues.id(eval.enrollmentId());
        jdbc.update(
                """
                INSERT INTO public.application_ai_evaluation(
                    enrollment_id, cv_match_percent, cv_match_breakdown_json,
                    work_summary_json, rubric_evidence_json, interview_probes_json,
                    feedback_draft, hr_decision, feedback_sent_at, provenance, updated_at
                ) VALUES (?, ?, CAST(? AS jsonb), CAST(? AS jsonb), CAST(? AS jsonb), CAST(? AS jsonb), ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT (enrollment_id) DO UPDATE SET
                    cv_match_percent = EXCLUDED.cv_match_percent,
                    cv_match_breakdown_json = EXCLUDED.cv_match_breakdown_json,
                    work_summary_json = EXCLUDED.work_summary_json,
                    rubric_evidence_json = EXCLUDED.rubric_evidence_json,
                    interview_probes_json = EXCLUDED.interview_probes_json,
                    feedback_draft = COALESCE(EXCLUDED.feedback_draft, public.application_ai_evaluation.feedback_draft),
                    hr_decision = EXCLUDED.hr_decision,
                    feedback_sent_at = COALESCE(EXCLUDED.feedback_sent_at, public.application_ai_evaluation.feedback_sent_at),
                    provenance = EXCLUDED.provenance,
                    updated_at = CURRENT_TIMESTAMP
                """,
                enrollmentId,
                eval.cvMatchPercent(),
                CoreValues.write(
                        eval.cvMatchBreakdown() == null
                                ? new CvMatchBreakdown(List.of(), List.of())
                                : eval.cvMatchBreakdown()),
                CoreValues.write(
                        eval.objectiveWorkSummary() == null
                                ? List.of()
                                : eval.objectiveWorkSummary()),
                CoreValues.write(
                        eval.rubricAssessment() == null ? List.of() : eval.rubricAssessment()),
                CoreValues.write(
                        eval.suggestedInterviewQuestions() == null
                                ? List.of()
                                : eval.suggestedInterviewQuestions()),
                eval.feedbackDraft(),
                eval.hrDecision() == null ? "PENDING" : eval.hrDecision(),
                eval.feedbackSentAt() == null ? null : Timestamp.from(eval.feedbackSentAt()),
                eval.provenance() == null ? "FALLBACK" : eval.provenance());
        return findByEnrollment(enrollmentId).orElse(eval);
    }

    public ApplicationEvaluation updateFeedback(
            long enrollmentId, String feedbackDraft, String hrDecision, Instant feedbackSentAt) {
        jdbc.update(
                """
                UPDATE public.application_ai_evaluation
                SET feedback_draft = ?,
                    hr_decision = COALESCE(?, hr_decision),
                    feedback_sent_at = COALESCE(?, feedback_sent_at),
                    updated_at = CURRENT_TIMESTAMP
                WHERE enrollment_id = ?
                """,
                feedbackDraft,
                hrDecision,
                feedbackSentAt == null ? null : Timestamp.from(feedbackSentAt),
                enrollmentId);
        return findByEnrollment(enrollmentId)
                .orElseThrow(() -> new NotFoundException("Evaluation record not found."));
    }

    private <T> List<T> readList(String json, Class<T> elementType) {
        if (json == null || json.isBlank()) return List.of();
        var node = CoreValues.json(json);
        if (!node.isArray()) return List.of();
        var list = new ArrayList<T>(node.size());
        for (var item : node) {
            list.add(CoreValues.convert(item, elementType));
        }
        return list;
    }
}
