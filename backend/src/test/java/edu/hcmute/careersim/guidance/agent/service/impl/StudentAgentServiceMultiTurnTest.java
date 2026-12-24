package edu.hcmute.careersim.guidance.agent.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.dao.*;
import edu.hcmute.careersim.guidance.agent.domain.*;
import edu.hcmute.careersim.guidance.agent.dto.AgentContracts.*;
import edu.hcmute.careersim.guidance.agent.dto.StudentAgentContracts.*;
import edu.hcmute.careersim.guidance.agent.service.*;
import edu.hcmute.careersim.guidance.dao.ConfirmedPlanDao;
import edu.hcmute.careersim.guidance.knowledge.dto.KnowledgeContracts.Passage;
import edu.hcmute.careersim.guidance.knowledge.service.KnowledgeStudioService;
import edu.hcmute.careersim.guidance.service.*;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Account;
import edu.hcmute.careersim.identity.service.IdentityService;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;

class StudentAgentServiceMultiTurnTest {

    @AfterEach
    void cleanupCooldowns() {
        AgentModelFailover.clearRateLimitCooldowns();
    }

    @Test
    void sustainsFifteenConsecutiveTurnsWithBoundedContextCompactionAndConnectRetry()
            throws Exception {
        final long owner = 42L;
        final UUID agentId = UUID.randomUUID();
        final UUID configId = UUID.randomUUID();
        final ObjectMapper json = new ObjectMapper().findAndRegisterModules();
        final AgentConfigurationPolicy prompts = new AgentConfigurationPolicy();

        JsonNode toolPolicy =
                CoreValues.tree(
                        Map.of(
                                "enabled",
                                List.of("simulation.explore", "jobs.recommend"),
                                "maxRounds",
                                4,
                                "maxToolCalls",
                                6,
                                "topK",
                                5,
                                "timeoutSeconds",
                                60));
        JsonNode memoryPolicy = CoreValues.tree(Map.of("enabled", true));
        JsonNode outputPolicy =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "grounding",
                                "GENERAL_ALLOWED",
                                "maxCharacters",
                                4000));
        JsonNode experienceConfig =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                2,
                                "name",
                                "Jobi",
                                "description",
                                "Career exploration assistant",
                                "audience",
                                "personal",
                                "language",
                                "vi",
                                "greeting",
                                "Xin chào! Mình là Jobi.",
                                "timezone",
                                "Asia/Ho_Chi_Minh",
                                "variables",
                                Map.of(),
                                "fallbackModelKeys",
                                List.of("gemini/secondary-flash"),
                                "chat",
                                Map.of(
                                        "includeHistory",
                                        true,
                                        "maxTurns",
                                        4,
                                        "showSourceExcerpts",
                                        true,
                                        "responseStyle",
                                        "balanced")));
        String configHash = "cfg-hash-v1";
        Configuration config =
                new Configuration(
                        configId.toString(),
                        agentId.toString(),
                        1,
                        "gemini/gemini-4-hydrogen",
                        "Guide students step by step with concrete evidence.",
                        prompts.reference(),
                        prompts.promptHash("Guide students step by step with concrete evidence."),
                        toolPolicy,
                        memoryPolicy,
                        outputPolicy,
                        List.of(),
                        "PUBLISHED",
                        configHash,
                        Instant.now(),
                        Instant.now(),
                        experienceConfig);

        // In-memory state backing AgentSessionDao and AgentExecutionDao
        final List<Interaction> interactions = new ArrayList<>();
        final Map<UUID, Interaction> interactionById = new LinkedHashMap<>();
        final Map<UUID, Execution> executionById = new LinkedHashMap<>();
        final Map<UUID, Set<UUID>> executionSourcesMap = new LinkedHashMap<>();
        final Map<UUID, Long> lastEventByExecution = new LinkedHashMap<>();
        final AtomicInteger seqCounter = new AtomicInteger(0);
        final JsonNode[] sessionSummary = new JsonNode[1];
        final Set<UUID> summarySources = new LinkedHashSet<>();
        final UUID[] sessionIdHolder = new UUID[1];

        AgentSessionDao sessions = mock(AgentSessionDao.class);
        AgentExecutionDao executions = mock(AgentExecutionDao.class);
        AgentRegistryDao registry = mock(AgentRegistryDao.class);
        AgentRoleBindingDao roleBindings = mock(AgentRoleBindingDao.class);
        InsightReportDao reports = mock(InsightReportDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        IdentityService identity = mock(IdentityService.class);
        KnowledgeStudioService knowledge = mock(KnowledgeStudioService.class);
        AgentModelProvider model = mock(AgentModelProvider.class);
        StudentEvidenceTools tools = mock(StudentEvidenceTools.class);
        AgentUsageMetrics metrics = new AgentUsageMetrics(new SynUsagePricing(json, "[]"));
        PlanCommands plans = mock(PlanCommands.class);
        ConfirmedPlanDao planDao = mock(ConfirmedPlanDao.class);
        ApplicantMemory memory = mock(ApplicantMemory.class);

        when(actors.requireId(owner))
                .thenReturn(
                        new ActorAccess.Actor(
                                owner, "student@example.test", "An Nguyen", "STUDENT", 1L, 1L));
        when(actors.lock(owner))
                .thenReturn(
                        new ActorAccess.Actor(
                                owner, "student@example.test", "An Nguyen", "STUDENT", 1L, 1L));
        when(identity.me(owner))
                .thenReturn(
                        new Account(
                                Long.toString(owner),
                                "student@example.test",
                                "An Nguyen",
                                "STUDENT",
                                "ACTIVE",
                                1L,
                                CoreValues.tree(
                                        Map.of(
                                                "major",
                                                "Kỹ thuật phần mềm",
                                                "careerGoal",
                                                "Backend & Cloud Engineer",
                                                "declaredInterests",
                                                List.of("Java", "Spring Boot", "PostgreSQL"))),
                                List.of()));
        when(memory.read(owner, agentId))
                .thenReturn(
                        new MemorySettings(
                                1L,
                                true,
                                "Thực tập Backend Cloud năm 2026",
                                "Backend Engineer Intern",
                                "TP. Hồ Chí Minh"));

        when(registry.get(eq(agentId), anyBoolean()))
                .thenReturn(
                        new Agent(
                                agentId.toString(),
                                "Jobi",
                                "Career",
                                "ACTIVE",
                                1L,
                                configId.toString(),
                                Instant.now()));
        when(registry.assignedConfiguration(owner, agentId, configId)).thenReturn(true);
        when(registry.configuration(configId)).thenReturn(config);

        when(sessions.request(eq(owner), any())).thenReturn(Optional.empty());
        when(sessions.create(eq(owner), eq(agentId), eq(configId), any(), anyString(), anyString()))
                .thenAnswer(
                        inv -> {
                            UUID sid = UUID.randomUUID();
                            sessionIdHolder[0] = sid;
                            return new Session(
                                    sid.toString(),
                                    agentId.toString(),
                                    "Jobi",
                                    configId.toString(),
                                    1,
                                    inv.getArgument(4),
                                    "ACTIVE",
                                    "NONE",
                                    0L,
                                    1L,
                                    1L,
                                    Instant.now(),
                                    "gemini");
                        });
        when(sessions.get(eq(owner), any(), anyBoolean()))
                .thenAnswer(
                        inv -> {
                            UUID sid = inv.getArgument(1);
                            return new Session(
                                    sid.toString(),
                                    agentId.toString(),
                                    "Jobi",
                                    configId.toString(),
                                    1,
                                    "15-turn stress session",
                                    "ACTIVE",
                                    sessionSummary[0] == null ? "NONE" : "VALID",
                                    seqCounter.get(),
                                    1L,
                                    1L,
                                    Instant.now(),
                                    "gemini");
                        });
        when(sessions.append(eq(owner), any(), anyString(), any(), any()))
                .thenAnswer(
                        inv -> {
                            UUID iid = UUID.randomUUID();
                            long seq = seqCounter.incrementAndGet();
                            String actorType = inv.getArgument(2);
                            JsonNode content = CoreValues.tree(inv.getArgument(3));
                            UUID execId = inv.getArgument(4);
                            Interaction row =
                                    new Interaction(
                                            iid.toString(),
                                            seq,
                                            actorType,
                                            content,
                                            execId == null ? null : execId.toString(),
                                            Instant.now(),
                                            false);
                            interactions.add(row);
                            interactionById.put(iid, row);
                            return iid;
                        });
        doAnswer(
                        inv -> {
                            UUID iid = inv.getArgument(0);
                            UUID execId = inv.getArgument(1);
                            Interaction old = interactionById.get(iid);
                            Interaction updated =
                                    new Interaction(
                                            old.id(),
                                            old.sequenceNumber(),
                                            old.actorType(),
                                            old.content(),
                                            execId.toString(),
                                            old.createdAt(),
                                            old.unavailable());
                            interactionById.put(iid, updated);
                            for (int i = 0; i < interactions.size(); i++) {
                                if (interactions.get(i).id().equals(old.id())) {
                                    interactions.set(i, updated);
                                }
                            }
                            return null;
                        })
                .when(sessions)
                .bindInput(any(), any());
        when(sessions.recent(eq(owner), any(), anyInt()))
                .thenAnswer(
                        inv -> {
                            int limit = inv.getArgument(2);
                            List<Interaction> copy = new ArrayList<>(interactions);
                            copy.sort(
                                    Comparator.comparingLong(Interaction::sequenceNumber)
                                            .reversed());
                            return copy.size() <= limit
                                    ? copy
                                    : new ArrayList<>(copy.subList(0, limit));
                        });
        when(sessions.activeExecution(any())).thenReturn(Optional.empty());
        when(sessions.summary(any())).thenAnswer(inv -> sessionSummary[0]);
        when(sessions.summarySources(any())).thenAnswer(inv -> new LinkedHashSet<>(summarySources));
        doAnswer(
                        inv -> {
                            Object val = inv.getArgument(2);
                            @SuppressWarnings("unchecked")
                            Collection<UUID> refs = inv.getArgument(3);
                            sessionSummary[0] = val == null ? null : CoreValues.tree(val);
                            summarySources.clear();
                            if (refs != null) summarySources.addAll(refs);
                            return null;
                        })
                .when(sessions)
                .summary(eq(owner), any(), any(), anyCollection());
        when(sessions.sourcesAvailable(eq(owner), anyCollection()))
                .thenAnswer(
                        inv -> {
                            @SuppressWarnings("unchecked")
                            Collection<UUID> ids = inv.getArgument(1);
                            return ids.stream().allMatch(interactionById::containsKey);
                        });
        when(sessions.source(eq(owner), any()))
                .thenAnswer(
                        inv -> {
                            UUID iid = inv.getArgument(1);
                            Interaction row = interactionById.get(iid);
                            if (row == null) return Optional.empty();
                            return Optional.of(
                                    new AgentSessionDao.Source(
                                            sessionIdHolder[0],
                                            row.actorType(),
                                            row.executionId() == null
                                                    ? null
                                                    : UUID.fromString(row.executionId())));
                        });
        doAnswer(
                        inv -> {
                            UUID execId = inv.getArgument(1);
                            @SuppressWarnings("unchecked")
                            Collection<UUID> refs = inv.getArgument(2);
                            executionSourcesMap.put(execId, new LinkedHashSet<>(refs));
                            return null;
                        })
                .when(sessions)
                .recordExecutionSources(eq(owner), any(), anyCollection());
        when(sessions.executionSources(any()))
                .thenAnswer(
                        inv ->
                                new LinkedHashSet<>(
                                        executionSourcesMap.getOrDefault(
                                                inv.getArgument(0), Set.of())));
        doAnswer(
                        inv -> {
                            UUID execId = inv.getArgument(0);
                            lastEventByExecution.merge(execId, 1L, Long::sum);
                            return null;
                        })
                .when(sessions)
                .event(any(), anyString(), any());
        when(sessions.lastEvent(any()))
                .thenAnswer(inv -> lastEventByExecution.getOrDefault(inv.getArgument(0), 0L));

        when(executions.request(eq(owner), eq("STUDENT_CHAT"), any())).thenReturn(Optional.empty());
        when(executions.acceptStudent(
                        eq(owner),
                        any(),
                        eq(configId),
                        any(),
                        any(),
                        anyString(),
                        anyString(),
                        any(),
                        anyString(),
                        anyString(),
                        eq(configHash),
                        eq(1L),
                        eq(1L)))
                .thenAnswer(
                        inv -> {
                            UUID eid = UUID.randomUUID();
                            Execution exec =
                                    new Execution(
                                            eid.toString(),
                                            "STUDENT_CHAT",
                                            inv.getArgument(6),
                                            Long.toString(owner),
                                            inv.getArgument(1).toString(),
                                            configId.toString(),
                                            inv.getArgument(3).toString(),
                                            null,
                                            inv.getArgument(4),
                                            CoreValues.tree(inv.getArgument(7)),
                                            "ACCEPTED",
                                            null,
                                            CoreValues.tree(List.of()),
                                            null,
                                            inv.getArgument(8),
                                            inv.getArgument(9),
                                            inv.getArgument(10),
                                            null,
                                            null,
                                            null,
                                            "UNKNOWN",
                                            null,
                                            null,
                                            Instant.now(),
                                            null,
                                            false);
                            executionById.put(eid, exec);
                            return exec;
                        });
        when(executions.get(any(), anyBoolean()))
                .thenAnswer(inv -> executionById.get(inv.getArgument(0)));
        when(executions.epoch(any())).thenReturn(1L);
        when(executions.privacy(any())).thenReturn(1L);
        doAnswer(
                        inv -> {
                            UUID eid = inv.getArgument(0);
                            Execution old = executionById.get(eid);
                            executionById.put(
                                    eid,
                                    new Execution(
                                            old.id(),
                                            old.executionMode(),
                                            old.taskType(),
                                            old.initiatedByUserId(),
                                            old.sessionId(),
                                            old.configurationId(),
                                            old.inputInteractionId(),
                                            old.knowledgeBaseId(),
                                            old.requestId(),
                                            old.inputSnapshot(),
                                            "RUNNING",
                                            old.errorCode(),
                                            old.toolStepsAndSources(),
                                            old.outputSnapshot(),
                                            old.modelKey(),
                                            old.promptHash(),
                                            old.configurationHash(),
                                            old.inputTokens(),
                                            old.outputTokens(),
                                            old.estimatedCost(),
                                            old.costStatus(),
                                            old.latencyMs(),
                                            old.pricingSnapshot(),
                                            old.startedAt(),
                                            old.finishedAt(),
                                            old.cancellationRequested()));
                            return null;
                        })
                .when(executions)
                .begin(any());
        doAnswer(
                        inv -> {
                            UUID eid = inv.getArgument(0);
                            Execution old = executionById.get(eid);
                            executionById.put(
                                    eid,
                                    new Execution(
                                            old.id(),
                                            old.executionMode(),
                                            old.taskType(),
                                            old.initiatedByUserId(),
                                            old.sessionId(),
                                            old.configurationId(),
                                            old.inputInteractionId(),
                                            old.knowledgeBaseId(),
                                            old.requestId(),
                                            old.inputSnapshot(),
                                            inv.getArgument(1),
                                            inv.getArgument(2),
                                            CoreValues.tree(inv.getArgument(3)),
                                            inv.getArgument(4) == null
                                                    ? null
                                                    : CoreValues.tree(inv.getArgument(4)),
                                            old.modelKey(),
                                            old.promptHash(),
                                            old.configurationHash(),
                                            inv.getArgument(5),
                                            inv.getArgument(6),
                                            inv.getArgument(7),
                                            inv.getArgument(8),
                                            inv.getArgument(9),
                                            CoreValues.tree(inv.getArgument(10)),
                                            old.startedAt(),
                                            Instant.now(),
                                            old.cancellationRequested()));
                            return null;
                        })
                .when(executions)
                .finish(
                        any(),
                        anyString(),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        anyLong(),
                        any());

        when(knowledge.evidenceAvailable(eq(owner), eq(configId), anyList())).thenReturn(true);
        when(tools.available(eq(owner), anyCollection())).thenReturn(true);
        when(tools.invoke(eq(owner), eq("simulation.explore"), any()))
                .thenReturn(
                        List.of(
                                new DomainEvidence(
                                        "JE:101",
                                        "PUBLISHED_JOB_EXPERIENCE",
                                        "PUBLIC",
                                        "101",
                                        "Backend Engineer Intern · JobVibe Demo Company (Java, Spring Boot, PostgreSQL).",
                                        CoreValues.tree(
                                                Map.of(
                                                        "slug",
                                                        "backend-engineer-intern",
                                                        "title",
                                                        "Backend Engineer Intern",
                                                        "company",
                                                        "JobVibe Demo Company")))));
        when(reports.forExecution(any())).thenReturn(null);

        final List<String> observedContexts = new ArrayList<>();
        final AtomicBoolean injectedConnectTimeout = new AtomicBoolean(false);
        when(model.streamStructured(
                        anyString(), anyString(), anyString(), anyList(), anyList(), any(), any()))
                .thenAnswer(
                        inv -> {
                            String contextJson = inv.getArgument(2);
                            @SuppressWarnings("unchecked")
                            List<AgentModelProvider.Exchange> exchanges = inv.getArgument(3);
                            @SuppressWarnings("unchecked")
                            List<AgentModelProvider.Tool> availableTools = inv.getArgument(4);
                            if (exchanges.isEmpty()) {
                                observedContexts.add(contextJson);
                            }
                            // Inject transient IPv4/socket CONNECT_TIMEOUT on Turn 3 first try to
                            // verify retry stability
                            JsonNode ctxNode = json.readTree(contextJson);
                            if (ctxNode.path("request").asText().startsWith("[Turn 3]")
                                    && exchanges.isEmpty()
                                    && injectedConnectTimeout.compareAndSet(false, true)) {
                                throw new SynGuidanceProvider.ProviderException(
                                        SynGuidanceProvider.FailureKind
                                                .PROVIDER_NETWORK_UNAVAILABLE,
                                        Map.of("networkCategory", "CONNECT_TIMEOUT"));
                            }
                            boolean exploreTurn =
                                    ctxNode.path("request").asText().contains("vị trí backend")
                                            && exchanges.isEmpty()
                                            && !availableTools.isEmpty();
                            if (exploreTurn) {
                                return new AgentModelProvider.Decision(
                                        CoreValues.tree(Map.of("role", "model")),
                                        List.of(
                                                new AgentModelProvider.Call(
                                                        "call-explore",
                                                        "simulation.explore",
                                                        CoreValues.tree(
                                                                Map.of("query", "backend")))),
                                        null,
                                        inv.getArgument(0));
                            }
                            String requestText = ctxNode.path("request").asText();
                            String longReply =
                                    "Phản hồi chi tiết cho câu hỏi "
                                            + requestText.substring(
                                                    0, Math.min(36, requestText.length()))
                                            + " — tập trung vào thiết kế REST API với Java 17, Spring Boot, PostgreSQL, kiểm thử tích hợp và đo p95. "
                                            + "Nội dung gợi ý thực hành thêm theo lộ trình kỹ thuật backend chuẩn doanh nghiệp. "
                                                    .repeat(6);
                            List<Map<String, String>> citations =
                                    exchanges.isEmpty()
                                            ? List.of()
                                            : List.of(
                                                    Map.of(
                                                            "referenceId",
                                                            "JE:101",
                                                            "quote",
                                                            "Backend Engineer Intern · JobVibe Demo Company"));
                            SynExecutionScope.recordUsage(
                                    "gemini", "gemini-4-hydrogen", 1200, 320, 0);
                            return new AgentModelProvider.Decision(
                                    CoreValues.tree(Map.of("role", "model")),
                                    List.of(),
                                    CoreValues.tree(
                                            Map.of(
                                                    "schemaVersion",
                                                    1,
                                                    "outcome",
                                                    "ANSWER",
                                                    "text",
                                                    longReply,
                                                    "citations",
                                                    citations,
                                                    "suggestions",
                                                    List.of("Xem yêu cầu JD backend"))),
                                    inv.getArgument(0));
                        });

        ExecutorService directExecutor =
                new AbstractExecutorService() {
                    private volatile boolean shutdown;

                    @Override
                    public void shutdown() {
                        shutdown = true;
                    }

                    @Override
                    public List<Runnable> shutdownNow() {
                        shutdown = true;
                        return List.of();
                    }

                    @Override
                    public boolean isShutdown() {
                        return shutdown;
                    }

                    @Override
                    public boolean isTerminated() {
                        return shutdown;
                    }

                    @Override
                    public boolean awaitTermination(long timeout, TimeUnit unit) {
                        return true;
                    }

                    @Override
                    public void execute(Runnable command) {
                        command.run();
                    }
                };

        PlatformTransactionManager txManager =
                new AbstractPlatformTransactionManager() {
                    @Override
                    protected Object doGetTransaction() {
                        return new Object();
                    }

                    @Override
                    protected void doBegin(Object transaction, TransactionDefinition definition) {}

                    @Override
                    protected void doCommit(DefaultTransactionStatus status) {}

                    @Override
                    protected void doRollback(DefaultTransactionStatus status) {}
                };

        StudentAgentServiceImpl service =
                new StudentAgentServiceImpl(
                        sessions,
                        roleBindings,
                        executions,
                        registry,
                        reports,
                        actors,
                        identity,
                        knowledge,
                        model,
                        tools,
                        prompts,
                        metrics,
                        plans,
                        planDao,
                        memory,
                        directExecutor,
                        txManager);

        Session session =
                service.create(
                        owner,
                        agentId,
                        new CreateSession(UUID.randomUUID(), "15-turn Jobi stability", List.of()));

        for (int turn = 1; turn <= 15; turn++) {
            String userQuery =
                    "[Turn "
                            + turn
                            + "] Hãy phân tích kỹ kỹ năng cho "
                            + (turn % 4 == 1
                                    ? "vị trí backend"
                                    : "lộ trình học tập hệ thống phân tán và cơ sở dữ liệu")
                            + " — "
                            + "chi tiết kinh nghiệm thực tế và kiểm thử tự động cần chuẩn bị. "
                                    .repeat(10);
            Run completed =
                    service.submit(
                            owner,
                            UUID.fromString(session.id()),
                            "CHAT",
                            new Message(UUID.randomUUID(), userQuery));

            assertThat(completed.status())
                    .as(
                            "Turn %d should succeed cleanly without CONTEXT_LIMIT/ITERATION_LIMIT",
                            turn)
                    .isEqualTo("SUCCEEDED");
            assertThat(completed.errorCode()).isNull();
        }

        assertThat(injectedConnectTimeout).isTrue();
        assertThat(observedContexts).hasSize(16); // 15 turns + 1 retry attempt on Turn 3
        for (int i = 0; i < observedContexts.size(); i++) {
            String ctx = observedContexts.get(i);
            assertThat(AgentContextBudget.bytes(ctx))
                    .as("Context UTF-8 size must stay <= 14000 bytes (index %d)", i)
                    .isLessThanOrEqualTo(14_000);
            assertThat(json.readTree(ctx).path("request").asText()).startsWith("[Turn ");
        }

        assertThat(sessionSummary[0]).isNotNull();
        assertThat(sessionSummary[0].path("schemaVersion").asInt()).isEqualTo(2);
        assertThat(sessionSummary[0].path("jobSlug").asText()).isEqualTo("backend-engineer-intern");
        assertThat(sessionSummary[0].path("notes").size()).isLessThanOrEqualTo(6);
    }

    @Test
    void normalizeChatOutputHandlesSuggestionsAbstentionsAndRepairQuotesWithoutWeakeningRound1() {
        JsonNode generalPolicy =
                CoreValues.tree(Map.of("grounding", "GENERAL_ALLOWED", "maxCharacters", 4000));
        JsonNode kbOnlyPolicy =
                CoreValues.tree(Map.of("grounding", "KB_ONLY", "maxCharacters", 4000));
        String sourceText =
                "Trạng thái đơn ứng tuyển Backend Engineer Intern tại JobVibe: SHORTLISTED (được mời phỏng vấn).";
        DomainEvidence ev =
                new DomainEvidence(
                        "AP:recent",
                        "OWN_APPLICATION_HISTORY",
                        "OWNER",
                        "CURRENT",
                        sourceText,
                        CoreValues.tree(Map.of()));
        Passage kbPassage =
                new Passage(
                        "K1",
                        "doc-1",
                        "v1",
                        "kb",
                        "GUIDE",
                        "KB Guide",
                        "Prepare Spring Boot and SQL interview questions cleanly.",
                        "Section 1",
                        CoreValues.tree(Map.of()),
                        null,
                        null,
                        1,
                        "KB");

        // 1) Over-long Vietnamese suggestions (>120 chars & >3 items) normalized cleanly on Round 1
        String longViSuggestion =
                "Bạn có muốn xem chi tiết lịch phỏng vấn và bộ câu hỏi gợi ý cho vị trí Backend Engineer Intern tại JobVibe hay không vậy bạn ơi?";
        assertThat(longViSuggestion.length()).isGreaterThan(120);
        JsonNode suggestionOutput =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "ANSWER",
                                "text",
                                "Trạng thái hiện tại của bạn là đã được mời phỏng vấn.",
                                "citations",
                                List.of(
                                        Map.of(
                                                "referenceId",
                                                "AP:recent",
                                                "quote",
                                                "SHORTLISTED (được mời phỏng vấn)")),
                                "suggestions",
                                List.of(
                                        "   ",
                                        longViSuggestion,
                                        "Gợi ý số 2 ngắn gọn",
                                        "Gợi ý số 3 ngắn gọn",
                                        "Gợi ý số 4 vượt quá giới hạn 3")));
        JsonNode normRound1 =
                StudentAgentServiceImpl.normalizeChatOutput(
                        suggestionOutput, false, List.of(), List.of(ev), generalPolicy);
        assertThat(normRound1.path("suggestions")).hasSize(3);
        assertThat(normRound1.path("suggestions").get(0).asText())
                .hasSizeLessThanOrEqualTo(120)
                .endsWith("...");
        assertThat(
                        StudentOutputValidator.validate(
                                normRound1, "CHAT", List.of(), List.of(ev), generalPolicy))
                .isNotNull();

        // 2) INSUFFICIENT_EVIDENCE with accidental citations -> cleared on Round 1 & passes
        // validator
        JsonNode abstention =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "INSUFFICIENT_EVIDENCE",
                                "text",
                                "Chưa có dữ liệu từ công cụ để trả lời câu hỏi này.",
                                "citations",
                                List.of(Map.of("referenceId", "AP:recent", "quote", "SHORTLISTED")),
                                "suggestions",
                                List.of()));
        JsonNode normAbstention =
                StudentAgentServiceImpl.normalizeChatOutput(
                        abstention, false, List.of(), List.of(ev), generalPolicy);
        assertThat(normAbstention.path("citations")).isEmpty();
        assertThat(
                        StudentOutputValidator.validate(
                                        normAbstention,
                                        "CHAT",
                                        List.of(),
                                        List.of(ev),
                                        generalPolicy)
                                .path("outcome")
                                .asText())
                .isEqualTo("INSUFFICIENT_EVIDENCE");

        // 3) Round 1 (!repairing) STILL fails strict DUPLICATE_CITATION so OUTPUT_REPAIR runs
        JsonNode dupCitations =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "ANSWER",
                                "text",
                                "Bạn đã được mời phỏng vấn.",
                                "citations",
                                List.of(
                                        Map.of("referenceId", "AP:recent", "quote", "SHORTLISTED"),
                                        Map.of(
                                                "referenceId",
                                                "AP:recent",
                                                "quote",
                                                "Paraphrased slightly differently")),
                                "suggestions",
                                List.of()));
        JsonNode untouchedRound1 =
                StudentAgentServiceImpl.normalizeChatOutput(
                        dupCitations, false, List.of(), List.of(ev), generalPolicy);
        assertThatThrownBy(
                        () ->
                                StudentOutputValidator.validate(
                                        untouchedRound1,
                                        "CHAT",
                                        List.of(),
                                        List.of(ev),
                                        generalPolicy))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        ex ->
                                assertThat(ex.diagnostics())
                                        .containsEntry("validationCheck", "DUPLICATE_CITATION"));

        // 4) Repair round (repairing == true): deduplicates refs, snaps mismatched quote to
        // verified excerpt,
        //    drops unverified refs, and clamps long text cleanly
        JsonNode repairCandidate =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "ANSWER",
                                "text",
                                "Đoạn nội dung dài ".repeat(20),
                                "citations",
                                List.of(
                                        Map.of(
                                                "referenceId",
                                                "AP:recent",
                                                "quote",
                                                "slightly edited paraphrase by model"),
                                        Map.of("referenceId", "AP:recent", "quote", "SHORTLISTED"),
                                        Map.of(
                                                "referenceId",
                                                "KB:hallucinated",
                                                "quote",
                                                "non-existent source")),
                                "suggestions",
                                List.of()));
        JsonNode tightPolicy =
                CoreValues.tree(Map.of("grounding", "GENERAL_ALLOWED", "maxCharacters", 120));
        JsonNode repaired =
                StudentAgentServiceImpl.normalizeChatOutput(
                        repairCandidate, true, List.of(kbPassage), List.of(ev), tightPolicy);
        assertThat(repaired.path("citations")).hasSize(1);
        assertThat(repaired.path("citations").get(0).path("referenceId").asText())
                .isEqualTo("AP:recent");
        assertThat(sourceText).contains(repaired.path("citations").get(0).path("quote").asText());
        assertThat(repaired.path("text").asText().length()).isLessThanOrEqualTo(120);
        assertThat(
                        StudentOutputValidator.validate(
                                repaired, "CHAT", List.of(kbPassage), List.of(ev), tightPolicy))
                .isNotNull();

        // 5) KB_ONLY with only unverified ref dropped still properly fails EMPTY_EVIDENCE
        JsonNode unverifiedOnly =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "ANSWER",
                                "text",
                                "Grounded claim without valid KB source.",
                                "citations",
                                List.of(Map.of("referenceId", "KB:missing", "quote", "anything")),
                                "suggestions",
                                List.of()));
        JsonNode repairedKbOnly =
                StudentAgentServiceImpl.normalizeChatOutput(
                        unverifiedOnly, true, List.of(kbPassage), List.of(), kbOnlyPolicy);
        assertThat(repairedKbOnly.path("citations")).isEmpty();
        assertThatThrownBy(
                        () ->
                                StudentOutputValidator.validate(
                                        repairedKbOnly,
                                        "CHAT",
                                        List.of(kbPassage),
                                        List.of(),
                                        kbOnlyPolicy))
                .isInstanceOfSatisfying(
                        SynGuidanceProvider.ProviderException.class,
                        ex ->
                                assertThat(ex.kind())
                                        .isEqualTo(SynGuidanceProvider.FailureKind.EMPTY_EVIDENCE));
    }

    @Test
    void insufficientEvidenceReconsiderationPassesLiveToolHintAndRecoversOnRetry() {
        final long owner = 43L;
        final UUID agentId = UUID.randomUUID();
        final UUID configId = UUID.randomUUID();
        final ObjectMapper json = new ObjectMapper().findAndRegisterModules();
        final AgentConfigurationPolicy prompts = new AgentConfigurationPolicy();

        JsonNode toolPolicy =
                CoreValues.tree(
                        Map.of(
                                "enabled",
                                List.of("simulation.myEvidence", "simulation.explore"),
                                "maxRounds",
                                4,
                                "maxToolCalls",
                                6,
                                "topK",
                                5,
                                "timeoutSeconds",
                                60));
        JsonNode memoryPolicy = CoreValues.tree(Map.of("enabled", true));
        JsonNode outputPolicy =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "grounding",
                                "GENERAL_ALLOWED",
                                "maxCharacters",
                                4000));
        Configuration config =
                new Configuration(
                        configId.toString(),
                        agentId.toString(),
                        1,
                        "gemini/gemini-4-hydrogen",
                        "Answer application questions using simulation.myEvidence.",
                        prompts.reference(),
                        prompts.promptHash(
                                "Answer application questions using simulation.myEvidence."),
                        toolPolicy,
                        memoryPolicy,
                        outputPolicy,
                        List.of(),
                        "PUBLISHED",
                        "cfg-hash-reconsider",
                        Instant.now(),
                        Instant.now(),
                        null);

        final List<Interaction> interactions = new ArrayList<>();
        final Map<UUID, Interaction> interactionById = new LinkedHashMap<>();
        final Map<UUID, Execution> executionById = new LinkedHashMap<>();
        final AtomicInteger seqCounter = new AtomicInteger(0);
        final UUID[] sessionIdHolder = new UUID[1];

        AgentSessionDao sessions = mock(AgentSessionDao.class);
        AgentExecutionDao executions = mock(AgentExecutionDao.class);
        AgentRegistryDao registry = mock(AgentRegistryDao.class);
        AgentRoleBindingDao roleBindings = mock(AgentRoleBindingDao.class);
        InsightReportDao reports = mock(InsightReportDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        IdentityService identity = mock(IdentityService.class);
        KnowledgeStudioService knowledge = mock(KnowledgeStudioService.class);
        AgentModelProvider model = mock(AgentModelProvider.class);
        StudentEvidenceTools tools = mock(StudentEvidenceTools.class);
        AgentUsageMetrics metrics = new AgentUsageMetrics(new SynUsagePricing(json, "[]"));
        PlanCommands plans = mock(PlanCommands.class);
        ConfirmedPlanDao planDao = mock(ConfirmedPlanDao.class);
        ApplicantMemory memory = mock(ApplicantMemory.class);

        when(actors.requireId(owner))
                .thenReturn(
                        new ActorAccess.Actor(
                                owner, "student2@example.test", "Binh Le", "STUDENT", 1L, 1L));
        when(actors.lock(owner))
                .thenReturn(
                        new ActorAccess.Actor(
                                owner, "student2@example.test", "Binh Le", "STUDENT", 1L, 1L));
        when(identity.me(owner))
                .thenReturn(
                        new Account(
                                Long.toString(owner),
                                "student2@example.test",
                                "Binh Le",
                                "STUDENT",
                                "ACTIVE",
                                1L,
                                CoreValues.tree(Map.of()),
                                List.of()));
        when(registry.get(eq(agentId), anyBoolean()))
                .thenReturn(
                        new Agent(
                                agentId.toString(),
                                "Jobi",
                                "Career",
                                "ACTIVE",
                                1L,
                                configId.toString(),
                                Instant.now()));
        when(registry.assignedConfiguration(owner, agentId, configId)).thenReturn(true);
        when(registry.configuration(configId)).thenReturn(config);
        when(sessions.request(eq(owner), any())).thenReturn(Optional.empty());
        when(sessions.create(eq(owner), eq(agentId), eq(configId), any(), anyString(), anyString()))
                .thenAnswer(
                        inv -> {
                            UUID sid = UUID.randomUUID();
                            sessionIdHolder[0] = sid;
                            return new Session(
                                    sid.toString(),
                                    agentId.toString(),
                                    "Jobi",
                                    configId.toString(),
                                    1,
                                    inv.getArgument(4),
                                    "ACTIVE",
                                    "NONE",
                                    0L,
                                    1L,
                                    1L,
                                    Instant.now(),
                                    "gemini");
                        });
        when(sessions.get(eq(owner), any(), anyBoolean()))
                .thenAnswer(
                        inv ->
                                new Session(
                                        inv.getArgument(1).toString(),
                                        agentId.toString(),
                                        "Jobi",
                                        configId.toString(),
                                        1,
                                        "Turn 3 reconsideration",
                                        "ACTIVE",
                                        "NONE",
                                        seqCounter.get(),
                                        1L,
                                        1L,
                                        Instant.now(),
                                        "gemini"));
        when(sessions.append(eq(owner), any(), anyString(), any(), any()))
                .thenAnswer(
                        inv -> {
                            UUID iid = UUID.randomUUID();
                            Interaction row =
                                    new Interaction(
                                            iid.toString(),
                                            seqCounter.incrementAndGet(),
                                            inv.getArgument(2),
                                            CoreValues.tree(inv.getArgument(3)),
                                            inv.getArgument(4) == null
                                                    ? null
                                                    : inv.getArgument(4).toString(),
                                            Instant.now(),
                                            false);
                            interactions.add(row);
                            interactionById.put(iid, row);
                            return iid;
                        });
        doAnswer(
                        inv -> {
                            UUID iid = inv.getArgument(0);
                            UUID execId = inv.getArgument(1);
                            Interaction old = interactionById.get(iid);
                            Interaction updated =
                                    new Interaction(
                                            old.id(),
                                            old.sequenceNumber(),
                                            old.actorType(),
                                            old.content(),
                                            execId.toString(),
                                            old.createdAt(),
                                            old.unavailable());
                            interactionById.put(iid, updated);
                            for (int i = 0; i < interactions.size(); i++) {
                                if (interactions.get(i).id().equals(old.id())) {
                                    interactions.set(i, updated);
                                }
                            }
                            return null;
                        })
                .when(sessions)
                .bindInput(any(), any());
        when(sessions.recent(eq(owner), any(), anyInt()))
                .thenAnswer(inv -> List.copyOf(interactions));
        when(sessions.activeExecution(any())).thenReturn(Optional.empty());
        when(sessions.summary(any())).thenReturn(null);
        when(sessions.summarySources(any())).thenReturn(Set.of());
        when(sessions.sourcesAvailable(eq(owner), anyCollection())).thenReturn(true);
        when(sessions.source(eq(owner), any()))
                .thenAnswer(
                        inv -> {
                            Interaction row = interactionById.get(inv.getArgument(1));
                            return row == null
                                    ? Optional.empty()
                                    : Optional.of(
                                            new AgentSessionDao.Source(
                                                    sessionIdHolder[0],
                                                    row.actorType(),
                                                    row.executionId() == null
                                                            ? null
                                                            : UUID.fromString(row.executionId())));
                        });
        when(sessions.executionSources(any())).thenReturn(Set.of());
        when(executions.request(eq(owner), eq("STUDENT_CHAT"), any())).thenReturn(Optional.empty());
        when(executions.acceptStudent(
                        eq(owner),
                        any(),
                        eq(configId),
                        any(),
                        any(),
                        anyString(),
                        anyString(),
                        any(),
                        anyString(),
                        anyString(),
                        eq("cfg-hash-reconsider"),
                        eq(1L),
                        eq(1L)))
                .thenAnswer(
                        inv -> {
                            UUID eid = UUID.randomUUID();
                            Execution exec =
                                    new Execution(
                                            eid.toString(),
                                            "STUDENT_CHAT",
                                            inv.getArgument(6),
                                            Long.toString(owner),
                                            inv.getArgument(1).toString(),
                                            configId.toString(),
                                            inv.getArgument(3).toString(),
                                            null,
                                            inv.getArgument(4),
                                            CoreValues.tree(inv.getArgument(7)),
                                            "ACCEPTED",
                                            null,
                                            CoreValues.tree(List.of()),
                                            null,
                                            inv.getArgument(8),
                                            inv.getArgument(9),
                                            inv.getArgument(10),
                                            null,
                                            null,
                                            null,
                                            "UNKNOWN",
                                            null,
                                            null,
                                            Instant.now(),
                                            null,
                                            false);
                            executionById.put(eid, exec);
                            return exec;
                        });
        when(executions.get(any(), anyBoolean()))
                .thenAnswer(inv -> executionById.get(inv.getArgument(0)));
        when(executions.epoch(any())).thenReturn(1L);
        when(executions.privacy(any())).thenReturn(1L);
        doAnswer(
                        inv -> {
                            UUID eid = inv.getArgument(0);
                            Execution old = executionById.get(eid);
                            executionById.put(
                                    eid,
                                    new Execution(
                                            old.id(),
                                            old.executionMode(),
                                            old.taskType(),
                                            old.initiatedByUserId(),
                                            old.sessionId(),
                                            old.configurationId(),
                                            old.inputInteractionId(),
                                            old.knowledgeBaseId(),
                                            old.requestId(),
                                            old.inputSnapshot(),
                                            inv.getArgument(1),
                                            inv.getArgument(2),
                                            CoreValues.tree(inv.getArgument(3)),
                                            inv.getArgument(4) == null
                                                    ? null
                                                    : CoreValues.tree(inv.getArgument(4)),
                                            old.modelKey(),
                                            old.promptHash(),
                                            old.configurationHash(),
                                            inv.getArgument(5),
                                            inv.getArgument(6),
                                            inv.getArgument(7),
                                            inv.getArgument(8),
                                            inv.getArgument(9),
                                            CoreValues.tree(inv.getArgument(10)),
                                            old.startedAt(),
                                            Instant.now(),
                                            old.cancellationRequested()));
                            return null;
                        })
                .when(executions)
                .finish(
                        any(),
                        anyString(),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        anyLong(),
                        any());
        when(knowledge.evidenceAvailable(eq(owner), eq(configId), anyList())).thenReturn(true);
        when(tools.available(eq(owner), anyCollection())).thenReturn(true);
        when(tools.invoke(eq(owner), eq("simulation.myEvidence"), any()))
                .thenReturn(
                        List.of(
                                new DomainEvidence(
                                        "AP:recent",
                                        "OWN_APPLICATION_HISTORY",
                                        "OWNER",
                                        "CURRENT",
                                        "{\"status\":\"SHORTLISTED\",\"title\":\"Backend Cloud Intern\"}",
                                        CoreValues.tree(
                                                Map.of(
                                                        "recent",
                                                        List.of(
                                                                Map.of(
                                                                        "slug",
                                                                        "backend-cloud-intern",
                                                                        "title",
                                                                        "Backend Cloud Intern")))))));

        var observedInstructions = new ArrayList<String>();
        var callCount = new AtomicInteger(0);
        when(model.streamStructured(
                        anyString(), anyString(), anyString(), anyList(), anyList(), any(), any()))
                .thenAnswer(
                        inv -> {
                            String instructions = inv.getArgument(1);
                            observedInstructions.add(instructions);
                            int cNum = callCount.incrementAndGet();
                            if (cNum == 1) {
                                return new AgentModelProvider.Decision(
                                        CoreValues.tree(Map.of("role", "model")),
                                        List.of(),
                                        CoreValues.tree(
                                                Map.of(
                                                        "schemaVersion",
                                                        1,
                                                        "outcome",
                                                        "INSUFFICIENT_EVIDENCE",
                                                        "text",
                                                        "Chưa tìm thấy thông tin đơn ứng tuyển.",
                                                        "citations",
                                                        List.of(),
                                                        "suggestions",
                                                        List.of())),
                                        inv.getArgument(0));
                            }
                            if (cNum == 2) {
                                assertThat(instructions).contains("simulation.myEvidence");
                                return new AgentModelProvider.Decision(
                                        CoreValues.tree(Map.of("role", "model")),
                                        List.of(
                                                new AgentModelProvider.Call(
                                                        "call-my-ev",
                                                        "simulation.myEvidence",
                                                        CoreValues.tree(Map.of()))),
                                        null,
                                        inv.getArgument(0));
                            }
                            SynExecutionScope.recordUsage(
                                    "gemini", "gemini-4-hydrogen", 500, 180, 0);
                            return new AgentModelProvider.Decision(
                                    CoreValues.tree(Map.of("role", "model")),
                                    List.of(),
                                    CoreValues.tree(
                                            Map.of(
                                                    "schemaVersion",
                                                    1,
                                                    "outcome",
                                                    "ANSWER",
                                                    "text",
                                                    "Đơn Backend Cloud Intern của bạn đang ở trạng thái SHORTLISTED (được mời phỏng vấn), không phải bị từ chối.",
                                                    "citations",
                                                    List.of(
                                                            Map.of(
                                                                    "referenceId",
                                                                    "AP:recent",
                                                                    "quote",
                                                                    "\"status\":\"SHORTLISTED\"")),
                                                    "suggestions",
                                                    List.of(
                                                            "Bạn có muốn chuẩn bị các câu hỏi phỏng vấn backend chuyên sâu, tối ưu truy vấn SQL và ôn lại các dự án Java Spring Boot quan trọng không?"))),
                                    inv.getArgument(0));
                        });

        ExecutorService directExecutor =
                new AbstractExecutorService() {
                    public void shutdown() {}

                    public List<Runnable> shutdownNow() {
                        return List.of();
                    }

                    public boolean isShutdown() {
                        return false;
                    }

                    public boolean isTerminated() {
                        return false;
                    }

                    public boolean awaitTermination(long timeout, TimeUnit unit) {
                        return true;
                    }

                    public void execute(Runnable command) {
                        command.run();
                    }
                };
        PlatformTransactionManager txManager =
                new AbstractPlatformTransactionManager() {
                    protected Object doGetTransaction() {
                        return new Object();
                    }

                    protected void doBegin(Object transaction, TransactionDefinition definition) {}

                    protected void doCommit(DefaultTransactionStatus status) {}

                    protected void doRollback(DefaultTransactionStatus status) {}
                };

        StudentAgentServiceImpl service =
                new StudentAgentServiceImpl(
                        sessions,
                        roleBindings,
                        executions,
                        registry,
                        reports,
                        actors,
                        identity,
                        knowledge,
                        model,
                        tools,
                        prompts,
                        metrics,
                        plans,
                        planDao,
                        memory,
                        directExecutor,
                        txManager);

        Session s =
                service.create(
                        owner,
                        agentId,
                        new CreateSession(UUID.randomUUID(), "Turn 3 live tool hint", List.of()));
        Run result =
                service.submit(
                        owner,
                        UUID.fromString(s.id()),
                        "CHAT",
                        new Message(UUID.randomUUID(), "là từ chối hay được nhận vậy"));

        assertThat(result.status()).isEqualTo("SUCCEEDED");
        assertThat(callCount).hasValue(3);
        assertThat(observedInstructions.get(1))
                .contains("Call the live read-only tool (simulation.myEvidence)");
        assertThat(result.output().path("suggestions").get(0).asText())
                .hasSizeLessThanOrEqualTo(120)
                .endsWith("...");
    }
}
