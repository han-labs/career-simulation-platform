package edu.hcmute.careersim.simulation.dao;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class ScenarioDao {
    private final JdbcTemplate jdbc;
    private final LearningPolicyDao learning;

    public Version ownedVersion(long version, long enterprise, boolean lock) {
        if (!Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT 1 FROM public.scenario_version v JOIN public.scenario s ON s.id=v.scenario_id WHERE v.id=? AND s.enterprise_id=?)",
                        Boolean.class,
                        version,
                        enterprise))) throw new NotFoundException("Scenario version not found.");
        return version(version, lock);
    }

    public record Root(
            long id,
            long enterprise,
            String slug,
            String status,
            String industryCode,
            long revision,
            Long current) {}

    public Root root(long id, boolean lock) {
        return jdbc
                .query(
                        "SELECT id,enterprise_id,slug,availability_status,industry_code,row_version,current_version_id FROM public.scenario WHERE id=?"
                                + (lock ? " FOR UPDATE" : ""),
                        (r, n) ->
                                new Root(
                                        r.getLong(1),
                                        r.getLong(2),
                                        r.getString(3),
                                        r.getString(4),
                                        r.getString(5),
                                        r.getLong(6),
                                        r.getObject(7, Long.class)),
                        id)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Scenario not found."));
    }

    public boolean slugExists(String slug) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT 1 FROM public.scenario WHERE slug=?)",
                        Boolean.class,
                        slug));
    }

    public long create(long enterprise, String slug) {
        return jdbc.queryForObject(
                "INSERT INTO public.scenario(enterprise_id,slug) VALUES (?,?) RETURNING id",
                Long.class,
                enterprise,
                slug);
    }

    public long version(long scenario, Metadata m) {
        long id =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.scenario_version(
                            scenario_id,version_number,title,target_role,career_track,summary,
                            introduction,learning_objectives,difficulty,estimated_minutes,
                            translations,provenance,research_allowed,
                            experience_level,work_mode,location,salary_min,salary_max,
                            salary_currency,salary_negotiable,application_deadline,job_description,
                            experience_mode,skills_json
                        )
                        SELECT ?,COALESCE(MAX(version_number),0)+1,?,?,?,?,?,?,?,?,CAST(? AS jsonb),CAST(? AS jsonb),?,
                               ?,?,?,?,?,?,?,?,?,?,CAST(? AS jsonb)
                        FROM public.scenario_version WHERE scenario_id=? RETURNING id
                        """,
                        Long.class,
                        scenario,
                        m.title(),
                        m.targetRole(),
                        m.careerTrack(),
                        m.summary(),
                        m.introduction(),
                        m.learningObjectives(),
                        m.difficulty(),
                        m.estimatedMinutes(),
                        CoreValues.write(m.translations()),
                        CoreValues.write(mergeClosedBookPolicyProvenance(m)),
                        !Boolean.FALSE.equals(m.researchAllowed()),
                        m.experienceLevel(),
                        m.workMode(),
                        m.location(),
                        m.salaryMin(),
                        m.salaryMax(),
                        m.salaryCurrency() == null || m.salaryCurrency().isBlank()
                                ? "VND"
                                : m.salaryCurrency(),
                        Boolean.TRUE.equals(m.salaryNegotiable()),
                        m.applicationDeadline() == null
                                ? null
                                : java.sql.Timestamp.from(m.applicationDeadline()),
                        m.jobDescription(),
                        m.experienceMode() == null || m.experienceMode().isBlank()
                                ? "EXPLORATION"
                                : m.experienceMode(),
                        CoreValues.write(m.skills() == null ? List.of() : m.skills()),
                        scenario);
        learning.create(id);
        return id;
    }

    public Version version(long id, boolean lock) {
        // Historical schema readers predate the policy column. Their versions allow references.
        var v =
                jdbc
                        .query(
                                """
                                SELECT v.*,s.enterprise_id,s.availability_status,s.row_version AS scenario_revision,s.slug,
                                       COALESCE((to_jsonb(v)->>'research_allowed')::boolean,true) AS version_research_allowed,
                                       COALESCE(to_jsonb(v)->'skills_json','[]'::jsonb)::text AS version_skills_json,
                                       to_jsonb(v)->>'experience_level' AS version_experience_level,
                                       to_jsonb(v)->>'work_mode' AS version_work_mode,
                                       to_jsonb(v)->>'location' AS version_location,
                                       (to_jsonb(v)->>'salary_min')::bigint AS version_salary_min,
                                       (to_jsonb(v)->>'salary_max')::bigint AS version_salary_max,
                                       to_jsonb(v)->>'salary_currency' AS version_salary_currency,
                                       (to_jsonb(v)->>'salary_negotiable')::boolean AS version_salary_negotiable,
                                       (to_jsonb(v)->>'application_deadline')::timestamptz AS version_application_deadline,
                                       to_jsonb(v)->>'job_description' AS version_job_description,
                                       to_jsonb(v)->>'experience_mode' AS version_experience_mode
                                FROM public.scenario_version v JOIN public.scenario s ON s.id=v.scenario_id
                                WHERE v.id=?
                                """
                                        + (lock ? " FOR UPDATE OF v" : ""),
                                (r, n) -> {
                                    var deadlineTs = r.getTimestamp("version_application_deadline");
                                    JsonNode provenanceNode =
                                            CoreValues.json(r.getString("provenance"));
                                    Boolean researchAllowed =
                                            r.getBoolean("version_research_allowed");
                                    int estMinutes = r.getInt("estimated_minutes");
                                    ClosedBookPolicy closedBookPolicy =
                                            ClosedBookPolicy.fromProvenance(
                                                    provenanceNode, researchAllowed, estMinutes);
                                    return new Version(
                                            Long.toString(r.getLong("id")),
                                            Long.toString(r.getLong("scenario_id")),
                                            Long.toString(r.getLong("enterprise_id")),
                                            r.getInt("version_number"),
                                            r.getString("status"),
                                            r.getString("availability_status"),
                                            r.getLong("row_version"),
                                            r.getLong("scenario_revision"),
                                            r.getString("content_hash"),
                                            new Metadata(
                                                    r.getString("title"),
                                                    r.getString("target_role"),
                                                    r.getString("career_track"),
                                                    r.getString("summary"),
                                                    r.getString("introduction"),
                                                    r.getString("learning_objectives"),
                                                    r.getString("difficulty"),
                                                    estMinutes,
                                                    CoreValues.json(r.getString("translations")),
                                                    provenanceNode,
                                                    researchAllowed,
                                                    r.getString("version_experience_level"),
                                                    r.getString("version_work_mode"),
                                                    r.getString("version_location"),
                                                    r.getObject("version_salary_min", Long.class),
                                                    r.getObject("version_salary_max", Long.class),
                                                    r.getString("version_salary_currency"),
                                                    r.getObject(
                                                            "version_salary_negotiable",
                                                            Boolean.class),
                                                    deadlineTs == null
                                                            ? null
                                                            : deadlineTs.toInstant(),
                                                    r.getString("version_job_description"),
                                                    r.getString("version_experience_mode"),
                                                    readList(
                                                            r.getString("version_skills_json"),
                                                            String.class),
                                                    closedBookPolicy),
                                            List.of(),
                                            null,
                                            r.getString("slug"));
                                },
                                id)
                        .stream()
                        .findFirst()
                        .orElseThrow(() -> new NotFoundException("Scenario version not found."));
        return new Version(
                v.id(),
                v.scenarioId(),
                v.enterpriseId(),
                v.versionNumber(),
                v.status(),
                v.availabilityStatus(),
                v.revision(),
                v.scenarioRevision(),
                v.contentHash(),
                v.metadata(),
                tasks(id),
                experienceRubric(id),
                v.slug());
    }

    public ExperienceRubric experienceRubric(long versionId) {
        if (!Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT to_regclass('public.scenario_experience_rubric') IS NOT NULL",
                        Boolean.class))) {
            return null;
        }
        return jdbc
                .query(
                        """
                        SELECT criteria_json::text,jd_mapping_json::text,assumptions_json::text,source,model_name,generated_at
                        FROM public.scenario_experience_rubric
                        WHERE scenario_version_id=?
                        """,
                        (r, n) -> {
                            var generatedTs = r.getTimestamp("generated_at");
                            return new ExperienceRubric(
                                    readList(r.getString(1), ExperienceRubricCriterion.class),
                                    readList(r.getString(2), JdMappingItem.class),
                                    readList(r.getString(3), String.class),
                                    r.getString("source"),
                                    r.getString("model_name"),
                                    generatedTs == null ? null : generatedTs.toInstant());
                        },
                        versionId)
                .stream()
                .findFirst()
                .orElse(null);
    }

    public void upsertExperienceRubric(long versionId, ExperienceRubric rubric) {
        if (rubric == null) {
            jdbc.update(
                    "DELETE FROM public.scenario_experience_rubric WHERE scenario_version_id=?",
                    versionId);
            return;
        }
        jdbc.update(
                """
                INSERT INTO public.scenario_experience_rubric(
                    scenario_version_id,criteria_json,jd_mapping_json,assumptions_json,source,model_name,generated_at,updated_at
                ) VALUES (?,CAST(? AS jsonb),CAST(? AS jsonb),CAST(? AS jsonb),?,?,?,CURRENT_TIMESTAMP)
                ON CONFLICT (scenario_version_id) DO UPDATE SET
                    criteria_json=EXCLUDED.criteria_json,
                    jd_mapping_json=EXCLUDED.jd_mapping_json,
                    assumptions_json=EXCLUDED.assumptions_json,
                    source=EXCLUDED.source,
                    model_name=EXCLUDED.model_name,
                    generated_at=EXCLUDED.generated_at,
                    updated_at=CURRENT_TIMESTAMP
                """,
                versionId,
                CoreValues.write(rubric.criteria() == null ? List.of() : rubric.criteria()),
                CoreValues.write(rubric.jdMapping() == null ? List.of() : rubric.jdMapping()),
                CoreValues.write(rubric.assumptions() == null ? List.of() : rubric.assumptions()),
                rubric.source() == null ? "MANUAL" : rubric.source(),
                rubric.modelName(),
                rubric.generatedAt() == null
                        ? null
                        : java.sql.Timestamp.from(rubric.generatedAt()));
    }

    private <T> List<T> readList(String json, Class<T> elementType) {
        if (json == null || json.isBlank()) return List.of();
        var node = CoreValues.json(json);
        if (!node.isArray()) return List.of();
        var list = new ArrayList<T>(node.size());
        for (var item : node) {
            list.add(CoreValues.convert(item, elementType));
        }
        return list;
    }

    public List<Task> tasks(long version) {
        return jdbc
                .query(
                        "SELECT id,position,title,workplace_context,instructions,required,translations::text FROM public.simulation_task WHERE scenario_version_id=? ORDER BY position,id",
                        (r, n) ->
                                new Task(
                                        Long.toString(r.getLong(1)),
                                        r.getInt(2),
                                        r.getString(3),
                                        r.getString(4),
                                        r.getString(5),
                                        r.getBoolean(6),
                                        CoreValues.json(r.getString(7)),
                                        List.of(),
                                        List.of(),
                                        List.of(),
                                        null),
                        version)
                .stream()
                .map(
                        t -> {
                            long id = CoreValues.id(t.id());
                            return new Task(
                                    t.id(),
                                    t.position(),
                                    t.title(),
                                    t.workplaceContext(),
                                    t.instructions(),
                                    t.required(),
                                    t.translations(),
                                    definitions(id),
                                    resources(id),
                                    skillIds(id),
                                    answer(id),
                                    learning.type(id),
                                    learning.rubric(id));
                        })
                .toList();
    }

    public List<Definition> definitions(long task) {
        return jdbc.query(
                "SELECT id,position,name,format,required,validation_config::text FROM public.task_deliverable_definition WHERE task_id=? ORDER BY position,id",
                (r, n) ->
                        new Definition(
                                Long.toString(r.getLong(1)),
                                r.getInt(2),
                                r.getString(3),
                                r.getString(4),
                                r.getBoolean(5),
                                CoreValues.json(r.getString(6))),
                task);
    }

    public List<Resource> resources(long task) {
        return jdbc.query(
                "SELECT id,position,title,file_asset_id::text,external_url,release_policy FROM public.task_resource WHERE task_id=? ORDER BY position,id",
                (r, n) ->
                        new Resource(
                                Long.toString(r.getLong(1)),
                                r.getInt(2),
                                r.getString(3),
                                r.getString(4),
                                r.getString(5),
                                r.getString(6)),
                task);
    }

    public Answer answer(long task) {
        return jdbc
                .query(
                        "SELECT content,translations::text FROM public.model_answer WHERE task_id=?",
                        (r, n) -> new Answer(r.getString(1), CoreValues.json(r.getString(2))),
                        task)
                .stream()
                .findFirst()
                .orElse(null);
    }

    private List<String> skillIds(long task) {
        return jdbc.query(
                "SELECT skill_id::text FROM public.task_skill WHERE task_id=? ORDER BY skill_id",
                (r, n) -> r.getString(1),
                task);
    }

    public List<String> publicSkillNames(long version) {
        return jdbc.query(
                "SELECT DISTINCT ts.skill_name_snapshot FROM public.simulation_task t JOIN public.task_skill ts ON ts.task_id=t.id WHERE t.scenario_version_id=? ORDER BY ts.skill_name_snapshot",
                (r, n) -> r.getString(1),
                version);
    }

    public List<Skill> skills() {
        return jdbc.query(
                "SELECT id::text,code,name,status,row_version FROM public.career_skill ORDER BY id",
                (r, n) ->
                        new Skill(
                                r.getString(1),
                                r.getString(2),
                                r.getString(3),
                                r.getString(4),
                                r.getLong(5)));
    }

    public String skill(SkillRequest r) {
        return jdbc.queryForObject(
                "INSERT INTO public.career_skill(code,name) VALUES (?,?) RETURNING id::text",
                String.class,
                r.code(),
                r.name());
    }

    public void metadata(long id, Metadata m) {
        jdbc.update(
                """
                UPDATE public.scenario_version
                SET title=?,target_role=?,career_track=?,summary=?,introduction=?,learning_objectives=?,
                    difficulty=?,estimated_minutes=?,translations=CAST(? AS jsonb),provenance=CAST(? AS jsonb),
                    research_allowed=COALESCE(?,research_allowed),
                    experience_level=?,work_mode=?,location=?,salary_min=?,salary_max=?,
                    salary_currency=COALESCE(?,salary_currency),
                    salary_negotiable=COALESCE(?,salary_negotiable),
                    application_deadline=?,job_description=?,
                    experience_mode=COALESCE(?,experience_mode),
                    skills_json=CAST(? AS jsonb),
                    row_version=row_version+1
                WHERE id=?
                """,
                m.title(),
                m.targetRole(),
                m.careerTrack(),
                m.summary(),
                m.introduction(),
                m.learningObjectives(),
                m.difficulty(),
                m.estimatedMinutes(),
                CoreValues.write(m.translations()),
                CoreValues.write(mergeClosedBookPolicyProvenance(m)),
                m.researchAllowed(),
                m.experienceLevel(),
                m.workMode(),
                m.location(),
                m.salaryMin(),
                m.salaryMax(),
                m.salaryCurrency(),
                m.salaryNegotiable(),
                m.applicationDeadline() == null
                        ? null
                        : java.sql.Timestamp.from(m.applicationDeadline()),
                m.jobDescription(),
                m.experienceMode(),
                CoreValues.write(m.skills() == null ? List.of() : m.skills()),
                id);
    }

    public void replaceTasks(long version, List<Task> tasks) {
        for (String table :
                List.of(
                        "task_rubric",
                        "task_learning_policy",
                        "task_skill",
                        "model_answer",
                        "task_resource",
                        "task_deliverable_definition"))
            jdbc.update(
                    "DELETE FROM public."
                            + table
                            + " WHERE task_id IN (SELECT id FROM public.simulation_task WHERE scenario_version_id=?)",
                    version);
        jdbc.update("DELETE FROM public.simulation_task WHERE scenario_version_id=?", version);
        for (var t : tasks) {
            Long id = t.id() == null ? null : CoreValues.id(t.id());
            if (id == null)
                id =
                        jdbc.queryForObject(
                                "INSERT INTO public.simulation_task(scenario_version_id,position,title,workplace_context,instructions,required,translations) VALUES (?,?,?,?,?,?,CAST(? AS jsonb)) RETURNING id",
                                Long.class,
                                version,
                                t.position(),
                                t.title(),
                                t.workplaceContext(),
                                t.instructions(),
                                t.required(),
                                CoreValues.write(t.translations()));
            else
                jdbc.update(
                        "INSERT INTO public.simulation_task(id,scenario_version_id,position,title,workplace_context,instructions,required,translations) VALUES (?,?,?,?,?,?,?,CAST(? AS jsonb))",
                        id,
                        version,
                        t.position(),
                        t.title(),
                        t.workplaceContext(),
                        t.instructions(),
                        t.required(),
                        CoreValues.write(t.translations()));
            learning.put(id, t);
            for (var d : t.definitions()) {
                if (d.id() == null)
                    jdbc.update(
                            "INSERT INTO public.task_deliverable_definition(task_id,position,name,format,required,validation_config) VALUES (?,?,?,?,?,CAST(? AS jsonb))",
                            id,
                            d.position(),
                            d.name(),
                            d.format(),
                            d.required(),
                            CoreValues.write(d.validationConfig()));
                else
                    jdbc.update(
                            "INSERT INTO public.task_deliverable_definition(id,task_id,position,name,format,required,validation_config) VALUES (?,?,?,?,?,?,CAST(? AS jsonb))",
                            CoreValues.id(d.id()),
                            id,
                            d.position(),
                            d.name(),
                            d.format(),
                            d.required(),
                            CoreValues.write(d.validationConfig()));
            }
            for (var r : t.resources()) {
                if (r.id() == null)
                    jdbc.update(
                            "INSERT INTO public.task_resource(task_id,position,title,file_asset_id,external_url,release_policy) VALUES (?,?,?,?,?,?)",
                            id,
                            r.position(),
                            r.title(),
                            r.fileAssetId() == null ? null : CoreValues.id(r.fileAssetId()),
                            r.externalUrl(),
                            r.releasePolicy());
                else
                    jdbc.update(
                            "INSERT INTO public.task_resource(id,task_id,position,title,file_asset_id,external_url,release_policy) VALUES (?,?,?,?,?,?,?)",
                            CoreValues.id(r.id()),
                            id,
                            r.position(),
                            r.title(),
                            r.fileAssetId() == null ? null : CoreValues.id(r.fileAssetId()),
                            r.externalUrl(),
                            r.releasePolicy());
            }
            for (var s : t.skillIds())
                jdbc.update(
                        "INSERT INTO public.task_skill(task_id,skill_id,skill_name_snapshot) SELECT ?,id,name FROM public.career_skill WHERE id=?",
                        id,
                        CoreValues.id(s));
            if (t.modelAnswer() != null)
                jdbc.update(
                        "INSERT INTO public.model_answer(task_id,content,translations) VALUES (?,?,CAST(? AS jsonb))",
                        id,
                        t.modelAnswer().content(),
                        CoreValues.write(t.modelAnswer().translations()));
        }
    }

    public void publish(long id, long scenario, String hash) {
        jdbc.update(
                "UPDATE public.scenario_version SET status='PUBLISHED',content_hash=?,published_at=CURRENT_TIMESTAMP,row_version=row_version+1 WHERE id=?",
                hash,
                id);
        jdbc.update(
                """
                UPDATE public.scenario
                SET current_version_id=?,
                    availability_status='AVAILABLE',
                    industry_code=COALESCE(
                        industry_code,
                        CASE
                            WHEN EXISTS (
                                SELECT 1 FROM public.scenario_version
                                WHERE id=? AND experience_mode IN ('RECRUITMENT', 'CV_ONLY')
                            ) THEN 'IT'
                            ELSE NULL
                        END
                    ),
                    row_version=row_version+1,
                    updated_at=CURRENT_TIMESTAMP
                WHERE id=?
                """,
                id,
                id,
                scenario);
    }

    public void availability(long scenario, String status) {
        jdbc.update(
                "UPDATE public.scenario SET availability_status=?,row_version=row_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                status,
                scenario);
    }

    public boolean hasEnrollments(long scenario) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        """
                        SELECT EXISTS(
                            SELECT 1 FROM public.simulation_enrollment e
                            JOIN public.scenario_version v ON v.id = e.scenario_version_id
                            WHERE v.scenario_id = ?
                        )
                        """,
                        Boolean.class,
                        scenario));
    }

    public void deleteEmptyScenario(long scenario) {
        jdbc.execute("SET LOCAL careersim.allow_empty_delete = 'on'");
        jdbc.update("DELETE FROM public.candidate_saved_scenario WHERE scenario_id=?", scenario);
        jdbc.update(
                """
                DELETE FROM public.scenario_experience_rubric
                WHERE scenario_version_id IN (SELECT id FROM public.scenario_version WHERE scenario_id=?)
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.task_rubric
                WHERE task_id IN (
                    SELECT t.id FROM public.simulation_task t
                    JOIN public.scenario_version v ON v.id = t.scenario_version_id
                    WHERE v.scenario_id=?
                )
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.task_learning_policy
                WHERE task_id IN (
                    SELECT t.id FROM public.simulation_task t
                    JOIN public.scenario_version v ON v.id = t.scenario_version_id
                    WHERE v.scenario_id=?
                )
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.model_answer
                WHERE task_id IN (
                    SELECT t.id FROM public.simulation_task t
                    JOIN public.scenario_version v ON v.id = t.scenario_version_id
                    WHERE v.scenario_id=?
                )
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.task_skill
                WHERE task_id IN (
                    SELECT t.id FROM public.simulation_task t
                    JOIN public.scenario_version v ON v.id = t.scenario_version_id
                    WHERE v.scenario_id=?
                )
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.task_resource
                WHERE task_id IN (
                    SELECT t.id FROM public.simulation_task t
                    JOIN public.scenario_version v ON v.id = t.scenario_version_id
                    WHERE v.scenario_id=?
                )
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.task_deliverable_definition
                WHERE task_id IN (
                    SELECT t.id FROM public.simulation_task t
                    JOIN public.scenario_version v ON v.id = t.scenario_version_id
                    WHERE v.scenario_id=?
                )
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.simulation_task
                WHERE scenario_version_id IN (SELECT id FROM public.scenario_version WHERE scenario_id=?)
                """,
                scenario);
        jdbc.update(
                """
                DELETE FROM public.scenario_learning_policy
                WHERE scenario_version_id IN (SELECT id FROM public.scenario_version WHERE scenario_id=?)
                """,
                scenario);
        jdbc.update("UPDATE public.scenario SET current_version_id=NULL WHERE id=?", scenario);
        jdbc.update("DELETE FROM public.scenario_version WHERE scenario_id=?", scenario);
        jdbc.update("DELETE FROM public.scenario WHERE id=?", scenario);
    }

    public void classification(long scenario, String industryCode) {
        jdbc.update(
                "UPDATE public.scenario SET industry_code=?,row_version=row_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",
                industryCode,
                scenario);
    }

    public List<Summary> catalog(Long after, int limit) {
        return catalog(after, limit, "");
    }

    public List<Summary> catalog(Long after, int limit, String industry) {
        return catalog(after, limit, industry, null, null);
    }

    public List<Summary> catalog(
            Long after, int limit, String industry, Long enterprise, Long savedBy) {
        var args = new ArrayList<Object>();
        args.add(after == null ? 0 : after);
        if (!industry.isEmpty()) args.add(industry);
        if (enterprise != null) args.add(enterprise);
        if (savedBy != null) args.add(savedBy);
        args.add(limit);
        String sql =
                "SELECT s.id,s.slug,v.id AS version_id,s.enterprise_id,e.name,s.industry_code,v.card_image_url,v.hero_image_url,v.company_logo_url,v.overview_video_url FROM public.scenario s JOIN public.scenario_version v ON v.id=s.current_version_id JOIN public.enterprise e ON e.id=s.enterprise_id WHERE s.availability_status='AVAILABLE' AND v.status='PUBLISHED' AND s.id>?";
        if (!industry.isEmpty()) sql += " AND s.industry_code=?";
        if (enterprise != null) sql += " AND s.enterprise_id=?";
        if (savedBy != null)
            sql +=
                    " AND EXISTS (SELECT 1 FROM public.candidate_saved_scenario b WHERE b.scenario_id=s.id AND b.student_id=?)";
        sql += " ORDER BY s.id LIMIT ?";
        return jdbc.query(sql, (r, n) -> mapCatalogBaseSummary(r), args.toArray()).stream()
                .map(s -> publicSummary(s, version(CoreValues.id(s.scenarioVersionId()), false)))
                .toList();
    }

    public Optional<Summary> findPublishedSummaryBySlug(String slug) {
        String sql =
                "SELECT s.id,s.slug,v.id AS version_id,s.enterprise_id,e.name,s.industry_code,v.card_image_url,v.hero_image_url,v.company_logo_url,v.overview_video_url FROM public.scenario s JOIN public.scenario_version v ON v.id=s.current_version_id JOIN public.enterprise e ON e.id=s.enterprise_id WHERE s.slug=? AND s.availability_status='AVAILABLE' AND v.status='PUBLISHED' AND s.current_version_id IS NOT NULL";
        return jdbc.query(sql, (r, n) -> mapCatalogBaseSummary(r), slug).stream()
                .findFirst()
                .map(s -> publicSummary(s, version(CoreValues.id(s.scenarioVersionId()), false)));
    }

    private Summary mapCatalogBaseSummary(ResultSet r) throws SQLException {
        return new Summary(
                Long.toString(r.getLong(1)),
                r.getString(2),
                Long.toString(r.getLong(3)),
                Long.toString(r.getLong(4)),
                r.getString(5),
                r.getString(6),
                null,
                new PublicMedia(r.getString(7), r.getString(8), r.getString(9), r.getString(10)));
    }

    public Summary publicSummary(Summary base, Version version) {
        var meta = publicMetadata(version.metadata());
        var mergedSkills = new LinkedHashMap<String, String>();
        for (String sk : meta.skills()) {
            if (sk != null && !sk.isBlank()) {
                mergedSkills.putIfAbsent(sk.strip().toLowerCase(Locale.ROOT), sk.strip());
            }
        }
        for (String sk : publicSkillNames(CoreValues.id(version.id()))) {
            if (sk != null && !sk.isBlank()) {
                mergedSkills.putIfAbsent(sk.strip().toLowerCase(Locale.ROOT), sk.strip());
            }
        }
        var outlines =
                version.tasks().stream()
                        .map(
                                t ->
                                        new TaskOutline(
                                                t.id(),
                                                t.position(),
                                                t.title(),
                                                t.workplaceContext(),
                                                t.required(),
                                                t.taskType(),
                                                sanitizeLocalizedFields(
                                                        t.translations(),
                                                        Set.of("title", "workplaceContext"))))
                        .toList();
        return new Summary(
                base.id(),
                base.slug(),
                base.scenarioVersionId(),
                base.enterpriseId(),
                base.enterpriseName(),
                base.industryCode(),
                meta,
                base.media(),
                outlines,
                List.copyOf(mergedSkills.values()));
    }

    /**
     * Retains only whitelisted public textual fields per locale from a stored translations JSON
     * object.
     */
    public static JsonNode sanitizeLocalizedFields(JsonNode raw, Set<String> allowedFields) {
        if (raw == null || !raw.isObject() || raw.isEmpty() || allowedFields.isEmpty()) {
            return CoreValues.tree(Map.of());
        }
        var filteredLocales = new LinkedHashMap<String, Map<String, String>>();
        var fields = raw.fields();
        while (fields.hasNext()) {
            var entry = fields.next();
            JsonNode localeObj = entry.getValue();
            if (localeObj == null || !localeObj.isObject()) {
                continue;
            }
            var publicFields = new LinkedHashMap<String, String>();
            for (String field : allowedFields) {
                if (localeObj.hasNonNull(field) && localeObj.get(field).isTextual()) {
                    publicFields.put(field, localeObj.get(field).asText());
                }
            }
            if (!publicFields.isEmpty()) {
                filteredLocales.put(entry.getKey(), publicFields);
            }
        }
        return CoreValues.tree(filteredLocales);
    }

    public Optional<Long> bySlug(String slug) {
        return jdbc
                .query(
                        "SELECT current_version_id FROM public.scenario WHERE slug=? AND availability_status='AVAILABLE' AND current_version_id IS NOT NULL",
                        (r, n) -> r.getLong(1),
                        slug)
                .stream()
                .findFirst();
    }

    public boolean isSaved(long student, long scenario) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject(
                        "SELECT EXISTS(SELECT 1 FROM public.candidate_saved_scenario WHERE student_id=? AND scenario_id=?)",
                        Boolean.class,
                        student,
                        scenario));
    }

    public int savedCount(long student) {
        return jdbc.queryForObject(
                """
                SELECT count(*) FROM public.candidate_saved_scenario b
                JOIN public.scenario s ON s.id=b.scenario_id
                WHERE b.student_id=? AND s.availability_status='AVAILABLE' AND s.current_version_id IS NOT NULL
                """,
                Integer.class,
                student);
    }

    public boolean savePublished(long student, long scenario) {
        return jdbc.update(
                        """
                INSERT INTO public.candidate_saved_scenario(student_id,scenario_id)
                SELECT ?,s.id FROM public.scenario s JOIN public.scenario_version v ON v.id=s.current_version_id
                WHERE s.id=? AND s.availability_status='AVAILABLE' AND v.status='PUBLISHED'
                ON CONFLICT DO NOTHING
                """,
                        student,
                        scenario)
                == 1;
    }

    public void unsave(long student, long scenario) {
        jdbc.update(
                "DELETE FROM public.candidate_saved_scenario WHERE student_id=? AND scenario_id=?",
                student,
                scenario);
    }

    public Metadata publicMetadata(Metadata m) {
        ClosedBookPolicy resolvedPolicy =
                Boolean.FALSE.equals(m.researchAllowed())
                        ? ClosedBookPolicy.resolve(
                                m.closedBookPolicy(), m.researchAllowed(), m.estimatedMinutes())
                        : null;
        return new Metadata(
                m.title(),
                m.targetRole(),
                m.careerTrack(),
                m.summary(),
                m.introduction(),
                m.learningObjectives(),
                m.difficulty(),
                m.estimatedMinutes(),
                m.translations(),
                CoreValues.tree(Map.of()),
                m.researchAllowed(),
                m.experienceLevel(),
                m.workMode(),
                m.location(),
                m.salaryMin(),
                m.salaryMax(),
                m.salaryCurrency(),
                m.salaryNegotiable(),
                m.applicationDeadline(),
                m.jobDescription(),
                m.experienceMode(),
                m.skills(),
                resolvedPolicy);
    }

    private static JsonNode mergeClosedBookPolicyProvenance(Metadata m) {
        var root =
                m.provenance() != null && m.provenance().isObject()
                        ? ((com.fasterxml.jackson.databind.node.ObjectNode) m.provenance())
                                .deepCopy()
                        : com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.objectNode();
        if (m.closedBookPolicy() != null) {
            ClosedBookPolicy normalized =
                    ClosedBookPolicy.resolve(
                            m.closedBookPolicy(), Boolean.FALSE, m.estimatedMinutes());
            root.set("closedBookPolicy", CoreValues.tree(normalized));
        } else if (!Boolean.FALSE.equals(m.researchAllowed())) {
            root.remove("closedBookPolicy");
        }
        return root;
    }
}
