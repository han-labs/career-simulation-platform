package edu.hcmute.careersim.simulation.dao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import edu.hcmute.careersim.assessment.access.VersionedAssessmentAccess;
import edu.hcmute.careersim.assessment.service.VersionedAssessmentService;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.domain.DomainEvidence;
import edu.hcmute.careersim.guidance.agent.service.StudentEvidenceTools;
import edu.hcmute.careersim.simulation.access.ParticipationEvidenceAccess;
import edu.hcmute.careersim.simulation.access.ScenarioCatalogAccess;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Completion;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Metadata;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.PublicMedia;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.sql.ResultSet;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

class DaoSqlTargetRoleAndCompletionDaoTest {

    @Test
    @SuppressWarnings("unchecked")
    void completionDaoReadOverridesStaleScenarioTitleWithCanonicalTargetRole() throws Exception {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        CompletionDao dao = new CompletionDao(jdbc);

        ResultSet rs = mock(ResultSet.class);
        when(rs.getLong("id")).thenReturn(55L);
        when(rs.getLong("enrollment_id")).thenReturn(99L);
        when(rs.getTimestamp("completed_at"))
                .thenReturn(Timestamp.from(Instant.parse("2026-12-20T10:00:00Z")));
        when(rs.getTimestamp("certificate_issued_at"))
                .thenReturn(Timestamp.from(Instant.parse("2026-12-20T10:00:00Z")));
        when(rs.getString("resume_snippet_text")).thenReturn("Snippet");
        when(rs.getString("snippet_template_version")).thenReturn("completion-v1");
        when(rs.getString("certificate_code")).thenReturn("CERT-55");
        when(rs.getString("certificate_snapshot"))
                .thenReturn("{\"scenarioTitle\":\"Legacy Scenario Title\",\"schemaVersion\":1}");
        when(rs.getString("canonical_title")).thenReturn("Junior Backend Engineer");

        ArgumentCaptor<String> sqlCaptor = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<RowMapper<Completion>> mapperCaptor =
                ArgumentCaptor.forClass(RowMapper.class);
        when(jdbc.query(sqlCaptor.capture(), mapperCaptor.capture(), eq(55L), eq(7L)))
                .thenReturn(List.of());

        try {
            dao.read(7L, 55L);
        } catch (RuntimeException ignored) {
            // Empty list throws NotFoundException after capturing SQL & RowMapper
        }

        assertThat(sqlCaptor.getValue())
                .contains("COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title) AS canonical_title");

        Completion mapped = mapperCaptor.getValue().mapRow(rs, 0);
        assertThat(mapped).isNotNull();
        assertThat(mapped.certificateSnapshot().path("scenarioTitle").asText())
                .isEqualTo("Junior Backend Engineer");

        when(rs.getString("certificate_snapshot"))
                .thenReturn("{\"scenarioTitle\":\"Original Title Only\",\"schemaVersion\":1}");
        when(rs.getString("canonical_title")).thenReturn("");
        Completion blankCanonical = mapperCaptor.getValue().mapRow(rs, 0);
        assertThat(blankCanonical.certificateSnapshot().path("scenarioTitle").asText())
                .isEqualTo("Original Title Only");
    }

    @Test
    void studentEvidenceToolsSimulationExploreUsesCanonicalTargetRoleWithTitleFallback() {
        ScenarioCatalogAccess scenarios = mock(ScenarioCatalogAccess.class);
        StudentEvidenceTools tools =
                new StudentEvidenceTools(
                        mock(VersionedAssessmentAccess.class),
                        mock(VersionedAssessmentService.class),
                        scenarios,
                        mock(ParticipationEvidenceAccess.class),
                        mock(EnrollmentService.class),
                        mock(TaskSubmissionService.class),
                        mock(
                                edu.hcmute.careersim.simulation.service.ApplicationTrackingService
                                        .class));

        Metadata roleMeta =
                new Metadata(
                        "Internal Scenario Lab",
                        "Junior Java Backend",
                        "BACKEND",
                        "Summary",
                        "Intro",
                        "Objectives",
                        "INTERMEDIATE",
                        45,
                        CoreValues.tree(Map.of()),
                        CoreValues.tree(Map.of()));
        Summary summary =
                new Summary(
                        "10",
                        "java-backend-lab",
                        "100",
                        "2",
                        "Acme Tech",
                        "IT",
                        roleMeta,
                        new PublicMedia(null, null, null, null),
                        List.of(),
                        List.of("Java"));
        when(scenarios.find("java-backend-lab")).thenReturn(summary);

        List<DomainEvidence> result =
                tools.preview(
                        "simulation.explore", CoreValues.tree(Map.of("slug", "java-backend-lab")));

        assertThat(result)
                .anySatisfy(
                        d ->
                                assertThat(d.data().path("title").asText())
                                        .isEqualTo("Junior Java Backend"));

        Metadata blankRoleMeta =
                new Metadata(
                        "Fallback Scenario Title",
                        "   ",
                        "BACKEND",
                        "Summary",
                        "Intro",
                        "Objectives",
                        "INTERMEDIATE",
                        45,
                        CoreValues.tree(Map.of()),
                        CoreValues.tree(Map.of()));
        when(scenarios.find("fallback-lab"))
                .thenReturn(
                        new Summary(
                                "11",
                                "fallback-lab",
                                "101",
                                "2",
                                "Acme Tech",
                                "IT",
                                blankRoleMeta,
                                new PublicMedia(null, null, null, null),
                                List.of(),
                                List.of("Java")));

        List<DomainEvidence> fallback =
                tools.preview(
                        "simulation.explore", CoreValues.tree(Map.of("slug", "fallback-lab")));

        assertThat(fallback)
                .anySatisfy(
                        d ->
                                assertThat(d.data().path("title").asText())
                                        .isEqualTo("Fallback Scenario Title"));
    }
}
