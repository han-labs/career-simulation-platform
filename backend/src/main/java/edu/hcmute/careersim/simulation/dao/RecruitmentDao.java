package edu.hcmute.careersim.simulation.dao;

import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.*;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class RecruitmentDao {
    private final JdbcTemplate jdbc;

    public record CompletionOwner(long student, long enterprise, String enterpriseName) {}

    public record PreviewRow(
            List<Long> completions, List<Long> invitations, Integer skipped, boolean expired) {}

    public record DeliveryRow(long student, long completion, String delivery) {}

    public record UnifiedInviteItem(Received item, Long enrollmentId, Long legacyId) {}

    public Optional<CompletionOwner> completion(long id) {
        return jdbc
                .query(
                        """
                SELECT e.student_id, s.enterprise_id, org.name
                FROM public.simulation_completion c
                JOIN public.simulation_enrollment e ON e.id = c.enrollment_id
                JOIN public.scenario_version v ON v.id = e.scenario_version_id
                JOIN public.scenario s ON s.id = v.scenario_id
                JOIN public.enterprise org ON org.id = s.enterprise_id
                WHERE c.id = ? AND e.status = 'COMPLETED' AND v.status = 'PUBLISHED'
                """,
                        (r, n) -> new CompletionOwner(r.getLong(1), r.getLong(2), r.getString(3)),
                        id)
                .stream()
                .findFirst();
    }

    public boolean lockActiveMember(long actor, long enterprise) {
        return !jdbc.queryForList(
                        """
                SELECT m.user_id FROM public.enterprise_representative m JOIN public.app_users u ON u.id=m.user_id
                WHERE m.user_id=? AND m.enterprise_id=? AND m.membership_status='ACTIVE'
                  AND u.status='ACTIVE' AND u.role='ENTERPRISE'
                FOR SHARE OF m, u
                """,
                        Long.class,
                        actor,
                        enterprise)
                .isEmpty();
    }

    public boolean lockActiveStudent(long owner) {
        return !jdbc.queryForList(
                        """
                SELECT id FROM public.app_users WHERE id=? AND status='ACTIVE' AND role='STUDENT' FOR UPDATE
                """,
                        Long.class,
                        owner)
                .isEmpty();
    }

    public void preview(UUID id, long enterprise, long actor, List<Long> completions) {
        jdbc.update(
                """
                INSERT INTO public.recruitment_preview(id, enterprise_id, representative_id, completion_ids)
                VALUES (?, ?, ?, CAST(? AS bigint[]))
                """,
                id,
                enterprise,
                actor,
                pgArray(completions));
    }

    public Optional<PreviewRow> lockPreview(UUID id, long enterprise, long actor) {
        return jdbc
                .query(
                        """
                SELECT completion_ids, invitation_ids, skipped, expires_at <= clock_timestamp()
                FROM public.recruitment_preview WHERE id=? AND enterprise_id=? AND representative_id=? FOR UPDATE
                """,
                        (r, n) ->
                                new PreviewRow(
                                        Arrays.asList((Long[]) r.getArray(1).getArray()),
                                        r.getArray(2) == null
                                                ? null
                                                : Arrays.asList((Long[]) r.getArray(2).getArray()),
                                        r.getObject(3, Integer.class),
                                        r.getBoolean(4)),
                        id,
                        enterprise,
                        actor)
                .stream()
                .findFirst();
    }

    public void finishPreview(UUID id, List<Long> invitations, int skipped) {
        jdbc.update(
                """
                UPDATE public.recruitment_preview SET invitation_ids=CAST(? AS bigint[]), skipped=? WHERE id=?
                """,
                pgArray(invitations),
                skipped,
                id);
    }

    public long save(long enterprise, long student, long completion, Draft draft) {
        var inserted =
                jdbc.queryForList(
                        """
                INSERT INTO public.recruitment_invitation(enterprise_id, student_id, completion_id, title, body, next_step)
                VALUES (?,?,?,?,?,?)
                ON CONFLICT (enterprise_id, student_id, completion_id) DO NOTHING RETURNING id
                """,
                        Long.class,
                        enterprise,
                        student,
                        completion,
                        draft.title(),
                        draft.body(),
                        draft.nextStep());
        if (!inserted.isEmpty()) return inserted.get(0);
        return jdbc.queryForObject(
                """
                SELECT id FROM public.recruitment_invitation WHERE enterprise_id=? AND student_id=? AND completion_id=?
                """,
                Long.class,
                enterprise,
                student,
                completion);
    }

    public Status status(long enterprise, long id) {
        return jdbc.queryForObject(
                """
                SELECT id::text, completion_id::text, delivery_status, response_status
                FROM public.recruitment_invitation WHERE enterprise_id=? AND id=?
                """,
                (r, n) ->
                        new Status(r.getString(1), r.getString(2), r.getString(3), r.getString(4)),
                enterprise,
                id);
    }

    public Optional<DeliveryRow> delivery(long enterprise, long id, boolean lock) {
        return jdbc
                .query(
                        """
                SELECT student_id, completion_id, delivery_status FROM public.recruitment_invitation
                WHERE enterprise_id=? AND id=?
                """
                                + (lock ? " FOR UPDATE" : ""),
                        (r, n) -> new DeliveryRow(r.getLong(1), r.getLong(2), r.getString(3)),
                        enterprise,
                        id)
                .stream()
                .findFirst();
    }

    public void deliver(long id) {
        jdbc.update(
                """
                UPDATE public.recruitment_invitation SET delivery_status='DELIVERED', delivered_at=clock_timestamp()
                WHERE id=? AND delivery_status IN ('PENDING','FAILED')
                """,
                id);
    }

    public void failed(long enterprise, long id) {
        jdbc.update(
                """
                UPDATE public.recruitment_invitation SET delivery_status='FAILED'
                WHERE enterprise_id=? AND id=? AND delivery_status IN ('PENDING','FAILED')
                """,
                enterprise,
                id);
    }

    private static final String INBOX =
            """
            SELECT i.id::text, org.name, v.title, v.version_number, i.title, i.body,
                   CASE WHEN i.response_status='ACCEPTED' THEN i.next_step END AS next_step,
                   i.response_status,
                   COALESCE(i.delivered_at, i.responded_at, i.created_at) AS sent_at,
                   s.slug AS scenario_slug
            FROM public.recruitment_invitation i
            JOIN public.enterprise org ON org.id=i.enterprise_id
            JOIN public.simulation_completion c ON c.id=i.completion_id
            JOIN public.simulation_enrollment e ON e.id=c.enrollment_id
            JOIN public.scenario_version v ON v.id=e.scenario_version_id
            JOIN public.scenario s ON s.id=v.scenario_id
            WHERE i.student_id=? AND i.delivery_status='DELIVERED'
            """;
    private static final RowMapper<Received> RECEIVED =
            (r, n) -> {
                Timestamp sent = r.getTimestamp(9);
                return new Received(
                        r.getString(1),
                        r.getString(2),
                        r.getString(3),
                        r.getInt(4),
                        r.getString(5),
                        r.getString(6),
                        r.getString(7),
                        r.getString(8),
                        sent == null ? null : sent.toInstant(),
                        "RECRUITMENT_INVITATION",
                        r.getString(10));
            };

    public List<Received> inbox(long student, long before, int limit) {
        return jdbc.query(
                INBOX + " AND (?=0 OR i.id<?) ORDER BY i.id DESC LIMIT ?",
                RECEIVED,
                student,
                before,
                before,
                limit);
    }

    public List<UnifiedInviteItem> legacyInboxItems(long student) {
        return jdbc.query(
                """
                SELECT i.id::text, org.name, v.title, v.version_number, i.title, i.body,
                       CASE WHEN i.response_status='ACCEPTED' THEN i.next_step END AS next_step,
                       i.response_status,
                       COALESCE(i.delivered_at, i.responded_at, i.created_at) AS sent_at,
                       s.slug AS scenario_slug,
                       e.id AS enrollment_id,
                       i.id AS legacy_id
                FROM public.recruitment_invitation i
                JOIN public.enterprise org ON org.id=i.enterprise_id
                JOIN public.simulation_completion c ON c.id=i.completion_id
                JOIN public.simulation_enrollment e ON e.id=c.enrollment_id
                JOIN public.scenario_version v ON v.id=e.scenario_version_id
                JOIN public.scenario s ON s.id=v.scenario_id
                WHERE i.student_id=? AND i.delivery_status='DELIVERED'
                ORDER BY COALESCE(i.delivered_at, i.responded_at, i.created_at) DESC, i.id DESC
                LIMIT 200
                """,
                (r, n) -> {
                    Timestamp sent = r.getTimestamp(9);
                    return new UnifiedInviteItem(
                            new Received(
                                    r.getString(1),
                                    r.getString(2),
                                    r.getString(3),
                                    r.getInt(4),
                                    r.getString(5),
                                    r.getString(6),
                                    r.getString(7),
                                    r.getString(8),
                                    sent == null ? null : sent.toInstant(),
                                    "RECRUITMENT_INVITATION",
                                    r.getString(10)),
                            r.getObject(11, Long.class),
                            r.getObject(12, Long.class));
                },
                student);
    }

    public List<UnifiedInviteItem> applicationInviteInbox(long student) {
        return jdbc.query(
                """
                SELECT n.id,
                       COALESCE(NULLIF(n.company_name, ''), ent.name, '') AS enterprise_name,
                       COALESCE(NULLIF(n.job_title, ''), v.title, '') AS job_title,
                       COALESCE(v.version_number, 1) AS version_number,
                       n.title,
                       n.body,
                       n.created_at AS sent_at,
                       s.slug AS scenario_slug,
                       n.enrollment_id
                FROM public.candidate_notification n
                LEFT JOIN public.simulation_enrollment e ON e.id = n.enrollment_id
                LEFT JOIN public.scenario_version v ON v.id = e.scenario_version_id
                LEFT JOIN public.scenario s ON s.id = v.scenario_id
                LEFT JOIN public.enterprise ent ON ent.id = COALESCE(n.enterprise_id, s.enterprise_id)
                WHERE n.student_id = ? AND n.kind = 'APPLICATION_INVITE'
                ORDER BY n.created_at DESC, n.id DESC
                LIMIT 200
                """,
                (r, n) -> {
                    Timestamp sent = r.getTimestamp(7);
                    Instant sentAt = sent == null ? null : sent.toInstant();
                    return new UnifiedInviteItem(
                            new Received(
                                    "app-invite-" + r.getLong(1),
                                    r.getString(2),
                                    r.getString(3),
                                    r.getInt(4),
                                    r.getString(5),
                                    r.getString(6),
                                    null,
                                    "INVITED",
                                    sentAt,
                                    "APPLICATION_INVITE",
                                    r.getString(8)),
                            r.getObject(9, Long.class),
                            null);
                },
                student);
    }

    public Optional<Received> received(long student, long id) {
        return jdbc.query(INBOX + " AND i.id=?", RECEIVED, student, id).stream().findFirst();
    }

    public void respond(long student, long id, String response) {
        jdbc.update(
                """
                UPDATE public.recruitment_invitation SET response_status=?, responded_at=clock_timestamp()
                WHERE student_id=? AND id=? AND delivery_status='DELIVERED' AND response_status='PENDING'
                """,
                response,
                student,
                id);
    }

    private static String pgArray(List<Long> ids) {
        return ids.stream().map(String::valueOf).collect(Collectors.joining(",", "{", "}"));
    }
}
