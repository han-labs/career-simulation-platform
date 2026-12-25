package edu.hcmute.careersim.simulation.dao;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.simulation.domain.SubstantiveSubmissionPolicy;
import edu.hcmute.careersim.simulation.domain.SubstantiveSubmissionPolicy.DeliverableEvidenceItem;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class EnrollmentDao {
    public boolean ownsFinal(long owner, long submission, long version, String skill) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT 1 FROM public.task_submission s JOIN public.simulation_enrollment e ON e.id=s.enrollment_id JOIN public.scenario_version v ON v.id=s.scenario_version_id JOIN public.scenario c ON c.id=v.scenario_id JOIN public.task_skill ts ON ts.task_id=s.task_id JOIN public.career_skill k ON k.id=ts.skill_id WHERE e.student_id=? AND s.id=? AND s.scenario_version_id=? AND k.code=? AND s.status='FINAL' AND c.availability_status<>'SUSPENDED')",
                        Boolean.class,
                        owner,
                        submission,
                        version,
                        skill));
    }

    private final JdbcTemplate jdbc;

    public boolean restrictedVersion(long version) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        """
                SELECT EXISTS (
                    SELECT 1 FROM public.scenario_version v
                    JOIN public.scenario s ON s.id=v.scenario_id
                    WHERE v.id=? AND v.status='PUBLISHED' AND NOT v.research_allowed
                      AND s.availability_status<>'SUSPENDED'
                )
                """,
                        Boolean.class,
                        version));
    }

    public void recordIntegrityEvent(
            long enrollment, long version, long task, IntegrityEventInput event) {
        int added =
                jdbc.update(
                        """
                INSERT INTO public.simulation_integrity_event
                    (enrollment_id, scenario_version_id, task_id, request_id, kind)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (enrollment_id, request_id) DO NOTHING
                """,
                        enrollment,
                        version,
                        task,
                        event.requestId(),
                        event.kind().name());
        if (added != 0)
            jdbc.update(
                    """
                DELETE FROM public.simulation_integrity_event
                WHERE id IN (
                    SELECT id FROM public.simulation_integrity_event
                    WHERE enrollment_id=? ORDER BY id DESC OFFSET 200
                )
                """,
                    enrollment);
    }

    public record Row(
            long id,
            long owner,
            long version,
            String status,
            long revision,
            Instant enrolled,
            Instant started,
            Instant completed,
            int attemptNumber,
            boolean resubmittedAfterReview,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String applicantNote) {
        public Row(
                long id,
                long owner,
                long version,
                String status,
                long revision,
                Instant enrolled,
                Instant started,
                Instant completed) {
            this(
                    id, owner, version, status, revision, enrolled, started, completed, 1, false,
                    null, null, null, null);
        }
    }

    public record SubmissionRow(
            long id,
            long enrollment,
            long task,
            long version,
            String status,
            long revision,
            UUID request,
            String hash,
            Instant submitted) {}

    public record CompanyMetadata(
            String enterpriseName, String enterpriseLogoUrl, String scenarioSlug) {}

    public CompanyMetadata companyMetadata(long versionId) {
        boolean hasCompanyProfile =
                jdbc.queryForObject("SELECT to_regclass('public.company_profile')", String.class)
                        != null;
        if (!hasCompanyProfile) {
            return jdbc
                    .query(
                            """
                            SELECT ent.name AS enterprise_name,
                                   to_jsonb(v)->>'company_logo_url' AS enterprise_logo_url,
                                   s.slug AS scenario_slug
                            FROM public.scenario_version v
                            JOIN public.scenario s ON s.id = v.scenario_id
                            JOIN public.enterprise ent ON ent.id = s.enterprise_id
                            WHERE v.id = ?
                            """,
                            (r, n) ->
                                    new CompanyMetadata(
                                            r.getString("enterprise_name"),
                                            r.getString("enterprise_logo_url"),
                                            r.getString("scenario_slug")),
                            versionId)
                    .stream()
                    .findFirst()
                    .orElse(null);
        }
        return jdbc
                .query(
                        """
                        SELECT ent.name AS enterprise_name,
                               CASE
                                   WHEN cp.logo_id IS NOT NULL
                                       THEN '/api/v2/public/company-profiles/' || ent.id::text || '/media/logo'
                                   ELSE to_jsonb(v)->>'company_logo_url'
                               END AS enterprise_logo_url,
                               s.slug AS scenario_slug
                        FROM public.scenario_version v
                        JOIN public.scenario s ON s.id = v.scenario_id
                        JOIN public.enterprise ent ON ent.id = s.enterprise_id
                        LEFT JOIN public.company_profile cp ON cp.enterprise_id = ent.id
                        WHERE v.id = ?
                        """,
                        (r, n) ->
                                new CompanyMetadata(
                                        r.getString("enterprise_name"),
                                        r.getString("enterprise_logo_url"),
                                        r.getString("scenario_slug")),
                        versionId)
                .stream()
                .findFirst()
                .orElse(null);
    }

    public Row owned(long actor, long id, boolean lock) {
        return jdbc
                .query(
                        """
                        SELECT e.id, e.student_id, e.scenario_version_id, e.status, e.row_version,
                               e.enrolled_at, e.started_at, e.completed_at,
                               COALESCE((to_jsonb(e)->>'attempt_number')::int, 1),
                               COALESCE((to_jsonb(e)->>'resubmitted_after_review')::boolean, false),
                               to_jsonb(e)->>'applicant_name',
                               to_jsonb(e)->>'applicant_email',
                               to_jsonb(e)->>'applicant_phone',
                               to_jsonb(e)->>'applicant_note'
                        FROM public.simulation_enrollment e WHERE e.id=? AND e.student_id=?
                        """
                                + (lock ? " FOR UPDATE" : ""),
                        (r, n) ->
                                new Row(
                                        r.getLong(1),
                                        r.getLong(2),
                                        r.getLong(3),
                                        r.getString(4),
                                        r.getLong(5),
                                        r.getTimestamp(6).toInstant(),
                                        r.getTimestamp(7) == null
                                                ? null
                                                : r.getTimestamp(7).toInstant(),
                                        r.getTimestamp(8) == null
                                                ? null
                                                : r.getTimestamp(8).toInstant(),
                                        r.getInt(9),
                                        r.getBoolean(10),
                                        r.getString(11),
                                        r.getString(12),
                                        r.getString(13),
                                        r.getString(14)),
                        id,
                        actor)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Enrollment not found."));
    }

    public Optional<Long> existing(long owner, long version) {
        return jdbc
                .query(
                        "SELECT id FROM public.simulation_enrollment WHERE student_id=? AND scenario_version_id=? ORDER BY id DESC LIMIT 1",
                        (r, n) -> r.getLong(1),
                        owner,
                        version)
                .stream()
                .findFirst();
    }

    public Optional<Long> existingActive(long owner, long version) {
        return jdbc
                .query(
                        "SELECT id FROM public.simulation_enrollment WHERE student_id=? AND scenario_version_id=? AND status <> 'COMPLETED' ORDER BY id DESC LIMIT 1",
                        (r, n) -> r.getLong(1),
                        owner,
                        version)
                .stream()
                .findFirst();
    }

    public int countIntegrityEvents(long enrollmentId) {
        Integer count =
                jdbc.queryForObject(
                        "SELECT count(*) FROM public.simulation_integrity_event WHERE enrollment_id=?",
                        Integer.class,
                        enrollmentId);
        return count == null ? 0 : count;
    }

    public int countScenarioAttempts(long studentId, long scenarioId) {
        Integer count =
                jdbc.queryForObject(
                        """
                        SELECT count(*)
                        FROM public.simulation_enrollment e
                        JOIN public.scenario_version v ON v.id = e.scenario_version_id
                        WHERE e.student_id = ? AND v.scenario_id = ?
                        """,
                        Integer.class,
                        studentId,
                        scenarioId);
        return count == null ? 0 : count;
    }

    public int maxAttemptNumber(long owner, long version) {
        Integer max =
                jdbc.queryForObject(
                        "SELECT COALESCE(MAX(attempt_number), 0) FROM public.simulation_enrollment WHERE student_id=? AND scenario_version_id=?",
                        Integer.class,
                        owner,
                        version);
        return max == null ? 0 : max;
    }

    public boolean hadPriorReviewOrEvaluation(long owner, long scenarioId) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        """
                        SELECT EXISTS (
                            SELECT 1 FROM public.simulation_enrollment prev
                            JOIN public.scenario_version pv ON pv.id = prev.scenario_version_id
                            WHERE prev.student_id = ?
                              AND pv.scenario_id = ?
                              AND (
                                  EXISTS (SELECT 1 FROM public.application_review_event r WHERE r.enrollment_id = prev.id)
                                  OR EXISTS (SELECT 1 FROM public.application_ai_evaluation ev WHERE ev.enrollment_id = prev.id)
                              )
                        )
                        """,
                        Boolean.class,
                        owner,
                        scenarioId));
    }

    public void fillMissingContact(
            long enrollmentId,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String applicantNote) {
        jdbc.update(
                """
                UPDATE public.simulation_enrollment
                SET applicant_name = COALESCE(NULLIF(applicant_name, ''), ?),
                    applicant_email = COALESCE(NULLIF(applicant_email, ''), ?),
                    applicant_phone = COALESCE(NULLIF(applicant_phone, ''), ?),
                    applicant_note = COALESCE(NULLIF(applicant_note, ''), ?),
                    row_version = row_version + 1
                WHERE id = ?
                """,
                applicantName,
                applicantEmail,
                applicantPhone,
                applicantNote,
                enrollmentId);
    }

    public long enroll(long owner, long version, Long cvFile) {
        return jdbc.queryForObject(
                """
                INSERT INTO public.simulation_enrollment(student_id, scenario_version_id, cv_file_id)
                VALUES (?, ?, ?)
                ON CONFLICT(student_id, scenario_version_id) WHERE status <> 'COMPLETED' DO UPDATE
                SET student_id = EXCLUDED.student_id
                RETURNING id
                """,
                Long.class,
                owner,
                version,
                cvFile);
    }

    public long enroll(
            long owner,
            long version,
            Long cvFile,
            int attemptNumber,
            boolean resubmittedAfterReview,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String applicantNote,
            boolean resubmit) {
        if (resubmit) {
            return jdbc.queryForObject(
                    """
                    INSERT INTO public.simulation_enrollment(
                        student_id, scenario_version_id, cv_file_id,
                        attempt_number, resubmitted_after_review,
                        applicant_name, applicant_email, applicant_phone, applicant_note
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    RETURNING id
                    """,
                    Long.class,
                    owner,
                    version,
                    cvFile,
                    attemptNumber,
                    resubmittedAfterReview,
                    applicantName,
                    applicantEmail,
                    applicantPhone,
                    applicantNote);
        }
        return jdbc.queryForObject(
                """
                INSERT INTO public.simulation_enrollment(
                    student_id, scenario_version_id, cv_file_id,
                    attempt_number, resubmitted_after_review,
                    applicant_name, applicant_email, applicant_phone, applicant_note
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(student_id, scenario_version_id) WHERE status <> 'COMPLETED' DO UPDATE
                SET applicant_name = COALESCE(NULLIF(simulation_enrollment.applicant_name, ''), EXCLUDED.applicant_name),
                    applicant_email = COALESCE(NULLIF(simulation_enrollment.applicant_email, ''), EXCLUDED.applicant_email),
                    applicant_phone = COALESCE(NULLIF(simulation_enrollment.applicant_phone, ''), EXCLUDED.applicant_phone),
                    applicant_note = COALESCE(NULLIF(simulation_enrollment.applicant_note, ''), EXCLUDED.applicant_note)
                RETURNING id
                """,
                Long.class,
                owner,
                version,
                cvFile,
                attemptNumber,
                resubmittedAfterReview,
                applicantName,
                applicantEmail,
                applicantPhone,
                applicantNote);
    }

    public Optional<Long> attachedCv(long id) {
        return jdbc
                .query(
                        "SELECT cv_file_id FROM public.simulation_enrollment WHERE id=? AND cv_file_id IS NOT NULL",
                        (r, n) -> r.getLong(1),
                        id)
                .stream()
                .findFirst();
    }

    public List<Long> listRecent(long owner, int limit) {
        return jdbc.query(
                """
                SELECT e.id FROM public.simulation_enrollment e
                JOIN public.scenario_version v ON v.id=e.scenario_version_id
                JOIN public.scenario c ON c.id=v.scenario_id
                WHERE e.student_id=? AND c.availability_status<>'SUSPENDED'
                ORDER BY COALESCE(e.completed_at, e.started_at, e.enrolled_at) DESC, e.id DESC
                LIMIT ?
                """,
                (r, n) -> r.getLong(1),
                owner,
                Math.max(1, Math.min(limit, 50)));
    }

    public List<Long> list(long owner, long after, int limit) {
        return list(owner, after, limit, null);
    }

    public List<Long> list(long owner, long after, int limit, Long scenarioVersionId) {
        if (scenarioVersionId != null) {
            return jdbc.query(
                    """
                    SELECT e.id FROM public.simulation_enrollment e
                    JOIN public.scenario_version v ON v.id=e.scenario_version_id
                    JOIN public.scenario c ON c.id=v.scenario_id
                    WHERE e.student_id=? AND e.scenario_version_id=? AND (? = 0 OR e.id>?)
                      AND c.availability_status<>'SUSPENDED'
                    ORDER BY e.attempt_number DESC, e.id DESC LIMIT ?
                    """,
                    (r, n) -> r.getLong(1),
                    owner,
                    scenarioVersionId,
                    after,
                    after,
                    limit);
        }
        if (after <= 0) {
            return jdbc.query(
                    """
                    SELECT e.id FROM public.simulation_enrollment e
                    JOIN public.scenario_version v ON v.id=e.scenario_version_id
                    JOIN public.scenario c ON c.id=v.scenario_id
                    WHERE e.student_id=? AND c.availability_status<>'SUSPENDED'
                    ORDER BY COALESCE(e.completed_at, e.started_at, e.enrolled_at) DESC, e.id DESC
                    LIMIT ?
                    """,
                    (r, n) -> r.getLong(1),
                    owner,
                    limit);
        }
        return jdbc.query(
                "SELECT e.id FROM public.simulation_enrollment e JOIN public.scenario_version v ON v.id=e.scenario_version_id JOIN public.scenario c ON c.id=v.scenario_id WHERE e.student_id=? AND e.id>? AND c.availability_status<>'SUSPENDED' ORDER BY e.id LIMIT ?",
                (r, n) -> r.getLong(1),
                owner,
                after,
                limit);
    }

    public List<StudentActivityEntry> activityEntries(long owner, int limit) {
        return jdbc.query(
                """
                SELECT e.id::text AS enrollment_id,
                       c.slug,
                       COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS title,
                       ent.name AS company,
                       e.status,
                       v.experience_mode,
                       e.attempt_number,
                       e.enrolled_at,
                       cmp.completed_at,
                       cmp.id::text AS completion_id,
                       fa.original_name AS cv_file_name
                FROM public.simulation_enrollment e
                JOIN public.scenario_version v ON v.id = e.scenario_version_id
                JOIN public.scenario c ON c.id = v.scenario_id
                JOIN public.enterprise ent ON ent.id = c.enterprise_id
                LEFT JOIN public.simulation_completion cmp ON cmp.enrollment_id = e.id
                LEFT JOIN public.file_asset fa ON fa.id = e.cv_file_id AND fa.state = 'READY'
                WHERE e.student_id = ?
                  AND c.availability_status <> 'SUSPENDED'
                ORDER BY (e.status = 'COMPLETED') DESC,
                         COALESCE(cmp.completed_at, e.enrolled_at) DESC,
                         e.id DESC
                LIMIT ?
                """,
                (r, n) -> {
                    Timestamp enrolledTs = r.getTimestamp("enrolled_at");
                    Timestamp completedTs = r.getTimestamp("completed_at");
                    return new StudentActivityEntry(
                            r.getString("enrollment_id"),
                            r.getString("slug"),
                            r.getString("title"),
                            r.getString("company"),
                            r.getString("status"),
                            r.getString("experience_mode"),
                            r.getInt("attempt_number"),
                            enrolledTs == null ? null : enrolledTs.toInstant(),
                            completedTs == null ? null : completedTs.toInstant(),
                            r.getString("completion_id"),
                            r.getString("cv_file_name"));
                },
                owner,
                Math.max(1, Math.min(limit, 100)));
    }

    public Optional<SubmissionSummary> submissionSummary(long owner, long enrollmentId) {
        record HeaderRow(
                String enrollmentId,
                String jobTitle,
                String jobSlug,
                String companyName,
                String status,
                int attemptNumber,
                Instant submittedAt,
                String cvFileName,
                String availabilityStatus) {}

        Optional<HeaderRow> headerOpt =
                jdbc
                        .query(
                                """
                                SELECT e.id::text AS enrollment_id,
                                       COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS job_title,
                                       s.slug AS job_slug,
                                       ent.name AS company_name,
                                       e.status,
                                       e.attempt_number,
                                       COALESCE(c.completed_at, max_sub.submitted_at, e.enrolled_at) AS submitted_at,
                                       fa.original_name AS cv_file_name,
                                       s.availability_status
                                FROM public.simulation_enrollment e
                                JOIN public.scenario_version v ON v.id = e.scenario_version_id
                                JOIN public.scenario s ON s.id = v.scenario_id
                                JOIN public.enterprise ent ON ent.id = s.enterprise_id
                                LEFT JOIN public.simulation_completion c ON c.enrollment_id = e.id
                                LEFT JOIN public.file_asset fa ON fa.id = e.cv_file_id AND fa.state = 'READY'
                                LEFT JOIN LATERAL (
                                    SELECT max(sub.submitted_at) AS submitted_at
                                    FROM public.task_submission sub
                                    WHERE sub.enrollment_id = e.id AND sub.status = 'FINAL'
                                ) max_sub ON true
                                WHERE e.id = ? AND e.student_id = ?
                                """,
                                (rs, n) -> {
                                    Timestamp ts = rs.getTimestamp("submitted_at");
                                    return new HeaderRow(
                                            rs.getString("enrollment_id"),
                                            rs.getString("job_title"),
                                            rs.getString("job_slug"),
                                            rs.getString("company_name"),
                                            rs.getString("status"),
                                            rs.getInt("attempt_number"),
                                            ts == null ? null : ts.toInstant(),
                                            rs.getString("cv_file_name"),
                                            rs.getString("availability_status"));
                                },
                                enrollmentId,
                                owner)
                        .stream()
                        .findFirst();

        if (headerOpt.isEmpty()) {
            return Optional.empty();
        }
        HeaderRow header = headerOpt.get();
        if ("SUSPENDED".equals(header.availabilityStatus())) {
            return Optional.empty();
        }

        record RawTaskRow(
                long taskId,
                int position,
                String taskTitle,
                String taskType,
                String instructions,
                String defName,
                String defFormat,
                String contentText,
                String contentUrl,
                String contentJson,
                String fileName) {}

        List<RawTaskRow> rows =
                jdbc.query(
                        """
                        SELECT t.id AS task_id,
                               t.position,
                               t.title AS task_title,
                               COALESCE(tlp.task_type, 'PRACTICAL') AS task_type,
                               t.instructions,
                               d.name AS def_name,
                               d.format AS def_format,
                               sd.content_text,
                               sd.content_url,
                               sd.content_json::text AS content_json,
                               fa.original_name AS file_name
                        FROM public.task_submission sub
                        JOIN public.simulation_task t ON t.id = sub.task_id
                        LEFT JOIN public.task_learning_policy tlp ON tlp.task_id = t.id
                        LEFT JOIN public.submitted_deliverable sd ON sd.submission_id = sub.id
                        LEFT JOIN public.task_deliverable_definition d ON d.id = sd.definition_id
                        LEFT JOIN public.file_asset fa ON fa.id = sd.file_asset_id AND fa.state = 'READY'
                        WHERE sub.enrollment_id = ?
                        ORDER BY t.position ASC, d.position ASC, sd.definition_id ASC
                        """,
                        (rs, n) ->
                                new RawTaskRow(
                                        rs.getLong("task_id"),
                                        rs.getInt("position"),
                                        rs.getString("task_title"),
                                        rs.getString("task_type"),
                                        rs.getString("instructions"),
                                        rs.getString("def_name"),
                                        rs.getString("def_format"),
                                        rs.getString("content_text"),
                                        rs.getString("content_url"),
                                        rs.getString("content_json"),
                                        rs.getString("file_name")),
                        enrollmentId);

        record MutableTask(
                int position,
                String taskTitle,
                String taskType,
                List<SubmissionSummaryDeliverable> deliverables,
                List<SubmissionSummaryQuizAnswer> quizAnswers) {}

        Map<Long, MutableTask> byTask = new LinkedHashMap<>();
        Set<Long> parsedQuizTasks = new HashSet<>();
        for (RawTaskRow row : rows) {
            MutableTask task =
                    byTask.computeIfAbsent(
                            row.taskId(),
                            id ->
                                    new MutableTask(
                                            row.position(),
                                            row.taskTitle(),
                                            row.taskType(),
                                            new ArrayList<>(),
                                            new ArrayList<>()));
            if ("SCREENING_QUIZ".equals(row.taskType())) {
                if (parsedQuizTasks.add(row.taskId())) {
                    task.quizAnswers()
                            .addAll(extractQuizAnswers(row.instructions(), row.contentJson()));
                }
            } else if (row.defName() != null) {
                String text =
                        row.contentText() != null
                                ? row.contentText()
                                : ("JSON".equals(row.defFormat()) ? row.contentJson() : null);
                task.deliverables()
                        .add(
                                new SubmissionSummaryDeliverable(
                                        row.defName(),
                                        row.defFormat(),
                                        text,
                                        row.contentUrl(),
                                        row.fileName()));
            }
        }

        List<SubmissionSummaryTask> summaryTasks =
                byTask.values().stream()
                        .map(
                                m ->
                                        new SubmissionSummaryTask(
                                                m.position(),
                                                m.taskTitle(),
                                                m.taskType(),
                                                List.copyOf(m.deliverables()),
                                                List.copyOf(m.quizAnswers())))
                        .toList();

        return Optional.of(
                new SubmissionSummary(
                        header.enrollmentId(),
                        header.jobTitle(),
                        header.jobSlug(),
                        header.companyName(),
                        header.status(),
                        header.attemptNumber(),
                        header.submittedAt(),
                        header.cvFileName(),
                        summaryTasks));
    }

    private static List<SubmissionSummaryQuizAnswer> extractQuizAnswers(
            String instructions, String contentJson) {
        JsonNode answerNode =
                contentJson == null || contentJson.isBlank() ? null : CoreValues.json(contentJson);
        List<SubmissionSummaryQuizAnswer> result = new ArrayList<>();
        try {
            JsonNode instr =
                    instructions == null || instructions.isBlank()
                            ? null
                            : CoreValues.json(instructions);
            if (instr != null && instr.isArray()) {
                for (JsonNode q : instr) {
                    String qId = q.path("id").asText("");
                    String qText = q.path("question").asText(q.path("prompt").asText(qId));
                    String answer =
                            answerNode != null && !qId.isBlank() && answerNode.has(qId)
                                    ? answerNode.get(qId).asText("")
                                    : "";
                    result.add(new SubmissionSummaryQuizAnswer(qText, answer));
                }
            }
        } catch (Exception ignored) {
            // Instructions was plain text; fall back cleanly below.
        }
        if (result.isEmpty() && answerNode != null && answerNode.isObject()) {
            answerNode
                    .fields()
                    .forEachRemaining(
                            e ->
                                    result.add(
                                            new SubmissionSummaryQuizAnswer(
                                                    e.getKey(), e.getValue().asText(""))));
        }
        return result;
    }

    public OwnActivity activity(long owner) {
        return jdbc.queryForObject(
                "SELECT count(*),count(DISTINCT v.scenario_id),count(*) FILTER(WHERE e.status='ENROLLED'),count(*) FILTER(WHERE e.status='IN_PROGRESS'),count(*) FILTER(WHERE e.status='COMPLETED') FROM public.simulation_enrollment e JOIN public.scenario_version v ON v.id=e.scenario_version_id JOIN public.scenario c ON c.id=v.scenario_id WHERE e.student_id=? AND c.availability_status<>'SUSPENDED'",
                (r, n) ->
                        new OwnActivity(
                                r.getLong(1),
                                r.getLong(2),
                                r.getLong(3),
                                r.getLong(4),
                                r.getLong(5)),
                owner);
    }

    public Optional<SubmissionRow> submission(long enrollment, long task, boolean lock) {
        return jdbc
                .query(
                        "SELECT id,enrollment_id,task_id,scenario_version_id,status,row_version,final_request_id,final_payload_hash,submitted_at FROM public.task_submission WHERE enrollment_id=? AND task_id=?"
                                + (lock ? " FOR UPDATE" : ""),
                        (r, n) ->
                                new SubmissionRow(
                                        r.getLong(1),
                                        r.getLong(2),
                                        r.getLong(3),
                                        r.getLong(4),
                                        r.getString(5),
                                        r.getLong(6),
                                        r.getObject(7, UUID.class),
                                        r.getString(8),
                                        r.getTimestamp(9) == null
                                                ? null
                                                : r.getTimestamp(9).toInstant()),
                        enrollment,
                        task)
                .stream()
                .findFirst();
    }

    public SubmissionRow draft(Row enrollment, long task) {
        jdbc.update(
                "INSERT INTO public.task_submission(enrollment_id,task_id,scenario_version_id) VALUES (?,?,?) ON CONFLICT(enrollment_id,task_id) DO NOTHING",
                enrollment.id(),
                task,
                enrollment.version());
        return submission(enrollment.id(), task, true).orElseThrow();
    }

    public List<Item> items(long submission) {
        return jdbc.query(
                "SELECT definition_id::text,content_text,content_url,file_asset_id::text,content_json::text FROM public.submitted_deliverable WHERE submission_id=? ORDER BY definition_id",
                (r, n) ->
                        new Item(
                                r.getString(1),
                                r.getString(2),
                                r.getString(3),
                                r.getString(4),
                                r.getString(5) == null ? null : CoreValues.json(r.getString(5))),
                submission);
    }

    public void save(SubmissionRow s, List<Item> items) {
        jdbc.update("DELETE FROM public.submitted_deliverable WHERE submission_id=?", s.id());
        for (var i : items)
            jdbc.update(
                    "INSERT INTO public.submitted_deliverable(submission_id,definition_id,task_id,content_text,content_url,file_asset_id,content_json) VALUES (?,?,?,?,?,?,CAST(? AS jsonb))",
                    s.id(),
                    CoreValues.id(i.definitionId()),
                    s.task(),
                    i.contentText(),
                    i.contentUrl(),
                    i.fileAssetId() == null ? null : CoreValues.id(i.fileAssetId()),
                    i.contentJson() == null ? null : CoreValues.write(i.contentJson()));
        jdbc.update(
                "UPDATE public.task_submission SET row_version=row_version+1 WHERE id=?", s.id());
    }

    public void started(long enrollment) {
        jdbc.update(
                "UPDATE public.simulation_enrollment SET status=CASE WHEN status='ENROLLED' THEN 'IN_PROGRESS' ELSE status END,started_at=COALESCE(started_at,CURRENT_TIMESTAMP),row_version=row_version+1 WHERE id=?",
                enrollment);
    }

    public void finalizeTask(long submission, UUID request, String hash) {
        jdbc.update(
                "UPDATE public.task_submission SET status='FINAL',final_request_id=?,final_payload_hash=?,submitted_at=CURRENT_TIMESTAMP,row_version=row_version+1 WHERE id=?",
                request,
                hash,
                submission);
    }

    public Optional<Long> usedRequest(long enrollment, UUID request) {
        return jdbc
                .query(
                        "SELECT task_id FROM public.task_submission WHERE enrollment_id=? AND final_request_id=?",
                        (r, n) -> r.getLong(1),
                        enrollment,
                        request)
                .stream()
                .findFirst();
    }

    public int required(long version) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM public.simulation_task WHERE scenario_version_id=? AND required",
                Integer.class,
                version);
    }

    public int finalRequired(long enrollment, long version) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM public.task_submission s JOIN public.simulation_task t ON t.id=s.task_id WHERE s.enrollment_id=? AND t.scenario_version_id=? AND t.required AND s.status='FINAL'",
                Integer.class,
                enrollment,
                version);
    }

    public Set<String> finalTasks(long enrollment) {
        return new HashSet<>(
                jdbc.query(
                        "SELECT task_id::text FROM public.task_submission WHERE enrollment_id=? AND status='FINAL'",
                        (r, n) -> r.getString(1),
                        enrollment));
    }

    public Optional<String> completionId(long enrollment) {
        return jdbc
                .query(
                        "SELECT id::text FROM public.simulation_completion WHERE enrollment_id=?",
                        (r, n) -> r.getString(1),
                        enrollment)
                .stream()
                .findFirst();
    }

    public List<String> practicedSkills(long enrollment) {
        List<SkillCandidateRow> candidates =
                loadSkillCandidates("e.id = ?", Integer.MAX_VALUE, enrollment);
        if (candidates.isEmpty()) {
            return List.of();
        }
        Map<Long, List<DeliverableEvidenceItem>> deliverables =
                loadDeliverablesBySubmission(
                        candidates.stream()
                                .map(SkillCandidateRow::submissionId)
                                .distinct()
                                .toList());
        return filterEligiblePracticedSkillNames(candidates, deliverables);
    }

    public List<Participation> participation(long owner, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        int fetchLimit = Math.min(Math.max(safeLimit * 6, 300), 600);
        List<SkillCandidateRow> candidates =
                loadSkillCandidates("e.student_id = ?", fetchLimit, owner);
        if (candidates.isEmpty()) {
            return List.of();
        }
        Map<Long, List<DeliverableEvidenceItem>> deliverables =
                loadDeliverablesBySubmission(
                        candidates.stream()
                                .map(SkillCandidateRow::submissionId)
                                .distinct()
                                .toList());
        return filterEligibleParticipation(candidates, deliverables, safeLimit);
    }

    record SkillCandidateRow(
            long submissionId,
            long taskId,
            long versionId,
            long scenarioId,
            long enrollmentId,
            String skillCode,
            String skillNameSnapshot,
            Instant submittedAt,
            String taskTitle,
            String taskInstructions,
            String taskType,
            boolean researchAllowed,
            int estimatedMinutes,
            String provenanceJson,
            String hrDecision,
            Integer rubricWeightedScore,
            int interruptionCount) {}

    static List<String> filterEligiblePracticedSkillNames(
            List<SkillCandidateRow> candidates,
            Map<Long, List<DeliverableEvidenceItem>> deliverablesBySubmission) {
        if (candidates == null || candidates.isEmpty()) {
            return List.of();
        }
        Set<String> names = new TreeSet<>();
        for (SkillCandidateRow row : candidates) {
            if (!passesAllSubmissionGates(row, deliverablesBySubmission)) {
                continue;
            }
            if (row.skillNameSnapshot() != null && !row.skillNameSnapshot().isBlank()) {
                names.add(row.skillNameSnapshot());
            }
        }
        return List.copyOf(names);
    }

    static List<Participation> filterEligibleParticipation(
            List<SkillCandidateRow> candidates,
            Map<Long, List<DeliverableEvidenceItem>> deliverablesBySubmission,
            int limit) {
        if (candidates == null || candidates.isEmpty() || limit <= 0) {
            return List.of();
        }
        List<Participation> results = new ArrayList<>();
        Set<String> seenScenarioSkill = new HashSet<>();
        for (SkillCandidateRow row : candidates) {
            if (!passesAllSubmissionGates(row, deliverablesBySubmission)) {
                continue;
            }
            String dedupKey = row.scenarioId() + "::" + row.skillCode();
            if (!seenScenarioSkill.add(dedupKey)) {
                continue;
            }
            results.add(
                    new Participation(
                            Long.toString(row.submissionId()),
                            Long.toString(row.taskId()),
                            Long.toString(row.versionId()),
                            row.skillCode(),
                            row.skillNameSnapshot(),
                            row.submittedAt()));
            if (results.size() >= limit) {
                break;
            }
        }
        return List.copyOf(results);
    }

    private static boolean passesAllSubmissionGates(
            SkillCandidateRow row,
            Map<Long, List<DeliverableEvidenceItem>> deliverablesBySubmission) {
        boolean closedBook = !row.researchAllowed();
        int maxInterruptions =
                resolveMaxInterruptions(row.provenanceJson(), closedBook, row.estimatedMinutes());
        if (!SubstantiveSubmissionPolicy.passesEvaluationAndIntegrityGate(
                closedBook,
                row.interruptionCount(),
                maxInterruptions,
                row.hrDecision(),
                row.rubricWeightedScore())) {
            return false;
        }
        List<DeliverableEvidenceItem> deliverables =
                deliverablesBySubmission == null
                        ? List.of()
                        : deliverablesBySubmission.getOrDefault(row.submissionId(), List.of());
        return SubstantiveSubmissionPolicy.isTaskSubmissionSubstantive(
                row.taskType(), row.taskTitle(), row.taskInstructions(), deliverables);
    }

    private static int resolveMaxInterruptions(
            String provenanceJson, boolean closedBook, int estimatedMinutes) {
        if (!closedBook) {
            return 3;
        }
        try {
            JsonNode prov =
                    provenanceJson == null || provenanceJson.isBlank()
                            ? null
                            : CoreValues.json(provenanceJson);
            ClosedBookPolicy policy =
                    ClosedBookPolicy.fromProvenance(prov, false, estimatedMinutes);
            return policy != null && policy.maxInterruptions() != null
                    ? policy.maxInterruptions()
                    : 3;
        } catch (RuntimeException invalid) {
            return 3;
        }
    }

    private List<SkillCandidateRow> loadSkillCandidates(
            String ownerFilterSql, int fetchLimit, long filterId) {
        boolean hasTaskPolicy = tableExists("public.task_learning_policy");
        boolean hasEval = tableExists("public.application_ai_evaluation");
        boolean hasIntegrity = tableExists("public.simulation_integrity_event");

        String taskTypeExpr =
                hasTaskPolicy ? "COALESCE(tlp.task_type, 'PRACTICAL')" : "'PRACTICAL'";
        String hrDecisionExpr = hasEval ? "eval.hr_decision" : "NULL::text";
        String rubricScoreExpr =
                hasEval
                        ? "CASE WHEN (to_jsonb(eval)->'evaluation_details_json'->>'rubricWeightedScore') ~ '^-?\\d+$' THEN (to_jsonb(eval)->'evaluation_details_json'->>'rubricWeightedScore')::int ELSE NULL END"
                        : "NULL::int";
        String interruptionExpr =
                hasIntegrity
                        ? "COALESCE((SELECT count(*) FROM public.simulation_integrity_event sie WHERE sie.enrollment_id = e.id), 0)::int"
                        : "0";
        String taskPolicyJoin =
                hasTaskPolicy
                        ? " LEFT JOIN public.task_learning_policy tlp ON tlp.task_id = t.id "
                        : "";
        String evalJoin =
                hasEval
                        ? " LEFT JOIN public.application_ai_evaluation eval ON eval.enrollment_id = e.id "
                        : "";

        String sql =
                """
                SELECT s.id AS submission_id,
                       s.task_id,
                       s.scenario_version_id,
                       v.scenario_id,
                       e.id AS enrollment_id,
                       k.code AS skill_code,
                       ts.skill_name_snapshot,
                       s.submitted_at,
                       t.title AS task_title,
                       t.instructions AS task_instructions,
                """
                        + taskTypeExpr
                        + """
                       AS task_type,
                       COALESCE((to_jsonb(v)->>'research_allowed')::boolean, true) AS research_allowed,
                       COALESCE(v.estimated_minutes, 45) AS estimated_minutes,
                       COALESCE((to_jsonb(v)->'provenance')::text, '{}') AS provenance_json,
                """
                        + hrDecisionExpr
                        + " AS hr_decision,\n"
                        + rubricScoreExpr
                        + " AS rubric_weighted_score,\n"
                        + interruptionExpr
                        + " AS interruption_count\n"
                        + """
                FROM public.task_submission s
                JOIN public.simulation_enrollment e ON e.id = s.enrollment_id
                JOIN public.scenario_version v ON v.id = s.scenario_version_id
                JOIN public.scenario c ON c.id = v.scenario_id
                JOIN public.simulation_task t ON t.id = s.task_id
                JOIN public.task_skill ts ON ts.task_id = s.task_id
                JOIN public.career_skill k ON k.id = ts.skill_id
                """
                        + taskPolicyJoin
                        + evalJoin
                        + "WHERE "
                        + ownerFilterSql
                        + " AND s.status = 'FINAL' AND c.availability_status <> 'SUSPENDED'\n"
                        + "ORDER BY s.submitted_at DESC, s.id DESC, ts.skill_id ASC\n"
                        + (fetchLimit < Integer.MAX_VALUE ? "LIMIT ?" : "");

        Object[] params =
                fetchLimit < Integer.MAX_VALUE
                        ? new Object[] {filterId, fetchLimit}
                        : new Object[] {filterId};

        return jdbc.query(
                sql,
                (r, n) -> {
                    Timestamp tsAt = r.getTimestamp("submitted_at");
                    return new SkillCandidateRow(
                            r.getLong("submission_id"),
                            r.getLong("task_id"),
                            r.getLong("scenario_version_id"),
                            r.getLong("scenario_id"),
                            r.getLong("enrollment_id"),
                            r.getString("skill_code"),
                            r.getString("skill_name_snapshot"),
                            tsAt == null ? Instant.EPOCH : tsAt.toInstant(),
                            r.getString("task_title"),
                            r.getString("task_instructions"),
                            r.getString("task_type"),
                            r.getBoolean("research_allowed"),
                            r.getInt("estimated_minutes"),
                            r.getString("provenance_json"),
                            r.getString("hr_decision"),
                            r.getObject("rubric_weighted_score", Integer.class),
                            r.getInt("interruption_count"));
                },
                params);
    }

    private Map<Long, List<DeliverableEvidenceItem>> loadDeliverablesBySubmission(
            List<Long> submissionIds) {
        if (submissionIds == null || submissionIds.isEmpty()) {
            return Map.of();
        }
        String pgIds =
                submissionIds.stream()
                        .map(String::valueOf)
                        .collect(Collectors.joining(",", "{", "}"));
        Map<Long, List<DeliverableEvidenceItem>> grouped = new HashMap<>();
        jdbc.query(
                """
                SELECT sd.submission_id,
                       COALESCE(d.format, 'TEXT') AS format,
                       sd.content_text,
                       sd.content_url,
                       sd.file_asset_id::text AS file_asset_id,
                       sd.content_json::text AS content_json
                FROM public.submitted_deliverable sd
                LEFT JOIN public.task_deliverable_definition d ON d.id = sd.definition_id
                WHERE sd.submission_id = ANY(?::bigint[])
                ORDER BY sd.submission_id ASC, sd.definition_id ASC
                """,
                r -> {
                    long subId = r.getLong("submission_id");
                    grouped.computeIfAbsent(subId, k -> new ArrayList<>())
                            .add(
                                    new DeliverableEvidenceItem(
                                            r.getString("format"),
                                            r.getString("content_text"),
                                            r.getString("content_url"),
                                            r.getString("file_asset_id"),
                                            r.getString("content_json")));
                },
                pgIds);
        return grouped;
    }

    private boolean tableExists(String regclassName) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT to_regclass(?) IS NOT NULL", Boolean.class, regclassName));
    }
}
