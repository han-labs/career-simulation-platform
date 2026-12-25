package edu.hcmute.careersim.guidance.recommendation.dao;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateJob;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateSignals;
import edu.hcmute.careersim.identity.access.ConsentAccess;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Read-only evidence collector for hybrid 3-tier job recommendations and fit previews. */
@Repository
public class RecommendationEvidenceDao {
    private static final Logger log = LoggerFactory.getLogger(RecommendationEvidenceDao.class);
    private static final int MAX_CV_EXTRACT_CHARS = 8000;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final FileAssetService fileAssets;
    private final ConsentAccess consents;

    @Autowired
    public RecommendationEvidenceDao(
            JdbcTemplate jdbc,
            ObjectMapper json,
            @Autowired(required = false) FileAssetService fileAssets,
            @Autowired(required = false) ConsentAccess consents) {
        this.jdbc = jdbc;
        this.json = json;
        this.fileAssets = fileAssets;
        this.consents = consents;
    }

    public CandidateSignals loadSignals(long studentId) {
        ProfileSnapshot profile = loadProfileSnapshot(studentId);
        CvSnapshot cv = loadDefaultCv(studentId);
        List<String> topRiasec = loadTopRiasec(studentId);
        MemorySnapshot memory = loadEnabledMemory(studentId);
        Set<Long> followed =
                new LinkedHashSet<>(
                        jdbc.queryForList(
                                "SELECT enterprise_id FROM public.student_company_follow WHERE student_id = ?",
                                Long.class,
                                studentId));
        Set<Long> saved =
                new LinkedHashSet<>(
                        jdbc.queryForList(
                                "SELECT scenario_id FROM public.candidate_saved_scenario WHERE student_id = ?",
                                Long.class,
                                studentId));
        Set<Long> applied = new LinkedHashSet<>();
        Set<String> completedTracks = new LinkedHashSet<>();
        jdbc.query(
                """
                SELECT DISTINCT sv.scenario_id, se.status, sv.career_track
                FROM public.simulation_enrollment se
                JOIN public.scenario_version sv ON sv.id = se.scenario_version_id
                WHERE se.student_id = ?
                """,
                r -> {
                    applied.add(r.getLong("scenario_id"));
                    if ("COMPLETED".equals(r.getString("status"))) {
                        String track = r.getString("career_track");
                        if (track != null && !track.isBlank()) {
                            completedTracks.add(track);
                        }
                    }
                },
                studentId);

        return new CandidateSignals(
                profile.skills(),
                profile.headline(),
                profile.about(),
                profile.projects(),
                profile.major(),
                profile.educationLevel(),
                profile.graduationYear(),
                profile.location(),
                profile.careerGoal(),
                profile.declaredInterests(),
                cv.text(),
                cv.hasCv(),
                topRiasec,
                !topRiasec.isEmpty(),
                memory.enabled(),
                memory.goal(),
                memory.preferredRole(),
                memory.preferredLocation(),
                followed,
                saved,
                completedTracks,
                applied);
    }

    public List<CandidateJob> loadOpenJobs() {
        return jdbc.query(
                """
                SELECT s.id AS scenario_id,
                       sv.id AS scenario_version_id,
                       s.slug,
                       COALESCE(NULLIF(BTRIM(sv.target_role), ''), sv.title) AS title,
                       e.name AS company_name,
                       e.id AS company_id,
                       sv.location,
                       sv.work_mode,
                       sv.experience_level,
                       sv.experience_mode,
                       sv.target_role,
                       sv.career_track,
                       sv.difficulty,
                       sv.summary,
                       sv.job_description,
                       sv.skills_json::text AS skills_json,
                       sv.salary_min,
                       sv.salary_max,
                       sv.salary_currency,
                       sv.salary_negotiable,
                       sv.estimated_minutes,
                       sv.application_deadline,
                       sv.published_at,
                       sv.translations::text AS translations_json,
                       EXISTS(
                           SELECT 1 FROM public.simulation_task st
                           WHERE st.scenario_version_id = sv.id
                       ) AS has_explore_tasks
                FROM public.scenario s
                JOIN public.scenario_version sv ON sv.id = s.current_version_id
                JOIN public.enterprise e ON e.id = s.enterprise_id
                WHERE s.availability_status = 'AVAILABLE'
                  AND sv.status = 'PUBLISHED'
                ORDER BY sv.published_at DESC NULLS LAST, s.id DESC
                LIMIT 100
                """,
                this::mapJob);
    }

    public Optional<CandidateJob> loadJobBySlug(String slug) {
        if (slug == null || slug.isBlank()) return Optional.empty();
        return jdbc
                .query(
                        """
                SELECT s.id AS scenario_id,
                       sv.id AS scenario_version_id,
                       s.slug,
                       COALESCE(NULLIF(BTRIM(sv.target_role), ''), sv.title) AS title,
                       e.name AS company_name,
                       e.id AS company_id,
                       sv.location,
                       sv.work_mode,
                       sv.experience_level,
                       sv.experience_mode,
                       sv.target_role,
                       sv.career_track,
                       sv.difficulty,
                       sv.summary,
                       sv.job_description,
                       sv.skills_json::text AS skills_json,
                       sv.salary_min,
                       sv.salary_max,
                       sv.salary_currency,
                       sv.salary_negotiable,
                       sv.estimated_minutes,
                       sv.application_deadline,
                       sv.published_at,
                       sv.translations::text AS translations_json,
                       EXISTS(
                           SELECT 1 FROM public.simulation_task st
                           WHERE st.scenario_version_id = sv.id
                       ) AS has_explore_tasks
                FROM public.scenario s
                JOIN public.scenario_version sv ON sv.id = s.current_version_id
                JOIN public.enterprise e ON e.id = s.enterprise_id
                WHERE s.slug = ?
                  AND s.availability_status = 'AVAILABLE'
                  AND sv.status = 'PUBLISHED'
                """,
                        this::mapJob,
                        slug.strip())
                .stream()
                .findFirst();
    }

    public boolean hasExternalAiConsent(long studentId, String providerLower) {
        if (consents != null
                && providerLower != null
                && !providerLower.isBlank()
                && consents.effective(studentId, "EXTERNAL_AI", "provider:" + providerLower)) {
            return true;
        }
        try {
            Boolean active =
                    jdbc.queryForObject(
                            """
                    SELECT EXISTS(
                        SELECT 1
                        FROM public.consent_grant g
                        JOIN public.app_users u ON u.id = g.user_id
                        WHERE g.user_id = ?
                          AND u.status = 'ACTIVE'
                          AND g.purpose = 'EXTERNAL_AI'
                          AND g.confirmed_at <= CURRENT_TIMESTAMP
                          AND g.revoked_at IS NULL
                          AND (g.expires_at IS NULL OR g.expires_at > CURRENT_TIMESTAMP)
                    )
                    """,
                            Boolean.class,
                            studentId);
            return Boolean.TRUE.equals(active);
        } catch (Exception ex) {
            return false;
        }
    }

    private CandidateJob mapJob(ResultSet r, int n) throws SQLException {
        Long salaryMin = r.getObject("salary_min") == null ? null : r.getLong("salary_min");
        Long salaryMax = r.getObject("salary_max") == null ? null : r.getLong("salary_max");
        Timestamp deadlineTs = r.getTimestamp("application_deadline");
        Timestamp publishedTs = r.getTimestamp("published_at");
        return new CandidateJob(
                r.getLong("scenario_id"),
                r.getLong("scenario_version_id"),
                r.getString("slug"),
                r.getString("title"),
                r.getString("company_name"),
                r.getLong("company_id"),
                r.getString("location"),
                r.getString("work_mode"),
                r.getString("experience_level"),
                r.getString("experience_mode"),
                r.getString("target_role"),
                r.getString("career_track"),
                r.getString("difficulty"),
                r.getString("summary"),
                r.getString("job_description"),
                parseStringList(r.getString("skills_json")),
                salaryMin,
                salaryMax,
                r.getString("salary_currency"),
                r.getBoolean("salary_negotiable"),
                r.getInt("estimated_minutes"),
                deadlineTs == null ? null : deadlineTs.toInstant(),
                publishedTs == null ? null : publishedTs.toInstant(),
                r.getBoolean("has_explore_tasks"),
                parseJson(r.getString("translations_json")));
    }

    private record ProfileSnapshot(
            List<String> skills,
            String headline,
            String about,
            List<String> projects,
            String major,
            String educationLevel,
            Integer graduationYear,
            String location,
            String careerGoal,
            List<String> declaredInterests) {}

    private ProfileSnapshot loadProfileSnapshot(long studentId) {
        return jdbc
                .query(
                        """
                SELECT sp.major,
                       sp.education_level,
                       sp.graduation_year,
                       sp.career_goal,
                       sp.declared_interests::text AS interests_json,
                       COALESCE(cp.headline, '') AS headline,
                       COALESCE(cp.about, '') AS about,
                       COALESCE(cp.location, '') AS location,
                       COALESCE(cp.skills::text, '[]') AS skills_json,
                       COALESCE(cp.projects::text, '[]') AS projects_json
                FROM public.student_profiles sp
                LEFT JOIN public.candidate_profile cp ON cp.student_id = sp.user_id
                WHERE sp.user_id = ?
                """,
                        (r, n) -> {
                            Integer gradYear =
                                    r.getObject("graduation_year") == null
                                            ? null
                                            : ((Number) r.getObject("graduation_year")).intValue();
                            List<String> projectTitles = new ArrayList<>();
                            JsonNode projNode = parseJson(r.getString("projects_json"));
                            if (projNode.isArray()) {
                                for (JsonNode p : projNode) {
                                    String t = p.path("title").asText("").strip();
                                    String d = p.path("summary").asText("").strip();
                                    if (!t.isBlank()) projectTitles.add(t + " " + d);
                                }
                            }
                            return new ProfileSnapshot(
                                    parseStringList(r.getString("skills_json")),
                                    r.getString("headline"),
                                    r.getString("about"),
                                    projectTitles,
                                    r.getString("major"),
                                    r.getString("education_level"),
                                    gradYear,
                                    r.getString("location"),
                                    r.getString("career_goal"),
                                    parseStringList(r.getString("interests_json")));
                        },
                        studentId)
                .stream()
                .findFirst()
                .orElse(
                        new ProfileSnapshot(
                                List.of(), "", "", List.of(), "", "", null, "", "", List.of()));
    }

    private record CvSnapshot(boolean hasCv, String text) {}

    private CvSnapshot loadDefaultCv(long studentId) {
        List<Long> fileIds =
                jdbc.queryForList(
                        """
                SELECT file_id
                FROM public.candidate_cv
                WHERE student_id = ? AND removed_at IS NULL
                ORDER BY is_default DESC, id ASC
                LIMIT 1
                """,
                        Long.class,
                        studentId);
        if (fileIds.isEmpty()) {
            return new CvSnapshot(false, "");
        }
        Long fileId = fileIds.get(0);
        if (fileAssets == null || fileId == null) {
            return new CvSnapshot(true, "");
        }
        try {
            var download = fileAssets.readAssociated(fileId);
            String mime =
                    download.asset().mimeType() == null
                            ? ""
                            : download.asset().mimeType().toLowerCase(Locale.ROOT);
            if (mime.contains("pdf") || mime.isBlank() || "application/octet-stream".equals(mime)) {
                try (PDDocument doc = Loader.loadPDF(download.bytes())) {
                    PDFTextStripper stripper = new PDFTextStripper();
                    stripper.setSortByPosition(true);
                    String raw = stripper.getText(doc);
                    String clean =
                            JobRecommendationEngine.redactPii(
                                    raw == null ? "" : raw.replaceAll("\\s+", " ").strip());
                    if (clean.length() > MAX_CV_EXTRACT_CHARS) {
                        clean = clean.substring(0, MAX_CV_EXTRACT_CHARS);
                    }
                    return new CvSnapshot(true, clean);
                }
            }
        } catch (Exception ex) {
            log.debug("Unable to extract CV PDF text for fileId={}: {}", fileId, ex.getMessage());
        }
        return new CvSnapshot(true, "");
    }

    private List<String> loadTopRiasec(long studentId) {
        List<String> rows =
                jdbc.queryForList(
                        """
                SELECT r.result_data::text
                FROM public.assessment_result r
                JOIN public.assessment_attempt a ON a.id = r.attempt_id
                JOIN public.assessment_version v ON v.id = a.assessment_version_id
                JOIN public.assessment_type t ON t.id = v.assessment_type_id
                WHERE a.student_id = ?
                  AND a.status = 'SUBMITTED'
                  AND (UPPER(t.code) LIKE '%RIASEC%' OR LOWER(r.evaluator_key) LIKE 'riasec%')
                ORDER BY a.submitted_at DESC, a.id DESC
                LIMIT 1
                """,
                        String.class, studentId);
        if (rows.isEmpty()) {
            return List.of();
        }
        JsonNode data = parseJson(rows.get(0));
        List<String> top = new ArrayList<>();
        for (JsonNode item : data.path("topDimensions")) {
            if (item.isTextual() && !item.asText().isBlank()) {
                top.add(item.asText().trim().toUpperCase(Locale.ROOT));
            }
        }
        if (top.isEmpty()) {
            List<JsonNode> dims = new ArrayList<>();
            data.path("dimensions").forEach(dims::add);
            dims.sort(Comparator.comparingInt((JsonNode n) -> n.path("raw").asInt(0)).reversed());
            for (int i = 0; i < Math.min(3, dims.size()); i++) {
                String code = dims.get(i).path("code").asText("").trim().toUpperCase(Locale.ROOT);
                if (!code.isEmpty()) top.add(code);
            }
        }
        return List.copyOf(top);
    }

    private record MemorySnapshot(
            boolean enabled, String goal, String preferredRole, String preferredLocation) {}

    private MemorySnapshot loadEnabledMemory(long studentId) {
        return jdbc
                .query(
                        """
                SELECT enabled, goal, preferred_role, preferred_location
                FROM public.agent_applicant_memory
                WHERE owner_user_id = ? AND enabled = true
                ORDER BY revision DESC
                LIMIT 1
                """,
                        (r, n) ->
                                new MemorySnapshot(
                                        r.getBoolean("enabled"),
                                        r.getString("goal"),
                                        r.getString("preferred_role"),
                                        r.getString("preferred_location")),
                        studentId)
                .stream()
                .findFirst()
                .orElse(new MemorySnapshot(false, "", "", ""));
    }

    private List<String> parseStringList(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) return List.of();
        try {
            return json.readValue(rawJson, new TypeReference<List<String>>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private JsonNode parseJson(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) return CoreValues.tree(Map.of());
        try {
            return json.readTree(rawJson);
        } catch (Exception ex) {
            return CoreValues.tree(Map.of());
        }
    }
}
