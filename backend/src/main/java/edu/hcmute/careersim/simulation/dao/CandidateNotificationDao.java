package edu.hcmute.careersim.simulation.dao;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.simulation.dto.CandidateNotificationContracts.NotificationItem;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class CandidateNotificationDao {
    private final JdbcTemplate jdbc;

    public NotificationItem create(
            long studentId,
            Long enterpriseId,
            Long enrollmentId,
            String kind,
            String title,
            String body,
            String companyName,
            String jobTitle,
            String emailDeliveryStatus) {
        return jdbc.queryForObject(
                """
                INSERT INTO public.candidate_notification(
                    student_id, enterprise_id, enrollment_id, kind, title, body,
                    company_name, job_title, email_delivery_status
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id, kind, title, body, company_name, job_title,
                          enrollment_id, enterprise_id, email_delivery_status, read_at, created_at
                """,
                CandidateNotificationDao::map,
                studentId,
                enterpriseId,
                enrollmentId,
                kind,
                title,
                body,
                companyName == null ? "" : companyName,
                jobTitle == null ? "" : jobTitle,
                emailDeliveryStatus);
    }

    public List<NotificationItem> list(long studentId, int limit) {
        return jdbc.query(
                """
                SELECT id, kind, title, body, company_name, job_title,
                       enrollment_id, enterprise_id, email_delivery_status, read_at, created_at
                FROM public.candidate_notification
                WHERE student_id = ?
                ORDER BY created_at DESC, id DESC
                LIMIT ?
                """,
                CandidateNotificationDao::map,
                studentId,
                limit);
    }

    public long unreadCount(long studentId) {
        Long count =
                jdbc.queryForObject(
                        "SELECT count(*) FROM public.candidate_notification WHERE student_id = ? AND read_at IS NULL",
                        Long.class,
                        studentId);
        return count == null ? 0L : count;
    }

    public NotificationItem markRead(long studentId, long notificationId) {
        return jdbc
                .query(
                        """
                        UPDATE public.candidate_notification
                        SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
                        WHERE student_id = ? AND id = ?
                        RETURNING id, kind, title, body, company_name, job_title,
                                  enrollment_id, enterprise_id, email_delivery_status, read_at, created_at
                        """,
                        CandidateNotificationDao::map,
                        studentId,
                        notificationId)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Notification not found."));
    }

    public int markAllRead(long studentId) {
        return jdbc.update(
                "UPDATE public.candidate_notification SET read_at = CURRENT_TIMESTAMP WHERE student_id = ? AND read_at IS NULL",
                studentId);
    }

    private static NotificationItem map(ResultSet r, int n) throws SQLException {
        Long enrollmentId = r.getObject(7, Long.class);
        Long enterpriseId = r.getObject(8, Long.class);
        var readAt = r.getTimestamp(10);
        return new NotificationItem(
                Long.toString(r.getLong(1)),
                r.getString(2),
                r.getString(3),
                r.getString(4),
                r.getString(5),
                r.getString(6),
                enrollmentId == null ? null : Long.toString(enrollmentId),
                enterpriseId == null ? null : Long.toString(enterpriseId),
                r.getString(9),
                readAt == null ? null : readAt.toInstant(),
                r.getTimestamp(11).toInstant());
    }
}
