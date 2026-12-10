package edu.hcmute.careersim.enterprise.dao;

import edu.hcmute.careersim.enterprise.dto.CompanyFollowContracts.FollowedCompany;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class CompanyFollowDao {
    private final JdbcTemplate jdbc;

    public List<FollowedCompany> list(long student) {
        return jdbc.query(
                """
                SELECT e.id::text AS enterprise_id,
                       e.name,
                       COALESCE(p.industry, ''),
                       COALESCE(p.company_size, ''),
                       COALESCE(p.location, ''),
                       COALESCE(p.website, ''),
                       (p.logo_id IS NOT NULL) AS has_logo,
                       CASE
                           WHEN p.logo_id IS NOT NULL THEN NULL
                           ELSE (
                               SELECT v.company_logo_url
                               FROM public.scenario s
                               JOIN public.scenario_version v ON v.id = s.current_version_id
                               WHERE s.enterprise_id = e.id
                                 AND s.availability_status = 'AVAILABLE'
                                 AND v.status = 'PUBLISHED'
                                 AND v.company_logo_url IS NOT NULL
                                 AND btrim(v.company_logo_url) <> ''
                               ORDER BY s.id ASC
                               LIMIT 1
                           )
                       END AS company_logo_url,
                       (
                           SELECT count(*)
                           FROM public.scenario s
                           JOIN public.scenario_version v ON v.id = s.current_version_id
                           WHERE s.enterprise_id = e.id
                             AND s.availability_status = 'AVAILABLE'
                             AND v.status = 'PUBLISHED'
                       ) AS open_job_count,
                       f.created_at
                FROM public.student_company_follow f
                JOIN public.enterprise e ON e.id = f.enterprise_id
                LEFT JOIN public.company_profile p ON p.enterprise_id = e.id
                WHERE f.student_id = ?
                  AND e.verification_status = 'VERIFIED'
                  AND e.publishing_status = 'ENABLED'
                ORDER BY f.created_at DESC, e.id DESC
                """,
                (r, n) ->
                        new FollowedCompany(
                                r.getString(1),
                                r.getString(2),
                                r.getString(3),
                                r.getString(4),
                                r.getString(5),
                                r.getString(6),
                                r.getBoolean(7),
                                r.getString(8),
                                r.getLong(9),
                                r.getTimestamp(10).toInstant()),
                student);
    }

    public boolean isFollowed(long student, long enterprise) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT 1 FROM public.student_company_follow WHERE student_id=? AND enterprise_id=?)",
                        Boolean.class,
                        student,
                        enterprise));
    }

    public int followedCount(long student) {
        Integer count =
                jdbc.queryForObject(
                        """
                        SELECT count(*)
                        FROM public.student_company_follow f
                        JOIN public.enterprise e ON e.id = f.enterprise_id
                        WHERE f.student_id = ?
                          AND e.verification_status = 'VERIFIED'
                          AND e.publishing_status = 'ENABLED'
                        """,
                        Integer.class,
                        student);
        return count == null ? 0 : count;
    }

    public boolean followVerified(long student, long enterprise) {
        return jdbc.update(
                        """
                        INSERT INTO public.student_company_follow(student_id, enterprise_id)
                        SELECT ?, e.id
                        FROM public.enterprise e
                        WHERE e.id = ?
                          AND e.verification_status = 'VERIFIED'
                          AND e.publishing_status = 'ENABLED'
                        ON CONFLICT (student_id, enterprise_id) DO NOTHING
                        """,
                        student,
                        enterprise)
                == 1;
    }

    public void unfollow(long student, long enterprise) {
        jdbc.update(
                "DELETE FROM public.student_company_follow WHERE student_id=? AND enterprise_id=?",
                student,
                enterprise);
    }
}
