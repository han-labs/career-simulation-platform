package edu.hcmute.careersim.simulation.dao;

import edu.hcmute.careersim.simulation.domain.AnalyticsFilter;
import edu.hcmute.careersim.simulation.domain.ParticipantOrder;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.Status;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class ScenarioAnalyticsDao {
    private final NamedParameterJdbcTemplate jdbc;

    private static final String FILTERED =
            """
            WITH selected AS (
                SELECT e.id, e.student_id, e.scenario_version_id, e.status, e.started_at,
                       COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS title,
                       v.version_number, e.enrolled_at, e.cv_file_id,
                       e.attempt_number, e.resubmitted_after_review,
                       e.applicant_name, e.applicant_email, e.applicant_phone, e.applicant_note,
                       s.availability_status, v.research_allowed
                FROM public.simulation_enrollment e
                JOIN public.scenario_version v ON v.id = e.scenario_version_id
                JOIN public.scenario s ON s.id = v.scenario_id
                WHERE s.enterprise_id = :enterprise AND v.status = 'PUBLISHED'
                  AND (CAST(:scenario AS bigint) IS NULL OR s.id = :scenario)
                  AND (CAST(:from AS timestamptz) IS NULL OR e.enrolled_at >= :from)
                  AND (CAST(:until AS timestamptz) IS NULL OR e.enrolled_at < :until)
                  AND (CAST(:status AS text) IS NULL OR e.status = :status)
            )
            """;

    private static final String VISIBLE_PARTICIPANTS =
            """
                , authorized AS (
                    SELECT e.*, u.display_name,
                           grants.share_profile, grants.share_completion, grants.share_submission,
                           grants.allow_contact
                    FROM selected e
                    JOIN public.app_users u ON u.id = e.student_id AND u.status = 'ACTIVE' AND u.role = 'STUDENT'
                    JOIN LATERAL (
                        SELECT bool_or(g.purpose = 'PROFILE_SHARE') AS share_profile,
                               bool_or(g.purpose = 'COMPLETION_SHARE') AS share_completion,
                               bool_or(g.purpose = 'SUBMISSION_SHARE') AS share_submission,
                               bool_or(g.purpose = 'RECRUITMENT_CONTACT') AS allow_contact
                        FROM public.consent_grant g
                        WHERE g.user_id = u.id AND g.recipient_key = :recipient
                          AND g.confirmed_at <= CURRENT_TIMESTAMP AND g.revoked_at IS NULL
                          AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                    ) grants ON grants.share_completion OR grants.share_submission
                ), visible AS (
                    SELECT e.id,
                           CASE WHEN e.share_profile THEN COALESCE(NULLIF(e.applicant_name, ''), e.display_name) END AS display_name,
                           e.version_number, e.status, e.enrolled_at, c.completed_at, e.research_allowed,
                           finals.finalized_tasks, finals.required_tasks,
                           CASE WHEN a.id IS NOT NULL THEN finals.latest_id::text END AS cv_submission,
                           c.id::text AS completion_ref, c.id IS NOT NULL AND COALESCE(e.allow_contact, false) AS can_invite,
                           i.id::text AS invite_id, i.delivery_status, i.response_status,
                           CASE WHEN e.share_profile OR COALESCE(e.allow_contact, false) THEN e.applicant_name END AS applicant_name,
                           CASE WHEN e.share_profile OR COALESCE(e.allow_contact, false) THEN e.applicant_email END AS applicant_email,
                           CASE WHEN e.share_profile OR COALESCE(e.allow_contact, false) THEN e.applicant_phone END AS applicant_phone,
                           CASE WHEN e.share_profile OR COALESCE(e.allow_contact, false) THEN e.applicant_note END AS applicant_note,
                           e.attempt_number,
                           e.resubmitted_after_review,
                           CASE
                               WHEN eval.hr_decision = 'SHORTLISTED' OR rev.latest_stage = 'INVITED' THEN 'INVITED'
                               WHEN eval.hr_decision = 'NOT_SUITABLE' OR rev.latest_stage = 'NOT_SUITABLE' THEN 'NOT_SUITABLE'
                               ELSE rev.latest_stage
                           END AS review_stage,
                           eval.cv_match_percent,
                           eval.fit_signal,
                           eval.hr_decision,
                           (COALESCE(finals.finalized_tasks, 0) > 0) AS has_explore_work,
                           eval.email_delivery_status,
                           (a.id IS NOT NULL) AS has_cv,
                           CASE WHEN a.id IS NOT NULL THEN a.original_name END AS cv_file_name,
                           COALESCE(c.completed_at, finals.latest_submitted_at, e.enrolled_at) AS applied_at,
                           CASE
                               WHEN eval.hr_decision IN ('SHORTLISTED', 'NOT_SUITABLE')
                                    OR rev.latest_stage IN ('INVITED', 'NOT_SUITABLE')
                               THEN COALESCE(eval.feedback_sent_at, rev.latest_stage_at, eval.updated_at)
                               ELSE NULL
                           END AS decision_at
                    FROM authorized e
                    LEFT JOIN public.simulation_completion c ON c.enrollment_id = e.id
                        AND e.status = 'COMPLETED' AND e.share_completion
                    LEFT JOIN LATERAL (
                        SELECT count(sub.id) FILTER (WHERE t.required) AS finalized_tasks,
                               count(*) FILTER (WHERE t.required) AS required_tasks,
                               max(sub.id) AS latest_id,
                               max(sub.submitted_at) AS latest_submitted_at
                        FROM public.simulation_task t
                        LEFT JOIN public.task_submission sub ON sub.enrollment_id = e.id AND sub.task_id = t.id
                            AND sub.scenario_version_id = e.scenario_version_id AND sub.status = 'FINAL'
                        WHERE t.scenario_version_id = e.scenario_version_id
                          AND e.share_submission AND e.availability_status <> 'SUSPENDED'
                        HAVING count(sub.id) > 0
                    ) finals ON true
                    LEFT JOIN public.file_asset a ON a.id = e.cv_file_id AND a.state = 'READY'
                    LEFT JOIN public.recruitment_invitation i ON i.enterprise_id = :enterprise
                        AND i.completion_id = c.id AND i.student_id = e.student_id
                    LEFT JOIN public.application_ai_evaluation eval ON eval.enrollment_id = e.id
                    LEFT JOIN LATERAL (
                        SELECT stage AS latest_stage, occurred_at AS latest_stage_at
                        FROM public.application_review_event r
                        WHERE r.enrollment_id = e.id
                        ORDER BY CASE r.stage
                            WHEN 'INVITED' THEN 4
                            WHEN 'NOT_SUITABLE' THEN 3
                            WHEN 'REVIEWED' THEN 2
                            WHEN 'REVIEWING' THEN 1
                            ELSE 0
                        END DESC, r.occurred_at DESC
                        LIMIT 1
                    ) rev ON true
                    WHERE c.id IS NOT NULL OR finals.latest_id IS NOT NULL
                )
            """;

    private MapSqlParameterSource parameters(long enterprise, AnalyticsFilter filter) {
        return new MapSqlParameterSource("enterprise", enterprise)
                .addValue("scenario", filter.scenario(), java.sql.Types.BIGINT)
                .addValue("from", filter.from(), java.sql.Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("until", filter.until(), java.sql.Types.TIMESTAMP_WITH_TIMEZONE)
                .addValue("status", filter.status(), java.sql.Types.VARCHAR);
    }

    public List<AnalyticsProgram> programs(long enterprise) {
        String recipient = "enterprise:" + enterprise;
        return jdbc.query(
                """
                SELECT s.id::text, latest.title, latest.target_role, latest.career_track,
                       latest.version_number, latest.estimated_minutes, s.availability_status,
                       (
                           SELECT count(*)
                           FROM public.simulation_enrollment e
                           JOIN public.scenario_version ev ON ev.id = e.scenario_version_id
                           JOIN public.app_users u ON u.id = e.student_id AND u.status = 'ACTIVE' AND u.role = 'STUDENT'
                           WHERE ev.scenario_id = s.id AND ev.status = 'PUBLISHED'
                             AND (
                                 EXISTS (
                                     SELECT 1 FROM public.simulation_completion c
                                     JOIN public.consent_grant g ON g.user_id = u.id AND g.recipient_key = :recipient
                                         AND g.purpose = 'COMPLETION_SHARE'
                                         AND g.confirmed_at <= CURRENT_TIMESTAMP AND g.revoked_at IS NULL
                                         AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                                     WHERE c.enrollment_id = e.id AND e.status = 'COMPLETED'
                                 )
                                 OR EXISTS (
                                     SELECT 1 FROM public.task_submission sub
                                     JOIN public.consent_grant g ON g.user_id = u.id AND g.recipient_key = :recipient
                                         AND g.purpose = 'SUBMISSION_SHARE'
                                         AND g.confirmed_at <= CURRENT_TIMESTAMP AND g.revoked_at IS NULL
                                         AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                                     WHERE sub.enrollment_id = e.id AND sub.status = 'FINAL'
                                       AND s.availability_status <> 'SUSPENDED'
                                 )
                             )
                       ) AS applicants_count,
                       latest.application_deadline,
                       ent.name AS company_name,
                       s.created_at
                FROM public.scenario s
                JOIN public.enterprise ent ON ent.id = s.enterprise_id
                JOIN LATERAL (
                    SELECT COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS title,
                           v.target_role, v.career_track, v.version_number,
                           v.estimated_minutes, v.application_deadline
                    FROM public.scenario_version v
                    WHERE v.scenario_id = s.id AND v.status = 'PUBLISHED'
                    ORDER BY v.version_number DESC LIMIT 1
                ) latest ON true
                WHERE s.enterprise_id = :enterprise
                ORDER BY latest.title, s.id
                """,
                new MapSqlParameterSource("enterprise", enterprise)
                        .addValue("recipient", recipient),
                (r, n) -> {
                    Timestamp deadline = r.getTimestamp(9);
                    Timestamp created = r.getTimestamp(11);
                    return new AnalyticsProgram(
                            r.getString(1),
                            r.getString(2),
                            r.getString(3),
                            r.getString(4),
                            r.getInt(5),
                            r.getInt(6),
                            r.getString(7),
                            r.getLong(8),
                            deadline == null ? null : deadline.toInstant(),
                            r.getString(10),
                            r.getString(7),
                            created == null ? null : created.toInstant());
                });
    }

    public AnalyticsCounts counts(long enterprise, AnalyticsFilter filter) {
        return jdbc.queryForObject(
                FILTERED
                        + """
                SELECT count(*), count(started_at), count(*) FILTER (WHERE status = 'COMPLETED'),
                       count(DISTINCT student_id)
                FROM selected
                """,
                parameters(enterprise, filter),
                (r, n) ->
                        new AnalyticsCounts(
                                r.getLong(1), r.getLong(2), r.getLong(3), r.getLong(4)));
    }

    public List<AnalyticsTask> tasks(long enterprise, AnalyticsFilter filter) {
        return jdbc.query(
                FILTERED
                        + """
                SELECT e.scenario_version_id::text, e.title, e.version_number, t.id::text,
                       t.position, t.title, count(*) FILTER (WHERE sub.id IS NULL),
                       count(*) FILTER (WHERE sub.status = 'DRAFT'),
                       count(*) FILTER (WHERE sub.status = 'FINAL')
                FROM selected e
                JOIN public.simulation_task t ON t.scenario_version_id = e.scenario_version_id
                LEFT JOIN public.task_submission sub ON sub.enrollment_id = e.id
                    AND sub.task_id = t.id AND sub.scenario_version_id = e.scenario_version_id
                GROUP BY e.scenario_version_id, e.title, e.version_number, t.id
                ORDER BY e.title, e.version_number, e.scenario_version_id, t.position
                """,
                parameters(enterprise, filter),
                (r, n) ->
                        new AnalyticsTask(
                                r.getString(1),
                                r.getString(2),
                                r.getInt(3),
                                r.getString(4),
                                r.getInt(5),
                                r.getString(6),
                                r.getLong(7),
                                r.getLong(8),
                                r.getLong(9)));
    }

    public List<AnalyticsEvidence> evidence(
            long enterprise, AnalyticsFilter filter, Long before, int limit) {
        return jdbc.query(
                FILTERED
                        + """
                SELECT c.id::text, e.title, e.version_number, c.completed_at,
                       i.id::text, i.delivery_status, i.response_status
                FROM selected e
                JOIN public.simulation_completion c ON c.enrollment_id = e.id
                JOIN public.app_users u ON u.id = e.student_id AND u.status = 'ACTIVE'
                LEFT JOIN public.recruitment_invitation i
                    ON i.enterprise_id = :enterprise AND i.completion_id = c.id AND i.student_id = e.student_id
                WHERE e.status = 'COMPLETED'
                  AND (CAST(:before AS bigint) IS NULL OR c.id < :before)
                  AND EXISTS (
                    SELECT 1 FROM public.consent_grant g
                    WHERE g.user_id = u.id AND g.purpose = 'COMPLETION_SHARE'
                      AND g.recipient_key = :recipient AND g.confirmed_at <= CURRENT_TIMESTAMP
                      AND g.revoked_at IS NULL
                      AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                  )
                ORDER BY c.id DESC LIMIT :limit
                """,
                parameters(enterprise, filter)
                        .addValue("before", before, java.sql.Types.BIGINT)
                        .addValue("limit", limit)
                        .addValue("recipient", "enterprise:" + enterprise),
                (r, n) ->
                        new AnalyticsEvidence(
                                r.getString(1),
                                r.getString(2),
                                r.getInt(3),
                                r.getTimestamp(4).toInstant(),
                                r.getString(5) == null
                                        ? null
                                        : new Status(
                                                r.getString(5),
                                                r.getString(1),
                                                r.getString(6),
                                                r.getString(7))));
    }

    public record ParticipantsQueryResult(List<AnalyticsParticipant> rows, long totalCount) {}

    public List<AnalyticsParticipant> participants(
            long enterprise,
            AnalyticsFilter filter,
            ParticipantOrder sort,
            String search,
            int offset,
            int limit) {
        return participantsWithCount(enterprise, filter, sort, search, offset, limit).rows();
    }

    public ParticipantsQueryResult participantsWithCount(
            long enterprise,
            AnalyticsFilter filter,
            ParticipantOrder sort,
            String search,
            int offset,
            int limit) {
        String order =
                switch (sort) {
                    case RECENT -> "applied_at DESC, id DESC";
                    case OLDEST -> "applied_at ASC, id ASC";
                    case NAME ->
                            "lower(COALESCE(display_name, applicant_name, '')) ASC NULLS LAST, id DESC";
                    case PROGRESS -> "finalized_tasks DESC NULLS LAST, applied_at DESC, id DESC";
                };
        var counts = new long[] {0L};
        var rows =
                jdbc.query(
                        FILTERED
                                + VISIBLE_PARTICIPANTS
                                + """
                SELECT *, count(*) OVER () AS total_count FROM visible
                WHERE :search = ''
                   OR strpos(lower(COALESCE(display_name, '')), lower(:search)) > 0
                   OR strpos(lower(COALESCE(applicant_name, '')), lower(:search)) > 0
                   OR strpos(lower(COALESCE(applicant_email, '')), lower(:search)) > 0
                   OR strpos(lower(COALESCE(applicant_phone, '')), lower(:search)) > 0
                   OR id::text = ltrim(:search, '#')
                ORDER BY %s LIMIT :limit OFFSET :offset
                """
                                        .formatted(order),
                        parameters(enterprise, filter)
                                .addValue("recipient", "enterprise:" + enterprise)
                                .addValue("limit", limit)
                                .addValue("offset", offset)
                                .addValue("search", search),
                        (r, n) -> {
                            counts[0] = r.getLong("total_count");
                            return participant(r);
                        });
        long total =
                !rows.isEmpty() ? counts[0] : countVisibleParticipants(enterprise, filter, search);
        return new ParticipantsQueryResult(rows, total);
    }

    private long countVisibleParticipants(long enterprise, AnalyticsFilter filter, String search) {
        Long count =
                jdbc.queryForObject(
                        FILTERED
                                + VISIBLE_PARTICIPANTS
                                + """
                SELECT count(*) FROM visible
                WHERE :search = ''
                   OR strpos(lower(COALESCE(display_name, '')), lower(:search)) > 0
                   OR strpos(lower(COALESCE(applicant_name, '')), lower(:search)) > 0
                   OR strpos(lower(COALESCE(applicant_email, '')), lower(:search)) > 0
                   OR strpos(lower(COALESCE(applicant_phone, '')), lower(:search)) > 0
                   OR id::text = ltrim(:search, '#')
                """,
                        parameters(enterprise, filter)
                                .addValue("recipient", "enterprise:" + enterprise)
                                .addValue("search", search),
                        Long.class);
        return count == null ? 0L : count;
    }

    public List<IntegrityEvent> integrityEvents(
            long enterprise, AnalyticsFilter filter, long enrollment) {
        return jdbc.query(
                FILTERED
                        + VISIBLE_PARTICIPANTS
                        + """
                SELECT audit.kind, task.position, audit.recorded_at
                FROM visible v
                JOIN public.simulation_integrity_event audit ON audit.enrollment_id=v.id
                JOIN public.simulation_task task ON task.id=audit.task_id
                WHERE v.id=:enrollment AND NOT v.research_allowed
                ORDER BY audit.id DESC LIMIT 25
                """,
                parameters(enterprise, filter)
                        .addValue("recipient", "enterprise:" + enterprise)
                        .addValue("enrollment", enrollment),
                (row, index) ->
                        new IntegrityEvent(
                                IntegrityEventKind.valueOf(row.getString("kind")),
                                row.getInt("position"),
                                row.getTimestamp("recorded_at").toInstant()));
    }

    private static AnalyticsParticipant participant(ResultSet row) throws SQLException {
        String completion = row.getString("completion_ref");
        String invitation = row.getString("invite_id");
        Timestamp completed = row.getTimestamp("completed_at");
        Timestamp applied = row.getTimestamp("applied_at");
        Timestamp decisionAt = row.getTimestamp("decision_at");
        return new AnalyticsParticipant(
                row.getString("id"),
                row.getString("display_name"),
                row.getInt("version_number"),
                row.getString("status"),
                row.getTimestamp("enrolled_at").toInstant(),
                completed == null ? null : completed.toInstant(),
                row.getObject("finalized_tasks", Long.class),
                row.getObject("required_tasks", Long.class),
                row.getString("cv_submission"),
                completion,
                row.getBoolean("can_invite"),
                invitation == null
                        ? null
                        : new Status(
                                invitation,
                                completion,
                                row.getString("delivery_status"),
                                row.getString("response_status")),
                row.getBoolean("research_allowed"),
                row.getString("applicant_name"),
                row.getString("applicant_email"),
                row.getString("applicant_phone"),
                row.getString("applicant_note"),
                row.getInt("attempt_number"),
                row.getBoolean("resubmitted_after_review"),
                row.getString("review_stage"),
                row.getObject("cv_match_percent", Integer.class),
                row.getString("fit_signal"),
                row.getString("hr_decision"),
                row.getBoolean("has_explore_work"),
                row.getString("email_delivery_status"),
                row.getBoolean("has_cv"),
                row.getString("cv_file_name"),
                applied == null ? row.getTimestamp("enrolled_at").toInstant() : applied.toInstant(),
                decisionAt == null ? null : decisionAt.toInstant());
    }

    public record InvitationCandidate(
            long completion, long student, String title, int version, long eligibleTotal) {}

    public List<InvitationCandidate> invitationCandidates(
            long enterprise, AnalyticsFilter filter, List<Long> references, int limit) {
        return jdbc.query(
                FILTERED
                        + """
                , eligible AS (
                    SELECT DISTINCT ON (e.student_id) c.id, e.student_id, e.title, e.version_number, c.completed_at
                    FROM selected e
                    JOIN public.simulation_completion c ON c.enrollment_id = e.id
                    JOIN public.app_users u ON u.id = e.student_id AND u.status = 'ACTIVE'
                    WHERE e.status = 'COMPLETED'
                      AND (NOT :explicit OR c.id IN (:refs))
                      AND (SELECT count(DISTINCT g.purpose) FROM public.consent_grant g
                           WHERE g.user_id = e.student_id AND g.recipient_key = :recipient
                             AND g.purpose IN ('COMPLETION_SHARE', 'RECRUITMENT_CONTACT')
                             AND g.revoked_at IS NULL AND g.confirmed_at <= CURRENT_TIMESTAMP
                             AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)) = 2
                    ORDER BY e.student_id, c.completed_at DESC, c.id DESC
                )
                SELECT id, student_id, title, version_number, count(*) OVER ()
                FROM eligible e
                WHERE :explicit OR NOT EXISTS (
                    SELECT 1 FROM public.recruitment_invitation i
                    WHERE i.enterprise_id = :enterprise AND i.completion_id = e.id AND i.student_id = e.student_id)
                ORDER BY completed_at DESC, id DESC LIMIT :limit
                """,
                parameters(enterprise, filter)
                        .addValue("explicit", !references.isEmpty())
                        .addValue("refs", references.isEmpty() ? List.of(0L) : references)
                        .addValue("recipient", "enterprise:" + enterprise)
                        .addValue("limit", limit),
                (r, n) ->
                        new InvitationCandidate(
                                r.getLong(1),
                                r.getLong(2),
                                r.getString(3),
                                r.getInt(4),
                                r.getLong(5)));
    }
}
