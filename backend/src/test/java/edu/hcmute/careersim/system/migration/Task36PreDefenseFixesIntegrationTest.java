package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchCommand;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchResult;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.DiscoveryResponse;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteRequest;
import edu.hcmute.careersim.enterprise.service.EnterpriseTalentDiscoveryService;
import edu.hcmute.careersim.guidance.agent.domain.DomainEvidence;
import edu.hcmute.careersim.guidance.agent.service.StudentEvidenceTools;
import edu.hcmute.careersim.guidance.recommendation.dao.RecommendationEvidenceDao;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateJob;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.profiles.ProfileActivityProjection;
import edu.hcmute.careersim.simulation.dao.ApplicationEvaluationDao;
import edu.hcmute.careersim.simulation.dao.ApplicationTrackingDao;
import edu.hcmute.careersim.simulation.dao.CompletionDao;
import edu.hcmute.careersim.simulation.dao.RecruitmentDao;
import edu.hcmute.careersim.simulation.dao.ScenarioAnalyticsDao;
import edu.hcmute.careersim.simulation.domain.AnalyticsFilter;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.ApplicationDecisionRequest;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.ApplicationDecisionResult;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Finalize;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Item;
import edu.hcmute.careersim.simulation.service.ApplicationEvaluationService;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.RecruitmentService;
import edu.hcmute.careersim.simulation.service.ScenarioAnalyticsService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "app.agent-platform-enabled=true",
            "app.core-v2-enabled=true",
            "app.legacy-write-enabled=false",
            "app.ai.provider=disabled",
            "app.syn.cleanup-enabled=false",
            "server.servlet.session.cookie.secure=false"
        })
@Testcontainers
class Task36PreDefenseFixesIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", PG::getUsername);
        r.add("spring.datasource.password", PG::getPassword);
        r.add("spring.flyway.user", PG::getUsername);
        r.add("spring.flyway.password", PG::getPassword);
        r.add("app.storage.root", () -> storage.toString());
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired IdentityService identity;
    @Autowired ConsentService consents;
    @Autowired EnrollmentService enrollments;
    @Autowired TaskSubmissionService submissions;
    @Autowired ApplicationTrackingDao trackingDao;
    @Autowired ApplicationEvaluationDao evaluationDao;
    @Autowired ApplicationEvaluationService evaluationService;
    @Autowired RecruitmentDao recruitmentDao;
    @Autowired RecruitmentService recruitmentService;
    @Autowired ScenarioAnalyticsDao analyticsDao;
    @Autowired ScenarioAnalyticsService analyticsService;
    @Autowired EnterpriseTalentDiscoveryDao discoveryDao;
    @Autowired EnterpriseTalentDiscoveryService discoveryService;
    @Autowired RecommendationEvidenceDao recommendationDao;
    @Autowired CompletionDao completionDao;
    @Autowired ProfileActivityProjection profileProjection;
    @Autowired StudentEvidenceTools evidenceTools;
    @Autowired EnterpriseEmailDispatchAccess emailDispatch;

    @Test
    void canonicalTargetRolePrecedenceBlankFeedbackStripAndCompletionReadAllAlignOnPostgres() {
        String pass = "JobVibeTask36!2026";
        var hrAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "hr-task36@jobvibe.test",
                                pass,
                                "HR Lead Task36",
                                "ENTERPRISE",
                                "Task36 Tech Corp"));
        var stuAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "stu-task36@jobvibe.test", pass, "Nguyen Task36", "STUDENT", null));
        long hrUserId = Long.parseLong(hrAcc.id());
        long studentId = Long.parseLong(stuAcc.id());
        long entId = approveEnterprise(hrUserId);

        UUID publicKey = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO public.candidate_profile(student_id, public_key, headline, show_activity) VALUES (?, ?, 'Java Developer', true) ON CONFLICT (student_id) DO UPDATE SET public_key = EXCLUDED.public_key, show_activity = true",
                studentId,
                publicKey);

        // Scenario 1: title differs from non-blank target_role -> target_role MUST win everywhere
        SeededJob distinctRoleJob =
                seedScenario(
                        entId,
                        "task36-distinct-role",
                        "Internal Scenario Lab 01",
                        "Junior Backend Engineer");

        // Scenario 2: blank target_role -> MUST fall back seamlessly to title
        SeededJob blankRoleJob =
                seedScenario(entId, "task36-blank-fallback", "Fallback Frontend Position", "   ");

        // Enroll, finalize, self-review Scenario 1 -> creates completion + grants consent
        var enr1 = enrollments.enroll(studentId, distinctRoleJob.versionId());
        long eid1 = Long.parseLong(enr1.id());
        submissions.finalizeTask(
                studentId,
                eid1,
                distinctRoleJob.taskId(),
                0L,
                new Finalize(
                        UUID.randomUUID(),
                        List.of(
                                new Item(
                                        Long.toString(distinctRoleJob.defId()),
                                        "Implemented idempotent Spring Boot webhook consumer with Postgres.",
                                        null,
                                        null,
                                        null))));
        submissions.selfReview(studentId, eid1, distinctRoleJob.taskId());
        for (String purpose :
                List.of(
                        "PROFILE_SHARE",
                        "COMPLETION_SHARE",
                        "SUBMISSION_SHARE",
                        "RECRUITMENT_CONTACT")) {
            consents.grant(
                    studentId,
                    new IdentityContracts.Grant(
                            purpose,
                            Long.toString(entId),
                            "enterprise:" + entId,
                            "careersim-purpose-v1",
                            true));
        }

        // Also enroll & finalize Scenario 2 to verify blank target_role fallback across DAOs
        var enr2 = enrollments.enroll(studentId, blankRoleJob.versionId());
        long eid2 = Long.parseLong(enr2.id());
        submissions.finalizeTask(
                studentId,
                eid2,
                blankRoleJob.taskId(),
                0L,
                new Finalize(
                        UUID.randomUUID(),
                        List.of(
                                new Item(
                                        Long.toString(blankRoleJob.defId()),
                                        "Built React dashboard.",
                                        null,
                                        null,
                                        null))));
        submissions.selfReview(studentId, eid2, blankRoleJob.taskId());

        // 1) ApplicationEvaluationDao
        var ctx1 = evaluationDao.loadOwnedContext(eid1, entId);
        assertThat(ctx1.scenarioTitle()).isEqualTo("Junior Backend Engineer");
        var ctx2 = evaluationDao.loadOwnedContext(eid2, entId);
        assertThat(ctx2.scenarioTitle()).isEqualTo("Fallback Frontend Position");

        // 2) ApplicationTrackingDao
        var tracked = trackingDao.applications(studentId, 0L, 20);
        assertThat(tracked)
                .anySatisfy(
                        e -> {
                            assertThat(e.slug()).isEqualTo("task36-distinct-role");
                            assertThat(e.title()).isEqualTo("Junior Backend Engineer");
                        })
                .anySatisfy(
                        e -> {
                            assertThat(e.slug()).isEqualTo("task36-blank-fallback");
                            assertThat(e.title()).isEqualTo("Fallback Frontend Position");
                        });

        // 3) EnrollmentDao activityEntries & submissionSummary
        var overview = enrollments.activityOverview(studentId, 20);
        assertThat(overview.items())
                .anySatisfy(
                        e -> {
                            assertThat(e.slug()).isEqualTo("task36-distinct-role");
                            assertThat(e.title()).isEqualTo("Junior Backend Engineer");
                        })
                .anySatisfy(
                        e -> {
                            assertThat(e.slug()).isEqualTo("task36-blank-fallback");
                            assertThat(e.title()).isEqualTo("Fallback Frontend Position");
                        });
        assertThat(enrollments.submissionSummary(studentId, eid1).jobTitle())
                .isEqualTo("Junior Backend Engineer");
        assertThat(enrollments.submissionSummary(studentId, eid2).jobTitle())
                .isEqualTo("Fallback Frontend Position");

        // 4) ScenarioAnalyticsDao & Analytics
        var programs = analyticsDao.programs(entId);
        assertThat(programs)
                .anySatisfy(
                        p -> {
                            assertThat(p.scenarioId())
                                    .isEqualTo(Long.toString(distinctRoleJob.scenarioId()));
                            assertThat(p.title()).isEqualTo("Junior Backend Engineer");
                        })
                .anySatisfy(
                        p -> {
                            assertThat(p.scenarioId())
                                    .isEqualTo(Long.toString(blankRoleJob.scenarioId()));
                            assertThat(p.title()).isEqualTo("Fallback Frontend Position");
                        });
        var analyticsEv =
                analyticsService.evidence(
                        hrUserId,
                        entId,
                        AnalyticsFilter.of(
                                Long.toString(distinctRoleJob.scenarioId()), null, null, null),
                        null,
                        20);
        assertThat(analyticsEv.items())
                .extracting(e -> e.programTitle())
                .contains("Junior Backend Engineer");
        var candidates =
                analyticsDao.invitationCandidates(
                        entId,
                        AnalyticsFilter.of(
                                Long.toString(distinctRoleJob.scenarioId()), null, null, null),
                        List.of(),
                        20);
        assertThat(candidates)
                .extracting(ScenarioAnalyticsDao.InvitationCandidate::title)
                .contains("Junior Backend Engineer");

        // 5) EnterpriseTalentDiscoveryDao & Service
        assertThat(discoveryDao.findOwnedScenario(distinctRoleJob.scenarioId()))
                .get()
                .satisfies(s -> assertThat(s.title()).isEqualTo("Junior Backend Engineer"));
        assertThat(discoveryDao.findOwnedScenario(blankRoleJob.scenarioId()))
                .get()
                .satisfies(s -> assertThat(s.title()).isEqualTo("Fallback Frontend Position"));
        DiscoveryResponse discovery =
                discoveryService.discover(
                        hrUserId,
                        null,
                        null,
                        null,
                        null,
                        null,
                        Long.toString(distinctRoleJob.scenarioId()),
                        "relevance",
                        0,
                        12);
        assertThat(discovery.selectedJob().title()).isEqualTo("Junior Backend Engineer");
        assertThat(discovery.openJobs())
                .anySatisfy(
                        o -> {
                            if (o.scenarioId()
                                    .equals(Long.toString(distinctRoleJob.scenarioId()))) {
                                assertThat(o.title()).isEqualTo("Junior Backend Engineer");
                            }
                        });

        // 6) Talent discovery invite creates notification with canonical title & resolves slug
        discoveryService.invite(
                hrUserId,
                publicKey,
                new InviteRequest(Long.toString(distinctRoleJob.scenarioId()), "Join our team!"));
        var unified = recruitmentDao.unifiedInboxNotifications(studentId);
        assertThat(unified)
                .anySatisfy(
                        u -> {
                            assertThat(u.item().programTitle())
                                    .isEqualTo("Junior Backend Engineer");
                            assertThat(u.item().scenarioSlug()).isEqualTo("task36-distinct-role");
                        });

        // 7) RecommendationEvidenceDao
        CandidateJob recoJob =
                recommendationDao.loadJobBySlug("task36-distinct-role").orElseThrow();
        assertThat(recoJob.title()).isEqualTo("Junior Backend Engineer");
        assertThat(recommendationDao.loadOpenJobs())
                .anySatisfy(
                        j -> {
                            if ("task36-distinct-role".equals(j.slug())) {
                                assertThat(j.title()).isEqualTo("Junior Backend Engineer");
                            } else if ("task36-blank-fallback".equals(j.slug())) {
                                assertThat(j.title()).isEqualTo("Fallback Frontend Position");
                            }
                        });

        // 8) CompletionDao & ProfileActivityProjection (canonical targetRole snapshot)
        String cid1 = enrollments.read(studentId, eid1).completionId();
        assertThat(
                        completionDao
                                .read(studentId, Long.parseLong(cid1))
                                .certificateSnapshot()
                                .path("scenarioTitle")
                                .asText())
                .isEqualTo("Junior Backend Engineer");
        assertThat(profileProjection.completedExperiences(studentId))
                .contains("Junior Backend Engineer", "Fallback Frontend Position")
                .doesNotContain("Internal Scenario Lab 01");

        // 9) StudentEvidenceTools
        List<DomainEvidence> explore =
                evidenceTools.preview(
                        "simulation.explore",
                        json.valueToTree(Map.of("slug", "task36-distinct-role")));
        assertThat(explore)
                .anySatisfy(
                        d ->
                                assertThat(d.data().path("title").asText())
                                        .isEqualTo("Junior Backend Engineer"));
        List<DomainEvidence> myApps =
                evidenceTools.invoke(
                        studentId,
                        "simulation.myEvidence",
                        json.valueToTree(Map.of("scope", "APPLICATIONS")));
        assertThat(myApps)
                .anySatisfy(
                        d -> {
                            boolean found = false;
                            for (var item : d.data().path("recent")) {
                                if ("Junior Backend Engineer".equals(item.path("title").asText())) {
                                    found = true;
                                }
                            }
                            assertThat(found).isTrue();
                        });

        // 10) Blank feedback decision email strips "Constructive Feedback:" cleanly in Postgres
        // seeded templates
        DispatchResult blankRejectDispatch =
                emailDispatch.dispatchDecisionEmail(
                        new DispatchCommand(
                                entId,
                                "REJECT",
                                "stu-task36@jobvibe.test",
                                "Nguyen Task36",
                                "Junior Backend Engineer",
                                "Task36 Tech Corp",
                                "   ",
                                null,
                                null,
                                null));
        assertThat(blankRejectDispatch.resolvedBody())
                .contains("Junior Backend Engineer at Task36 Tech Corp")
                .doesNotContain("Constructive Feedback:")
                .doesNotContain("Thank you for completing")
                .doesNotContain("\n\n\n");

        ApplicationDecisionResult decisionResult =
                evaluationService.decide(
                        hrUserId,
                        eid1,
                        new ApplicationDecisionRequest(
                                "NOT_SUITABLE", "   ", false, null, null, null));
        assertThat(decisionResult.evaluation().feedbackDraft())
                .doesNotContain("Constructive Feedback:")
                .doesNotContain("Thank you for completing");
        assertThat(recruitmentService.inbox(studentId, 0L).invitations())
                .anySatisfy(r -> assertThat(r.programTitle()).isEqualTo("Junior Backend Engineer"));
    }

    private record SeededJob(long scenarioId, long versionId, long taskId, long defId) {}

    private SeededJob seedScenario(long entId, String slug, String title, String targetRole) {
        long scenarioId =
                jdbc.queryForObject(
                        "INSERT INTO public.scenario(enterprise_id, slug, availability_status, industry_code) VALUES (?, ?, 'ARCHIVED', 'IT') RETURNING id",
                        Long.class,
                        entId,
                        slug);
        long versionId =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.scenario_version(
                            scenario_id, version_number, status, title, target_role, career_track,
                            summary, introduction, learning_objectives, difficulty, estimated_minutes,
                            provenance, experience_mode, skills_json, application_deadline
                        ) VALUES (?, 1, 'DRAFT', ?, ?, 'BACKEND', 'Summary', 'Intro', 'Objectives',
                                  'INTERMEDIATE', 45, '{}', 'RECRUITMENT', '["Java","Spring Boot"]'::jsonb, ?)
                        RETURNING id
                        """,
                        Long.class,
                        scenarioId,
                        title,
                        targetRole,
                        java.sql.Timestamp.from(Instant.now().plusSeconds(7 * 86_400L)));
        jdbc.update(
                "INSERT INTO public.scenario_learning_policy(scenario_version_id, policy_version, progression_mode, scoring_schema_version) VALUES (?, 'ordered-review/1', 'ORDERED_SELF_REVIEW', '1')",
                versionId);
        long taskId =
                jdbc.queryForObject(
                        "INSERT INTO public.simulation_task(scenario_version_id, position, title, workplace_context, instructions, required) VALUES (?, 1, 'API Task', 'Context', 'Deliver API', true) RETURNING id",
                        Long.class,
                        versionId);
        jdbc.update(
                "INSERT INTO public.task_learning_policy(task_id, task_type) VALUES (?, 'TEXT')",
                taskId);
        long defId =
                jdbc.queryForObject(
                        "INSERT INTO public.task_deliverable_definition(task_id, position, name, format, required, validation_config) VALUES (?, 1, 'Solution', 'TEXT', true, '{\"schemaVersion\":1,\"minLength\":5,\"maxLength\":6000}'::jsonb) RETURNING id",
                        Long.class,
                        taskId);
        jdbc.update(
                "INSERT INTO public.career_skill(code, name, status) VALUES ('skill-java', 'Java', 'ACTIVE') ON CONFLICT (code) DO NOTHING");
        long skillId =
                jdbc.queryForObject(
                        "SELECT id FROM public.career_skill WHERE code = 'skill-java'", Long.class);
        jdbc.update(
                "INSERT INTO public.task_skill(task_id, skill_id, skill_name_snapshot) VALUES (?, ?, 'Java') ON CONFLICT DO NOTHING",
                taskId,
                skillId);
        jdbc.update(
                "UPDATE public.scenario_version SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, content_hash = ? WHERE id = ?",
                "f".repeat(64),
                versionId);
        jdbc.update(
                "UPDATE public.scenario SET current_version_id = ?, availability_status = 'AVAILABLE' WHERE id = ?",
                versionId,
                scenarioId);
        return new SeededJob(scenarioId, versionId, taskId, defId);
    }

    private long approveEnterprise(long repUserId) {
        long entId =
                jdbc.queryForObject(
                        "SELECT enterprise_id FROM public.enterprise_representative WHERE user_id = ?",
                        Long.class,
                        repUserId);
        jdbc.update(
                "UPDATE public.enterprise SET verification_status = 'VERIFIED', publishing_status = 'ENABLED' WHERE id = ?",
                entId);
        jdbc.update(
                "UPDATE public.enterprise_representative SET membership_status = 'ACTIVE', publishing_permission = true WHERE user_id = ?",
                repUserId);
        return entId;
    }
}
