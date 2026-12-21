package edu.hcmute.careersim.simulation.dao;

import edu.hcmute.careersim.common.exception.*;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class ScenarioReadDao {
    private static final String VN_ACCENTED =
            "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
    private static final String VN_PLAIN =
            "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";
    private static final String SALARY_DESC_EXPR =
            "(CASE "
                    + "WHEN v.salary_negotiable = true OR (v.salary_max IS NULL AND v.salary_min IS NULL) THEN (-1)::bigint "
                    + "WHEN upper(COALESCE(v.salary_currency, 'VND')) = 'USD' THEN COALESCE(v.salary_max, v.salary_min, 0)::bigint * 25000::bigint "
                    + "ELSE COALESCE(v.salary_max, v.salary_min, 0)::bigint "
                    + "END)";

    private final JdbcTemplate jdbc;
    private final ScenarioDao scenarios;

    private static String foldVietnamese(String value) {
        if (value == null || value.isEmpty()) return "";
        String decomposed = Normalizer.normalize(value, Normalizer.Form.NFD);
        String stripped = decomposed.replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return stripped.replace('đ', 'd').replace('Đ', 'd').toLowerCase(Locale.ROOT);
    }

    private static String pgFold(String sqlExpr) {
        return "translate(lower(" + sqlExpr + "), '" + VN_ACCENTED + "', '" + VN_PLAIN + "')";
    }

    public CatalogPage search(CatalogQuery q) {
        String text = q.q() == null ? "" : q.q().strip().toLowerCase(Locale.ROOT);
        String track = q.careerTrack() == null ? "" : q.careerTrack().strip();
        String difficulty = q.difficulty() == null ? "" : q.difficulty().strip();
        String industry = q.industry() == null ? "" : q.industry().strip();
        String experienceLevel = q.experienceLevel() == null ? "" : q.experienceLevel().strip();
        String workMode = q.workMode() == null ? "" : q.workMode().strip();
        String experienceMode = q.experienceMode() == null ? "" : q.experienceMode().strip();
        String location = q.location() == null ? "" : q.location().strip();
        Boolean hasExplore = q.hasExplore();
        Integer maxMinutes = q.maxMinutes();
        String sort = q.sort() == null ? "ID_ASC" : q.sort().strip();
        if (text.length() > 200
                || track.length() > 60
                || experienceLevel.length() > 60
                || location.length() > 120
                || (maxMinutes != null && (maxMinutes < 1 || maxMinutes > 1440))
                || (!workMode.isEmpty() && !Set.of("ONSITE", "HYBRID", "REMOTE").contains(workMode))
                || (!experienceMode.isEmpty()
                        && !Set.of("EXPLORATION", "RECRUITMENT", "CV_ONLY")
                                .contains(experienceMode))
                || (!difficulty.isEmpty()
                        && !Set.of("INTRODUCTORY", "INTERMEDIATE", "ADVANCED").contains(difficulty))
                || !Set.of(
                                "ID_ASC",
                                "TITLE_ASC",
                                "DURATION_ASC",
                                "NEWEST",
                                "DEADLINE_ASC",
                                "SALARY_DESC")
                        .contains(sort)) {
            throw new ApiException(ErrorCode.BAD_REQUEST, "Invalid catalogue query.");
        }
        int limit = Math.max(1, Math.min(q.limit(), 100));
        var fpParts = new ArrayList<>(List.of(text, track, difficulty, sort));
        if (!industry.isEmpty()) fpParts.add(industry);
        if (!experienceLevel.isEmpty()) fpParts.add("lvl:" + experienceLevel);
        if (!workMode.isEmpty()) fpParts.add("mode:" + workMode);
        if (!experienceMode.isEmpty()) fpParts.add("exp:" + experienceMode);
        if (!location.isEmpty()) fpParts.add("loc:" + location.toLowerCase(Locale.ROOT));
        if (hasExplore != null) fpParts.add("explore:" + hasExplore);
        if (maxMinutes != null) fpParts.add("maxMin:" + maxMinutes);
        String fingerprint = CoreValues.hash(fpParts);
        String key = "";
        long lastId = 0;
        if (q.cursor() != null && !q.cursor().isBlank()) {
            try {
                if (q.cursor().length() > 2048) throw new IllegalArgumentException();
                var cursor =
                        CoreValues.json(
                                new String(
                                        Base64.getUrlDecoder().decode(q.cursor()),
                                        StandardCharsets.UTF_8));
                if (!fingerprint.equals(cursor.path("query").asText()))
                    throw new IllegalArgumentException();
                key = cursor.path("key").asText();
                lastId = CoreValues.id(cursor.path("id").asText());
            } catch (RuntimeException e) {
                throw new ApiException(
                        ErrorCode.BAD_REQUEST, "Cursor does not match this catalogue query.");
            }
        }
        String expression =
                switch (sort) {
                    case "TITLE_ASC" -> "lower(v.title)";
                    case "DURATION_ASC" -> "v.estimated_minutes";
                    case "NEWEST" -> "v.published_at";
                    case "DEADLINE_ASC" ->
                            "COALESCE(v.application_deadline, timestamptz '9999-12-31T23:59:59Z')";
                    case "SALARY_DESC" -> SALARY_DESC_EXPR;
                    default -> "s.id";
                };
        String cast =
                switch (sort) {
                    case "DURATION_ASC", "ID_ASC", "SALARY_DESC" -> "bigint";
                    case "NEWEST", "DEADLINE_ASC" -> "timestamptz";
                    default -> "text";
                };
        boolean descending = "NEWEST".equals(sort) || "SALARY_DESC".equals(sort);
        var filterArgs = new ArrayList<Object>();
        StringBuilder whereClause =
                new StringBuilder(
                        " FROM public.scenario s JOIN public.scenario_version v ON v.id=s.current_version_id JOIN public.enterprise e ON e.id=s.enterprise_id WHERE s.availability_status='AVAILABLE' AND v.status='PUBLISHED'");
        if (!text.isEmpty()) {
            String foldedText = foldVietnamese(text);
            String searchable =
                    "concat_ws(' ', v.title, v.target_role, v.career_track, v.summary, e.name, "
                            + "COALESCE(v.location, ''), COALESCE(v.skills_json::text, ''), "
                            + "COALESCE(v.job_description, ''), "
                            + "COALESCE(v.translations->'vi'->>'title', ''), "
                            + "COALESCE(v.translations->'vi'->>'targetRole', ''), "
                            + "COALESCE(v.translations->'vi'->>'summary', ''), "
                            + "COALESCE(v.translations->'vi'->>'jobDescription', ''), "
                            + "COALESCE(v.translations->'vi'->>'careerTrack', ''), "
                            + "COALESCE(v.translations->'vi'->>'location', ''))";
            whereClause.append(" AND strpos(").append(pgFold(searchable)).append(",?)>0");
            filterArgs.add(foldedText);
        }
        if (!track.isEmpty()) {
            whereClause.append(" AND v.career_track=?");
            filterArgs.add(track);
        }
        if (!difficulty.isEmpty()) {
            whereClause.append(" AND v.difficulty=?");
            filterArgs.add(difficulty);
        }
        if (!industry.isEmpty()) {
            whereClause.append(" AND s.industry_code=?");
            filterArgs.add(industry);
        }
        if (!experienceLevel.isEmpty()) {
            whereClause.append(" AND lower(COALESCE(v.experience_level,''))=?");
            filterArgs.add(experienceLevel.toLowerCase(Locale.ROOT));
        }
        if (!workMode.isEmpty()) {
            whereClause.append(" AND v.work_mode=?");
            filterArgs.add(workMode);
        }
        if (!experienceMode.isEmpty()) {
            whereClause.append(" AND v.experience_mode=?");
            filterArgs.add(experienceMode);
        }
        if (!location.isEmpty()) {
            String foldedLoc =
                    foldVietnamese(location).replace(".", "").replaceAll("\\s+", " ").strip();
            if ("remote".equals(foldedLoc)) {
                whereClause.append(
                        " AND (v.work_mode='REMOTE' OR strpos(lower(COALESCE(v.location,'')),'remote')>0)");
            } else if (Set.of(
                            "hcm",
                            "hcmc",
                            "tp hcm",
                            "tphcm",
                            "ho chi minh",
                            "tp ho chi minh",
                            "ho chi minh city")
                    .contains(foldedLoc)) {
                String normalizedCol = "replace(" + pgFold("COALESCE(v.location,'')") + ",'.','')";
                whereClause
                        .append(" AND (strpos(")
                        .append(normalizedCol)
                        .append(",'ho chi minh')>0 OR strpos(")
                        .append(normalizedCol)
                        .append(",'hcm')>0)");
            } else {
                whereClause
                        .append(" AND strpos(replace(")
                        .append(pgFold("COALESCE(v.location,'')"))
                        .append(",'.',''),?)>0");
                filterArgs.add(foldedLoc);
            }
        }
        if (hasExplore != null) {
            if (Boolean.TRUE.equals(hasExplore)) {
                whereClause.append(" AND COALESCE(v.experience_mode,'EXPLORATION')<>'CV_ONLY'");
            } else {
                whereClause.append(" AND v.experience_mode='CV_ONLY'");
            }
        }
        if (maxMinutes != null) {
            whereClause.append(
                    " AND COALESCE(v.experience_mode,'EXPLORATION')<>'CV_ONLY' AND v.estimated_minutes<=?");
            filterArgs.add(maxMinutes);
        }
        Long totalCountObj =
                jdbc.queryForObject(
                        "SELECT count(*)" + whereClause, Long.class, filterArgs.toArray());
        long totalCount = totalCountObj == null ? 0L : totalCountObj;
        var args = new ArrayList<Object>(filterArgs);
        StringBuilder sql =
                new StringBuilder("SELECT s.id,")
                        .append(expression)
                        .append("::text AS sort_key")
                        .append(whereClause);
        if (lastId != 0) {
            sql.append(" AND (")
                    .append(expression)
                    .append(",s.id)")
                    .append(descending ? "<" : ">")
                    .append("(CAST(? AS ")
                    .append(cast)
                    .append("),?)");
            args.add(key);
            args.add(lastId);
        }
        sql.append(" ORDER BY ")
                .append(expression)
                .append(descending ? " DESC" : " ASC")
                .append(",s.id")
                .append(descending ? " DESC" : " ASC")
                .append(" LIMIT ?");
        args.add(limit + 1);
        var rows =
                jdbc.query(
                        sql.toString(),
                        (r, n) -> new String[] {r.getString(1), r.getString(2)},
                        args.toArray());
        String next = null;
        if (rows.size() > limit) {
            var last = rows.get(limit - 1);
            next =
                    Base64.getUrlEncoder()
                            .withoutPadding()
                            .encodeToString(
                                    CoreValues.write(
                                                    CoreValues.tree(
                                                            Map.of(
                                                                    "id",
                                                                    last[0],
                                                                    "key",
                                                                    last[1],
                                                                    "query",
                                                                    fingerprint)))
                                            .getBytes(StandardCharsets.UTF_8));
        }
        var items =
                rows.stream()
                        .limit(limit)
                        .map(r -> scenarios.catalog(Long.parseLong(r[0]) - 1, 1).get(0))
                        .toList();
        return new CatalogPage(items, next, totalCount);
    }

    public List<Version> versions(long enterprise) {
        return jdbc
                .query(
                        "SELECT v.id FROM public.scenario_version v JOIN public.scenario s ON s.id=v.scenario_id WHERE s.enterprise_id=? ORDER BY v.id DESC LIMIT 100",
                        (r, n) -> r.getLong(1),
                        enterprise)
                .stream()
                .map(id -> scenarios.version(id, false))
                .toList();
    }

    public List<ParticipationSummary> participation(long enterprise) {
        return jdbc.query(
                "SELECT v.id::text,v.scenario_id::text,v.title,v.version_number,count(e.id),count(DISTINCT e.student_id),count(e.id) FILTER(WHERE e.status='COMPLETED') FROM public.scenario_version v JOIN public.scenario s ON s.id=v.scenario_id LEFT JOIN public.simulation_enrollment e ON e.scenario_version_id=v.id WHERE s.enterprise_id=? GROUP BY v.id ORDER BY v.id",
                (r, n) ->
                        new ParticipationSummary(
                                r.getString(1),
                                r.getString(2),
                                r.getString(3),
                                r.getInt(4),
                                r.getLong(5),
                                r.getLong(6),
                                r.getLong(7)),
                enterprise);
    }
}
