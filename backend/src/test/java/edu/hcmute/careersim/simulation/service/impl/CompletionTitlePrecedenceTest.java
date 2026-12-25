package edu.hcmute.careersim.simulation.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.enterprise.access.EnterpriseDirectoryAccess;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dao.CompletionDao;
import edu.hcmute.careersim.simulation.dao.EnrollmentDao;
import edu.hcmute.careersim.simulation.dao.LearningPolicyDao;
import edu.hcmute.careersim.simulation.dao.ScenarioDao;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Metadata;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.TaskProgress;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Version;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class CompletionTitlePrecedenceTest {

    @Test
    void completeIfEligiblePrefersTargetRoleAndFallsBackToTitleWhenBlank() {
        EnrollmentDao enrollments = mock(EnrollmentDao.class);
        CompletionDao completions = mock(CompletionDao.class);
        ScenarioDao scenarios = mock(ScenarioDao.class);
        LearningPolicyDao learning = mock(LearningPolicyDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        EnterpriseDirectoryAccess enterprises = mock(EnterpriseDirectoryAccess.class);
        AuditWriter audit = mock(AuditWriter.class);

        CompletionServiceImpl service =
                new CompletionServiceImpl(
                        enrollments, completions, scenarios, learning, actors, enterprises, audit);

        var actor = new ActorAccess.Actor(7L, "s@jobvibe.test", "Minh", "STUDENT", 0, 0);
        when(actors.requireId(7L)).thenReturn(actor);
        when(actors.lock(7L)).thenReturn(actor);
        when(enrollments.owned(eq(7L), eq(20L), anyBoolean()))
                .thenReturn(
                        new EnrollmentDao.Row(
                                20L, 7L, 30L, "IN_PROGRESS", 0L, Instant.EPOCH, null, null));
        when(enrollments.completionId(20L)).thenReturn(Optional.empty());
        when(enrollments.required(30L)).thenReturn(1);
        when(enrollments.finalRequired(20L, 30L)).thenReturn(1);
        when(enrollments.finalTasks(20L)).thenReturn(Set.of("40"));
        when(learning.progress(20L, 30L))
                .thenReturn(List.of(new TaskProgress("40", true, true, true)));
        when(completions.requiredSkills(20L)).thenReturn(List.of("Java"));
        when(enterprises.name(5L)).thenReturn("Acme Tech");

        Metadata roleMeta = mock(Metadata.class);
        when(roleMeta.title()).thenReturn("Internal Simulation Lab");
        when(roleMeta.targetRole()).thenReturn("Junior Backend Developer");
        Version roleVersion = mock(Version.class);
        when(roleVersion.id()).thenReturn("30");
        when(roleVersion.enterpriseId()).thenReturn("5");
        when(roleVersion.metadata()).thenReturn(roleMeta);
        when(scenarios.version(30L, false)).thenReturn(roleVersion);
        when(completions.insert(eq(20L), any(), anyString(), anyString(), any())).thenReturn(91L);

        service.completeIfEligible(7L, 20L);

        ArgumentCaptor<String> snippetCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> snapshotCaptor = ArgumentCaptor.forClass(Object.class);
        verify(completions)
                .insert(
                        eq(20L),
                        any(),
                        snippetCaptor.capture(),
                        anyString(),
                        snapshotCaptor.capture());

        assertThat(((Map<?, ?>) snapshotCaptor.getValue()).get("scenarioTitle"))
                .isEqualTo("Junior Backend Developer");
        assertThat(snippetCaptor.getValue()).contains("Junior Backend Developer");

        // Blank targetRole falls back seamlessly to scenario title
        Metadata blankRoleMeta = mock(Metadata.class);
        when(blankRoleMeta.title()).thenReturn("Fallback Job Title");
        when(blankRoleMeta.targetRole()).thenReturn("   ");
        when(roleVersion.metadata()).thenReturn(blankRoleMeta);
        when(enrollments.owned(eq(7L), eq(21L), anyBoolean()))
                .thenReturn(
                        new EnrollmentDao.Row(
                                21L, 7L, 30L, "IN_PROGRESS", 0L, Instant.EPOCH, null, null));
        when(enrollments.completionId(21L)).thenReturn(Optional.empty());
        when(enrollments.finalRequired(21L, 30L)).thenReturn(1);
        when(enrollments.finalTasks(21L)).thenReturn(Set.of("40"));
        when(learning.progress(21L, 30L))
                .thenReturn(List.of(new TaskProgress("40", true, true, true)));
        when(completions.requiredSkills(21L)).thenReturn(List.of("Java"));
        when(completions.insert(eq(21L), any(), anyString(), anyString(), any())).thenReturn(92L);

        service.completeIfEligible(7L, 21L);

        verify(completions)
                .insert(
                        eq(21L),
                        any(),
                        snippetCaptor.capture(),
                        anyString(),
                        snapshotCaptor.capture());
        assertThat(((Map<?, ?>) snapshotCaptor.getValue()).get("scenarioTitle"))
                .isEqualTo("Fallback Job Title");
        assertThat(snippetCaptor.getValue()).contains("Fallback Job Title");
        assertThat(new ObjectMapper()).isNotNull();
    }
}
