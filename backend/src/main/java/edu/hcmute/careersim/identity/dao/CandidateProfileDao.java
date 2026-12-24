package edu.hcmute.careersim.identity.dao;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.*;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class CandidateProfileDao {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    public record StoredCv(Cv cv, long file) {}

    public Details get(long student) {
        return jdbc
                .query(
                        """
                SELECT headline,about,skills,projects,avatar_id,cover_id,public_key,show_activity,show_quizzes,revision,
                       location,contact_email,show_contact_email,extra_sections,COALESCE(to_jsonb(candidate_profile)->>'phone','')
                FROM public.candidate_profile WHERE student_id=?
                """,
                        (r, n) -> details(r),
                        student)
                .stream()
                .findFirst()
                .orElseGet(
                        () ->
                                new Details(
                                        "", "", List.of(), List.of(), null, null, null, false,
                                        false, 0, "", "", false, List.of(), "", List.of(),
                                        List.of()));
    }

    private Details details(ResultSet r) throws SQLException {
        try {
            ParsedExtraSections parsedExtras =
                    CandidateProfileContracts.splitExtraSections(json, r.getString(14));
            return new Details(
                    r.getString(1),
                    r.getString(2),
                    json.readValue(r.getString(3), new TypeReference<List<String>>() {}),
                    json.readValue(r.getString(4), new TypeReference<List<Project>>() {}),
                    r.getString(5),
                    r.getString(6),
                    r.getObject(7, UUID.class),
                    r.getBoolean(8),
                    r.getBoolean(9),
                    r.getLong(10),
                    r.getString(11),
                    r.getString(12),
                    r.getBoolean(13),
                    parsedExtras.sections(),
                    r.getString(15) == null ? "" : r.getString(15),
                    parsedExtras.links(),
                    parsedExtras.credentials());
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("Stored profile is invalid", e);
        }
    }

    public long sharedOwner(UUID key) {
        return jdbc
                .query(
                        """
                SELECT p.student_id FROM public.candidate_profile p
                JOIN public.app_users u ON u.id=p.student_id
                WHERE p.public_key=? AND u.role='STUDENT' AND u.status='ACTIVE'
                """,
                        (r, n) -> r.getLong(1),
                        key)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Profile unavailable."));
    }

    public void save(long student, Edit edit, Long avatar, Long cover, UUID key, Details current) {
        jdbc.update(
                """
                UPDATE public.app_users SET display_name=?,row_version=row_version+1,updated_at=CURRENT_TIMESTAMP
                WHERE id=? AND display_name<>?
                """,
                edit.displayName().strip(),
                student,
                edit.displayName().strip());
        String phone =
                edit.phone() == null
                        ? (current.phone() == null ? "" : current.phone())
                        : edit.phone().strip();
        jdbc.update(
                """
                INSERT INTO public.candidate_profile
                (student_id,headline,about,skills,projects,avatar_id,cover_id,public_key,show_activity,show_quizzes,
                 location,contact_email,show_contact_email,extra_sections,phone,revision)
                VALUES (?,?,?,CAST(? AS jsonb),CAST(? AS jsonb),?,?,?,?,?,?,?,?,CAST(? AS jsonb),?,1)
                ON CONFLICT(student_id) DO UPDATE SET headline=excluded.headline,about=excluded.about,
                skills=excluded.skills,projects=excluded.projects,avatar_id=excluded.avatar_id,cover_id=excluded.cover_id,
                public_key=excluded.public_key,show_activity=excluded.show_activity,show_quizzes=excluded.show_quizzes,
                location=excluded.location,contact_email=excluded.contact_email,show_contact_email=excluded.show_contact_email,
                extra_sections=excluded.extra_sections,phone=excluded.phone,revision=candidate_profile.revision+1
                """,
                student,
                edit.headline(),
                edit.about(),
                CoreValues.write(edit.skills()),
                CoreValues.write(edit.projects()),
                avatar,
                cover,
                key,
                edit.showActivity(),
                edit.showQuizzes(),
                edit.location() == null ? current.location() : edit.location().strip(),
                edit.contactEmail() == null ? current.contactEmail() : edit.contactEmail().strip(),
                edit.showContactEmail() == null
                        ? current.showContactEmail()
                        : edit.showContactEmail(),
                serializeExtraSections(
                        edit.extraSections() == null
                                ? current.extraSections()
                                : edit.extraSections(),
                        edit.links() == null ? current.links() : edit.links(),
                        edit.credentials() == null ? current.credentials() : edit.credentials()),
                phone);
    }

    private static String serializeExtraSections(
            List<Section> sections, List<ProfileLink> links, List<Credential> credentials) {
        List<ProfileLink> safeLinks = links == null ? List.of() : links;
        List<Credential> safeCreds = credentials == null ? List.of() : credentials;
        int reserved = (safeLinks.isEmpty() ? 0 : 1) + (safeCreds.isEmpty() ? 0 : 1);
        int maxSections = Math.max(0, 6 - reserved);
        List<Object> serialized = new ArrayList<>();
        if (sections != null) {
            sections.stream().limit(maxSections).forEach(serialized::add);
        }
        if (!safeLinks.isEmpty()) {
            serialized.add(
                    Map.of(
                            "kind",
                            CandidateProfileContracts.PROFILE_LINKS_KIND,
                            "items",
                            safeLinks.stream().limit(8).toList()));
        }
        if (!safeCreds.isEmpty()) {
            serialized.add(
                    Map.of(
                            "kind",
                            CandidateProfileContracts.PROFILE_CREDENTIALS_KIND,
                            "items",
                            safeCreds.stream().limit(10).toList()));
        }
        return CoreValues.write(serialized);
    }

    private static StoredCv cv(ResultSet r, int n) throws SQLException {
        return new StoredCv(
                new Cv(
                        r.getString("id"),
                        r.getString("title"),
                        r.getBoolean("is_default"),
                        r.getBoolean("is_visible"),
                        r.getLong("revision")),
                r.getLong("file_id"));
    }

    public List<Cv> cvs(long student) {
        return jdbc
                .query(
                        """
                SELECT * FROM public.candidate_cv
                WHERE student_id=? AND removed_at IS NULL ORDER BY is_default DESC,id
                """,
                        CandidateProfileDao::cv,
                        student)
                .stream()
                .map(StoredCv::cv)
                .toList();
    }

    public StoredCv cv(long student, long id) {
        return jdbc
                .query(
                        """
                SELECT * FROM public.candidate_cv WHERE student_id=? AND id=? AND removed_at IS NULL
                """,
                        CandidateProfileDao::cv,
                        student,
                        id)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("CV unavailable."));
    }

    public void clearDefault(long student, long except) {
        jdbc.update(
                """
                UPDATE public.candidate_cv SET is_default=false,revision=revision+1
                WHERE student_id=? AND id<>? AND removed_at IS NULL AND is_default
                """,
                student,
                except);
    }

    public long add(long student, long file, String title, boolean visible, boolean defaultCv) {
        return jdbc.queryForObject(
                """
                INSERT INTO public.candidate_cv(student_id,file_id,title,is_visible,is_default)
                VALUES (?,?,?,?,?) RETURNING id
                """,
                Long.class,
                student,
                file,
                title,
                visible,
                defaultCv);
    }

    public void update(
            long student, long id, long file, String title, boolean visible, boolean defaultCv) {
        jdbc.update(
                """
                UPDATE public.candidate_cv SET file_id=?,title=?,is_visible=?,is_default=?,revision=revision+1
                WHERE student_id=? AND id=? AND removed_at IS NULL
                """,
                file,
                title,
                visible,
                defaultCv,
                student,
                id);
    }

    public void remove(long student, long id) {
        jdbc.update(
                """
                UPDATE public.candidate_cv SET removed_at=CURRENT_TIMESTAMP,is_default=false,is_visible=false,
                revision=revision+1 WHERE student_id=? AND id=? AND removed_at IS NULL
                """,
                student,
                id);
        jdbc.update(
                """
                UPDATE public.candidate_cv SET is_default=true,revision=revision+1 WHERE id=(
                    SELECT id FROM public.candidate_cv WHERE student_id=? AND removed_at IS NULL ORDER BY id LIMIT 1
                ) AND NOT EXISTS (SELECT 1 FROM public.candidate_cv WHERE student_id=? AND is_default)
                """,
                student,
                student);
    }
}
