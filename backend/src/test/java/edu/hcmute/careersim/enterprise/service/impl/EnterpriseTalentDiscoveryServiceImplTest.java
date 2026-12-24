package edu.hcmute.careersim.enterprise.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess.Membership;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao.OptInCandidateRow;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao.OptInTarget;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao.ScenarioSummaryRow;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.*;
import edu.hcmute.careersim.identity.access.ProfileActivityAccess;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Credential;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class EnterpriseTalentDiscoveryServiceImplTest {
    private static final long ACTOR_ID = 10L;
    private static final long ENTERPRISE_ID = 20L;
    private static final Membership ACTIVE_MEMBER =
            new Membership(
                    Long.toString(ENTERPRISE_ID),
                    "JobVibe Demo Company",
                    "VERIFIED",
                    "ENABLED",
                    "ACTIVE",
                    true,
                    1L,
                    1L);

    private EnterpriseAccess enterprises;
    private EnterpriseTalentDiscoveryDao dao;
    private ProfileActivityAccess activity;
    private AuditWriter audit;
    private EnterpriseTalentDiscoveryServiceImpl service;

    @BeforeEach
    void setUp() {
        enterprises = mock(EnterpriseAccess.class);
        dao = mock(EnterpriseTalentDiscoveryDao.class);
        activity = mock(ProfileActivityAccess.class);
        audit = mock(AuditWriter.class);
        when(enterprises.mine(ACTOR_ID)).thenReturn(ACTIVE_MEMBER);
        when(enterprises.requireMember(ACTOR_ID, ENTERPRISE_ID)).thenReturn(ACTIVE_MEMBER);
        service = new EnterpriseTalentDiscoveryServiceImpl(enterprises, dao, activity, audit);
    }

    @Test
    void freeDiscoveryEnforcesVisibilityGatesFiltersAndSortingWithoutPrivateLeaks() {
        UUID key1 = UUID.fromString("11111111-1111-1111-1111-111111111111");
        UUID key2 = UUID.fromString("22222222-2222-2222-2222-222222222222");

        OptInCandidateRow visibleAll =
                new OptInCandidateRow(
                        101L,
                        key1,
                        "Nguyễn Minh Anh",
                        "Backend Intern",
                        "Building REST services in Java and Spring Boot",
                        "HCMUTE",
                        "University",
                        "Software Engineering",
                        2027,
                        "Ho Chi Minh City",
                        true,
                        List.of("Java", "PostgreSQL"),
                        List.of("Order API with Spring Boot"),
                        1,
                        true,
                        true,
                        Instant.parse("2026-12-10T10:00:00Z"),
                        List.of(new SharedCvRef("5", "Backend_CV.pdf")));

        OptInCandidateRow hiddenActivityAndQuizzes =
                new OptInCandidateRow(
                        102L,
                        key2,
                        "Tran Bao",
                        "Frontend Learner",
                        "React interfaces",
                        "UIT",
                        "Bachelor",
                        "Computer Science",
                        2026,
                        "Ha Noi",
                        false,
                        List.of("React", "TypeScript"),
                        List.of("UI Dashboard"),
                        1,
                        false,
                        false,
                        Instant.parse("2026-12-12T10:00:00Z"),
                        List.of());

        when(dao.findOptInCandidates()).thenReturn(List.of(visibleAll, hiddenActivityAndQuizzes));
        when(activity.practicedSkills(101L)).thenReturn(List.of("Spring Boot", "Docker"));
        when(activity.completedExperiences(101L)).thenReturn(List.of("Backend Intern Sim"));
        when(activity.assessmentTypes(101L)).thenReturn(List.of("RIASEC"));
        // Even if underlying DB has activity for 102, show_activity/show_quizzes = false MUST hide
        // it
        when(activity.practicedSkills(102L)).thenReturn(List.of("SecretPracticedSkill"));
        when(activity.completedExperiences(102L)).thenReturn(List.of("Hidden Sim"));
        when(activity.assessmentTypes(102L)).thenReturn(List.of("BIG5"));

        DiscoveryResponse free =
                service.discover(ACTOR_ID, null, null, null, null, null, null, "relevance", 0, 12);
        assertThat(free.mode()).isEqualTo("FREE_BROWSE");
        assertThat(free.total()).isEqualTo(2);
        assertThat(free.availableSkills())
                .contains("Java", "Spring Boot", "Docker", "React")
                .doesNotContain("SecretPracticedSkill");
        CandidateCard c2 =
                free.items().stream()
                        .filter(c -> c.publicKey().equals(key2.toString()))
                        .findFirst()
                        .orElseThrow();
        assertThat(c2.practicedSkills()).isEmpty();
        assertThat(c2.completedExperienceCount()).isZero();
        assertThat(c2.completedQuizTypes()).isEmpty();

        // Hidden practiced skill MUST NOT match query or skill filter
        DiscoveryResponse secretSearch =
                service.discover(
                        ACTOR_ID,
                        "SecretPracticedSkill",
                        null,
                        null,
                        null,
                        null,
                        null,
                        "relevance",
                        0,
                        12);
        assertThat(secretSearch.items()).isEmpty();

        // Synonym skill filter + diacritic-folded keyword filter work
        DiscoveryResponse filtered =
                service.discover(
                        ACTOR_ID,
                        "Minh Anh",
                        "Postgres",
                        "University",
                        true,
                        true,
                        null,
                        "practiced_desc",
                        0,
                        12);
        assertThat(filtered.items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(key1.toString());
        assertThat(filtered.items().get(0).practicedSkills())
                .containsExactly("Spring Boot", "Docker");

        // Invalid sort or page throws DOMAIN_VALIDATION
        assertThatThrownBy(
                        () ->
                                service.discover(
                                        ACTOR_ID, null, null, null, null, null, null, "bogus", 0,
                                        12))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        assertThatThrownBy(
                        () ->
                                service.discover(
                                        ACTOR_ID,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        -1,
                                        12))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));
    }

    @Test
    void jdMatchModeRanksDeterministicallyExplainsFitAndEnforcesScenarioOwnership() {
        UUID keyStrong = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
        UUID keyLow = UUID.fromString("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb");
        ScenarioSummaryRow ownedJob =
                new ScenarioSummaryRow(
                        55L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "backend-java-intern",
                        "Backend Java Intern",
                        "Backend Developer",
                        "BACKEND",
                        "Build REST API with Java Spring Boot and PostgreSQL.",
                        List.of("Java", "Spring Boot", "PostgreSQL", "Docker"),
                        List.of());
        when(dao.findOwnedScenario(55L)).thenReturn(Optional.of(ownedJob));
        when(dao.findRecentlyInvitedStudentIds(ENTERPRISE_ID, "Backend Java Intern"))
                .thenReturn(Set.of(101L));
        when(dao.findOptInCandidates())
                .thenReturn(
                        List.of(
                                new OptInCandidateRow(
                                        102L,
                                        keyLow,
                                        "Design Student",
                                        "UI/UX Intern",
                                        "Figma",
                                        "FPT",
                                        "University",
                                        "Design",
                                        2027,
                                        "Da Nang",
                                        false,
                                        List.of("Figma"),
                                        List.of(),
                                        0,
                                        false,
                                        false,
                                        Instant.now(),
                                        List.of()),
                                new OptInCandidateRow(
                                        101L,
                                        keyStrong,
                                        "Backend Candidate",
                                        "Backend Developer Intern",
                                        "Passionate backend software developer delivering cloud REST APIs.",
                                        "HCMUTE",
                                        "University",
                                        "Software Engineering",
                                        2026,
                                        "Ho Chi Minh",
                                        true,
                                        List.of("Java", "Postgres"),
                                        List.of("Order Microservice REST API"),
                                        1,
                                        true,
                                        false,
                                        Instant.now(),
                                        List.of(new SharedCvRef("9", "JavaCV.pdf")),
                                        List.of(
                                                new ProfileLink(
                                                        "GitHub",
                                                        "https://github.com/backenddev",
                                                        "github")),
                                        "Backend Developer building Java Spring Boot and PostgreSQL REST API microservices cutting p95 latency by 35%. GPA 3.55/4.0. AWS Certified Developer.",
                                        List.of(
                                                new Credential(
                                                        "AWS Certified Developer",
                                                        "AWS",
                                                        "2026",
                                                        "CERTIFICATION",
                                                        "")))));
        when(activity.practicedSkills(101L)).thenReturn(List.of("Spring Boot"));
        when(activity.completedExperiences(101L)).thenReturn(List.of("Backend Exp"));

        DiscoveryResponse resp =
                service.discover(ACTOR_ID, null, null, null, null, null, "55", "relevance", 0, 12);
        assertThat(resp.mode()).isEqualTo("JD_MATCH");
        assertThat(resp.selectedJob().title()).isEqualTo("Backend Java Intern");
        assertThat(resp.items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(keyStrong.toString(), keyLow.toString());

        CandidateCard top = resp.items().get(0);
        assertThat(top.invitedForSelectedJob()).isTrue();
        assertThat(top.match().cvAnalyzed()).isTrue();
        assertThat(top.match().matchPercent()).isGreaterThanOrEqualTo(75);
        assertThat(top.match().fitTier()).isEqualTo("STRONG_MATCH");
        assertThat(top.match().matchedSkills())
                .containsExactly("Java", "Spring Boot", "PostgreSQL");
        assertThat(top.match().matchedFromCv())
                .containsExactly("Java", "Spring Boot", "PostgreSQL");
        assertThat(top.match().matchedFromProfileOnly()).isEmpty();
        assertThat(top.match().missingSkills()).containsExactly("Docker");
        assertThat(top.match().summaryLine()).contains("CV matches 3/4 JD skills");
        assertThat(top.match().reasons()).isNotEmpty();
        assertThat(top.match().breakdown()).isNotNull();
        assertThat(top.match().breakdown().skillMax()).isEqualTo(50);
        assertThat(top.match().breakdown().contextMax()).isEqualTo(25);
        assertThat(top.match().breakdown().readinessMax()).isEqualTo(25);
        assertThat(top.match().breakdown().qualificationMax()).isEqualTo(15);
        assertThat(top.match().breakdown().distinctionsMax()).isEqualTo(10);
        assertThat(
                        top.match().breakdown().qualificationScore()
                                + top.match().breakdown().distinctionsScore())
                .isEqualTo(top.match().breakdown().readinessScore());
        assertThat(
                        top.match().breakdown().skillScore()
                                + top.match().breakdown().contextScore()
                                + top.match().breakdown().qualificationScore()
                                + top.match().breakdown().distinctionsScore())
                .isEqualTo(top.match().matchPercent());

        // Foreign enterprise scenario MUST be rejected with 403 FORBIDDEN
        when(dao.findOwnedScenario(99L))
                .thenReturn(
                        Optional.of(
                                new ScenarioSummaryRow(
                                        99L,
                                        999L,
                                        "AVAILABLE",
                                        "PUBLISHED",
                                        "other",
                                        "Other Job",
                                        "Role",
                                        "BACKEND",
                                        "",
                                        List.of(),
                                        List.of())));
        assertThatThrownBy(
                        () ->
                                service.discover(
                                        ACTOR_ID,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "99",
                                        "match_desc",
                                        0,
                                        12))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FORBIDDEN));
    }

    @Test
    void inviteSendsInAppNotificationAndEnforcesSpamOwnershipPublicationAndOptInGuards() {
        UUID publicKey = UUID.fromString("33333333-3333-3333-3333-333333333333");
        ScenarioSummaryRow openPublished =
                new ScenarioSummaryRow(
                        55L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "backend-intern",
                        "Backend Intern",
                        "Backend Developer",
                        "BACKEND",
                        "",
                        List.of(),
                        List.of());
        when(dao.findOwnedScenario(55L)).thenReturn(Optional.of(openPublished));
        when(dao.findOptInCandidateByKey(publicKey))
                .thenReturn(Optional.of(new OptInTarget(101L, "Candidate A")));
        when(dao.hasRecentInvite(101L, ENTERPRISE_ID, "Backend Intern")).thenReturn(false);
        Instant now = Instant.parse("2026-12-21T16:00:00Z");
        when(dao.insertInviteNotification(
                        eq(101L),
                        eq(ENTERPRISE_ID),
                        eq("JobVibe Demo Company"),
                        eq("Backend Intern"),
                        anyString(),
                        eq("We loved your Spring Boot project!")))
                .thenReturn(now);

        InviteResponse ok =
                service.invite(
                        ACTOR_ID,
                        publicKey,
                        new InviteRequest("55", "We loved your Spring Boot project!"));
        assertThat(ok.invited()).isTrue();
        assertThat(ok.publicKey()).isEqualTo(publicKey.toString());
        assertThat(ok.scenarioId()).isEqualTo("55");
        assertThat(ok.sentAt()).isEqualTo(now);
        verify(audit)
                .record(
                        eq(ACTOR_ID),
                        eq("TALENT_DISCOVERY_INVITE_SENT"),
                        eq("candidate_profile"),
                        eq(101L),
                        eq(
                                Map.of(
                                        "status",
                                        "INVITED",
                                        "purpose",
                                        "TALENT_DISCOVERY",
                                        "reason",
                                        "scenario:55")));

        // Duplicate within 7 days -> 409 CONFLICT
        when(dao.hasRecentInvite(101L, ENTERPRISE_ID, "Backend Intern")).thenReturn(true);
        assertThatThrownBy(() -> service.invite(ACTOR_ID, publicKey, new InviteRequest("55", "")))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));

        // Unpublished / archived job -> 409 CONFLICT
        when(dao.findOwnedScenario(56L))
                .thenReturn(
                        Optional.of(
                                new ScenarioSummaryRow(
                                        56L,
                                        ENTERPRISE_ID,
                                        "ARCHIVED",
                                        "PUBLISHED",
                                        "old",
                                        "Archived Role",
                                        "Role",
                                        "BACKEND",
                                        "",
                                        List.of(),
                                        List.of())));
        assertThatThrownBy(() -> service.invite(ACTOR_ID, publicKey, new InviteRequest("56", "")))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));

        // Private / non-existent publicKey -> 404 NOT_FOUND
        UUID privateKey = UUID.fromString("44444444-4444-4444-4444-444444444444");
        when(dao.findOptInCandidateByKey(privateKey)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.invite(ACTOR_ID, privateKey, new InviteRequest("55", "")))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void skillMatcherPreventsShortSubstringFalsePositivesAcrossUnrelatedStacks() {
        UUID jsKey = UUID.fromString("55555555-5555-5555-5555-555555555555");
        UUID javaKey = UUID.fromString("66666666-6666-6666-6666-666666666666");

        OptInCandidateRow frontendStorageCandidate =
                new OptInCandidateRow(
                        201L,
                        jsKey,
                        "Frontend Storage Dev",
                        "React Developer",
                        "Builds browser UIs",
                        "HCMUT",
                        "Bachelor",
                        "CS",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("JavaScript", "Local Storage", "FastAPI"),
                        List.of(),
                        0,
                        false,
                        false,
                        Instant.now(),
                        List.of());
        OptInCandidateRow javaRagCandidate =
                new OptInCandidateRow(
                        202L,
                        javaKey,
                        "Java AI Dev",
                        "Backend Intern",
                        "Java 17 & RAG systems",
                        "HCMUTE",
                        "Bachelor",
                        "SE",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java 17", "RAG & Vector DB", "REST API"),
                        List.of(),
                        0,
                        false,
                        false,
                        Instant.now(),
                        List.of());

        ScenarioSummaryRow backendAiJob =
                new ScenarioSummaryRow(
                        88L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "java-rag-intern",
                        "Java & RAG Backend Intern",
                        "Backend Engineer",
                        "BACKEND",
                        "Build REST API services in Java and RAG pipelines.",
                        List.of("Java", "RAG", "API"),
                        List.of());

        when(dao.findOwnedScenario(88L)).thenReturn(Optional.of(backendAiJob));
        when(dao.findRecentlyInvitedStudentIds(ENTERPRISE_ID, "Java & RAG Backend Intern"))
                .thenReturn(Set.of());
        when(dao.findOptInCandidates())
                .thenReturn(List.of(frontendStorageCandidate, javaRagCandidate));

        DiscoveryResponse javaFilter =
                service.discover(
                        ACTOR_ID, null, "Java", null, null, null, null, "relevance", 0, 12);
        assertThat(javaFilter.items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(javaKey.toString());

        DiscoveryResponse matched =
                service.discover(ACTOR_ID, null, null, null, null, null, "88", "match_desc", 0, 12);
        CandidateCard jsCard =
                matched.items().stream()
                        .filter(c -> c.publicKey().equals(jsKey.toString()))
                        .findFirst()
                        .orElseThrow();
        assertThat(jsCard.match().matchedSkills()).isEmpty();
        assertThat(jsCard.match().missingSkills()).containsExactly("Java", "RAG", "API");

        CandidateCard javaCard =
                matched.items().stream()
                        .filter(c -> c.publicKey().equals(javaKey.toString()))
                        .findFirst()
                        .orElseThrow();
        assertThat(javaCard.match().matchedSkills()).containsExactly("Java", "RAG", "API");

        // Synonym-aware free search (q): postgres -> PostgreSQL, k8s -> Kubernetes, reactjs ->
        // React, genai -> LLM, be -> Backend, while "java" STILL ignores "JavaScript"
        UUID k8sKey = UUID.fromString("77777777-7777-7777-7777-777777777777");
        OptInCandidateRow cloudAiCandidate =
                new OptInCandidateRow(
                        203L,
                        k8sKey,
                        "Cloud AI Specialist",
                        "Platform Engineer",
                        "Operates production clusters",
                        "HCMUT",
                        "Bachelor",
                        "IT",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Kubernetes", "PostgreSQL", "LLM", "React"),
                        List.of(),
                        0,
                        false,
                        false,
                        Instant.now(),
                        List.of());
        when(dao.findOptInCandidates())
                .thenReturn(List.of(frontendStorageCandidate, javaRagCandidate, cloudAiCandidate));

        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "postgres",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(k8sKey.toString());
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "k8s",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(k8sKey.toString());
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "reactjs",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(
                        k8sKey.toString(), frontendStorageCandidate.publicKey().toString());
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "genai",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(k8sKey.toString(), javaKey.toString());
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "be",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(javaKey.toString());
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "java",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(javaKey.toString());
    }

    @Test
    void openJobsExcludeAndRejectClosedOrExpiredPostsAndAllow1500CharTemplateInvites() {
        UUID publicKey = UUID.fromString("88888888-8888-8888-8888-888888888888");
        var openJobOption =
                new OpenJobOption(
                        "55",
                        "Backend Intern",
                        "Backend Developer",
                        "BACKEND",
                        Instant.now().plusSeconds(86_400),
                        4);
        when(dao.findOpenPublishedScenarios(ENTERPRISE_ID)).thenReturn(List.of(openJobOption));
        when(dao.findOptInCandidates()).thenReturn(List.of());

        DiscoveryResponse free =
                service.discover(ACTOR_ID, null, null, null, null, null, null, "relevance", 0, 12);
        assertThat(free.openJobs()).containsExactly(openJobOption);

        // Expired scenario MUST be rejected with 409 CONFLICT in BOTH JD Match & Invite
        ScenarioSummaryRow expiredJob =
                new ScenarioSummaryRow(
                        70L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "expired-role",
                        "Expired Role",
                        "Backend",
                        "BACKEND",
                        "",
                        List.of("Java"),
                        List.of(),
                        Instant.now().minusSeconds(60));
        when(dao.findOwnedScenario(70L)).thenReturn(Optional.of(expiredJob));
        assertThatThrownBy(
                        () ->
                                service.discover(
                                        ACTOR_ID,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "70",
                                        "match_desc",
                                        0,
                                        12))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));
        assertThatThrownBy(() -> service.invite(ACTOR_ID, publicKey, new InviteRequest("70", "")))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));

        // Archived scenario MUST also be rejected with 409 CONFLICT in JD Match
        ScenarioSummaryRow archivedJob =
                new ScenarioSummaryRow(
                        71L,
                        ENTERPRISE_ID,
                        "ARCHIVED",
                        "PUBLISHED",
                        "archived-role",
                        "Archived Role",
                        "Backend",
                        "BACKEND",
                        "",
                        List.of("Java"),
                        List.of(),
                        null);
        when(dao.findOwnedScenario(71L)).thenReturn(Optional.of(archivedJob));
        assertThatThrownBy(
                        () ->
                                service.discover(
                                        ACTOR_ID,
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "71",
                                        "match_desc",
                                        0,
                                        12))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));

        // Template invite messages up to 1500 chars succeed; >1500 fails DOMAIN_VALIDATION
        ScenarioSummaryRow validOpen =
                new ScenarioSummaryRow(
                        55L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "backend-intern",
                        "Backend Intern",
                        "Backend Developer",
                        "BACKEND",
                        "",
                        List.of(),
                        List.of(),
                        Instant.now().plusSeconds(3600));
        when(dao.findOwnedScenario(55L)).thenReturn(Optional.of(validOpen));
        when(dao.findOptInCandidateByKey(publicKey))
                .thenReturn(Optional.of(new OptInTarget(301L, "Template Candidate")));
        when(dao.hasRecentInvite(301L, ENTERPRISE_ID, "Backend Intern")).thenReturn(false);
        String templateMessage = "T".repeat(1200);
        Instant sent = Instant.parse("2026-12-23T12:00:00Z");
        when(dao.insertInviteNotification(
                        eq(301L),
                        eq(ENTERPRISE_ID),
                        eq("JobVibe Demo Company"),
                        eq("Backend Intern"),
                        anyString(),
                        eq(templateMessage)))
                .thenReturn(sent);

        assertThat(
                        service.invite(
                                        ACTOR_ID,
                                        publicKey,
                                        new InviteRequest("55", templateMessage))
                                .invited())
                .isTrue();

        assertThatThrownBy(
                        () ->
                                service.invite(
                                        ACTOR_ID,
                                        publicKey,
                                        new InviteRequest("55", "T".repeat(1501))))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));
    }

    @Test
    void primaryProfileSkillsAndDefaultCvDriveMatchingWhilePracticedSkillsActAsBonus() {
        UUID cvOnlyKey = UUID.fromString("99999999-9999-9999-9999-999999999999");
        UUID cvPlusBadgeKey = UUID.fromString("abababab-abab-abab-abab-abababababab");

        List<ProfileLink> links =
                List.of(new ProfileLink("GitHub", "https://github.com/cvcandidate", "github"));
        OptInCandidateRow cvPrimaryCandidate =
                new OptInCandidateRow(
                        401L,
                        cvOnlyKey,
                        "Khoa Profile & CV",
                        "Backend Java Developer",
                        "Clean backend engineer",
                        "HCMUTE",
                        "Bachelor",
                        "Software Engineering",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java"),
                        List.of("Banking API"),
                        1,
                        false,
                        false,
                        Instant.now(),
                        List.of(new SharedCvRef("71", "Khoa_CV.pdf")),
                        links,
                        "Experience: Built Spring Boot REST services, Kubernetes k8s clusters, PostgreSQL.");

        OptInCandidateRow cvWithExploreBonus =
                new OptInCandidateRow(
                        402L,
                        cvPlusBadgeKey,
                        "Ngoc CV & Explore",
                        "Backend Java Developer",
                        "Clean backend engineer",
                        "HCMUTE",
                        "Bachelor",
                        "Software Engineering",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java", "Spring Boot"),
                        List.of("Order API"),
                        1,
                        true,
                        false,
                        Instant.now(),
                        List.of(new SharedCvRef("72", "Ngoc_CV.pdf")),
                        List.of(),
                        "Built Kubernetes clusters and PostgreSQL schemas.");

        ScenarioSummaryRow backendJob =
                new ScenarioSummaryRow(
                        90L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "java-k8s-backend",
                        "Java & Kubernetes Backend",
                        "Backend Developer",
                        "BACKEND",
                        "Build Spring Boot services.",
                        List.of("Java", "Spring Boot", "Kubernetes"),
                        List.of(),
                        Instant.now().plusSeconds(86_400));

        when(dao.findOwnedScenario(90L)).thenReturn(Optional.of(backendJob));
        when(dao.findRecentlyInvitedStudentIds(ENTERPRISE_ID, "Java & Kubernetes Backend"))
                .thenReturn(Set.of());
        when(dao.findOptInCandidates()).thenReturn(List.of(cvPrimaryCandidate, cvWithExploreBonus));
        when(activity.practicedSkills(402L)).thenReturn(List.of("Spring Boot"));
        when(activity.completedExperiences(402L)).thenReturn(List.of("Backend Sim"));

        // Skill filter & keyword search find CV-only candidate without practicedSkills; Java STILL
        // rejects JavaScript
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        null,
                                        "Kubernetes",
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .hasSize(2);
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "k8s",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .hasSize(2);
        assertThat(
                        service.discover(
                                        ACTOR_ID,
                                        "javascript",
                                        null,
                                        null,
                                        null,
                                        null,
                                        null,
                                        "relevance",
                                        0,
                                        12)
                                .items())
                .isEmpty();

        DiscoveryResponse matched =
                service.discover(ACTOR_ID, null, null, null, null, null, "90", "match_desc", 0, 12);
        CandidateCard bonusCard =
                matched.items().stream()
                        .filter(c -> c.publicKey().equals(cvPlusBadgeKey.toString()))
                        .findFirst()
                        .orElseThrow();
        CandidateCard primaryOnlyCard =
                matched.items().stream()
                        .filter(c -> c.publicKey().equals(cvOnlyKey.toString()))
                        .findFirst()
                        .orElseThrow();

        // Candidate with Profile + Shared CV (0 Job Explore) STILL verifies CV + profile fallback
        // and keeps Job Explore strictly as supplementary +5 readiness badge
        assertThat(primaryOnlyCard.links()).isEqualTo(links);
        assertThat(primaryOnlyCard.match().cvAnalyzed()).isTrue();
        assertThat(primaryOnlyCard.match().matchedSkills())
                .containsExactly("Java", "Spring Boot", "Kubernetes");
        assertThat(primaryOnlyCard.match().matchedFromCv())
                .containsExactly("Java", "Spring Boot", "Kubernetes");
        assertThat(primaryOnlyCard.match().matchedFromProfileOnly()).isEmpty();
        assertThat(primaryOnlyCard.match().breakdown().skillMax()).isEqualTo(50);
        assertThat(primaryOnlyCard.match().breakdown().contextMax()).isEqualTo(25);
        assertThat(primaryOnlyCard.match().breakdown().readinessMax()).isEqualTo(25);
        assertThat(primaryOnlyCard.match().breakdown().qualificationMax()).isEqualTo(15);
        assertThat(primaryOnlyCard.match().breakdown().distinctionsMax()).isEqualTo(10);
        assertThat(
                        primaryOnlyCard.match().breakdown().qualificationScore()
                                + primaryOnlyCard.match().breakdown().distinctionsScore())
                .isEqualTo(primaryOnlyCard.match().breakdown().readinessScore());
        assertThat(
                        primaryOnlyCard.match().breakdown().skillScore()
                                + primaryOnlyCard.match().breakdown().contextScore()
                                + primaryOnlyCard.match().breakdown().readinessScore())
                .isEqualTo(primaryOnlyCard.match().matchPercent());

        // Candidate with Job Explore earns supplementary badge bonus in distinctionsScore
        assertThat(bonusCard.match().breakdown().distinctionsScore()).isGreaterThanOrEqualTo(3);
    }

    @Test
    void cvFirstAtsMatchingStrictlyRanksCvBackedAboveProfileOnlyAndDeduplicatesSignals() {
        UUID cvBackedKey = UUID.fromString("cccccccc-cccc-cccc-cccc-cccccccccccc");
        UUID profileOnlyKey = UUID.fromString("dddddddd-dddd-dddd-dddd-dddddddddddd");

        List<ProfileLink> links =
                List.of(new ProfileLink("GitHub", "https://github.com/atsdev", "github"));
        OptInCandidateRow cvBackedCandidate =
                new OptInCandidateRow(
                        501L,
                        cvBackedKey,
                        "An CV-Verified Backend",
                        "Backend Engineer Intern",
                        "Passionate about clean Java backend systems, automated testing, and cloud architecture.",
                        "HCMUTE",
                        "Bachelor",
                        "Software Engineering",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java", "Spring Boot", "PostgreSQL", "Docker"),
                        List.of("Order Microservice with CI/CD telemetry"),
                        1,
                        false,
                        false,
                        Instant.now(),
                        List.of(new SharedCvRef("81", "An_Backend_CV.pdf")),
                        links,
                        "Experience building Java Spring Boot microservices, PostgreSQL database indexing, distributed messaging, and unit testing.");

        // Same profile skills/projects/links, but NO readable CV uploaded
        OptInCandidateRow profileOnlyCandidate =
                new OptInCandidateRow(
                        502L,
                        profileOnlyKey,
                        "Binh Profile-Only Backend",
                        "Backend Engineer Intern",
                        "Passionate about clean Java backend systems, automated testing, and cloud architecture.",
                        "HCMUTE",
                        "Bachelor",
                        "Software Engineering",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java", "Spring Boot", "PostgreSQL", "Docker"),
                        List.of("Order Microservice with CI/CD telemetry"),
                        1,
                        false,
                        false,
                        Instant.now(),
                        List.of(),
                        links,
                        "");

        ScenarioSummaryRow backendJob =
                new ScenarioSummaryRow(
                        95L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "java-spring-postgres-docker",
                        "Java Backend Engineer Intern",
                        "Backend Engineer",
                        "BACKEND",
                        "Build distributed Java Spring Boot microservices with PostgreSQL indexing and automated unit testing.",
                        List.of("Java", "Spring Boot", "PostgreSQL", "Docker"),
                        List.of(),
                        Instant.now().plusSeconds(86_400));

        when(dao.findOwnedScenario(95L)).thenReturn(Optional.of(backendJob));
        when(dao.findRecentlyInvitedStudentIds(ENTERPRISE_ID, "Java Backend Engineer Intern"))
                .thenReturn(Set.of());
        when(dao.findOptInCandidates())
                .thenReturn(List.of(profileOnlyCandidate, cvBackedCandidate));

        DiscoveryResponse ranked =
                service.discover(ACTOR_ID, null, null, null, null, null, "95", "match_desc", 0, 12);
        assertThat(ranked.items())
                .extracting(CandidateCard::publicKey)
                .containsExactly(cvBackedKey.toString(), profileOnlyKey.toString());

        CandidateCard cvCard = ranked.items().get(0);
        CandidateCard profileCard = ranked.items().get(1);

        // Candidate A: CV verifies 3 skills (1.0) + PostgreSQL? All 3 verified in CV; Docker ->
        // deduplicated profile-only (0.65)!
        assertThat(cvCard.match().cvAnalyzed()).isTrue();
        assertThat(cvCard.match().matchedFromCv())
                .containsExactly("Java", "Spring Boot", "PostgreSQL");
        assertThat(cvCard.match().matchedFromProfileOnly()).containsExactly("Docker");
        assertThat(cvCard.match().matchedSkills())
                .containsExactly("Java", "Spring Boot", "PostgreSQL", "Docker");
        assertThat(cvCard.match().missingSkills()).isEmpty();
        assertThat(cvCard.match().summaryLine())
                .contains("CV matches 3/4 JD skills (+1 on profile)");
        assertThat(cvCard.match().fitTier()).isEqualTo("STRONG_MATCH");
        assertThat(cvCard.match().matchPercent())
                .isGreaterThan(profileCard.match().matchPercent() + 15);
        assertThat(
                        cvCard.match().breakdown().skillScore()
                                + cvCard.match().breakdown().contextScore()
                                + cvCard.match().breakdown().qualificationScore()
                                + cvCard.match().breakdown().distinctionsScore())
                .isEqualTo(cvCard.match().matchPercent());

        // Candidate B (no readable CV): preliminary 0.65 fallback, 0 lexical credit, explicit
        // warning
        assertThat(profileCard.match().cvAnalyzed()).isFalse();
        assertThat(profileCard.match().matchedFromCv()).isEmpty();
        assertThat(profileCard.match().matchedFromProfileOnly())
                .containsExactly("Java", "Spring Boot", "PostgreSQL", "Docker");
        assertThat(profileCard.match().summaryLine())
                .contains("No shared CV — preliminary profile match");
        assertThat(profileCard.match().reasons())
                .contains(
                        "No readable shared CV uploaded — preliminary score based on public profile only");
        assertThat(profileCard.match().breakdown().skillScore()).isEqualTo(21);
        assertThat(
                        profileCard.match().breakdown().skillScore()
                                + profileCard.match().breakdown().contextScore()
                                + profileCard.match().breakdown().readinessScore())
                .isEqualTo(profileCard.match().matchPercent());
    }

    @Test
    void holisticFourDimensionMatcherParsesGpaNiceToHaveAwardsAndScrubsHighlightPii() {
        UUID starKey = UUID.fromString("eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee");
        UUID tenScaleKey = UUID.fromString("ffffffff-ffff-ffff-ffff-ffffffffffff");

        List<ProfileLink> links =
                List.of(new ProfileLink("GitHub", "https://github.com/star-eng", "github"));
        List<Credential> starCreds =
                List.of(
                        new Credential(
                                "AWS Certified Developer - Associate",
                                "AWS",
                                "2026",
                                "CERTIFICATION",
                                "https://aws.amazon.com/verify"),
                        new Credential(
                                "IELTS 7.5 Academic",
                                "British Council",
                                "2025",
                                "CERTIFICATION",
                                ""));

        OptInCandidateRow starCandidate =
                new OptInCandidateRow(
                        601L,
                        starKey,
                        "Minh Holistic CV",
                        "Backend Engineer Intern",
                        "Engineering student shipping cloud microservices and automated tests.",
                        "HCMUTE",
                        "Bachelor",
                        "Software Engineering",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        List.of("Distributed Payment Gateway"),
                        1,
                        false,
                        false,
                        Instant.now(),
                        List.of(new SharedCvRef("91", "Minh_Backend_CV.pdf")),
                        links,
                        """
                        Contact: private-star@student.edu | +84 912 345 678 | Address: 123 Le Loi Street, District 1
                        EXPERIENCE: Backend Engineering Intern built Java Spring Boot microservices and PostgreSQL indexing cutting p95 latency by 40% for 12k users.
                        INFRASTRUCTURE: Configured Redis caching and automated GitHub Actions CI/CD unit tests in Docker.
                        EDUCATION: B.Sc. Software Engineering, HCMUTE, GPA 3.55/4.0.
                        HONORS & CERTS: AWS Certified Developer Associate; 1st Prize Hackathon 2026.
                        """,
                        starCreds);

        OptInCandidateRow tenScaleCandidate =
                new OptInCandidateRow(
                        602L,
                        tenScaleKey,
                        "Lan Ten-Scale GPA",
                        "Backend Learner",
                        "Backend learner building APIs",
                        "UIT",
                        "Bachelor",
                        "Computer Science",
                        2026,
                        "Ho Chi Minh City",
                        false,
                        List.of("Java", "Spring Boot"),
                        List.of("REST API Project"),
                        1,
                        false,
                        false,
                        Instant.now(),
                        List.of(new SharedCvRef("92", "Lan_CV.pdf")),
                        links,
                        "Built Java REST API services. B.Sc Computer Science, GPA 8.5/10.",
                        List.of());

        ScenarioSummaryRow backendJd =
                new ScenarioSummaryRow(
                        99L,
                        ENTERPRISE_ID,
                        "AVAILABLE",
                        "PUBLISHED",
                        "holistic-java-intern",
                        "Java Backend Engineer Intern",
                        "Backend Engineer",
                        "BACKEND",
                        """
                        Design and build Java Spring Boot microservices backed by PostgreSQL indexing.
                        Minimum GPA 3.2/4.0 in Software Engineering or Computer Science.
                        Nice to have: Redis caching, CI/CD with GitHub Actions, Docker unit tests.
                        """,
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        List.of(),
                        Instant.now().plusSeconds(86_400));

        when(dao.findOwnedScenario(99L)).thenReturn(Optional.of(backendJd));
        when(dao.findRecentlyInvitedStudentIds(ENTERPRISE_ID, "Java Backend Engineer Intern"))
                .thenReturn(Set.of());
        when(dao.findOptInCandidates()).thenReturn(List.of(tenScaleCandidate, starCandidate));

        DiscoveryResponse resp =
                service.discover(ACTOR_ID, null, null, null, null, null, "99", "match_desc", 0, 12);
        CandidateCard starCard = resp.items().get(0);
        CandidateCard tenCard = resp.items().get(1);

        assertThat(starCard.publicKey()).isEqualTo(starKey.toString());
        assertThat(starCard.match().fitTier()).isEqualTo("STRONG_MATCH");
        assertThat(starCard.match().breakdown().skillMax()).isEqualTo(50);
        assertThat(starCard.match().breakdown().contextMax()).isEqualTo(25);
        assertThat(starCard.match().breakdown().qualificationMax()).isEqualTo(15);
        assertThat(starCard.match().breakdown().distinctionsMax()).isEqualTo(10);
        assertThat(starCard.match().breakdown().qualificationScore()).isEqualTo(15);
        // AWS Certified is deduplicated across profile + CV; IELTS + Hackathon make 3 distinct
        // items
        assertThat(starCard.match().breakdown().distinctionsScore()).isEqualTo(8);
        assertThat(starCard.match().niceToHaveMatched()).contains("Redis", "CI/CD");
        assertThat(starCard.match().standoutSignals())
                .contains("GPA 3.55 / 4.0", "Quantified project impact", "3 certifications/awards");
        assertThat(starCard.match().jdHighlights()).isNotEmpty();
        assertThat(starCard.match().cvHighlights()).isNotEmpty();
        String allCvSnippetText =
                starCard.match().cvHighlights().stream()
                        .map(CompareSnippet::text)
                        .collect(java.util.stream.Collectors.joining(" "));
        assertThat(allCvSnippetText)
                .contains("Spring Boot", "Redis")
                .doesNotContain("private-star@student.edu", "+84 912 345 678", "123 Le Loi Street");
        assertThat(
                        starCard.match().breakdown().skillScore()
                                + starCard.match().breakdown().contextScore()
                                + starCard.match().breakdown().qualificationScore()
                                + starCard.match().breakdown().distinctionsScore())
                .isEqualTo(starCard.match().matchPercent());

        // 8.5 / 10 GPA cleanly converts (>= 3.4 / 4.0) to clear >= 3.2 JD threshold
        assertThat(tenCard.match().standoutSignals()).contains("GPA 8.5 / 10");
        assertThat(tenCard.match().breakdown().qualificationScore()).isEqualTo(15);
    }
}
