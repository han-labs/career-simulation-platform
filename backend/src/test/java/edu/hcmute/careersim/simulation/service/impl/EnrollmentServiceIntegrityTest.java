package edu.hcmute.careersim.simulation.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.identity.access.EnrollmentCvAccess;
import edu.hcmute.careersim.simulation.dao.CompletionDao;
import edu.hcmute.careersim.simulation.dao.EnrollmentDao;
import edu.hcmute.careersim.simulation.dao.EnrollmentDao.Row;
import edu.hcmute.careersim.simulation.dao.LearningPolicyDao;
import edu.hcmute.careersim.simulation.dao.ScenarioDao;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import edu.hcmute.careersim.simulation.service.CompletionService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class EnrollmentServiceIntegrityTest {
    private EnrollmentDao dao;
    private LearningPolicyDao learning;
    private ScenarioDao scenarios;
    private ActorAccess actors;
    private EnrollmentServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(EnrollmentDao.class);
        learning = mock(LearningPolicyDao.class);
        scenarios = mock(ScenarioDao.class);
        CompletionDao completions = mock(CompletionDao.class);
        actors = mock(ActorAccess.class);
        AuditWriter audit = mock(AuditWriter.class);
        EnrollmentCvAccess cvs = mock(EnrollmentCvAccess.class);
        CompletionService completion = mock(CompletionService.class);

        service =
                new EnrollmentServiceImpl(
                        dao, learning, scenarios, completions, actors, audit, cvs, completion);
    }

    @Test
    void recordsTabHiddenAndFullscreenExitForRestrictedAccessibleTasks() {
        when(actors.requireId(11L))
                .thenReturn(new Actor(11L, "student@jobvibe.test", "Student", "STUDENT", 0, 0));
        when(dao.owned(11L, 100L, true))
                .thenReturn(new Row(100L, 11L, 200L, "IN_PROGRESS", 1L, Instant.now(), null, null));
        when(dao.restrictedVersion(200L)).thenReturn(true);
        when(learning.progress(100L, 200L))
                .thenReturn(List.of(new TaskProgress("300", true, false, false)));

        var tabHidden =
                new IntegrityEventInput("300", UUID.randomUUID(), IntegrityEventKind.TAB_HIDDEN);
        var fullscreenExit =
                new IntegrityEventInput(
                        "300", UUID.randomUUID(), IntegrityEventKind.FULLSCREEN_EXIT);

        service.recordIntegrityEvent(11L, 100L, tabHidden);
        service.recordIntegrityEvent(11L, 100L, fullscreenExit);

        verify(dao).recordIntegrityEvent(100L, 200L, 300L, tabHidden);
        verify(dao).recordIntegrityEvent(100L, 200L, 300L, fullscreenExit);
    }

    @Test
    void rejectsNonRestrictedVersionInaccessibleTaskAndWrongActorRole() {
        when(actors.requireId(12L))
                .thenReturn(new Actor(12L, "hr@jobvibe.test", "HR", "ENTERPRISE", 0, 0));
        var event =
                new IntegrityEventInput("300", UUID.randomUUID(), IntegrityEventKind.TAB_HIDDEN);

        assertThatThrownBy(() -> service.recordIntegrityEvent(12L, 100L, event))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.FORBIDDEN));

        when(actors.requireId(11L))
                .thenReturn(new Actor(11L, "student@jobvibe.test", "Student", "STUDENT", 0, 0));
        when(dao.owned(11L, 100L, true))
                .thenReturn(new Row(100L, 11L, 200L, "IN_PROGRESS", 1L, Instant.now(), null, null));
        when(dao.restrictedVersion(200L)).thenReturn(false);

        assertThatThrownBy(() -> service.recordIntegrityEvent(11L, 100L, event))
                .isInstanceOf(NotFoundException.class);

        when(dao.restrictedVersion(200L)).thenReturn(true);
        when(learning.progress(100L, 200L))
                .thenReturn(List.of(new TaskProgress("300", false, false, false)));

        assertThatThrownBy(() -> service.recordIntegrityEvent(11L, 100L, event))
                .isInstanceOf(NotFoundException.class);

        verify(dao, never()).recordIntegrityEvent(anyLong(), anyLong(), anyLong(), any());
    }

    @Test
    void closedBookReadComputesServerAnchoredDeadlineRedactsQuizKeysAndReportsInterruptions() {
        when(actors.requireId(11L))
                .thenReturn(new Actor(11L, "student@jobvibe.test", "Student", "STUDENT", 0, 0));

        Instant enrolledAt = Instant.parse("2026-12-20T09:00:00Z");
        Instant startedLater = Instant.parse("2026-12-20T09:12:00Z");
        when(dao.owned(11L, 100L, false))
                .thenReturn(
                        new Row(
                                100L,
                                11L,
                                200L,
                                "IN_PROGRESS",
                                2L,
                                enrolledAt,
                                startedLater,
                                null));

        var policy = new ClosedBookPolicy(30, 2, 1);
        var metadata =
                new Metadata(
                        "Closed-Book System Design",
                        "Backend Engineer",
                        "BACKEND",
                        "Summary",
                        "Intro",
                        "Obj",
                        "INTERMEDIATE",
                        45,
                        edu.hcmute.careersim.common.value.CoreValues.tree(Map.of()),
                        edu.hcmute.careersim.common.value.CoreValues.tree(Map.of()),
                        false,
                        "INTERN",
                        "ONSITE",
                        "HCMC",
                        null,
                        null,
                        "VND",
                        false,
                        null,
                        "JD",
                        "RECRUITMENT",
                        List.of("Java"),
                        policy);
        String quizInstr =
                """
                [
                  {
                    "id": "q1",
                    "question": "Which isolation level prevents dirty reads?",
                    "type": "SINGLE_CHOICE",
                    "options": ["READ COMMITTED", "READ UNCOMMITTED"],
                    "required": true,
                    "correctOption": "READ COMMITTED",
                    "answerKey": "READ COMMITTED"
                  }
                ]
                """;
        var task =
                new Task(
                        "301",
                        1,
                        "Quick Quiz",
                        null,
                        quizInstr,
                        true,
                        edu.hcmute.careersim.common.value.CoreValues.tree(Map.of()),
                        List.of(),
                        List.of(),
                        List.of(),
                        null,
                        "SCREENING_QUIZ",
                        null);
        var version =
                new Version(
                        "200",
                        "50",
                        "9",
                        1,
                        "PUBLISHED",
                        "AVAILABLE",
                        1L,
                        1L,
                        "hash",
                        metadata,
                        List.of(task),
                        null,
                        "closed-book-backend");
        when(scenarios.version(200L, false)).thenReturn(version);
        when(scenarios.publicMetadata(metadata)).thenReturn(metadata);
        when(dao.finalTasks(100L)).thenReturn(Set.of());
        when(learning.progress(100L, 200L))
                .thenReturn(List.of(new TaskProgress("301", true, false, false)));
        when(dao.countIntegrityEvents(100L)).thenReturn(4);

        Enrollment result = service.read(11L, 100L);

        assertThat(result.deadlineAt()).isEqualTo(enrolledAt.plusSeconds(30 * 60L));
        assertThat(result.closedBookPolicy()).isEqualTo(policy);
        assertThat(result.interruptionCount()).isEqualTo(4);
        assertThat(result.tasks()).hasSize(1);
        assertThat(result.tasks().get(0).instructions())
                .contains("Which isolation level prevents dirty reads?")
                .contains("READ COMMITTED")
                .doesNotContain("correctOption")
                .doesNotContain("answerKey");
    }

    @Test
    void closedBookEnforcesMaxAttemptsRetakeLimit() {
        var student = new Actor(11L, "student@jobvibe.test", "Student", "STUDENT", 0, 0);
        when(actors.lock(11L)).thenReturn(student);
        when(dao.existingActive(11L, 200L)).thenReturn(Optional.empty());
        when(dao.existing(11L, 200L)).thenReturn(Optional.empty());

        var metadata =
                new Metadata(
                        "Closed-Book Assessment",
                        "Backend Engineer",
                        "BACKEND",
                        "Summary",
                        "Intro",
                        "Obj",
                        "INTERMEDIATE",
                        45,
                        edu.hcmute.careersim.common.value.CoreValues.tree(Map.of()),
                        edu.hcmute.careersim.common.value.CoreValues.tree(Map.of()),
                        false,
                        "INTERN",
                        "ONSITE",
                        "HCMC",
                        null,
                        null,
                        "VND",
                        false,
                        null,
                        "JD",
                        "RECRUITMENT",
                        List.of(),
                        new ClosedBookPolicy(45, 3, 1));
        var version =
                new Version(
                        "200",
                        "50",
                        "9",
                        1,
                        "PUBLISHED",
                        "AVAILABLE",
                        1L,
                        1L,
                        "hash",
                        metadata,
                        List.of(),
                        null,
                        "closed-book-backend");
        when(scenarios.version(200L, false)).thenReturn(version);
        when(scenarios.root(50L, true))
                .thenReturn(
                        new ScenarioDao.Root(
                                50L, 9L, "closed-book-backend", "AVAILABLE", "IT", 1L, 200L));
        when(dao.countScenarioAttempts(11L, 50L)).thenReturn(1);

        var retakeReq = new EnrollRequest(null, null, null, null, null, null, null, true, false);
        assertThatThrownBy(() -> service.enroll(11L, 200L, retakeReq))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> {
                            assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT);
                            assertThat(ex.getMessage()).contains("at most 1 attempt");
                        });

        assertThatThrownBy(() -> service.enroll(11L, 200L, (EnrollRequest) null))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> {
                            assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.CONFLICT);
                            assertThat(ex.getMessage()).contains("at most 1 attempt");
                        });
    }
}
