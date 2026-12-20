package edu.hcmute.careersim.simulation.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.identity.access.EnrollmentCvAccess;
import edu.hcmute.careersim.simulation.dao.CompletionDao;
import edu.hcmute.careersim.simulation.dao.EnrollmentDao;
import edu.hcmute.careersim.simulation.dao.EnrollmentDao.CompanyMetadata;
import edu.hcmute.careersim.simulation.dao.EnrollmentDao.Row;
import edu.hcmute.careersim.simulation.dao.LearningPolicyDao;
import edu.hcmute.careersim.simulation.dao.ScenarioDao;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Enrollment;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Metadata;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Version;
import edu.hcmute.careersim.simulation.service.CompletionService;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

class EnrollmentServiceCompanyMetadataTest {

    @Test
    void readAndListEnrichEnrollmentWithEnterpriseNameLogoUrlAndScenarioSlug() {
        EnrollmentDao dao = mock(EnrollmentDao.class);
        LearningPolicyDao learning = mock(LearningPolicyDao.class);
        ScenarioDao scenarios = mock(ScenarioDao.class);
        CompletionDao completions = mock(CompletionDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        AuditWriter audit = mock(AuditWriter.class);
        EnrollmentCvAccess cvs = mock(EnrollmentCvAccess.class);
        CompletionService completion = mock(CompletionService.class);

        var service =
                new EnrollmentServiceImpl(
                        dao, learning, scenarios, completions, actors, audit, cvs, completion);

        when(actors.requireId(7L))
                .thenReturn(new Actor(7L, "student@jobvibe.test", "Student", "STUDENT", 0, 0));
        when(dao.list(7L, 0L, 20, null)).thenReturn(List.of(900L));
        when(dao.owned(7L, 900L, false))
                .thenReturn(
                        new Row(
                                900L,
                                7L,
                                300L,
                                "COMPLETED",
                                2L,
                                Instant.now(),
                                null,
                                Instant.now()));

        var metadata =
                new Metadata(
                        "Backend Engineer Intern",
                        "Backend Engineer",
                        "BACKEND",
                        "Summary",
                        "Intro",
                        "Objectives",
                        "INTERMEDIATE",
                        60,
                        CoreValues.tree(java.util.Map.of()),
                        CoreValues.tree(java.util.Map.of()));
        var version =
                new Version(
                        "300",
                        "50",
                        "12",
                        1,
                        "PUBLISHED",
                        "AVAILABLE",
                        1L,
                        1L,
                        "hash",
                        metadata,
                        List.of(),
                        null,
                        "vietcloud-backend-intern");
        when(scenarios.version(300L, false)).thenReturn(version);
        when(scenarios.publicMetadata(metadata)).thenReturn(metadata);
        when(dao.finalTasks(900L)).thenReturn(java.util.Set.of());
        when(learning.progress(900L, 300L)).thenReturn(List.of());
        when(dao.completionId(900L)).thenReturn(Optional.of("888"));
        when(dao.required(300L)).thenReturn(1);
        when(dao.finalRequired(900L, 300L)).thenReturn(1);
        when(dao.companyMetadata(300L))
                .thenReturn(
                        new CompanyMetadata(
                                "VietCloud Systems",
                                "/api/v2/public/company-profiles/12/media/logo",
                                "vietcloud-backend-intern"));

        List<Enrollment> list = service.list(7L, 0L, 20, null);
        assertThat(list).hasSize(1);
        Enrollment item = list.get(0);
        assertThat(item.enterpriseName()).isEqualTo("VietCloud Systems");
        assertThat(item.enterpriseLogoUrl())
                .isEqualTo("/api/v2/public/company-profiles/12/media/logo");
        assertThat(item.scenarioSlug()).isEqualTo("vietcloud-backend-intern");
    }

    @Test
    @SuppressWarnings("unchecked")
    void enrollmentDaoListZeroCursorOrdersNewestFirst() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.query(anyString(), any(RowMapper.class), eq(7L), eq(20)))
                .thenReturn(List.of(902L, 901L));

        EnrollmentDao realDao = new EnrollmentDao(jdbc);
        List<Long> ids = realDao.list(7L, 0L, 20, null);
        assertThat(ids).containsExactly(902L, 901L);

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        verify(jdbc).query(sqlCaptor.capture(), any(RowMapper.class), eq(7L), eq(20));
        assertThat(sqlCaptor.getValue())
                .contains(
                        "ORDER BY COALESCE(e.completed_at, e.started_at, e.enrolled_at) DESC, e.id DESC");
    }
}
