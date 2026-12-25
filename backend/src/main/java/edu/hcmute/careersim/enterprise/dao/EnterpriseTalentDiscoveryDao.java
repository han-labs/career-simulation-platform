package edu.hcmute.careersim.enterprise.dao;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.domain.TalentDiscoveryMatcher;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.OpenJobOption;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SharedCvRef;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Credential;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Persistence projection for Opt-In Enterprise Talent Discovery. NEVER queries or projects private
 * emails, phones, addresses, passwords, or non-visible CVs.
 */
@Repository
public class EnterpriseTalentDiscoveryDao {
    private static final Logger log = LoggerFactory.getLogger(EnterpriseTalentDiscoveryDao.class);
    private static final int MAX_CV_TEXT_CHARS = 6000;
    private static final int MAX_CV_TEXT_CACHE_ENTRIES = 256;

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final FileAssetService fileAssets;
    private final Map<String, String> cvTextCache =
            Collections.synchronizedMap(
                    new LinkedHashMap<>(64, 0.75f, true) {
                        @Override
                        protected boolean removeEldestEntry(Map.Entry<String, String> eldest) {
                            return size() > MAX_CV_TEXT_CACHE_ENTRIES;
                        }
                    });

    private record PrimaryCvFile(long fileId, String checksum) {}

    public EnterpriseTalentDiscoveryDao(JdbcTemplate jdbc, ObjectMapper json) {
        this(jdbc, json, null);
    }

    @Autowired
    public EnterpriseTalentDiscoveryDao(
            JdbcTemplate jdbc,
            ObjectMapper json,
            @Autowired(required = false) FileAssetService fileAssets) {
        this.jdbc = jdbc;
        this.json = json;
        this.fileAssets = fileAssets;
    }

    public record ScenarioSummaryRow(
            long scenarioId,
            long enterpriseId,
            String availabilityStatus,
            String versionStatus,
            String slug,
            String title,
            String targetRole,
            String careerTrack,
            String jobDescription,
            List<String> skillsJson,
            List<String> taskSkills,
            Instant applicationDeadline) {
        public ScenarioSummaryRow(
                long scenarioId,
                long enterpriseId,
                String availabilityStatus,
                String versionStatus,
                String slug,
                String title,
                String targetRole,
                String careerTrack,
                String jobDescription,
                List<String> skillsJson,
                List<String> taskSkills) {
            this(
                    scenarioId,
                    enterpriseId,
                    availabilityStatus,
                    versionStatus,
                    slug,
                    title,
                    targetRole,
                    careerTrack,
                    jobDescription,
                    skillsJson,
                    taskSkills,
                    null);
        }

        public boolean isOpenAndUnexpired(Instant now) {
            return "AVAILABLE".equals(availabilityStatus)
                    && "PUBLISHED".equals(versionStatus)
                    && (applicationDeadline == null || !applicationDeadline.isBefore(now));
        }
    }

    public record OptInCandidateRow(
            long studentId,
            UUID publicKey,
            String displayName,
            String headline,
            String about,
            String schoolName,
            String educationLevel,
            String major,
            Integer graduationYear,
            String location,
            boolean hasAvatar,
            List<String> skills,
            List<String> projectTexts,
            int projectCount,
            boolean showActivity,
            boolean showQuizzes,
            Instant updatedAt,
            List<SharedCvRef> sharedCvs,
            List<ProfileLink> links,
            String defaultSharedCvText,
            List<Credential> credentials) {
        public OptInCandidateRow(
                long studentId,
                UUID publicKey,
                String displayName,
                String headline,
                String about,
                String schoolName,
                String educationLevel,
                String major,
                Integer graduationYear,
                String location,
                boolean hasAvatar,
                List<String> skills,
                List<String> projectTexts,
                int projectCount,
                boolean showActivity,
                boolean showQuizzes,
                Instant updatedAt,
                List<SharedCvRef> sharedCvs) {
            this(
                    studentId,
                    publicKey,
                    displayName,
                    headline,
                    about,
                    schoolName,
                    educationLevel,
                    major,
                    graduationYear,
                    location,
                    hasAvatar,
                    skills,
                    projectTexts,
                    projectCount,
                    showActivity,
                    showQuizzes,
                    updatedAt,
                    sharedCvs,
                    List.of(),
                    "",
                    List.of());
        }

        public OptInCandidateRow(
                long studentId,
                UUID publicKey,
                String displayName,
                String headline,
                String about,
                String schoolName,
                String educationLevel,
                String major,
                Integer graduationYear,
                String location,
                boolean hasAvatar,
                List<String> skills,
                List<String> projectTexts,
                int projectCount,
                boolean showActivity,
                boolean showQuizzes,
                Instant updatedAt,
                List<SharedCvRef> sharedCvs,
                List<ProfileLink> links,
                String defaultSharedCvText) {
            this(
                    studentId,
                    publicKey,
                    displayName,
                    headline,
                    about,
                    schoolName,
                    educationLevel,
                    major,
                    graduationYear,
                    location,
                    hasAvatar,
                    skills,
                    projectTexts,
                    projectCount,
                    showActivity,
                    showQuizzes,
                    updatedAt,
                    sharedCvs,
                    links,
                    defaultSharedCvText,
                    List.of());
        }
    }

    public record OptInTarget(long studentId, String displayName) {}

    public Optional<ScenarioSummaryRow> findOwnedScenario(long scenarioId) {
        var base =
                jdbc
                        .query(
                                """
                                SELECT s.id,
                                       s.enterprise_id,
                                       s.availability_status,
                                       COALESCE(v.status, '') AS version_status,
                                       s.slug,
                                       COALESCE(
                                               NULLIF(BTRIM(v.target_role), ''),
                                               COALESCE(v.title, '')) AS title,
                                       COALESCE(v.target_role, '') AS target_role,
                                       COALESCE(v.career_track, '') AS career_track,
                                       COALESCE(to_jsonb(v)->>'job_description', '') AS job_description,
                                       COALESCE(to_jsonb(v)->'skills_json', '[]'::jsonb)::text AS skills_json,
                                       v.application_deadline,
                                       v.id AS version_id
                                FROM public.scenario s
                                LEFT JOIN public.scenario_version v
                                  ON v.id = COALESCE(
                                      s.current_version_id,
                                      (SELECT v2.id
                                       FROM public.scenario_version v2
                                       WHERE v2.scenario_id = s.id
                                       ORDER BY v2.version_number DESC, v2.id DESC
                                       LIMIT 1)
                                  )
                                WHERE s.id = ?
                                """,
                                (r, n) ->
                                        Map.ofEntries(
                                                Map.entry("scenarioId", r.getLong("id")),
                                                Map.entry(
                                                        "enterpriseId", r.getLong("enterprise_id")),
                                                Map.entry(
                                                        "availabilityStatus",
                                                        r.getString("availability_status")),
                                                Map.entry(
                                                        "versionStatus",
                                                        r.getString("version_status")),
                                                Map.entry("slug", r.getString("slug")),
                                                Map.entry("title", r.getString("title")),
                                                Map.entry("targetRole", r.getString("target_role")),
                                                Map.entry(
                                                        "careerTrack", r.getString("career_track")),
                                                Map.entry(
                                                        "jobDescription",
                                                        r.getString("job_description")),
                                                Map.entry("skillsJson", r.getString("skills_json")),
                                                Map.entry(
                                                        "applicationDeadline",
                                                        Optional.ofNullable(
                                                                        r.getTimestamp(
                                                                                "application_deadline"))
                                                                .map(Timestamp::toInstant)),
                                                Map.entry(
                                                        "versionId",
                                                        r.getObject("version_id", Long.class)
                                                                        == null
                                                                ? 0L
                                                                : r.getLong("version_id"))),
                                scenarioId)
                        .stream()
                        .findFirst();
        if (base.isEmpty()) {
            return Optional.empty();
        }
        var row = base.get();
        long versionId = (Long) row.get("versionId");
        List<String> taskSkills =
                versionId > 0L
                        ? jdbc.queryForList(
                                """
                                SELECT DISTINCT cs.name
                                FROM public.simulation_task st
                                JOIN public.task_skill ts ON ts.task_id = st.id
                                JOIN public.career_skill cs ON cs.id = ts.skill_id
                                WHERE st.scenario_version_id = ?
                                ORDER BY cs.name ASC
                                """,
                                String.class,
                                versionId)
                        : List.of();
        return Optional.of(
                new ScenarioSummaryRow(
                        (Long) row.get("scenarioId"),
                        (Long) row.get("enterpriseId"),
                        (String) row.get("availabilityStatus"),
                        (String) row.get("versionStatus"),
                        (String) row.get("slug"),
                        (String) row.get("title"),
                        (String) row.get("targetRole"),
                        (String) row.get("careerTrack"),
                        (String) row.get("jobDescription"),
                        readStringList((String) row.get("skillsJson")),
                        taskSkills,
                        ((Optional<?>) row.get("applicationDeadline"))
                                .map(Instant.class::cast)
                                .orElse(null)));
    }

    public List<OpenJobOption> findOpenPublishedScenarios(long enterpriseId) {
        record BaseOpenJob(
                long scenarioId,
                long versionId,
                String title,
                String targetRole,
                String careerTrack,
                Instant applicationDeadline,
                String jobDescription,
                String skillsJson) {}

        List<BaseOpenJob> jobs =
                jdbc.query(
                        """
                        SELECT s.id AS scenario_id,
                               v.id AS version_id,
                               COALESCE(
                                       NULLIF(BTRIM(v.target_role), ''),
                                       COALESCE(v.title, '')) AS title,
                               COALESCE(v.target_role, '') AS target_role,
                               COALESCE(v.career_track, '') AS career_track,
                               v.application_deadline,
                               COALESCE(to_jsonb(v)->>'job_description', '') AS job_description,
                               COALESCE(to_jsonb(v)->'skills_json', '[]'::jsonb)::text AS skills_json
                        FROM public.scenario s
                        JOIN public.scenario_version v
                          ON v.id = COALESCE(
                              s.current_version_id,
                              (SELECT v2.id
                               FROM public.scenario_version v2
                               WHERE v2.scenario_id = s.id
                                 AND v2.status = 'PUBLISHED'
                               ORDER BY v2.version_number DESC, v2.id DESC
                               LIMIT 1)
                          )
                        WHERE s.enterprise_id = ?
                          AND s.availability_status = 'AVAILABLE'
                          AND v.status = 'PUBLISHED'
                          AND (v.application_deadline IS NULL OR v.application_deadline >= CURRENT_TIMESTAMP)
                        ORDER BY s.updated_at DESC, s.id DESC
                        """,
                        (r, n) -> {
                            Timestamp deadline = r.getTimestamp("application_deadline");
                            return new BaseOpenJob(
                                    r.getLong("scenario_id"),
                                    r.getLong("version_id"),
                                    r.getString("title"),
                                    r.getString("target_role"),
                                    r.getString("career_track"),
                                    deadline == null ? null : deadline.toInstant(),
                                    r.getString("job_description"),
                                    r.getString("skills_json"));
                        },
                        enterpriseId);

        if (jobs.isEmpty()) {
            return List.of();
        }

        Long[] versionIds = jobs.stream().map(BaseOpenJob::versionId).toArray(Long[]::new);
        Map<Long, List<String>> taskSkillsByVersion = new HashMap<>();
        jdbc.query(
                """
                SELECT DISTINCT st.scenario_version_id, cs.name
                FROM public.simulation_task st
                JOIN public.task_skill ts ON ts.task_id = st.id
                JOIN public.career_skill cs ON cs.id = ts.skill_id
                WHERE st.scenario_version_id = ANY(?::bigint[])
                ORDER BY cs.name ASC
                """,
                rs -> {
                    taskSkillsByVersion
                            .computeIfAbsent(
                                    rs.getLong("scenario_version_id"), ignored -> new ArrayList<>())
                            .add(rs.getString("name"));
                },
                (Object) versionIds);

        return jobs.stream()
                .map(
                        j -> {
                            int skillCount =
                                    TalentDiscoveryMatcher.extractRequiredSkills(
                                                    readStringList(j.skillsJson()),
                                                    taskSkillsByVersion.getOrDefault(
                                                            j.versionId(), List.of()),
                                                    j.title(),
                                                    j.targetRole(),
                                                    j.careerTrack(),
                                                    j.jobDescription())
                                            .size();
                            return new OpenJobOption(
                                    Long.toString(j.scenarioId()),
                                    j.title(),
                                    j.targetRole(),
                                    j.careerTrack(),
                                    j.applicationDeadline(),
                                    skillCount);
                        })
                .toList();
    }

    public List<OptInCandidateRow> findOptInCandidates() {
        record BaseCandidate(
                long studentId,
                UUID publicKey,
                String displayName,
                String headline,
                String about,
                String schoolName,
                String educationLevel,
                String major,
                Integer graduationYear,
                String location,
                boolean hasAvatar,
                List<String> skills,
                List<String> projectTexts,
                int projectCount,
                boolean showActivity,
                boolean showQuizzes,
                Instant updatedAt,
                List<ProfileLink> links,
                List<Credential> credentials) {}

        List<BaseCandidate> baseRows =
                jdbc.query(
                        """
                        SELECT u.id AS student_id,
                               cp.public_key,
                               u.display_name,
                               COALESCE(cp.headline, '') AS headline,
                               COALESCE(cp.about, '') AS about,
                               COALESCE(sp.school_name, '') AS school_name,
                               COALESCE(sp.education_level, '') AS education_level,
                               COALESCE(sp.major, '') AS major,
                               sp.graduation_year,
                               COALESCE(to_jsonb(cp)->>'location', '') AS location,
                               (cp.avatar_id IS NOT NULL) AS has_avatar,
                               COALESCE(cp.skills, '[]'::jsonb)::text AS skills_json,
                               COALESCE(cp.projects, '[]'::jsonb)::text AS projects_json,
                               COALESCE(to_jsonb(cp)->'extra_sections', '[]'::jsonb)::text AS extra_sections_json,
                               cp.show_activity,
                               cp.show_quizzes,
                               GREATEST(u.updated_at, sp.updated_at) AS updated_at
                        FROM public.app_users u
                        JOIN public.student_profiles sp ON sp.user_id = u.id
                        JOIN public.candidate_profile cp ON cp.student_id = u.id
                        WHERE u.role = 'STUDENT'
                          AND u.status = 'ACTIVE'
                          AND cp.public_key IS NOT NULL
                        ORDER BY GREATEST(u.updated_at, sp.updated_at) DESC, u.id DESC
                        """,
                        (r, n) -> {
                            List<String> projectTexts =
                                    readProjectTexts(r.getString("projects_json"));
                            Number gradYear = (Number) r.getObject("graduation_year");
                            Timestamp updated = r.getTimestamp("updated_at");
                            var parsedExtras =
                                    CandidateProfileContracts.splitExtraSections(
                                            json, r.getString("extra_sections_json"));
                            return new BaseCandidate(
                                    r.getLong("student_id"),
                                    r.getObject("public_key", UUID.class),
                                    r.getString("display_name"),
                                    r.getString("headline"),
                                    r.getString("about"),
                                    r.getString("school_name"),
                                    r.getString("education_level"),
                                    r.getString("major"),
                                    gradYear == null ? null : gradYear.intValue(),
                                    r.getString("location"),
                                    r.getBoolean("has_avatar"),
                                    readStringList(r.getString("skills_json")),
                                    projectTexts,
                                    projectTexts.size(),
                                    r.getBoolean("show_activity"),
                                    r.getBoolean("show_quizzes"),
                                    updated == null ? Instant.now() : updated.toInstant(),
                                    parsedExtras.links(),
                                    parsedExtras.credentials());
                        });

        if (baseRows.isEmpty()) {
            return List.of();
        }

        Long[] studentIds = baseRows.stream().map(BaseCandidate::studentId).toArray(Long[]::new);
        Map<Long, List<SharedCvRef>> cvsByStudent = new HashMap<>();
        Map<Long, PrimaryCvFile> primaryCvFileByStudent = new HashMap<>();
        jdbc.query(
                """
                SELECT cc.student_id,
                       cc.id,
                       cc.title,
                       cc.file_id,
                       COALESCE(fa.checksum, '') AS file_checksum
                FROM public.candidate_cv cc
                LEFT JOIN public.file_asset fa ON fa.id = cc.file_id
                WHERE cc.student_id = ANY(?::bigint[])
                  AND cc.removed_at IS NULL
                  AND cc.is_visible = true
                ORDER BY cc.is_default DESC, cc.id DESC
                """,
                rs -> {
                    long sid = rs.getLong("student_id");
                    cvsByStudent
                            .computeIfAbsent(sid, ignored -> new ArrayList<>())
                            .add(
                                    new SharedCvRef(
                                            Long.toString(rs.getLong("id")),
                                            rs.getString("title")));
                    Number fileId = (Number) rs.getObject("file_id");
                    if (fileId != null) {
                        String checksum = rs.getString("file_checksum");
                        primaryCvFileByStudent.putIfAbsent(
                                sid,
                                new PrimaryCvFile(
                                        fileId.longValue(), checksum == null ? "" : checksum));
                    }
                },
                (Object) studentIds);

        return baseRows.stream()
                .map(
                        b ->
                                new OptInCandidateRow(
                                        b.studentId(),
                                        b.publicKey(),
                                        b.displayName(),
                                        b.headline(),
                                        b.about(),
                                        b.schoolName(),
                                        b.educationLevel(),
                                        b.major(),
                                        b.graduationYear(),
                                        b.location(),
                                        b.hasAvatar(),
                                        b.skills(),
                                        b.projectTexts(),
                                        b.projectCount(),
                                        b.showActivity(),
                                        b.showQuizzes(),
                                        b.updatedAt(),
                                        List.copyOf(
                                                cvsByStudent.getOrDefault(
                                                        b.studentId(), List.of())),
                                        b.links(),
                                        extractCvText(primaryCvFileByStudent.get(b.studentId())),
                                        b.credentials()))
                .toList();
    }

    private String extractCvText(PrimaryCvFile primary) {
        if (primary == null) {
            return "";
        }
        return extractCvText(primary.fileId(), primary.checksum());
    }

    String extractCvText(long fileId, String knownChecksum) {
        if (fileAssets == null || fileId <= 0L) {
            return "";
        }
        String dbChecksum = knownChecksum == null ? "" : knownChecksum.strip();
        if (!dbChecksum.isEmpty()) {
            String cached = cvTextCache.get(cvCacheKey(fileId, dbChecksum));
            if (cached != null) {
                return cached;
            }
        }
        try {
            var download = fileAssets.readAssociated(fileId);
            if (download == null || download.bytes() == null || download.bytes().length == 0) {
                return "";
            }
            byte[] bytes = download.bytes();
            String assetChecksum =
                    download.asset() != null && download.asset().checksum() != null
                            ? download.asset().checksum().strip()
                            : "";
            String effectiveChecksum =
                    !dbChecksum.isEmpty()
                            ? dbChecksum
                            : (!assetChecksum.isEmpty()
                                    ? assetChecksum
                                    : CoreValues.bytesHash(bytes));
            String cacheKey = cvCacheKey(fileId, effectiveChecksum);
            String cachedAfterAsset = cvTextCache.get(cacheKey);
            if (cachedAfterAsset != null) {
                return cachedAfterAsset;
            }

            String mime =
                    download.asset() != null && download.asset().mimeType() != null
                            ? download.asset().mimeType().toLowerCase(Locale.ROOT)
                            : "";
            String extracted = "";
            if (mime.contains("pdf") || mime.isBlank() || "application/octet-stream".equals(mime)) {
                try (PDDocument doc = Loader.loadPDF(bytes)) {
                    PDFTextStripper stripper = new PDFTextStripper();
                    stripper.setSortByPosition(true);
                    extracted = stripper.getText(doc);
                }
            } else if (mime.startsWith("text/") && !hasBinaryNull(bytes)) {
                extracted = new String(bytes, StandardCharsets.UTF_8);
            }
            String normalized =
                    (extracted == null || extracted.isBlank())
                            ? ""
                            : extracted
                                    .replace("\r\n", "\n")
                                    .replace('\r', '\n')
                                    .replaceAll("[\\t\\x0B\\f]+", " ")
                                    .replaceAll(" +", " ")
                                    .replaceAll(" ?\\n ?", "\n")
                                    .replaceAll("\\n{2,}", "\n")
                                    .strip();
            String bounded =
                    normalized.length() > MAX_CV_TEXT_CHARS
                            ? normalized.substring(0, MAX_CV_TEXT_CHARS)
                            : normalized;
            cvTextCache.put(cacheKey, bounded);
            return bounded;
        } catch (Exception ex) {
            log.debug("Unable to extract CV text for fileId={}: {}", fileId, ex.getMessage());
            return "";
        }
    }

    int cvTextCacheSize() {
        return cvTextCache.size();
    }

    void clearCvTextCache() {
        cvTextCache.clear();
    }

    private static String cvCacheKey(long fileId, String checksum) {
        return fileId + ":" + checksum;
    }

    private static boolean hasBinaryNull(byte[] bytes) {
        int limit = Math.min(bytes.length, 4096);
        for (int i = 0; i < limit; i++) {
            if (bytes[i] == 0) {
                return true;
            }
        }
        return false;
    }

    public Optional<OptInTarget> findOptInCandidateByKey(UUID publicKey) {
        return jdbc
                .query(
                        """
                        SELECT u.id AS student_id, u.display_name
                        FROM public.app_users u
                        JOIN public.student_profiles sp ON sp.user_id = u.id
                        JOIN public.candidate_profile cp ON cp.student_id = u.id
                        WHERE cp.public_key = ?
                          AND u.role = 'STUDENT'
                          AND u.status = 'ACTIVE'
                        """,
                        (r, n) ->
                                new OptInTarget(
                                        r.getLong("student_id"), r.getString("display_name")),
                        publicKey)
                .stream()
                .findFirst();
    }

    public Set<Long> findRecentlyInvitedStudentIds(long enterpriseId, String jobTitle) {
        if (jobTitle == null || jobTitle.isBlank()) {
            return Set.of();
        }
        return new HashSet<>(
                jdbc.queryForList(
                        """
                        SELECT DISTINCT student_id
                        FROM public.candidate_notification
                        WHERE enterprise_id = ?
                          AND kind = 'APPLICATION_INVITE'
                          AND lower(btrim(job_title)) = lower(btrim(?))
                          AND created_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                        """,
                        Long.class,
                        enterpriseId,
                        jobTitle));
    }

    public boolean hasRecentInvite(long studentId, long enterpriseId, String jobTitle) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        """
                        SELECT EXISTS(
                            SELECT 1
                            FROM public.candidate_notification
                            WHERE student_id = ?
                              AND enterprise_id = ?
                              AND kind = 'APPLICATION_INVITE'
                              AND lower(btrim(job_title)) = lower(btrim(?))
                              AND created_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
                        )
                        """,
                        Boolean.class,
                        studentId,
                        enterpriseId,
                        jobTitle));
    }

    public Instant insertInviteNotification(
            long studentId,
            long enterpriseId,
            String companyName,
            String jobTitle,
            String title,
            String body) {
        Timestamp created =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.candidate_notification(
                            student_id, enterprise_id, enrollment_id, kind, title, body,
                            company_name, job_title, email_delivery_status
                        )
                        VALUES (?, ?, NULL, 'APPLICATION_INVITE', ?, ?, ?, ?, 'IN_APP_ONLY')
                        RETURNING created_at
                        """,
                        Timestamp.class,
                        studentId,
                        enterpriseId,
                        truncate(title, 220),
                        body,
                        truncate(companyName, 200),
                        truncate(jobTitle, 220));
        return created == null ? Instant.now() : created.toInstant();
    }

    private List<String> readStringList(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        try {
            return json.readValue(raw, new TypeReference<List<String>>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<String> readProjectTexts(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        try {
            JsonNode tree = json.readTree(raw);
            if (!tree.isArray()) {
                return List.of();
            }
            List<String> out = new ArrayList<>(tree.size());
            for (JsonNode item : tree) {
                String t = item.path("title").asText("").strip();
                String d = item.path("description").asText("").strip();
                String combined = (t + " " + d).strip();
                if (!combined.isEmpty()) {
                    out.add(combined);
                }
            }
            return out;
        } catch (Exception ex) {
            return List.of();
        }
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }
}
