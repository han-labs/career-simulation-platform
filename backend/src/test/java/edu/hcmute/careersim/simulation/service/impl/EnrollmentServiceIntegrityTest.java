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
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.IntegrityEventInput;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.IntegrityEventKind;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.TaskProgress;
import edu.hcmute.careersim.simulation.service.CompletionService;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class EnrollmentServiceIntegrityTest {
    private EnrollmentDao dao;
    private LearningPolicyDao learning;
    private ActorAccess actors;
    private EnrollmentServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(EnrollmentDao.class);
        learning = mock(LearningPolicyDao.class);
        ScenarioDao scenarios = mock(ScenarioDao.class);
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
}
