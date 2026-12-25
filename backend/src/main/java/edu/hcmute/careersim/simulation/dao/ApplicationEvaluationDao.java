package edu.hcmute.careersim.simulation.dao;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.simulation.domain.ApplicationReviewStage;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.ClosedBookPolicy;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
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
            long studentId,
            long scenarioVersionId,
            String scenarioTitle,
            String companyName,
            String targetRole,
            String experienceMode,
            List<String> jdSkills,
            String jobDescription,
            String rubricJson,
            Long cvFileId,
            String cvFileName,
            String candidateName,
            String candidateEmail,
            Long completionId,
            String candidateProfileSummary,
            List<SubmittedTaskEvidence> originalWorkSample,
            List<QuizAnswerEvidence> quizAnswers,
            String workSampleText,
            IntegrityAlertSummary integrityAlert) {
        public EnrollmentContext(
                long enrollmentId,
                long enterpriseId,
                long studentId,
                long scenarioVersionId,
                String scenarioTitle,
                String companyName,
                String targetRole,
                String experienceMode,
                List<String> jdSkills,
                String jobDescription,
                String rubricJson,
                Long cvFileId,
                String cvFileName,
                String candidateName,
                String candidateEmail,
                Long completionId,
                String candidateProfileSummary,
                List<SubmittedTaskEvidence> originalWorkSample,
                List<QuizAnswerEvidence> quizAnswers,
                String workSampleText) {
            this(
                    enrollmentId,
                    enterpriseId,
                    studentId,
                    scenarioVersionId,
                    scenarioTitle,
                    companyName,
                    targetRole,
                    experienceMode,
                    jdSkills,
                    jobDescription,
                    rubricJson,
                    cvFileId,
                    cvFileName,
                    candidateName,
                    candidateEmail,
                    completionId,
                    candidateProfileSummary,
                    originalWorkSample,
                    quizAnswers,
                    workSampleText,
                    null);
        }
    }

    public EnrollmentContext loadOwnedContext(long enrollmentId, long enterpriseId) {
        return jdbc
                .query(
                        """
                        SELECT e.id, s.enterprise_id, e.student_id, v.id AS version_id,
                               COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS scenario_title,
                               ent.name AS company_name,
                               v.target_role, v.experience_mode,
                               COALESCE(v.skills_json::text, '[]') AS skills_json,
                               COALESCE(v.job_description, v.introduction, v.summary) AS jd,
                               COALESCE(r.criteria_json::text, '[]') AS rubric_json,
                               CASE WHEN cv.id IS NOT NULL THEN e.cv_file_id ELSE NULL END AS cv_file_id,
                               cv.original_name AS cv_file_name,
                               CASE
                                   WHEN EXISTS (
                                       SELECT 1 FROM public.consent_grant g
                                       WHERE g.user_id = e.student_id
                                         AND g.recipient_key = 'enterprise:' || s.enterprise_id::text
                                         AND g.purpose IN ('PROFILE_SHARE', 'RECRUITMENT_CONTACT')
                                         AND g.confirmed_at <= CURRENT_TIMESTAMP
                                         AND g.revoked_at IS NULL
                                         AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                                   ) THEN COALESCE(NULLIF(e.applicant_name, ''), u.display_name)
                                   ELSE 'Candidate'
                               END AS candidate_name,
                               CASE
                                   WHEN EXISTS (
                                       SELECT 1 FROM public.consent_grant g
                                       WHERE g.user_id = e.student_id
                                         AND g.recipient_key = 'enterprise:' || s.enterprise_id::text
                                         AND g.purpose = 'RECRUITMENT_CONTACT'
                                         AND g.confirmed_at <= CURRENT_TIMESTAMP
                                         AND g.revoked_at IS NULL
                                         AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                                   ) THEN COALESCE(
                                       NULLIF(e.applicant_email, ''),
                                       CASE WHEN cp.show_contact_email THEN NULLIF(cp.contact_email, '') END,
                                       u.email
                                   )
                                   ELSE NULL
                               END AS candidate_email,
                               c.id AS completion_id,
                               COALESCE(cp.headline, '') AS cp_headline,
                               COALESCE(cp.skills::text, '[]') AS cp_skills,
                               COALESCE(sp.school_name, '') AS sp_school,
                               COALESCE(sp.major, '') AS sp_major
                        FROM public.simulation_enrollment e
                        JOIN public.scenario_version v ON v.id = e.scenario_version_id
                        JOIN public.scenario s ON s.id = v.scenario_id
                        JOIN public.enterprise ent ON ent.id = s.enterprise_id
                        JOIN public.app_users u ON u.id = e.student_id
                        LEFT JOIN public.scenario_experience_rubric r ON r.scenario_version_id = v.id
                        LEFT JOIN public.file_asset cv ON cv.id = e.cv_file_id AND cv.state = 'READY'
                        LEFT JOIN public.candidate_profile cp ON cp.student_id = e.student_id
                        LEFT JOIN public.student_profiles sp ON sp.user_id = e.student_id
                        LEFT JOIN public.simulation_completion c ON c.enrollment_id = e.id
                        WHERE e.id = ? AND s.enterprise_id = ?
                          AND (
                              e.status = 'COMPLETED'
                              OR EXISTS (
                                  SELECT 1 FROM public.task_submission ts
                                  WHERE ts.enrollment_id = e.id AND ts.status = 'FINAL'
                              )
                          )
                          AND EXISTS (
                              SELECT 1 FROM public.consent_grant g
                              WHERE g.user_id = e.student_id
                                AND g.recipient_key = 'enterprise:' || s.enterprise_id::text
                                AND g.purpose IN ('COMPLETION_SHARE', 'SUBMISSION_SHARE')
                                AND g.confirmed_at <= CURRENT_TIMESTAMP
                                AND g.revoked_at IS NULL
                                AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                          )
                        """,
                        (rs, n) -> {
                            long eid = rs.getLong("id");
                            EvidenceBundle bundle = loadEvidenceBundle(eid);
                            String profileSummary =
                                    buildProfileSummary(
                                            rs.getString("cp_headline"),
                                            rs.getString("cp_skills"),
                                            rs.getString("sp_school"),
                                            rs.getString("sp_major"));
                            return new EnrollmentContext(
                                    eid,
                                    rs.getLong("enterprise_id"),
                                    rs.getLong("student_id"),
                                    rs.getLong("version_id"),
                                    rs.getString("scenario_title"),
                                    rs.getString("company_name"),
                                    rs.getString("target_role"),
                                    rs.getString("experience_mode"),
                                    readList(rs.getString("skills_json"), String.class),
                                    rs.getString("jd"),
                                    rs.getString("rubric_json"),
                                    rs.getObject("cv_file_id", Long.class),
                                    rs.getString("cv_file_name"),
                                    rs.getString("candidate_name"),
                                    rs.getString("candidate_email"),
                                    rs.getObject("completion_id", Long.class),
                                    profileSummary,
                                    bundle.workTasks(),
                                    bundle.quizTasks(),
                                    bundle.combinedText(),
                                    loadIntegrityAlertSummary(eid));
                        },
                        enrollmentId,
                        enterpriseId)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Application enrollment not found."));
    }

    public Long requireCvFileId(long enrollmentId, long enterpriseId) {
        return jdbc
                .query(
                        """
                        SELECT e.cv_file_id
                        FROM public.simulation_enrollment e
                        JOIN public.scenario_version v ON v.id = e.scenario_version_id
                        JOIN public.scenario s ON s.id = v.scenario_id
                        JOIN public.file_asset a ON a.id = e.cv_file_id AND a.state = 'READY'
                        WHERE e.id = ? AND s.enterprise_id = ?
                          AND (
                              e.status = 'COMPLETED'
                              OR EXISTS (
                                  SELECT 1 FROM public.task_submission ts
                                  WHERE ts.enrollment_id = e.id AND ts.status = 'FINAL'
                              )
                          )
                          AND EXISTS (
                              SELECT 1 FROM public.consent_grant g
                              WHERE g.user_id = e.student_id
                                AND g.recipient_key = 'enterprise:' || s.enterprise_id::text
                                AND g.purpose IN ('COMPLETION_SHARE', 'SUBMISSION_SHARE')
                                AND g.confirmed_at <= CURRENT_TIMESTAMP
                                AND g.revoked_at IS NULL
                                AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                          )
                        """,
                        (r, n) -> r.getLong(1),
                        enrollmentId,
                        enterpriseId)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Application CV unavailable."));
    }

    private record EvidenceBundle(
            List<SubmittedTaskEvidence> workTasks,
            List<QuizAnswerEvidence> quizTasks,
            String combinedText) {}

    private EvidenceBundle loadEvidenceBundle(long enrollmentId) {
        var rows =
                jdbc.query(
                        """
                        SELECT t.id, t.position, t.title, COALESCE(tlp.task_type, 'PRACTICAL') AS task_type,
                               t.instructions, d.name AS def_name, d.format AS def_format,
                               sd.content_text, sd.content_url, sd.file_asset_id, sd.content_json::text,
                               fa.original_name, fa.mime_type
                        FROM public.task_submission sub
                        JOIN public.simulation_task t ON t.id = sub.task_id
                        LEFT JOIN public.task_learning_policy tlp ON tlp.task_id = t.id
                        LEFT JOIN public.submitted_deliverable sd ON sd.submission_id = sub.id
                        LEFT JOIN public.task_deliverable_definition d ON d.id = sd.definition_id
                        LEFT JOIN public.file_asset fa ON fa.id = sd.file_asset_id
                        WHERE sub.enrollment_id = ? AND sub.status = 'FINAL'
                        ORDER BY t.position ASC, d.position ASC, sd.definition_id ASC
                        """,
                        (rs, n) ->
                                new RawEvidenceRow(
                                        rs.getLong("id"),
                                        rs.getInt("position"),
                                        rs.getString("title"),
                                        rs.getString("task_type"),
                                        rs.getString("instructions"),
                                        rs.getString("def_name"),
                                        rs.getString("def_format"),
                                        rs.getString("content_text"),
                                        rs.getString("content_url"),
                                        rs.getObject("file_asset_id", Long.class),
                                        rs.getString("content_json"),
                                        rs.getString("original_name"),
                                        rs.getString("mime_type")),
                        enrollmentId);

        var workByTask = new LinkedHashMap<Long, MutableWorkTask>();
        var quizList = new ArrayList<QuizAnswerEvidence>();
        var seenQuizTasks = new java.util.HashSet<Long>();
        var summaryParts = new ArrayList<String>();

        for (var row : rows) {
            if ("SCREENING_QUIZ".equals(row.taskType())) {
                if (seenQuizTasks.add(row.taskId())) {
                    QuizAnswerEvidence qa = parseQuizEvidence(row);
                    quizList.add(qa);
                    for (var q : qa.questions()) {
                        if (q.selectedAnswer() != null && !q.selectedAnswer().isBlank()) {
                            summaryParts.add(
                                    "[Quiz: "
                                            + row.taskTitle()
                                            + "] "
                                            + q.questionText()
                                            + " -> "
                                            + q.selectedAnswer());
                        }
                    }
                }
                continue;
            }
            var task =
                    workByTask.computeIfAbsent(
                            row.taskId(),
                            id ->
                                    new MutableWorkTask(
                                            Long.toString(row.taskId()),
                                            row.position(),
                                            row.taskTitle(),
                                            row.taskType(),
                                            new ArrayList<>()));
            if (row.defName() != null) {
                String normalizedContentText =
                        row.contentText() != null
                                ? row.contentText()
                                : ("JSON".equals(row.defFormat()) ? row.contentJson() : null);
                task.deliverables()
                        .add(
                                new DeliverableEvidence(
                                        row.defName(),
                                        row.defFormat(),
                                        normalizedContentText,
                                        row.contentUrl(),
                                        row.fileAssetId() == null
                                                ? null
                                                : Long.toString(row.fileAssetId()),
                                        row.fileName(),
                                        row.mimeType()));
                String textValue =
                        firstNonBlank(
                                row.contentText(),
                                row.contentUrl(),
                                row.fileName(),
                                row.contentJson());
                if (!textValue.isBlank()) {
                    summaryParts.add(row.taskTitle() + " (" + row.defName() + "): " + textValue);
                }
            }
        }

        List<SubmittedTaskEvidence> workTasks =
                workByTask.values().stream()
                        .map(
                                m ->
                                        new SubmittedTaskEvidence(
                                                m.taskId(),
                                                m.position(),
                                                m.taskTitle(),
                                                m.taskType(),
                                                List.copyOf(m.deliverables())))
                        .toList();

        return new EvidenceBundle(
                workTasks, List.copyOf(quizList), String.join("\n", summaryParts));
    }

    private QuizAnswerEvidence parseQuizEvidence(RawEvidenceRow row) {
        JsonNode answerNode =
                row.contentJson() == null || row.contentJson().isBlank()
                        ? null
                        : CoreValues.json(row.contentJson());
        List<QuizQuestionAnswer> questions = new ArrayList<>();
        try {
            JsonNode instr =
                    row.instructions() == null || row.instructions().isBlank()
                            ? null
                            : CoreValues.json(row.instructions());
            if (instr != null && instr.isArray()) {
                for (JsonNode q : instr) {
                    String qId = q.path("id").asText("");
                    String qText = q.path("question").asText(q.path("prompt").asText(qId));
                    List<String> options = new ArrayList<>();
                    if (q.path("options").isArray()) {
                        for (JsonNode opt : q.path("options")) {
                            if (opt.isTextual()) options.add(opt.asText());
                        }
                    }
                    String selected =
                            answerNode != null && !qId.isBlank() && answerNode.has(qId)
                                    ? answerNode.get(qId).asText("")
                                    : "";
                    String correctOption = null;
                    if (q.path("correctOption").isTextual()
                            && !q.path("correctOption").asText("").isBlank()) {
                        correctOption = q.path("correctOption").asText().strip();
                    } else if (q.path("answerKey").isTextual()
                            && !q.path("answerKey").asText("").isBlank()) {
                        correctOption = q.path("answerKey").asText().strip();
                    }
                    questions.add(
                            new QuizQuestionAnswer(
                                    qId, qText, List.copyOf(options), selected, correctOption));
                }
            }
        } catch (Exception ignored) {
            // Instructions was plain text/HTML; fall back cleanly to raw answer keys.
        }
        if (questions.isEmpty() && answerNode != null && answerNode.isObject()) {
            answerNode
                    .fields()
                    .forEachRemaining(
                            entry ->
                                    questions.add(
                                            new QuizQuestionAnswer(
                                                    entry.getKey(),
                                                    entry.getKey(),
                                                    List.of(),
                                                    entry.getValue().asText(""))));
        }
        return new QuizAnswerEvidence(row.taskTitle(), List.copyOf(questions));
    }

    private record RawEvidenceRow(
            long taskId,
            int position,
            String taskTitle,
            String taskType,
            String instructions,
            String defName,
            String defFormat,
            String contentText,
            String contentUrl,
            Long fileAssetId,
            String contentJson,
            String fileName,
            String mimeType) {}

    private record MutableWorkTask(
            String taskId,
            int position,
            String taskTitle,
            String taskType,
            List<DeliverableEvidence> deliverables) {}

    public Optional<ApplicationEvaluation> findByEnrollment(long enrollmentId) {
        return findByEnrollment(enrollmentId, null);
    }

    public record DecisionStatus(String hrDecision, boolean resubmittedAfterReview) {}

    private record EvaluationDetailsPayload(
            CvMatchDetails cvMatchDetails,
            Integer rubricWeightedScore,
            String workExecutiveSummary,
            QuizEvaluationSummary quizSummary) {}

    public Optional<DecisionStatus> findDecisionStatus(long enrollmentId, long enterpriseId) {
        return jdbc
                .query(
                        """
                        SELECT eval.hr_decision,
                               COALESCE(e.resubmitted_after_review, false) AS resubmitted_after_review
                        FROM public.simulation_enrollment e
                        JOIN public.scenario_version v ON v.id = e.scenario_version_id
                        JOIN public.scenario s ON s.id = v.scenario_id
                        LEFT JOIN public.application_ai_evaluation eval ON eval.enrollment_id = e.id
                        WHERE e.id = ? AND s.enterprise_id = ?
                        """,
                        (r, n) ->
                                new DecisionStatus(
                                        r.getString("hr_decision"),
                                        r.getBoolean("resubmitted_after_review")),
                        enrollmentId,
                        enterpriseId)
                .stream()
                .findFirst();
    }

    public Optional<ApplicationEvaluation> findByEnrollment(
            long enrollmentId, EnrollmentContext context) {
        return jdbc
                .query(
                        """
                        SELECT enrollment_id, cv_match_percent, cv_match_breakdown_json::text,
                               work_summary_json::text, rubric_evidence_json::text,
                               interview_probes_json::text, feedback_draft, hr_decision,
                               feedback_sent_at, provenance, updated_at,
                               fit_signal, fit_summary, work_takeaway, quiz_takeaway,
                               quiz_summary_json::text, email_delivery_status, email_delivery_error,
                               evaluation_details_json::text
                        FROM public.application_ai_evaluation
                        WHERE enrollment_id = ?
                        """,
                        (rs, n) -> {
                            Timestamp sentTs = rs.getTimestamp("feedback_sent_at");
                            Timestamp updatedTs = rs.getTimestamp("updated_at");
                            List<QuizAnswerEvidence> storedQuiz =
                                    readList(
                                            rs.getString("quiz_summary_json"),
                                            QuizAnswerEvidence.class);
                            List<QuizAnswerEvidence> effectiveQuiz =
                                    context != null && !context.quizAnswers().isEmpty()
                                            ? context.quizAnswers()
                                            : storedQuiz;
                            String rawDetails = rs.getString("evaluation_details_json");
                            EvaluationDetailsPayload details =
                                    rawDetails == null || rawDetails.isBlank()
                                            ? new EvaluationDetailsPayload(null, null, null, null)
                                            : CoreValues.convert(
                                                    CoreValues.json(rawDetails),
                                                    EvaluationDetailsPayload.class);
                            IntegrityAlertSummary liveIntegrity =
                                    loadIntegrityAlertSummary(enrollmentId);
                            if (liveIntegrity == null && context != null) {
                                liveIntegrity = context.integrityAlert();
                            }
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
                                    updatedTs == null ? Instant.now() : updatedTs.toInstant(),
                                    rs.getString("fit_signal"),
                                    rs.getString("fit_summary"),
                                    rs.getString("work_takeaway"),
                                    rs.getString("quiz_takeaway"),
                                    effectiveQuiz,
                                    context == null ? List.of() : context.originalWorkSample(),
                                    context != null && context.cvFileId() != null,
                                    context == null ? null : context.cvFileName(),
                                    rs.getString("email_delivery_status"),
                                    rs.getString("email_delivery_error"),
                                    details.cvMatchDetails(),
                                    details.rubricWeightedScore(),
                                    details.workExecutiveSummary(),
                                    details.quizSummary(),
                                    liveIntegrity);
                        },
                        enrollmentId)
                .stream()
                .findFirst();
    }

    public ApplicationEvaluation upsert(ApplicationEvaluation eval) {
        return upsert(eval, null);
    }

    public ApplicationEvaluation upsert(ApplicationEvaluation eval, EnrollmentContext context) {
        long enrollmentId = CoreValues.id(eval.enrollmentId());
        String detailsJson =
                CoreValues.write(
                        new EvaluationDetailsPayload(
                                eval.cvMatchDetails(),
                                eval.rubricWeightedScore(),
                                eval.workExecutiveSummary(),
                                eval.quizSummary()));
        jdbc.update(
                """
                INSERT INTO public.application_ai_evaluation(
                    enrollment_id, cv_match_percent, cv_match_breakdown_json,
                    work_summary_json, rubric_evidence_json, interview_probes_json,
                    feedback_draft, hr_decision, feedback_sent_at, provenance,
                    fit_signal, fit_summary, work_takeaway, quiz_takeaway,
                    quiz_summary_json, email_delivery_status, email_delivery_error,
                    evaluation_details_json, updated_at
                ) VALUES (
                    ?, ?, CAST(? AS jsonb), CAST(? AS jsonb), CAST(? AS jsonb), CAST(? AS jsonb),
                    ?, ?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?, ?, CAST(? AS jsonb), CURRENT_TIMESTAMP
                )
                ON CONFLICT (enrollment_id) DO UPDATE SET
                    cv_match_percent = EXCLUDED.cv_match_percent,
                    cv_match_breakdown_json = EXCLUDED.cv_match_breakdown_json,
                    work_summary_json = EXCLUDED.work_summary_json,
                    rubric_evidence_json = EXCLUDED.rubric_evidence_json,
                    interview_probes_json = EXCLUDED.interview_probes_json,
                    feedback_draft = COALESCE(EXCLUDED.feedback_draft, public.application_ai_evaluation.feedback_draft),
                    hr_decision = CASE
                        WHEN public.application_ai_evaluation.hr_decision IS NOT NULL
                             AND public.application_ai_evaluation.hr_decision <> 'PENDING'
                        THEN public.application_ai_evaluation.hr_decision
                        ELSE EXCLUDED.hr_decision
                    END,
                    feedback_sent_at = COALESCE(EXCLUDED.feedback_sent_at, public.application_ai_evaluation.feedback_sent_at),
                    provenance = EXCLUDED.provenance,
                    fit_signal = EXCLUDED.fit_signal,
                    fit_summary = EXCLUDED.fit_summary,
                    work_takeaway = EXCLUDED.work_takeaway,
                    quiz_takeaway = EXCLUDED.quiz_takeaway,
                    quiz_summary_json = EXCLUDED.quiz_summary_json,
                    email_delivery_status = COALESCE(EXCLUDED.email_delivery_status, public.application_ai_evaluation.email_delivery_status),
                    email_delivery_error = COALESCE(EXCLUDED.email_delivery_error, public.application_ai_evaluation.email_delivery_error),
                    evaluation_details_json = EXCLUDED.evaluation_details_json,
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
                eval.provenance() == null ? "FALLBACK" : eval.provenance(),
                eval.fitSignal(),
                eval.fitSummary(),
                eval.workTakeaway(),
                eval.quizTakeaway(),
                CoreValues.write(eval.quizAnswers() == null ? List.of() : eval.quizAnswers()),
                eval.emailDeliveryStatus(),
                eval.emailDeliveryError(),
                detailsJson);
        return findByEnrollment(enrollmentId, context).orElse(eval);
    }

    public ApplicationEvaluation updateFeedback(
            long enrollmentId, String feedbackDraft, String hrDecision, Instant feedbackSentAt) {
        return updateDecisionAndEmail(
                enrollmentId, feedbackDraft, hrDecision, feedbackSentAt, null, null, null);
    }

    public ApplicationEvaluation updateDecisionAndEmail(
            long enrollmentId,
            String feedbackDraft,
            String hrDecision,
            Instant feedbackSentAt,
            String emailStatus,
            String emailError,
            EnrollmentContext context) {
        jdbc.update(
                """
                UPDATE public.application_ai_evaluation
                SET feedback_draft = ?,
                    hr_decision = COALESCE(?, hr_decision),
                    feedback_sent_at = COALESCE(?, feedback_sent_at),
                    email_delivery_status = COALESCE(?, email_delivery_status),
                    email_delivery_error = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE enrollment_id = ?
                """,
                feedbackDraft,
                hrDecision,
                feedbackSentAt == null ? null : Timestamp.from(feedbackSentAt),
                emailStatus,
                emailError,
                enrollmentId);
        if ("SHORTLISTED".equals(hrDecision) || "NOT_SUITABLE".equals(hrDecision)) {
            jdbc.update(
                    "UPDATE public.simulation_enrollment SET resubmitted_after_review = false WHERE id = ? AND resubmitted_after_review = true",
                    enrollmentId);
        }
        return findByEnrollment(enrollmentId, context)
                .orElseThrow(() -> new NotFoundException("Evaluation record not found."));
    }

    public void recordStageIfAbsent(long enrollmentId, ApplicationReviewStage stage, long actor) {
        jdbc.update(
                """
                INSERT INTO public.application_review_event (enrollment_id, stage, representative_id)
                VALUES (?, ?, ?)
                ON CONFLICT (enrollment_id, stage) DO NOTHING
                """,
                enrollmentId,
                stage.name(),
                actor);
    }

    public StageUpdateResult stageSummary(long enrollmentId, String activeStage) {
        return jdbc.queryForObject(
                """
                SELECT max(occurred_at) FILTER (WHERE stage = 'REVIEWING') AS started,
                       max(occurred_at) FILTER (WHERE stage = 'REVIEWED') AS reviewed
                FROM public.application_review_event
                WHERE enrollment_id = ?
                """,
                (r, n) -> {
                    Timestamp s = r.getTimestamp("started");
                    Timestamp rv = r.getTimestamp("reviewed");
                    return new StageUpdateResult(
                            Long.toString(enrollmentId),
                            activeStage,
                            s == null ? null : s.toInstant(),
                            rv == null ? null : rv.toInstant());
                },
                enrollmentId);
    }

    public void syncInvitationForDecision(
            long enterpriseId,
            long studentId,
            Long completionId,
            String title,
            String body,
            boolean delivered) {
        if (completionId == null) {
            return;
        }
        String nextStep =
                "Reply to the notification or HR contact email with your interview availability.";
        jdbc.update(
                """
                INSERT INTO public.recruitment_invitation(
                    enterprise_id, student_id, completion_id, title, body, next_step,
                    delivery_status, delivered_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (enterprise_id, student_id, completion_id) DO UPDATE SET
                    delivery_status = CASE
                        WHEN EXCLUDED.delivery_status = 'DELIVERED' THEN 'DELIVERED'
                        ELSE public.recruitment_invitation.delivery_status
                    END,
                    delivered_at = COALESCE(EXCLUDED.delivered_at, public.recruitment_invitation.delivered_at)
                """,
                enterpriseId,
                studentId,
                completionId,
                title.length() > 140 ? title.substring(0, 140) : title,
                body.length() > 1000 ? body.substring(0, 1000) : body,
                nextStep,
                delivered ? "DELIVERED" : "PENDING",
                delivered ? Timestamp.from(Instant.now()) : null);
    }

    public IntegrityAlertSummary loadIntegrityAlertSummary(long enrollmentId) {
        return jdbc
                .query(
                        """
                        SELECT COALESCE(e.attempt_number, 1) AS attempt_number,
                               COALESCE(e.started_at, e.enrolled_at) AS effective_started_at,
                               e.completed_at,
                               COALESCE(v.research_allowed, true) AS research_allowed,
                               COALESCE(v.estimated_minutes, 45) AS estimated_minutes,
                               COALESCE(v.provenance::text, '{}') AS provenance_json,
                               COALESCE(SUM(CASE WHEN sie.kind = 'TAB_HIDDEN' THEN 1 ELSE 0 END), 0) AS tab_hidden_count,
                               COALESCE(SUM(CASE WHEN sie.kind = 'FULLSCREEN_EXIT' THEN 1 ELSE 0 END), 0) AS fullscreen_exit_count
                        FROM public.simulation_enrollment e
                        JOIN public.scenario_version v ON v.id = e.scenario_version_id
                        LEFT JOIN public.simulation_integrity_event sie ON sie.enrollment_id = e.id
                        WHERE e.id = ?
                        GROUP BY e.id, v.id, e.attempt_number, e.started_at, e.enrolled_at, e.completed_at,
                                 v.research_allowed, v.estimated_minutes, v.provenance::text
                        """,
                        (rs, n) -> {
                            boolean researchAllowed = rs.getBoolean("research_allowed");
                            boolean closedBook = !researchAllowed;
                            int estimatedMinutes = rs.getInt("estimated_minutes");
                            JsonNode provNode = CoreValues.json(rs.getString("provenance_json"));
                            ClosedBookPolicy policy =
                                    ClosedBookPolicy.fromProvenance(
                                            provNode, researchAllowed, estimatedMinutes);
                            int maxInterruptions =
                                    closedBook
                                                    && policy != null
                                                    && policy.maxInterruptions() != null
                                            ? policy.maxInterruptions()
                                            : 3;
                            int tabHidden = rs.getInt("tab_hidden_count");
                            int fullscreenExit = rs.getInt("fullscreen_exit_count");
                            int totalInterruptions = tabHidden + fullscreenExit;
                            int attemptNumber = Math.max(1, rs.getInt("attempt_number"));
                            Timestamp startTs = rs.getTimestamp("effective_started_at");
                            Timestamp endTs = rs.getTimestamp("completed_at");
                            Integer durationMinutes =
                                    startTs != null && endTs != null
                                            ? (int)
                                                    Math.max(
                                                            0L,
                                                            Duration.between(
                                                                            startTs.toInstant(),
                                                                            endTs.toInstant())
                                                                    .toMinutes())
                                            : null;
                            boolean flaggedHighRisk =
                                    closedBook && totalInterruptions > maxInterruptions;
                            return new IntegrityAlertSummary(
                                    closedBook,
                                    totalInterruptions,
                                    tabHidden,
                                    fullscreenExit,
                                    maxInterruptions,
                                    attemptNumber,
                                    durationMinutes,
                                    flaggedHighRisk);
                        },
                        enrollmentId)
                .stream()
                .findFirst()
                .orElse(null);
    }

    private static String buildProfileSummary(
            String headline, String skillsJson, String school, String major) {
        var sb = new StringBuilder();
        if (headline != null && !headline.isBlank()) sb.append(headline).append('\n');
        if (school != null && !school.isBlank()) sb.append("School: ").append(school).append('\n');
        if (major != null && !major.isBlank()) sb.append("Major: ").append(major).append('\n');
        if (skillsJson != null && !skillsJson.isBlank()) sb.append("Skills: ").append(skillsJson);
        return sb.toString().strip();
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return "";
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
