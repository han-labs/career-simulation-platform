package edu.hcmute.careersim.guidance.service.impl;

import edu.hcmute.careersim.assessment.access.AssessmentEvidenceAccess;
import edu.hcmute.careersim.assessment.access.AssessmentEvidenceAccess.AssessmentEvidence;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.guidance.dao.GuidanceDao;
import edu.hcmute.careersim.guidance.dto.DashboardResponse;
import edu.hcmute.careersim.guidance.dto.PlanResponse;
import edu.hcmute.careersim.guidance.dto.SavePlanRequest;
import edu.hcmute.careersim.guidance.dto.SynMessageRequest;
import edu.hcmute.careersim.guidance.dto.SynMessageResponse;
import edu.hcmute.careersim.guidance.service.GuidanceService;
import edu.hcmute.careersim.guidance.service.SynAgentOrchestrator;
import edu.hcmute.careersim.identity.access.StudentAccountAccess;
import edu.hcmute.careersim.identity.access.StudentAccountAccess.StudentAccount;
import edu.hcmute.careersim.simulation.access.SimulationEvidenceAccess;
import edu.hcmute.careersim.simulation.access.SimulationEvidenceAccess.SimulationEvidence;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class GuidanceServiceImpl implements GuidanceService {

    private static final Map<String, String> RIASEC_LABELS =
            Map.of(
                    "R", "Realistic",
                    "I", "Investigative",
                    "A", "Artistic",
                    "S", "Social",
                    "E", "Enterprising",
                    "C", "Conventional");

    private final StudentAccountAccess studentAccountAccess;
    private final AssessmentEvidenceAccess assessmentEvidenceAccess;
    private final SimulationEvidenceAccess simulationEvidenceAccess;
    private final GuidanceDao guidanceDao;
    private final SynAgentOrchestrator synAgentOrchestrator;

    private final edu.hcmute.careersim.guidance.service.SynTurnLifecycleService lifecycle;

    @org.springframework.beans.factory.annotation.Autowired
    private edu.hcmute.careersim.guidance.service.PlanCommands planCommands;

    @org.springframework.beans.factory.annotation.Autowired
    private edu.hcmute.careersim.guidance.service.ExplorationPlanService confirmedPlans;

    @org.springframework.beans.factory.annotation.Autowired
    private edu.hcmute.careersim.identity.access.PrivacyAdmission admission;

    @org.springframework.beans.factory.annotation.Autowired
    private edu.hcmute.careersim.simulation.access.ParticipationEvidenceAccess participation;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private edu.hcmute.careersim.common.ai.AiFeatureRegionAccess aiRegions;

    @org.springframework.beans.factory.annotation.Autowired
    public GuidanceServiceImpl(
            StudentAccountAccess a,
            AssessmentEvidenceAccess e,
            SimulationEvidenceAccess s,
            GuidanceDao d,
            SynAgentOrchestrator o,
            edu.hcmute.careersim.guidance.service.SynTurnLifecycleService lifecycle) {
        studentAccountAccess = a;
        assessmentEvidenceAccess = e;
        simulationEvidenceAccess = s;
        guidanceDao = d;
        synAgentOrchestrator = o;
        this.lifecycle = lifecycle;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardResponse getDashboard(String authenticatedEmail) {
        StudentAccount student = requireActiveStudent(authenticatedEmail);
        return buildDashboard(student);
    }

    @Override
    public SynMessageResponse sendMessage(String authenticatedEmail, SynMessageRequest request) {
        long startedAt = System.nanoTime();
        StudentAccount student = requireActiveStudent(authenticatedEmail);
        Long requestedAttemptId =
                request.context() == null || request.context().attemptId() == null
                        ? lifecycle.rememberedResult(
                                student.id(), request.sessionId(), request.message())
                        : request.context().attemptId();
        DashboardResponse dashboard =
                lifecycle.snapshot(() -> snapshotForRequest(student, requestedAttemptId));
        var work = lifecycle.snapshot(() -> participation.readOwned(student.id(), 20));

        {
            var turn = lifecycle.begin(student.id(), request);
            if (turn.response() != null) return turn.response();
            try (var scope =
                    edu.hcmute.careersim.guidance.service.SynExecutionScope.open(
                                    java.time.Duration.ofSeconds(20),
                                    () ->
                                            lifecycle.externalAllowed(
                                                    authenticatedEmail,
                                                    student.id(),
                                                    turn.sessionId(),
                                                    turn.id()),
                                    provider ->
                                            lifecycle.providerAllowed(
                                                    authenticatedEmail,
                                                    student.id(),
                                                    student.privacyVersion(),
                                                    provider),
                                    admission,
                                    student.id())
                            .withParticipation(work)) {
                boolean regionAllowsAi =
                        aiRegions == null
                                || aiRegions
                                        .runtimeConfig(
                                                edu.hcmute.careersim.common.ai.AiRegionKey
                                                        .CAREER_GUIDANCE)
                                        .map(c -> !c.isExplicitlyDisabled())
                                        .orElse(true);
                var result =
                        synAgentOrchestrator.respond(
                                student.id(),
                                student.consentedToAiAt() != null && regionAllowsAi,
                                request.withSession(turn.sessionId()),
                                dashboard,
                                requestedAttemptId);
                int latencyMs = (int) ((System.nanoTime() - startedAt) / 1_000_000);
                var reply =
                        lifecycle.finish(
                                authenticatedEmail,
                                turn,
                                result,
                                latencyMs,
                                student.privacyVersion());
                if (aiRegions != null) {
                    boolean usedAi = "AI".equals(result.auditSource());
                    aiRegions.recordBestEffort(
                            new edu.hcmute.careersim.common.ai.AiRegionUsageRecord(
                                    edu.hcmute.careersim.common.ai.AiRegionKey.CAREER_GUIDANCE,
                                    usedAi ? "AI" : (regionAllowsAi ? "STANDARD" : "DISABLED"),
                                    result.modelName() == null
                                            ? "standard-policy"
                                            : result.modelName(),
                                    usedAi ? "SUCCEEDED" : "FALLBACK",
                                    latencyMs,
                                    student.id(),
                                    "turn:" + turn.id(),
                                    "Career guidance turn (" + result.auditSource() + ")"));
                }
                return reply;
            } catch (RuntimeException exception) {
                if (aiRegions != null) {
                    int latencyMs = (int) ((System.nanoTime() - startedAt) / 1_000_000);
                    aiRegions.recordBestEffort(
                            new edu.hcmute.careersim.common.ai.AiRegionUsageRecord(
                                    edu.hcmute.careersim.common.ai.AiRegionKey.CAREER_GUIDANCE,
                                    "SYSTEM_DEFAULT",
                                    "standard-policy",
                                    "FAILED",
                                    latencyMs,
                                    student.id(),
                                    "turn:" + turn.id(),
                                    "Career guidance turn failed"));
                }
                lifecycle.failed(student.id(), turn.id());
                throw exception;
            }
        }
    }

    @Override
    @Transactional
    public boolean clearSynSession(String authenticatedEmail, java.util.UUID sessionId) {
        StudentAccount student = requireActiveStudent(authenticatedEmail);
        return lifecycle.clear(student.id(), sessionId);
    }

    @Override
    @Transactional
    public PlanResponse savePlan(String authenticatedEmail, SavePlanRequest request) {
        StudentAccount student = requireActiveStudent(authenticatedEmail);
        if (request.sessionId() != null) {
            var draft = lifecycle.pendingPlan(student.id(), request.sessionId());
            if (draft == null
                    || !draft.title().equals(request.title())
                    || !draft.steps().equals(request.steps()))
                throw new ApiException(ErrorCode.CONFLICT, "The server-known plan draft changed.");
        }
        var old = confirmedPlans.current(student.id());
        var saved =
                planCommands.confirm(
                        student.id(),
                        new edu.hcmute.careersim.guidance.dto.PlanContracts.Confirm(
                                old.map(p -> p.id()).orElse(null),
                                old.map(p -> p.revision()).orElse(null),
                                request.title(),
                                sanitizedSteps(request.steps())));
        return new PlanResponse(saved.title(), saved.steps(), saved.status(), true);
    }

    @Override
    public edu.hcmute.careersim.guidance.dto.SynTurnResponse getTurn(
            String email, java.util.UUID id) {
        var t = lifecycle.get(requireActiveStudent(email).id(), id);
        return new edu.hcmute.careersim.guidance.dto.SynTurnResponse(
                t.id(), t.state(), t.responseExpired() ? null : t.response());
    }

    @Override
    public void cancelTurn(String email, java.util.UUID id) {
        lifecycle.cancel(requireActiveStudent(email).id(), id);
    }

    @Override
    public SynMessageResponse.EvidenceReference getKnowledgeSource(String email, long id) {
        requireActiveStudent(email);
        return lifecycle.source(id);
    }

    @Override
    public edu.hcmute.careersim.guidance.dto.SynTurnResponse getRequestTurn(
            String email, java.util.UUID requestId) {
        var t = lifecycle.getRequest(requireActiveStudent(email).id(), requestId);
        return new edu.hcmute.careersim.guidance.dto.SynTurnResponse(
                t.id(), t.state(), t.responseExpired() ? null : t.response());
    }

    private StudentAccount requireActiveStudent(String email) {
        StudentAccount student =
                studentAccountAccess
                        .findByEmail(email)
                        .orElseThrow(() -> new NotFoundException("Student account was not found."));
        if (!"STUDENT".equals(student.role())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "A student account is required.");
        }
        if (!"ACTIVE".equals(student.status())) {
            throw new ApiException(ErrorCode.FORBIDDEN, "The student account is not active.");
        }
        return student;
    }

    private DashboardResponse snapshotForRequest(StudentAccount student, Long requestedAttemptId) {
        DashboardResponse dashboard = buildDashboard(student);
        if (requestedAttemptId != null
                && dashboard.recentResults().stream()
                        .noneMatch(result -> result.id() == requestedAttemptId)) {
            var owned =
                    simulationEvidenceAccess
                            .findOwnedEvaluated(student.id(), requestedAttemptId)
                            .orElseThrow(
                                    () ->
                                            new NotFoundException(
                                                    "Completed simulation evidence was not found."));
            var results = new ArrayList<>(dashboard.recentResults());
            results.add(toRecentResult(owned));
            dashboard =
                    new DashboardResponse(
                            dashboard.source(),
                            dashboard.studentName(),
                            dashboard.progress(),
                            dashboard.interestSignals(),
                            dashboard.skills(),
                            results,
                            dashboard.plan(),
                            dashboard.assessmentAttemptId());
        }
        return dashboard;
    }

    private DashboardResponse buildDashboard(StudentAccount student) {
        Optional<AssessmentEvidence> assessment =
                assessmentEvidenceAccess.findLatestCompleted(student.id());
        List<SimulationEvidence> simulations =
                simulationEvidenceAccess.findRecentEvaluated(student.id(), 10);
        Optional<GuidanceDao.CurrentPlan> plan = guidanceDao.findCurrentPlan(student.id());
        var confirmed = confirmedPlans.current(student.id());

        List<DashboardResponse.InterestSignal> signals =
                assessment.stream()
                        .flatMap(value -> value.scores().stream())
                        .sorted(
                                Comparator.comparingInt(
                                                AssessmentEvidenceAccess.DimensionScore::score)
                                        .reversed())
                        .limit(3)
                        .map(
                                score ->
                                        new DashboardResponse.InterestSignal(
                                                score.dimension(),
                                                RIASEC_LABELS.getOrDefault(
                                                        score.dimension(), score.dimension()),
                                                score.score()))
                        .toList();

        List<DashboardResponse.RecentResult> recentResults =
                simulations.stream().map(this::toRecentResult).toList();
        List<DashboardResponse.SkillSummary> skills = summarizeSkills(simulations);
        DashboardResponse.CurrentPlan currentPlan =
                plan.map(
                                value ->
                                        new DashboardResponse.CurrentPlan(
                                                value.title(),
                                                value.steps().isEmpty() ? "" : value.steps().get(0),
                                                value.status()))
                        .orElse(null);

        if (confirmed.isPresent()) {
            var p = confirmed.get();
            currentPlan =
                    new DashboardResponse.CurrentPlan(p.title(), p.steps().get(0), p.status());
        }
        int completed =
                (assessment.isPresent() ? 1 : 0)
                        + (!simulations.isEmpty() ? 1 : 0)
                        + (confirmed.isPresent() || plan.isPresent() ? 1 : 0);
        String progressLabel =
                completed == 0
                        ? "Start your exploration"
                        : completed + " of 3 exploration steps completed";

        return new DashboardResponse(
                "LIVE",
                student.displayName(),
                new DashboardResponse.Progress(completed, 3, progressLabel),
                signals,
                skills,
                recentResults,
                currentPlan,
                assessment.map(AssessmentEvidence::attemptId).orElse(null));
    }

    private DashboardResponse.RecentResult toRecentResult(SimulationEvidence simulation) {
        List<DashboardResponse.ResultOutcome> outcomes =
                simulation.outcomes().stream()
                        .map(
                                outcome ->
                                        new DashboardResponse.ResultOutcome(
                                                outcome.label(), outcome.status()))
                        .toList();
        return new DashboardResponse.RecentResult(
                simulation.attemptId(),
                simulation.title(),
                simulation.score(),
                "Completed simulation",
                outcomes,
                simulation.evaluatedAt(),
                simulation.careerTrack());
    }

    private List<DashboardResponse.SkillSummary> summarizeSkills(
            List<SimulationEvidence> simulations) {
        Map<String, DashboardResponse.SkillSummary> summaries = new LinkedHashMap<>();
        for (SimulationEvidence simulation : simulations) {
            for (SimulationEvidenceAccess.TaskOutcome outcome : simulation.outcomes()) {
                summaries.putIfAbsent(
                        outcome.label(),
                        new DashboardResponse.SkillSummary(
                                outcome.label(), outcome.status(), simulation.title()));
                if (summaries.size() == 3) {
                    return List.copyOf(summaries.values());
                }
            }
        }
        return new ArrayList<>(summaries.values());
    }

    private List<String> sanitizedSteps(List<String> steps) {
        return steps.stream().map(String::trim).toList();
    }
}
