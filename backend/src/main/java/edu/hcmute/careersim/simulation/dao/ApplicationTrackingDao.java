package edu.hcmute.careersim.simulation.dao;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.simulation.domain.ApplicationReviewStage;
import edu.hcmute.careersim.simulation.dto.ApplicationTrackingContracts.Entry;
import edu.hcmute.careersim.simulation.dto.ApplicationTrackingContracts.Review;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class ApplicationTrackingDao {
    private static final Set<String> PUBLIC_TRANSLATION_FIELDS = Set.of("title", "targetRole");
    private final NamedParameterJdbcTemplate jdbc;

    private static final String APPLICATION =
            """
            FROM public.simulation_enrollment e
            JOIN public.scenario_version v ON v.id = e.scenario_version_id AND v.status = 'PUBLISHED'
            JOIN public.scenario s ON s.id = v.scenario_id
            JOIN public.enterprise company ON company.id = s.enterprise_id
            LEFT JOIN public.simulation_completion c ON c.enrollment_id = e.id
            JOIN LATERAL (
                SELECT min(GREATEST(g.confirmed_at, evidence.at)) AS shared_at,
                       bool_or(g.revoked_at IS NULL
                           AND (g.expires_at IS NULL OR g.expires_at > statement_timestamp())
                           AND (evidence.purpose <> 'SUBMISSION_SHARE'
                               OR s.availability_status <> 'SUSPENDED')) AS sharing_active
                FROM (
                    SELECT 'COMPLETION_SHARE' AS purpose, c.completed_at AS at
                    UNION ALL
                    SELECT 'SUBMISSION_SHARE', min(sub.submitted_at)
                    FROM public.task_submission sub
                    WHERE sub.enrollment_id = e.id AND sub.status = 'FINAL'
                ) evidence
                JOIN public.consent_grant g ON g.user_id = e.student_id
                    AND g.recipient_key = 'enterprise:' || s.enterprise_id::text
                    AND g.purpose = evidence.purpose
                WHERE evidence.at IS NOT NULL
                  AND GREATEST(g.confirmed_at, evidence.at) <= statement_timestamp()
                  AND (g.revoked_at IS NULL OR GREATEST(g.confirmed_at, evidence.at) < g.revoked_at)
                  AND (g.expires_at IS NULL OR GREATEST(g.confirmed_at, evidence.at) < g.expires_at)
            ) access ON access.shared_at IS NOT NULL
            """;

    public List<Entry> applications(long student, long before, int limit) {
        return jdbc.query(
                """
                SELECT e.id::text AS reference,
                       COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS title,
                       company.name, v.version_number,
                       access.shared_at, access.sharing_active, reviewing.occurred_at AS started,
                       reviewed.occurred_at AS reviewed,
                       COALESCE(invitation.delivered_at, invited_ev.occurred_at) AS invited,
                       s.slug, s.enterprise_id::text AS enterprise_id,
                       CASE WHEN cp.logo_id IS NOT NULL THEN NULL ELSE v.company_logo_url END AS company_logo_url,
                       v.location, v.work_mode, v.salary_min, v.salary_max,
                       v.salary_currency, v.salary_negotiable, v.experience_mode,
                       v.translations::text AS translations,
                       (cp.logo_id IS NOT NULL) AS company_has_logo,
                       eval.hr_decision,
                       CASE WHEN eval.feedback_sent_at IS NOT NULL THEN eval.feedback_draft ELSE NULL END AS hr_feedback,
                       e.attempt_number,
                       e.resubmitted_after_review,
                       s.availability_status AS job_availability
                """
                        + APPLICATION
                        + """
                LEFT JOIN public.company_profile cp
                    ON cp.enterprise_id = s.enterprise_id
                LEFT JOIN public.application_review_event reviewing
                    ON reviewing.enrollment_id = e.id AND reviewing.stage = 'REVIEWING'
                LEFT JOIN public.application_review_event reviewed
                    ON reviewed.enrollment_id = e.id AND reviewed.stage = 'REVIEWED'
                LEFT JOIN public.application_review_event invited_ev
                    ON invited_ev.enrollment_id = e.id AND invited_ev.stage = 'INVITED'
                LEFT JOIN public.recruitment_invitation invitation ON invitation.completion_id = c.id
                    AND invitation.enterprise_id = s.enterprise_id AND invitation.student_id = e.student_id
                    AND invitation.delivery_status = 'DELIVERED'
                LEFT JOIN public.application_ai_evaluation eval
                    ON eval.enrollment_id = e.id
                WHERE e.student_id = :student AND (:before = 0 OR e.id < :before)
                ORDER BY e.id DESC LIMIT :limit
                """,
                Map.of("student", student, "before", before, "limit", limit),
                (row, n) ->
                        new Entry(
                                row.getString("reference"),
                                row.getString("title"),
                                row.getString("name"),
                                row.getInt("version_number"),
                                instant(row, "shared_at"),
                                row.getBoolean("sharing_active"),
                                instant(row, "started"),
                                instant(row, "reviewed"),
                                instant(row, "invited"),
                                row.getString("slug"),
                                row.getString("enterprise_id"),
                                row.getString("company_logo_url"),
                                row.getString("location"),
                                row.getString("work_mode"),
                                row.getObject("salary_min", Long.class),
                                row.getObject("salary_max", Long.class),
                                row.getString("salary_currency"),
                                row.getObject("salary_negotiable", Boolean.class),
                                row.getString("experience_mode"),
                                ScenarioDao.sanitizeLocalizedFields(
                                        CoreValues.json(row.getString("translations")),
                                        PUBLIC_TRANSLATION_FIELDS),
                                row.getBoolean("company_has_logo"),
                                row.getString("reference"),
                                row.getString("hr_decision"),
                                row.getString("hr_feedback"),
                                row.getInt("attempt_number"),
                                row.getBoolean("resubmitted_after_review"),
                                row.getString("job_availability")));
    }

    public Optional<Long> sharedStudent(long enterprise, long enrollment) {
        return jdbc
                .query(
                        "SELECT e.student_id "
                                + APPLICATION
                                + """
                JOIN public.app_users u ON u.id = e.student_id
                    AND u.status = 'ACTIVE' AND u.role = 'STUDENT'
                WHERE s.enterprise_id = :enterprise AND e.id = :enrollment AND access.sharing_active
                """,
                        Map.of("enterprise", enterprise, "enrollment", enrollment),
                        (r, n) -> r.getLong(1))
                .stream()
                .findFirst();
    }

    public Review review(long enrollment) {
        return jdbc.queryForObject(
                """
                SELECT max(occurred_at) FILTER (WHERE stage = 'REVIEWING') AS started,
                       max(occurred_at) FILTER (WHERE stage = 'REVIEWED') AS reviewed
                FROM public.application_review_event WHERE enrollment_id = :enrollment
                """,
                Map.of("enrollment", enrollment),
                (row, n) -> new Review(instant(row, "started"), instant(row, "reviewed")));
    }

    public void record(long enrollment, ApplicationReviewStage stage, long actor) {
        jdbc.update(
                """
                INSERT INTO public.application_review_event (enrollment_id, stage, representative_id)
                VALUES (:enrollment, :stage, :actor)
                ON CONFLICT (enrollment_id, stage) DO NOTHING
                """,
                Map.of("enrollment", enrollment, "stage", stage.name(), "actor", actor));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        var time = row.getTimestamp(column);
        return time == null ? null : time.toInstant();
    }
}
