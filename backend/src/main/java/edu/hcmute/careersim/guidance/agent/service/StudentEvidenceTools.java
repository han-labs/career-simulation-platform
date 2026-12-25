package edu.hcmute.careersim.guidance.agent.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.assessment.access.VersionedAssessmentAccess;
import edu.hcmute.careersim.assessment.domain.AssessmentEvaluatorRegistry;
import edu.hcmute.careersim.assessment.service.VersionedAssessmentService;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.domain.*;
import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.RecommendedJob;
import edu.hcmute.careersim.guidance.recommendation.service.JobRecommendationService;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.simulation.access.*;
import java.sql.Timestamp;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Read-only Core projections. Actor identity is supplied by the host, never by model arguments. */
@Component
@RequiredArgsConstructor
public class StudentEvidenceTools {
    private final VersionedAssessmentAccess assessments;
    private final VersionedAssessmentService catalogue;
    private final ScenarioCatalogAccess scenarios;
    private final ParticipationEvidenceAccess evidence;
    private final edu.hcmute.careersim.simulation.service.EnrollmentService enrollments;
    private final edu.hcmute.careersim.simulation.service.TaskSubmissionService submissions;
    private final edu.hcmute.careersim.simulation.service.ApplicationTrackingService applications;
    private JdbcTemplate jdbc;
    private ObjectMapper json;
    private JobRecommendationService recommendations;
    private IdentityService identity;
    private CandidateProfileService candidateProfiles;

    @Autowired(required = false)
    public void setJdbc(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Autowired(required = false)
    public void setJson(ObjectMapper json) {
        this.json = json;
    }

    @Autowired(required = false)
    public void setRecommendations(JobRecommendationService recommendations) {
        this.recommendations = recommendations;
    }

    @Autowired(required = false)
    public void setIdentity(IdentityService identity) {
        this.identity = identity;
    }

    @Autowired(required = false)
    public void setCandidateProfiles(CandidateProfileService candidateProfiles) {
        this.candidateProfiles = candidateProfiles;
    }

    public static final Set<String> NAMES =
            Set.of(
                    "assessment.lookup",
                    "simulation.explore",
                    "simulation.myEvidence",
                    "kb.search",
                    "profile.me",
                    "jobs.recommend");

    public static List<AgentModelProvider.Tool> definitions(Collection<String> enabled) {
        return enabled.stream()
                .sorted()
                .map(
                        n ->
                                new AgentModelProvider.Tool(
                                        n,
                                        switch (n) {
                                            case "assessment.lookup" ->
                                                    "Read career quizzes with scope PERSONAL (this Student: exact activity counts, latest saved results), CATALOG (public quiz details/counts/duration, no private data), or ALL (default). Use PERSONAL for any wording of I did a quiz, find/analyse my results, have I completed any, including Vietnamese paraphrases. Optional assessmentType code filter applies before result limits. Details are bounded; activity counts are totals, not the length of the detail list. No answers, grading keys or other users.";
                                            case "simulation.explore" ->
                                                    "Find published JobVibe jobs and their linked career experiences, including sanitized jobDescription, salary, deadline, and researchAllowed status. Given a JobVibe /simulations/{slug} link or slug from recent conversation context, set slug alone for an exact lookup. Otherwise search with optional query, company, careerTrack, difficulty, location, workMode (ONSITE|HYBRID|REMOTE), experienceMode (EXPLORATION|RECRUITMENT|CV_ONLY), experienceLevel, or {} for newest open discovery. Supports typo-tolerant company/title matching and returns an active directory if zero exact matches exist. Use topic APPLICATION_WORKFLOW alone for JobVibe onboarding or steps to apply. No enrollment required. Never returns task solutions.";
                                            case "simulation.myEvidence" ->
                                                    "Read this Student's exact accessible enrollment counts, practiced skills, task quizzes and completions. Use scope APPLICATIONS for the signed-in candidate's newest submitted/reviewed/invited/not-suitable job applications (including CV-only and unshared). Never certify proficiency.";
                                            case "profile.me" ->
                                                    "Read the signed-in candidate's public/self-declared profile summary (headline, about, skills, project titles, education/major, career goal, location, default CV status, saved jobs count, followed companies) without private email or phone numbers.";
                                            case "jobs.recommend" ->
                                                    "Rank open unexpired IT jobs personalized to the candidate's skills, default CV, target role, location/work mode, RIASEC profile, and preferences. Pass optional query focus (e.g. backend, AI, QA, remote) and limit (1..6).";
                                            default ->
                                                    "Retrieve only explicitly granted published KB passages.";
                                        },
                                        parameters(n)))
                .toList();
    }

    private static JsonNode parameters(String name) {
        var fields = new LinkedHashMap<String, Object>();
        for (String k : argumentKeys(name))
            fields.put(
                    k,
                    k.equals("scope")
                            ? Map.of(
                                    "type",
                                    "string",
                                    "enum",
                                    name.equals("simulation.myEvidence")
                                            ? List.of("APPLICATIONS")
                                            : List.of("ALL", "CATALOG", "PERSONAL"))
                            : k.equals("topic")
                                    ? Map.of(
                                            "type",
                                            "string",
                                            "enum",
                                            List.of("APPLICATION_WORKFLOW"))
                                    : k.equals("topK")
                                            ? Map.of("type", "integer", "minimum", 1, "maximum", 10)
                                            : k.equals("limit")
                                                    ? Map.of(
                                                            "type", "integer", "minimum", 1,
                                                            "maximum", 6)
                                                    : Map.of(
                                                            "type",
                                                            "string",
                                                            "maxLength",
                                                            argumentLimit(name, k)));
        return CoreValues.tree(
                Map.of(
                        "type",
                        "object",
                        "properties",
                        fields,
                        "required",
                        name.equals("kb.search") ? List.of("query") : List.of(),
                        "additionalProperties",
                        false));
    }

    private static int argumentLimit(String name, String key) {
        if (name.equals("simulation.explore")) {
            if (key.equals("query")) return 200;
            if (key.equals("company") || key.equals("slug") || key.equals("location")) return 120;
            if (key.equals("careerTrack") || key.equals("experienceLevel")) return 60;
        }
        if (name.equals("jobs.recommend") && key.equals("query")) return 200;
        return key.equals("query") ? 2000 : 80;
    }

    private static Set<String> argumentKeys(String name) {
        return switch (name) {
            case "assessment.lookup" -> Set.of("assessmentType", "scope");
            case "simulation.explore" ->
                    Set.of(
                            "query",
                            "company",
                            "careerTrack",
                            "difficulty",
                            "location",
                            "workMode",
                            "experienceMode",
                            "experienceLevel",
                            "slug",
                            "topic");
            case "simulation.myEvidence" -> Set.of("scope");
            case "kb.search" -> Set.of("query", "topK");
            case "profile.me" -> Set.of();
            case "jobs.recommend" -> Set.of("query", "limit");
            default -> Set.of();
        };
    }

    public static JsonNode arguments(String name, JsonNode args) {
        if (args == null || !args.isObject())
            CoreValues.invalid("Tool arguments must be an object.");
        var clean = com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.objectNode();
        args.fields()
                .forEachRemaining(
                        f -> {
                            if (!argumentKeys(name).contains(f.getKey()))
                                CoreValues.invalid("Unknown tool argument.");
                            if (f.getKey().equals("topK")) {
                                if (!f.getValue().isIntegralNumber()
                                        || !f.getValue().canConvertToInt())
                                    CoreValues.invalid("Invalid Top K.");
                                clean.put(
                                        "topK",
                                        edu.hcmute.careersim.guidance.knowledge.domain
                                                .KnowledgeSourcePolicy.topK(f.getValue().asInt()));
                            } else if (f.getKey().equals("limit")) {
                                if (!f.getValue().isIntegralNumber()
                                        || !f.getValue().canConvertToInt())
                                    CoreValues.invalid("Invalid recommendation limit.");
                                int clamped = Math.max(1, Math.min(6, f.getValue().asInt()));
                                clean.put("limit", clamped);
                            } else {
                                if (!f.getValue().isTextual())
                                    CoreValues.invalid("Tool filter must be text.");
                                if ((name.equals("simulation.explore")
                                                || name.equals("jobs.recommend"))
                                        && !Set.of("slug", "topic").contains(f.getKey())
                                        && f.getValue().asText().isEmpty()) {
                                    if (f.getKey().equals("query")) clean.put("query", "");
                                    return;
                                }
                                clean.put(
                                        f.getKey(),
                                        AgentInputPolicy.minimize(
                                                f.getValue().asText(),
                                                argumentLimit(name, f.getKey())));
                            }
                        });
        if (clean.has("workMode")
                && !Set.of("ONSITE", "HYBRID", "REMOTE")
                        .contains(clean.path("workMode").asText().toUpperCase(Locale.ROOT))) {
            CoreValues.invalid("Invalid workMode filter.");
        }
        if (clean.has("experienceMode")
                && !Set.of("EXPLORATION", "RECRUITMENT", "CV_ONLY")
                        .contains(clean.path("experienceMode").asText().toUpperCase(Locale.ROOT))) {
            CoreValues.invalid("Invalid experienceMode filter.");
        }
        if (clean.has("scope")
                && !(name.equals("simulation.myEvidence")
                                ? Set.of("APPLICATIONS")
                                : Set.of("ALL", "CATALOG", "PERSONAL"))
                        .contains(clean.path("scope").asText()))
            CoreValues.invalid("Invalid evidence scope.");
        if (clean.has("topic")
                && (clean.size() != 1
                        || !clean.path("topic").asText().equals("APPLICATION_WORKFLOW")))
            CoreValues.invalid("Choose the application workflow without search filters.");
        if (clean.has("slug")
                && (clean.size() != 1
                        || !clean.path("slug").asText().matches("[a-z0-9]+(?:-[a-z0-9]+)*")))
            CoreValues.invalid("Use one valid published job slug without search filters.");
        if (name.equals("kb.search") && !clean.has("query"))
            CoreValues.invalid("KB search query required.");
        return clean;
    }

    public List<DomainEvidence> preview(String name, JsonNode args) {
        if (!Set.of("assessment.lookup", "simulation.explore").contains(name))
            throw new edu.hcmute.careersim.common.exception.ApiException(
                    edu.hcmute.careersim.common.exception.ErrorCode.FORBIDDEN,
                    "No Student context exists in Admin preview.");
        return read(0, name, args, false);
    }

    public List<DomainEvidence> previewSandbox(String name, JsonNode args) {
        JsonNode clean = arguments(name, args);
        if (Set.of("simulation.explore").contains(name)) {
            return read(0, name, clean, false);
        }
        if ("assessment.lookup".equals(name)) {
            String scope = clean.path("scope").asText("ALL");
            if ("CATALOG".equals(scope)) {
                return read(0, name, clean, false);
            }
            var result =
                    new ArrayList<>(
                            read(0, name, CoreValues.tree(Map.of("scope", "CATALOG")), false));
            add(
                    result,
                    "OV:assessment:sandbox",
                    "OWN_ASSESSMENT_ACTIVITY",
                    "SANDBOX_DEMO_STUDENT",
                    "SANDBOX",
                    Map.of(
                            "sandboxDemo",
                            true,
                            "actorRole",
                            "SANDBOX_DEMO_STUDENT",
                            "totalAttempts",
                            1,
                            "submittedAttempts",
                            1,
                            "topDimensions",
                            List.of("I", "R", "C")));
            add(
                    result,
                    "AR:sandbox-riasec",
                    "ASSESSMENT_RESULT",
                    "SANDBOX_DEMO_STUDENT",
                    "SANDBOX",
                    Map.of(
                            "sandboxDemo",
                            true,
                            "assessmentCode",
                            "RIASEC",
                            "resultData",
                            Map.of(
                                    "topDimensions",
                                    List.of("I", "R", "C"),
                                    "summary",
                                    "Synthetic Investigative-Realistic-Conventional software engineering interest profile.")));
            return boundEvidence(result);
        }
        if ("profile.me".equals(name)) {
            var result = new ArrayList<DomainEvidence>();
            add(
                    result,
                    "PM:sandbox-profile",
                    "OWN_CANDIDATE_PROFILE",
                    "SANDBOX_DEMO_STUDENT",
                    "SANDBOX",
                    Map.ofEntries(
                            Map.entry("sandboxDemo", true),
                            Map.entry("actorRole", "SANDBOX_DEMO_STUDENT"),
                            Map.entry(
                                    "headline",
                                    "Final-year Software Engineering Student (Sandbox Demo)"),
                            Map.entry(
                                    "about",
                                    "Passionate about backend Java/Spring Boot APIs, React dashboards, and PostgreSQL performance."),
                            Map.entry("location", "TP. Hồ Chí Minh"),
                            Map.entry(
                                    "skills",
                                    List.of(
                                            "Java",
                                            "Spring Boot",
                                            "React",
                                            "PostgreSQL",
                                            "Docker")),
                            Map.entry(
                                    "projectTitles",
                                    List.of(
                                            "Order Processing Microservice",
                                            "React Analytics Dashboard")),
                            Map.entry("schoolName", "HCMUTE"),
                            Map.entry("major", "Software Engineering"),
                            Map.entry("educationLevel", "Bachelor"),
                            Map.entry("graduationYear", 2026),
                            Map.entry("careerGoal", "Backend or Full-Stack Intern / Fresher"),
                            Map.entry(
                                    "declaredInterests",
                                    List.of("Backend Engineering", "Cloud SaaS", "Applied AI")),
                            Map.entry("defaultCvTitle", "Sandbox_Backend_CV.pdf"),
                            Map.entry("hasDefaultCv", true),
                            Map.entry("savedJobsCount", 2),
                            Map.entry("followedCompanies", List.of("VietCloud Systems"))));
            return boundEvidence(result);
        }
        if ("jobs.recommend".equals(name)) {
            int limit = clean.path("limit").asInt(5);
            String q = clean.path("query").asText("");
            var feed = recommendations == null ? null : recommendations.sandboxRecommend(limit, q);
            var items =
                    feed == null
                            ? List.of()
                            : feed.items().stream()
                                    .map(StudentEvidenceTools::mapRecommended)
                                    .toList();
            var result = new ArrayList<DomainEvidence>();
            add(
                    result,
                    "JR:sandbox-feed",
                    "JOB_RECOMMENDATIONS",
                    "SANDBOX_DEMO_STUDENT",
                    "SANDBOX",
                    Map.of(
                            "sandboxDemo",
                            true,
                            "actorRole",
                            "SANDBOX_DEMO_STUDENT",
                            "coldStart",
                            feed != null && feed.coldStart(),
                            "items",
                            items));
            return boundEvidence(result);
        }
        if ("simulation.myEvidence".equals(name)) {
            var result = new ArrayList<DomainEvidence>();
            if ("APPLICATIONS".equals(clean.path("scope").asText(""))) {
                var demoApps =
                        List.of(
                                Map.of(
                                        "sandboxDemo",
                                        true,
                                        "enrollmentId",
                                        "sandbox-101",
                                        "slug",
                                        "vietcloud-backend-intern",
                                        "title",
                                        "Backend Engineer Intern (Sandbox Sample)",
                                        "company",
                                        "VietCloud Systems",
                                        "experienceMode",
                                        "RECRUITMENT",
                                        "status",
                                        "REVIEWED",
                                        "hrDecision",
                                        "SHORTLISTED",
                                        "hasFeedback",
                                        true,
                                        "currentlyShared",
                                        true),
                                Map.of(
                                        "sandboxDemo",
                                        true,
                                        "enrollmentId",
                                        "sandbox-102",
                                        "slug",
                                        "novaai-rag-intern",
                                        "title",
                                        "Applied AI / RAG Intern (Sandbox Sample)",
                                        "company",
                                        "NovaAI Labs",
                                        "experienceMode",
                                        "CV_ONLY",
                                        "status",
                                        "SUBMITTED",
                                        "hrDecision",
                                        "PENDING",
                                        "hasFeedback",
                                        false,
                                        "currentlyShared",
                                        true));
                add(
                        result,
                        "AP:sandbox-recent",
                        "OWN_APPLICATION_HISTORY",
                        "SANDBOX_DEMO_STUDENT",
                        "SANDBOX",
                        Map.of(
                                "sandboxDemo",
                                true,
                                "actorRole",
                                "SANDBOX_DEMO_STUDENT",
                                "recent",
                                demoApps,
                                "more",
                                false));
            } else {
                add(
                        result,
                        "OV:sandbox-simulations",
                        "OWN_SIMULATION_ACTIVITY",
                        "SANDBOX_DEMO_STUDENT",
                        "SANDBOX",
                        Map.of(
                                "sandboxDemo",
                                true,
                                "actorRole",
                                "SANDBOX_DEMO_STUDENT",
                                "totalEnrollments",
                                2,
                                "completed",
                                1,
                                "inProgress",
                                1));
            }
            return boundEvidence(result);
        }
        return preview(name, args);
    }

    public List<DomainEvidence> invoke(long owner, String name, JsonNode args) {
        return read(owner, name, args, true);
    }

    private List<DomainEvidence> read(long owner, String name, JsonNode args, boolean personal) {
        args = arguments(name, args);
        String filter = args.has("assessmentType") ? args.path("assessmentType").asText() : null;
        var result = new ArrayList<DomainEvidence>();
        if (name.equals("assessment.lookup")) {
            String scope = args.path("scope").asText("ALL");
            if (!personal && scope.equals("PERSONAL"))
                throw new edu.hcmute.careersim.common.exception.ApiException(
                        edu.hcmute.careersim.common.exception.ErrorCode.FORBIDDEN,
                        "No Student context exists in Admin preview.");
            if (personal && !scope.equals("CATALOG")) {
                add(
                        result,
                        "OV:assessment:"
                                + (filter == null
                                        ? "all"
                                        : CoreValues.hash(filter).substring(0, 12)),
                        "OWN_ASSESSMENT_ACTIVITY",
                        "OWNER",
                        "CURRENT",
                        Objects.requireNonNull(assessments.activity(owner, filter)));
                for (var a : assessments.readOwned(owner, filter).stream().limit(20).toList()) {
                    var payload = new LinkedHashMap<String, Object>();
                    payload.put("attemptId", a.attemptId());
                    payload.put("assessmentTypeCode", a.assessmentTypeCode());
                    payload.put("assessmentVersionId", a.assessmentVersionId());
                    payload.put("evaluatorKey", a.evaluatorKey());
                    payload.put("evaluatorVersion", a.evaluatorVersion());
                    payload.put("resultData", a.resultData());
                    payload.put("calculatedAt", a.calculatedAt());
                    String summaryText =
                            AssessmentEvaluatorRegistry.summarizeResult(
                                    a.assessmentTypeCode(), a.resultData());
                    if (summaryText != null && !summaryText.isBlank()) {
                        payload.put("resultSummary", summaryText);
                    }
                    add(
                            result,
                            "AR:" + a.attemptId(),
                            "ASSESSMENT_RESULT",
                            "OWNER",
                            a.assessmentVersionId(),
                            payload);
                }
            }
            if (!scope.equals("PERSONAL"))
                for (var t : catalogue.publicCatalog())
                    if (filter == null || t.code().equals(filter))
                        add(
                                result,
                                "AT:" + t.id(),
                                "ASSESSMENT_CATALOG",
                                "PUBLIC",
                                t.activeVersionId(),
                                t);
        } else if (name.equals("profile.me") && personal) {
            add(
                    result,
                    "PM:profile",
                    "OWN_CANDIDATE_PROFILE",
                    "OWNER",
                    "CURRENT",
                    readCandidateProfileSummary(owner));
        } else if (name.equals("jobs.recommend") && personal) {
            int limit = args.has("limit") ? args.path("limit").asInt(5) : 5;
            String query = args.path("query").asText("");
            var feed =
                    recommendations == null
                            ? null
                            : recommendations.recommendForStudent(owner, limit, false, query);
            var items =
                    feed == null
                            ? List.of()
                            : feed.items().stream()
                                    .map(StudentEvidenceTools::mapRecommended)
                                    .toList();
            add(
                    result,
                    "JR:feed",
                    "JOB_RECOMMENDATIONS",
                    "OWNER",
                    "CURRENT",
                    Map.of(
                            "coldStart",
                            feed == null || feed.coldStart(),
                            "signalSummary",
                            feed == null ? Map.of() : feed.signalSummary(),
                            "items",
                            items));
        } else if (name.equals("simulation.explore") && args.has("topic")) {
            var steps =
                    List.of(
                            "Browse IT Jobs (/simulations), review the JD, required skills, work mode, and salary details.",
                            "Apply with your Default/Saved CV (CV-only when enabled, or complete CV + interactive Job Explore tasks & quick quizzes when available).",
                            "Career quizzes are optional self-exploration guides (RIASEC, Interests, Abilities, Work Activities).",
                            "Track every application live across Submitted → Reviewing → Reviewed/Not Suitable → Invited plus HR feedback in My Profile → Applications (/dashboard?tab=applications) and your Notification Bell.");
            var purpose =
                    "JobVibe combines CV applications with practical Job Explore work samples and 3-pillar evidence-based HR evaluation.";
            var limits =
                    "Some experiences are exploration-only without hiring. Invitations do not confirm job offers.";
            result.add(
                    new DomainEvidence(
                            "WF:apply",
                            "APPLICATION_WORKFLOW",
                            "PUBLIC",
                            "2",
                            purpose + "\n" + String.join("\n", steps) + "\n" + limits,
                            CoreValues.tree(
                                    Map.of("steps", steps, "purpose", purpose, "limits", limits))));
        } else if (name.equals("simulation.explore") && args.has("slug")) {
            try {
                var job = scenarios.find(args.path("slug").asText());
                add(
                        result,
                        "JE:" + job.scenarioVersionId(),
                        "PUBLISHED_JOB_EXPERIENCE",
                        "PUBLIC",
                        job.scenarioVersionId(),
                        publicJobExperience(job));
            } catch (NotFoundException unpublishedOrMissing) {
                return List.of();
            }
        } else if (name.equals("simulation.explore")) {
            if (args.has("query") && !args.path("query").isTextual())
                CoreValues.invalid("Query must be text.");
            String q = args.path("query").asText("");
            if (q.length() > 200) CoreValues.invalid("Query too long.");
            String company = args.path("company").asText("").strip();
            String careerTrack = args.path("careerTrack").asText(null);
            String difficulty = args.path("difficulty").asText(null);
            String experienceLevel = args.path("experienceLevel").asText(null);
            String location = args.path("location").asText(null);
            String workModeFilter =
                    args.has("workMode")
                            ? args.path("workMode").asText().toUpperCase(Locale.ROOT)
                            : null;
            String expModeFilter =
                    args.has("experienceMode")
                            ? args.path("experienceMode").asText().toUpperCase(Locale.ROOT)
                            : null;

            int primaryLimit = company.isEmpty() ? 8 : 40;
            var primaryPage =
                    scenarios.search(
                            new edu.hcmute.careersim.simulation.dto.ScenarioContracts.CatalogQuery(
                                    q,
                                    careerTrack,
                                    difficulty,
                                    "NEWEST",
                                    null,
                                    primaryLimit,
                                    null,
                                    experienceLevel,
                                    workModeFilter,
                                    expModeFilter,
                                    location,
                                    null,
                                    null));
            List<edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary> matched =
                    primaryPage == null || primaryPage.items() == null
                            ? List.of()
                            : primaryPage.items();

            if (!company.isEmpty()) {
                matched =
                        matched.stream()
                                .filter(s -> fuzzyMatchScore(s, q, company) > 0)
                                .sorted(
                                        Comparator.comparingInt(
                                                        (edu.hcmute.careersim.simulation.dto
                                                                                .ScenarioContracts
                                                                                .Summary
                                                                        s) ->
                                                                fuzzyMatchScore(s, q, company))
                                                .reversed())
                                .limit(8)
                                .toList();
            }

            if (matched.isEmpty() && (!q.isBlank() || !company.isEmpty())) {
                List<edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary> pool =
                        loadFallbackCatalogPool(
                                careerTrack,
                                difficulty,
                                experienceLevel,
                                workModeFilter,
                                expModeFilter,
                                location);
                matched =
                        pool.stream()
                                .filter(s -> fuzzyMatchScore(s, q, company) > 0)
                                .sorted(
                                        Comparator.comparingInt(
                                                        (edu.hcmute.careersim.simulation.dto
                                                                                .ScenarioContracts
                                                                                .Summary
                                                                        s) ->
                                                                fuzzyMatchScore(s, q, company))
                                                .reversed())
                                .limit(8)
                                .toList();
                if (!matched.isEmpty()) {
                    for (var s : matched) {
                        add(
                                result,
                                "SC:" + s.scenarioVersionId(),
                                "PUBLISHED_SCENARIO",
                                "PUBLIC",
                                s.scenarioVersionId(),
                                publicScenario(s));
                    }
                } else {
                    if (pool.isEmpty()) {
                        pool = loadFallbackCatalogPool(null, null, null, null, null, null);
                    }
                    if (!pool.isEmpty()) {
                        addOpenCatalogDirectory(result, q, company, pool);
                    }
                }
            } else {
                for (var s : matched) {
                    add(
                            result,
                            "SC:" + s.scenarioVersionId(),
                            "PUBLISHED_SCENARIO",
                            "PUBLIC",
                            s.scenarioVersionId(),
                            publicScenario(s));
                }
            }
        } else if (name.equals("simulation.myEvidence") && args.has("scope")) {
            Map<String, Object> appHistory = readAllCandidateApplications(owner, 10);
            add(result, "AP:recent", "OWN_APPLICATION_HISTORY", "OWNER", "CURRENT", appHistory);
        } else if (name.equals("simulation.myEvidence")) {
            add(
                    result,
                    "OV:simulations",
                    "OWN_SIMULATION_ACTIVITY",
                    "OWNER",
                    "CURRENT",
                    Objects.requireNonNull(enrollments.activity(owner)));
            Map<String, Object> compactApps = readAllCandidateApplications(owner, 6);
            if (compactApps != null) {
                add(
                        result,
                        "AP:recent",
                        "OWN_APPLICATION_HISTORY",
                        "OWNER",
                        "CURRENT",
                        compactApps);
            }
            List<edu.hcmute.careersim.simulation.dto.ScenarioContracts.Enrollment>
                    recentEnrollments = enrollments.listRecent(owner, 5);
            if (recentEnrollments == null || recentEnrollments.isEmpty()) {
                recentEnrollments = enrollments.list(owner, 0, 5);
            }
            for (var e : recentEnrollments) {
                add(
                        result,
                        "EN:" + e.id(),
                        "OWN_ENROLLMENT_PROGRESS",
                        "OWNER",
                        e.scenarioVersionId(),
                        Map.of(
                                "enrollmentId",
                                e.id(),
                                "scenarioVersionId",
                                e.scenarioVersionId(),
                                "title",
                                canonicalTitle(e.metadata()),
                                "status",
                                e.status(),
                                "requiredTasks",
                                e.requiredTasks(),
                                "finalRequiredTasks",
                                e.finalRequiredTasks(),
                                "progression",
                                e.progression()));
                for (var progress :
                        e.progression().stream()
                                .filter(p -> p.finalized() && p.accessible())
                                .limit(8)
                                .toList()) {
                    var submission =
                            submissions.read(
                                    owner,
                                    Long.parseLong(e.id()),
                                    Long.parseLong(progress.taskId()));
                    if (submission.quizResult() != null)
                        add(
                                result,
                                "QR:" + submission.submissionId(),
                                "FINAL_QUIZ_RESULT",
                                "OWNER",
                                e.scenarioVersionId(),
                                Map.of(
                                        "enrollmentId",
                                        e.id(),
                                        "submissionId",
                                        submission.submissionId(),
                                        "taskId",
                                        submission.taskId(),
                                        "quizResult",
                                        submission.quizResult(),
                                        "finalized",
                                        true,
                                        "reviewed",
                                        progress.reviewed()));
                }
            }
            for (var c : evidence.completions(owner).stream().limit(10).toList())
                add(
                        result,
                        "CO:" + c.id(),
                        "COMPLETION_NOT_COMPETENCE",
                        "OWNER",
                        c.id(),
                        Map.of(
                                "completionId",
                                c.id(),
                                "enrollmentId",
                                c.enrollmentId(),
                                "completedAt",
                                c.completedAt(),
                                "resumeSnippet",
                                c.resumeSnippetText()));
            int i = 0;
            for (var p : evidence.readOwned(owner, 20))
                add(
                        result,
                        "SE:" + p.submissionId() + ":" + (i++),
                        "PRACTICED_SKILL",
                        "OWNER",
                        p.scenarioVersionId(),
                        p);
        } else CoreValues.invalid("Unknown Core tool.");
        return boundEvidence(result);
    }

    private List<DomainEvidence> boundEvidence(List<DomainEvidence> result) {
        int size = 0;
        var bounded = new ArrayList<DomainEvidence>();
        for (var d : result) {
            int length = CoreValues.write(d).length();
            if (size + length > 12000) continue;
            size += length;
            bounded.add(d);
        }
        return List.copyOf(bounded);
    }

    private Map<String, Object> publicScenario(
            edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary s) {
        // Explicit public allowlist, never serialize full version/task answer keys or rubrics.
        var fields = new LinkedHashMap<String, Object>();
        fields.put("scenarioVersionId", s.scenarioVersionId());
        fields.put("slug", s.slug());
        fields.put("title", canonicalTitle(s.metadata()));
        fields.put("company", s.enterpriseName());
        fields.put("careerTrack", s.metadata().careerTrack());
        fields.put("difficulty", s.metadata().difficulty());
        fields.put("summary", s.metadata().summary());
        fields.put("targetRole", s.metadata().targetRole());
        fields.put("introduction", s.metadata().introduction());
        fields.put("jobDescription", jobExcerpt(s.metadata().jobDescription(), 1600));
        fields.put("learningObjectives", s.metadata().learningObjectives());
        fields.put("estimatedMinutes", s.metadata().estimatedMinutes());
        fields.put("researchAllowed", !Boolean.FALSE.equals(s.metadata().researchAllowed()));
        fields.put("location", s.metadata().location());
        fields.put("workMode", s.metadata().workMode());
        fields.put("experienceLevel", s.metadata().experienceLevel());
        fields.put("experienceMode", s.metadata().experienceMode());
        fields.put("salaryMin", s.metadata().salaryMin());
        fields.put("salaryMax", s.metadata().salaryMax());
        fields.put("salaryCurrency", s.metadata().salaryCurrency());
        fields.put("salaryNegotiable", Boolean.TRUE.equals(s.metadata().salaryNegotiable()));
        fields.put("applicationDeadline", s.metadata().applicationDeadline());
        fields.put(
                "skills",
                (s.skills() == null || s.skills().isEmpty() ? s.metadata().skills() : s.skills())
                        .stream().limit(12).toList());
        fields.put("publishedAt", lookupPublishedAt(s.scenarioVersionId()));
        fields.put("taskOutline", s.taskOutline().stream().limit(12).toList());
        return fields;
    }

    private String lookupPublishedAt(String scenarioVersionId) {
        if (jdbc == null || scenarioVersionId == null || scenarioVersionId.isBlank()) {
            return null;
        }
        try {
            Timestamp ts =
                    jdbc
                            .query(
                                    "SELECT published_at FROM public.scenario_version WHERE id = ?",
                                    (r, n) -> r.getTimestamp(1),
                                    Long.parseLong(scenarioVersionId))
                            .stream()
                            .findFirst()
                            .orElse(null);
            return ts == null ? null : ts.toInstant().toString();
        } catch (Exception ignored) {
            return null;
        }
    }

    private static Map<String, Object> mapRecommended(RecommendedJob item) {
        var row = new LinkedHashMap<String, Object>();
        row.put("slug", item.slug());
        row.put("title", item.title());
        row.put("company", item.company());
        row.put("location", item.location());
        row.put("workMode", item.workMode());
        row.put("experienceLevel", item.experienceLevel());
        row.put("experienceMode", item.experienceMode());
        row.put("salarySummary", formatSalarySummary(item));
        row.put("matchScore", item.matchScore());
        row.put("fitTier", item.fitTier());
        row.put("matchedSkills", item.matchedSkills());
        row.put("missingSkills", item.missingSkills());
        row.put("reasons", item.reasons());
        row.put("alreadyApplied", item.alreadyApplied());
        return row;
    }

    private static String formatSalarySummary(RecommendedJob item) {
        if (item.salaryNegotiable()) return "Negotiable";
        String cur = item.salaryCurrency() == null ? "VND" : item.salaryCurrency();
        if (item.salaryMin() != null && item.salaryMax() != null) {
            return item.salaryMin() + "–" + item.salaryMax() + " " + cur;
        }
        if (item.salaryMin() != null) return "From " + item.salaryMin() + " " + cur;
        if (item.salaryMax() != null) return "Up to " + item.salaryMax() + " " + cur;
        return "Not disclosed";
    }

    private Map<String, Object> readAllCandidateApplications(long owner, int maxRows) {
        int cap = Math.max(1, Math.min(maxRows, 10));
        if (jdbc == null) {
            var page =
                    applications == null ? null : applications.applications(owner, Long.MAX_VALUE);
            if (page == null) {
                return null;
            }
            var entries =
                    page.items().stream()
                            .limit(cap)
                            .map(
                                    entry -> {
                                        var row = new LinkedHashMap<String, Object>();
                                        row.put("enrollmentId", entry.enrollmentId());
                                        row.put("slug", entry.slug());
                                        row.put("title", jobExcerpt(entry.title(), 180));
                                        row.put("company", jobExcerpt(entry.company(), 140));
                                        row.put("currentlyShared", entry.sharingActive());
                                        row.put(
                                                "status",
                                                entry.invitedAt() != null
                                                        ? "INVITED"
                                                        : entry.reviewedAt() != null
                                                                ? "REVIEWED"
                                                                : entry.reviewStartedAt() != null
                                                                        ? "REVIEWING"
                                                                        : "SUBMITTED");
                                        String feedbackText =
                                                entry.hrFeedback() == null
                                                        ? ""
                                                        : jobExcerpt(entry.hrFeedback(), 400);
                                        if (!feedbackText.isEmpty()) {
                                            row.put("feedbackText", feedbackText);
                                        }
                                        return (Map<String, Object>) row;
                                    })
                            .toList();
            return Map.of(
                    "recent",
                    entries,
                    "more",
                    page.items().size() > entries.size() || page.nextBefore() != null);
        }
        var rows =
                jdbc.query(
                        """
                SELECT se.id AS enrollment_id,
                       s.slug,
                       COALESCE(NULLIF(BTRIM(sv.target_role), ''), sv.title) AS title,
                       e.name AS company_name,
                       sv.experience_mode,
                       se.attempt_number,
                       se.resubmitted_after_review,
                       se.enrolled_at,
                       se.started_at,
                       se.completed_at,
                       se.status AS enrollment_status,
                       s.availability_status,
                       eval.hr_decision,
                       eval.feedback_draft,
                       eval.feedback_sent_at,
                       (eval.feedback_sent_at IS NOT NULL OR NULLIF(btrim(COALESCE(eval.feedback_draft, '')), '') IS NOT NULL) AS has_feedback,
                       EXISTS(
                           SELECT 1 FROM public.application_review_event are
                           WHERE are.enrollment_id = se.id AND are.stage = 'INVITED'
                       ) AS has_invited_event,
                       EXISTS(
                           SELECT 1 FROM public.application_review_event are
                           WHERE are.enrollment_id = se.id AND are.stage = 'NOT_SUITABLE'
                       ) AS has_not_suitable_event,
                       EXISTS(
                           SELECT 1 FROM public.application_review_event are
                           WHERE are.enrollment_id = se.id AND are.stage = 'REVIEWED'
                       ) AS has_reviewed_event,
                       EXISTS(
                           SELECT 1 FROM public.application_review_event are
                           WHERE are.enrollment_id = se.id AND are.stage = 'REVIEWING'
                       ) AS has_reviewing_event,
                       EXISTS(
                           SELECT 1 FROM public.consent_grant cg
                           WHERE cg.user_id = se.student_id
                             AND (cg.enterprise_id = s.enterprise_id
                                  OR cg.recipient_key = 'enterprise:' || s.enterprise_id::text)
                             AND cg.purpose IN ('COMPLETION_SHARE', 'SUBMISSION_SHARE', 'APPLICATION_SHARE')
                             AND cg.confirmed_at <= CURRENT_TIMESTAMP
                             AND cg.revoked_at IS NULL
                             AND (cg.expires_at IS NULL OR cg.expires_at > CURRENT_TIMESTAMP)
                       ) AS currently_shared
                FROM public.simulation_enrollment se
                JOIN public.scenario_version sv ON sv.id = se.scenario_version_id
                JOIN public.scenario s ON s.id = sv.scenario_id
                JOIN public.enterprise e ON e.id = s.enterprise_id
                LEFT JOIN public.application_ai_evaluation eval ON eval.enrollment_id = se.id
                WHERE se.student_id = ?
                ORDER BY COALESCE(se.completed_at, se.started_at, se.enrolled_at) DESC, se.id DESC
                LIMIT ?
                """,
                        (r, n) -> {
                            String hrDecision = r.getString("hr_decision");
                            String enrollmentStatus = r.getString("enrollment_status");
                            boolean invited = r.getBoolean("has_invited_event");
                            boolean notSuitable =
                                    r.getBoolean("has_not_suitable_event")
                                            || "NOT_SUITABLE".equals(hrDecision);
                            boolean reviewed = r.getBoolean("has_reviewed_event");
                            boolean reviewing = r.getBoolean("has_reviewing_event");
                            String status;
                            if (notSuitable) {
                                status = "NOT_SUITABLE";
                            } else if (invited) {
                                status = "INVITED";
                            } else if (reviewed) {
                                status = "REVIEWED";
                            } else if (reviewing) {
                                status = "REVIEWING";
                            } else if ("COMPLETED".equals(enrollmentStatus)) {
                                status = "SUBMITTED";
                            } else if ("IN_PROGRESS".equals(enrollmentStatus)) {
                                status = "IN_PROGRESS";
                            } else {
                                status = "ENROLLED";
                            }
                            Timestamp enrolledTs = r.getTimestamp("enrolled_at");
                            Timestamp completedTs = r.getTimestamp("completed_at");
                            var item = new LinkedHashMap<String, Object>();
                            item.put("enrollmentId", Long.toString(r.getLong("enrollment_id")));
                            item.put("slug", r.getString("slug"));
                            item.put("title", jobExcerpt(r.getString("title"), 180));
                            item.put("company", jobExcerpt(r.getString("company_name"), 140));
                            item.put("experienceMode", r.getString("experience_mode"));
                            item.put("attemptNumber", r.getInt("attempt_number"));
                            item.put(
                                    "resubmittedAfterReview",
                                    r.getBoolean("resubmitted_after_review"));
                            item.put(
                                    "appliedAt",
                                    completedTs != null
                                            ? completedTs.toInstant().toString()
                                            : enrolledTs != null
                                                    ? enrolledTs.toInstant().toString()
                                                    : null);
                            item.put(
                                    "completedAt",
                                    completedTs == null
                                            ? null
                                            : completedTs.toInstant().toString());
                            item.put("jobAvailability", r.getString("availability_status"));
                            item.put("status", status);
                            item.put("hrDecision", hrDecision == null ? "PENDING" : hrDecision);
                            boolean hasFeedback = r.getBoolean("has_feedback");
                            item.put("hasFeedback", hasFeedback);
                            Timestamp feedbackSentTs = r.getTimestamp("feedback_sent_at");
                            boolean feedbackVisible =
                                    feedbackSentTs != null
                                            || "SHORTLISTED".equals(hrDecision)
                                            || "NOT_SUITABLE".equals(hrDecision);
                            if (feedbackVisible) {
                                String sanitizedFeedback =
                                        jobExcerpt(r.getString("feedback_draft"), 400);
                                if (!sanitizedFeedback.isEmpty()) {
                                    item.put("feedbackText", sanitizedFeedback);
                                }
                            }
                            item.put("currentlyShared", r.getBoolean("currently_shared"));
                            return (Map<String, Object>) item;
                        },
                        owner,
                        cap + 1);
        boolean more = rows.size() > cap;
        var boundedRows = rows.stream().limit(cap).toList();
        return Map.of("recent", boundedRows, "more", more);
    }

    private Map<String, Object> readCandidateProfileSummary(long owner) {
        if (jdbc == null) {
            var out = new LinkedHashMap<String, Object>();
            var cp = candidateProfiles == null ? null : candidateProfiles.mine(owner);
            var idMe = identity == null ? null : identity.me(owner);
            out.put("headline", cp == null ? "" : jobExcerpt(cp.details().headline(), 160));
            out.put("about", cp == null ? "" : jobExcerpt(cp.details().about(), 400));
            out.put("location", cp == null ? "" : jobExcerpt(cp.details().location(), 160));
            out.put("skills", cp == null ? List.of() : cp.details().skills());
            out.put(
                    "projectTitles",
                    cp == null
                            ? List.of()
                            : cp.details().projects().stream().map(p -> p.title()).toList());
            out.put("major", idMe == null ? "" : idMe.profile().path("major").asText(""));
            out.put("hasDefaultCv", cp != null && !cp.cvs().isEmpty());
            return out;
        }
        var rows =
                jdbc.query(
                        """
                SELECT sp.school_name,
                       sp.major,
                       sp.education_level,
                       sp.graduation_year,
                       sp.career_goal,
                       sp.declared_interests::text AS interests_json,
                       COALESCE(cp.headline, '') AS headline,
                       COALESCE(cp.about, '') AS about,
                       COALESCE(cp.location, '') AS location,
                       COALESCE(cp.skills::text, '[]') AS skills_json,
                       COALESCE(cp.projects::text, '[]') AS projects_json,
                       (
                           SELECT cv.title
                           FROM public.candidate_cv cv
                           WHERE cv.student_id = ? AND cv.removed_at IS NULL
                           ORDER BY cv.is_default DESC, cv.id ASC
                           LIMIT 1
                       ) AS default_cv_title,
                       (
                           SELECT COUNT(*) FROM public.candidate_saved_scenario css
                           WHERE css.student_id = ?
                       ) AS saved_jobs_count
                FROM public.student_profiles sp
                LEFT JOIN public.candidate_profile cp ON cp.student_id = sp.user_id
                WHERE sp.user_id = ?
                """,
                        (r, n) -> {
                            var out = new LinkedHashMap<String, Object>();
                            out.put("headline", jobExcerpt(r.getString("headline"), 160));
                            out.put("about", jobExcerpt(r.getString("about"), 400));
                            out.put("location", jobExcerpt(r.getString("location"), 160));
                            out.put("skills", readJsonList(r.getString("skills_json")));
                            out.put(
                                    "projectTitles",
                                    extractProjectTitles(r.getString("projects_json")));
                            out.put("schoolName", jobExcerpt(r.getString("school_name"), 160));
                            out.put("major", jobExcerpt(r.getString("major"), 160));
                            out.put(
                                    "educationLevel",
                                    jobExcerpt(r.getString("education_level"), 80));
                            out.put(
                                    "graduationYear",
                                    r.getObject("graduation_year") == null
                                            ? null
                                            : ((Number) r.getObject("graduation_year")).intValue());
                            out.put("careerGoal", jobExcerpt(r.getString("career_goal"), 300));
                            out.put(
                                    "declaredInterests",
                                    readJsonList(r.getString("interests_json")));
                            String cvTitle = r.getString("default_cv_title");
                            out.put("defaultCvTitle", cvTitle);
                            out.put("hasDefaultCv", cvTitle != null && !cvTitle.isBlank());
                            out.put("savedJobsCount", r.getInt("saved_jobs_count"));
                            out.put(
                                    "followedCompanies",
                                    jdbc.queryForList(
                                            """
                                    SELECT e.name
                                    FROM public.student_company_follow f
                                    JOIN public.enterprise e ON e.id = f.enterprise_id
                                    WHERE f.student_id = ?
                                    ORDER BY f.created_at DESC
                                    LIMIT 10
                                    """,
                                            String.class,
                                            owner));
                            return out;
                        },
                        owner,
                        owner,
                        owner);
        return rows.stream().findFirst().orElseGet(() -> new LinkedHashMap<>());
    }

    private List<String> readJsonList(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) return List.of();
        try {
            ObjectMapper mapper = json != null ? json : new ObjectMapper();
            return mapper.readValue(rawJson, new TypeReference<List<String>>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private List<String> extractProjectTitles(String projectsJson) {
        if (projectsJson == null || projectsJson.isBlank()) return List.of();
        try {
            ObjectMapper mapper = json != null ? json : new ObjectMapper();
            JsonNode arr = mapper.readTree(projectsJson);
            var titles = new ArrayList<String>();
            if (arr.isArray()) {
                for (JsonNode p : arr) {
                    String title = jobExcerpt(p.path("title").asText(""), 100);
                    if (!title.isBlank()) titles.add(title);
                }
            }
            return titles;
        } catch (Exception ex) {
            return List.of();
        }
    }

    private Map<String, Object> publicJobExperience(
            edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary job) {
        var fields = publicScenario(job);
        String canonical = canonicalTitle(job.metadata());
        fields.put("title", jobExcerpt(canonical, 180));
        String rawExperienceTitle = job.metadata().title();
        if (rawExperienceTitle != null
                && !rawExperienceTitle.isBlank()
                && !rawExperienceTitle.strip().equalsIgnoreCase(canonical)) {
            fields.put("experienceTitle", jobExcerpt(rawExperienceTitle, 180));
        }
        fields.put("company", jobExcerpt(job.enterpriseName(), 160));
        fields.put("targetRole", jobExcerpt(job.metadata().targetRole(), 120));
        fields.put("careerTrack", jobExcerpt(job.metadata().careerTrack(), 60));
        fields.put("summary", jobExcerpt(job.metadata().summary(), 450));
        fields.put("introduction", jobExcerpt(job.metadata().introduction(), 850));
        fields.put("learningObjectives", jobExcerpt(job.metadata().learningObjectives(), 420));
        fields.put("taskCount", job.taskOutline().size());
        fields.put(
                "taskOutline",
                job.taskOutline().stream()
                        .limit(6)
                        .map(
                                task ->
                                        Map.of(
                                                "position", task.position(),
                                                "title", jobExcerpt(task.title(), 80),
                                                "type", task.taskType(),
                                                "required", task.required()))
                        .toList());
        fields.put("skills", job.skills().stream().limit(8).map(s -> jobExcerpt(s, 50)).toList());
        return fields;
    }

    private List<edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary>
            loadFallbackCatalogPool(
                    String careerTrack,
                    String difficulty,
                    String experienceLevel,
                    String workMode,
                    String experienceMode,
                    String location) {
        List<edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary> pool = List.of();
        try {
            var filtered =
                    scenarios.search(
                            new edu.hcmute.careersim.simulation.dto.ScenarioContracts.CatalogQuery(
                                    "",
                                    careerTrack,
                                    difficulty,
                                    "NEWEST",
                                    null,
                                    40,
                                    null,
                                    experienceLevel,
                                    workMode,
                                    experienceMode,
                                    location,
                                    null,
                                    null));
            if (filtered != null && filtered.items() != null && !filtered.items().isEmpty()) {
                pool = filtered.items();
            }
        } catch (Exception ignored) {
            pool = List.of();
        }
        if (pool.isEmpty()) {
            try {
                var listed = scenarios.list(null, 40, "");
                if (listed != null && !listed.isEmpty()) {
                    pool =
                            listed.stream()
                                    .filter(
                                            s ->
                                                    (careerTrack == null
                                                                    || careerTrack.isBlank()
                                                                    || careerTrack.equalsIgnoreCase(
                                                                            s.metadata()
                                                                                    .careerTrack()))
                                                            && (difficulty == null
                                                                    || difficulty.isBlank()
                                                                    || difficulty.equalsIgnoreCase(
                                                                            s.metadata()
                                                                                    .difficulty()))
                                                            && (workMode == null
                                                                    || workMode.isBlank()
                                                                    || workMode.equalsIgnoreCase(
                                                                            s.metadata()
                                                                                    .workMode()))
                                                            && (experienceMode == null
                                                                    || experienceMode.isBlank()
                                                                    || experienceMode
                                                                            .equalsIgnoreCase(
                                                                                    s.metadata()
                                                                                            .experienceMode())))
                                    .toList();
                }
            } catch (Exception ignored) {
                pool = List.of();
            }
        }
        return pool;
    }

    private void addOpenCatalogDirectory(
            List<DomainEvidence> result,
            String searchedQuery,
            String searchedCompany,
            List<edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary> pool) {
        var openJobs =
                pool.stream()
                        .limit(15)
                        .map(
                                s -> {
                                    var row = new LinkedHashMap<String, Object>();
                                    row.put("slug", s.slug());
                                    row.put("title", jobExcerpt(canonicalTitle(s.metadata()), 120));
                                    row.put("company", jobExcerpt(s.enterpriseName(), 100));
                                    row.put("workMode", s.metadata().workMode());
                                    row.put("experienceMode", s.metadata().experienceMode());
                                    row.put("salaryMin", s.metadata().salaryMin());
                                    row.put("salaryMax", s.metadata().salaryMax());
                                    row.put("salaryCurrency", s.metadata().salaryCurrency());
                                    row.put(
                                            "salaryNegotiable",
                                            Boolean.TRUE.equals(s.metadata().salaryNegotiable()));
                                    return row;
                                })
                        .toList();
        var data = new LinkedHashMap<String, Object>();
        if (searchedQuery != null && !searchedQuery.isBlank()) {
            data.put("searchedQuery", searchedQuery);
        }
        if (searchedCompany != null && !searchedCompany.isBlank()) {
            data.put("searchedCompany", searchedCompany);
        }
        data.put("openJobs", openJobs);
        add(result, "CD:open-jobs", "OPEN_CATALOG_DIRECTORY", "PUBLIC", "CURRENT", data);
    }

    private static String canonicalTitle(
            edu.hcmute.careersim.simulation.dto.ScenarioContracts.Metadata metadata) {
        if (metadata == null) {
            return "";
        }
        String role = metadata.targetRole();
        if (role != null && !role.isBlank()) {
            return role.strip();
        }
        return metadata.title() == null ? "" : metadata.title();
    }

    private static int fuzzyMatchScore(
            edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary s,
            String query,
            String companyQuery) {
        String company = foldForFuzzy(s.enterpriseName());
        String title = foldForFuzzy(s.metadata().title());
        String targetRole = foldForFuzzy(s.metadata().targetRole());
        String summary = foldForFuzzy(s.metadata().summary());
        String jd = foldForFuzzy(s.metadata().jobDescription());
        String skillsText =
                foldForFuzzy(
                        String.join(
                                " ",
                                s.skills() == null || s.skills().isEmpty()
                                        ? s.metadata().skills()
                                        : s.skills()));
        String allHaystack =
                String.join(" ", company, title, targetRole, summary, jd, skillsText).strip();

        int score = 0;
        if (companyQuery != null && !companyQuery.isBlank()) {
            int companyScore = fuzzyPhraseScore(foldForFuzzy(companyQuery), company);
            if (companyScore <= 0) {
                return 0;
            }
            score += companyScore * 3;
        }
        if (query != null && !query.isBlank()) {
            String foldedQ = foldForFuzzy(query);
            int directScore =
                    fuzzyPhraseScore(
                            foldedQ,
                            String.join(" ", company, title, targetRole, skillsText).strip());
            if (directScore <= 0 && !foldedQ.isEmpty() && allHaystack.contains(foldedQ)) {
                directScore = 80;
            }
            if (directScore <= 0) {
                if (companyQuery == null || companyQuery.isBlank()) {
                    return 0;
                }
            } else {
                score += directScore;
            }
        }
        return score;
    }

    private static int fuzzyPhraseScore(String needle, String haystack) {
        if (needle.isEmpty() || haystack.isEmpty()) {
            return 0;
        }
        if (haystack.contains(needle)) {
            return 100;
        }
        List<String> needleTokens = tokenizeFuzzy(needle);
        List<String> hayTokens = tokenizeFuzzy(haystack);
        if (needleTokens.isEmpty() || hayTokens.isEmpty()) {
            return 0;
        }
        int matched = 0;
        int tokenPoints = 0;
        for (String nt : needleTokens) {
            int bestTokenScore = 0;
            for (String ht : hayTokens) {
                if (ht.equals(nt)) {
                    bestTokenScore = Math.max(bestTokenScore, 30);
                } else if (nt.length() >= 3 && (ht.contains(nt) || nt.contains(ht))) {
                    bestTokenScore = Math.max(bestTokenScore, 22);
                } else if (nt.length() >= 4 && ht.length() >= 4) {
                    int maxDist = Math.max(nt.length(), ht.length()) >= 8 ? 2 : 1;
                    int dist = levenshteinDistance(nt, ht, 2);
                    if (dist <= 2 && dist <= maxDist + (nt.length() >= 6 ? 1 : 0)) {
                        bestTokenScore = Math.max(bestTokenScore, dist == 1 ? 20 : 12);
                    }
                }
            }
            if (bestTokenScore > 0) {
                matched++;
                tokenPoints += bestTokenScore;
            }
        }
        int minRequired = needleTokens.size() == 1 ? 1 : (int) Math.ceil(needleTokens.size() * 0.6);
        return matched >= minRequired ? tokenPoints : 0;
    }

    private static List<String> tokenizeFuzzy(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        return Arrays.stream(text.split("[^\\p{Alnum}]+"))
                .map(String::strip)
                .filter(t -> t.length() >= 2)
                .toList();
    }

    private static String foldForFuzzy(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String decomposed = java.text.Normalizer.normalize(input, java.text.Normalizer.Form.NFD);
        String stripped = decomposed.replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return stripped.replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ")
                .strip();
    }

    private static int levenshteinDistance(String a, String b, int threshold) {
        int n = a.length();
        int m = b.length();
        if (Math.abs(n - m) > threshold) {
            return threshold + 1;
        }
        int[] prev = new int[m + 1];
        int[] curr = new int[m + 1];
        for (int j = 0; j <= m; j++) {
            prev[j] = j;
        }
        for (int i = 1; i <= n; i++) {
            curr[0] = i;
            int rowMin = curr[0];
            char ca = a.charAt(i - 1);
            for (int j = 1; j <= m; j++) {
                int cost = ca == b.charAt(j - 1) ? 0 : 1;
                curr[j] = Math.min(Math.min(curr[j - 1] + 1, prev[j] + 1), prev[j - 1] + cost);
                rowMin = Math.min(rowMin, curr[j]);
            }
            if (rowMin > threshold) {
                return threshold + 1;
            }
            int[] tmp = prev;
            prev = curr;
            curr = tmp;
        }
        return prev[m];
    }

    private String jobExcerpt(String text, int limit) {
        if (text == null || text.isBlank()) return "";
        String plain = text.replaceAll("[\\p{Cc}\\s]+", " ").strip();
        int boundary = Math.min(limit, plain.length());
        if (boundary > 0 && Character.isHighSurrogate(plain.charAt(boundary - 1))) boundary--;
        String excerpt = plain.substring(0, boundary).stripTrailing();
        return excerpt.isEmpty() ? "" : AgentInputPolicy.minimize(excerpt, limit);
    }

    /** Recheck current Core authority before using or replaying stored evidence. */
    public boolean available(long owner, Collection<DomainEvidence> delivered) {
        try {
            for (var d : delivered) {
                if (d.kind().equals("PUBLISHED_JOB_EXPERIENCE")) {
                    var job = scenarios.find(d.data().path("slug").asText());
                    if (!job.scenarioVersionId().equals(d.versionId())) return false;
                }
                if (d.kind().equals("OWN_ASSESSMENT_ACTIVITY")) {
                    String filter =
                            d.data().path("assessmentType").isNull()
                                    ? null
                                    : d.data().path("assessmentType").asText();
                    // Recheck current owner authority. Counts are an execution-time snapshot:
                    // starting another quiz must not make earlier conversations unreadable.
                    Objects.requireNonNull(assessments.activity(owner, filter));
                }
                if (d.kind().equals("OWN_APPLICATION_HISTORY"))
                    Objects.requireNonNull(applications.applications(owner, Long.MAX_VALUE));
                if (d.kind().equals("OWN_SIMULATION_ACTIVITY"))
                    Objects.requireNonNull(enrollments.activity(owner));
                if (d.kind().equals("PRACTICED_SKILL")
                        && !evidence.ownsFinal(
                                owner,
                                d.data().path("submissionId").asText(),
                                d.versionId(),
                                d.data().path("skillCode").asText())) return false;
                if (d.kind().equals("ASSESSMENT_RESULT")) {
                    var current =
                            catalogue.result(
                                    owner, CoreValues.id(d.data().path("attemptId").asText()));
                    if (!current.assessmentVersionId().equals(d.versionId())) return false;
                }
                if (d.kind().equals("OWN_ENROLLMENT_PROGRESS")) {
                    var current =
                            enrollments.read(
                                    owner, CoreValues.id(d.data().path("enrollmentId").asText()));
                    if (!current.scenarioVersionId().equals(d.versionId())) return false;
                }
                if (d.kind().equals("FINAL_QUIZ_RESULT")) {
                    var current =
                            submissions.read(
                                    owner,
                                    CoreValues.id(d.data().path("enrollmentId").asText()),
                                    CoreValues.id(d.data().path("taskId").asText()));
                    if (!"FINAL".equals(current.status())
                            || !current.submissionId()
                                    .equals(d.data().path("submissionId").asText())
                            || !d.data().path("quizResult").equals(current.quizResult()))
                        return false;
                }
            }
            return true;
        } catch (edu.hcmute.careersim.common.exception.ApiException denied) {
            return false;
        }
    }

    private void add(
            List<DomainEvidence> to,
            String id,
            String kind,
            String access,
            String version,
            Object value) {
        var data = CoreValues.tree(value);
        String text = AgentInputPolicy.minimize(CoreValues.write(data), 18000);
        to.add(new DomainEvidence(id, kind, access, version, text, data));
    }
}
