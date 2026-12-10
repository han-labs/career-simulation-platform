package edu.hcmute.careersim.enterprise.dao;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.enterprise.dto.CompanyProfileContracts.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class CompanyProfileDao {
    private final JdbcTemplate jdbc;

    public Owner get(long enterprise) {
        return jdbc
                .query(
                        """
                SELECT e.id,e.name,coalesce(p.about,e.description,''),coalesce(p.industry,''),
                       coalesce(p.location,''),coalesce(p.website,''),p.logo_id,p.cover_id,
                       e.verification_status='VERIFIED',coalesce(p.revision,0),coalesce(p.company_size,''),
                       (SELECT count(*) FROM public.student_company_follow f WHERE f.enterprise_id=e.id)
                FROM public.enterprise e LEFT JOIN public.company_profile p ON p.enterprise_id=e.id
                WHERE e.id=?
                """,
                        (r, n) ->
                                new Owner(
                                        r.getString(1),
                                        r.getString(2),
                                        r.getString(3),
                                        r.getString(4),
                                        r.getString(5),
                                        r.getString(6),
                                        r.getString(7),
                                        r.getString(8),
                                        r.getBoolean(9),
                                        r.getLong(10),
                                        r.getString(11),
                                        r.getLong(12)),
                        enterprise)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Company profile unavailable."));
    }

    public void lock(long enterprise) {
        jdbc.queryForObject(
                "SELECT id FROM public.enterprise WHERE id=? FOR UPDATE", Long.class, enterprise);
    }

    public void save(long enterprise, Edit edit, String website, Long logo, Long cover) {
        jdbc.update(
                """
                INSERT INTO public.company_profile(enterprise_id,about,industry,location,website,logo_id,cover_id,revision,company_size)
                VALUES (?,?,?,?,?,?,?,1,coalesce(?,''))
                ON CONFLICT(enterprise_id) DO UPDATE SET about=excluded.about,industry=excluded.industry,
                location=excluded.location,website=excluded.website,logo_id=excluded.logo_id,cover_id=excluded.cover_id,
                revision=company_profile.revision+1,company_size=coalesce(?,company_profile.company_size)
                """,
                enterprise,
                edit.about(),
                edit.industry(),
                edit.location(),
                website,
                logo,
                cover,
                edit.companySize(),
                edit.companySize());
    }
}
