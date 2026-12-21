package edu.hcmute.careersim.assessment.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.assessment.dao.VersionedAssessmentDao;
import edu.hcmute.careersim.assessment.domain.AssessmentEvaluatorRegistry;
import edu.hcmute.careersim.assessment.dto.VersionedAssessmentContracts.AttemptSummary;
import edu.hcmute.careersim.assessment.dto.VersionedAssessmentContracts.Result;
import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

class VersionedAssessmentServiceHistoryTest {

    @Test
    @SuppressWarnings("unchecked")
    void historySqlQueriesNewestFirstAndPopulatesTitleVersionAndResultSummary() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        VersionedAssessmentDao dao = new VersionedAssessmentDao(jdbc);

        Instant submittedAt = Instant.parse("2026-12-12T10:00:00Z");
        when(jdbc.query(anyString(), any(RowMapper.class), eq(7L)))
                .thenAnswer(
                        inv -> {
                            RowMapper<AttemptSummary> mapper = inv.getArgument(1);
                            var rs = mock(java.sql.ResultSet.class);
                            when(rs.getLong(1)).thenReturn(42L);
                            when(rs.getString(2)).thenReturn("RIASEC");
                            when(rs.getLong(3)).thenReturn(1L);
                            when(rs.getString(4)).thenReturn("SUBMITTED");
                            when(rs.getTimestamp(5))
                                    .thenReturn(
                                            Timestamp.from(Instant.parse("2026-12-12T09:50:00Z")));
                            when(rs.getTimestamp(6)).thenReturn(Timestamp.from(submittedAt));
                            when(rs.getString("assessment_title")).thenReturn("Holland RIASEC");
                            when(rs.getObject("version_number", Integer.class)).thenReturn(2);
                            when(rs.getString("result_summary"))
                                    .thenReturn("{\"topDimensions\":[\"I\",\"R\",\"C\"]}");
                            return List.of(mapper.mapRow(rs, 0));
                        });

        List<AttemptSummary> items = dao.history(7L);

        assertThat(items).hasSize(1);
        assertThat(items.get(0).id()).isEqualTo("42");
        assertThat(items.get(0).attemptId()).isEqualTo("42");
        assertThat(items.get(0).assessmentTitle()).isEqualTo("Holland RIASEC");
        assertThat(items.get(0).versionNumber()).isEqualTo(2);
        assertThat(items.get(0).resultSummary()).isEqualTo("Holland: I · R · C");

        assertThat(
                        edu.hcmute.careersim.assessment.domain.AssessmentEvaluatorRegistry
                                .summarizeResult(
                                        "ABILITIES",
                                        CoreValues.tree(
                                                Map.of(
                                                        "topCategories",
                                                        List.of("PROBLEM_SOLVING")))))
                .isEqualTo("Top: Problem Solving");
    }

    @Test
    void resultEndpointReadsAnyOlderOwnedSubmittedAttemptRegardlessOfNewerAttempts() {
        VersionedAssessmentDao dao = mock(VersionedAssessmentDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        when(actors.requireId(7L))
                .thenReturn(new Actor(7L, "student@jobvibe.test", "Student", "STUDENT", 0, 0));

        var olderResult =
                new Result(
                        "12",
                        "INTERESTS",
                        "3",
                        "interests-v1",
                        "1",
                        CoreValues.tree(Map.of("topCategories", List.of("ANALYTICAL"))),
                        Instant.parse("2026-11-01T10:00:00Z"));
        when(dao.result(7L, 12L)).thenReturn(olderResult);
        when(dao.result(8L, 12L)).thenThrow(new NotFoundException("Assessment attempt not found."));
        when(actors.requireId(8L))
                .thenReturn(new Actor(8L, "other@jobvibe.test", "Other", "STUDENT", 0, 0));

        var service =
                new VersionedAssessmentServiceImpl(
                        dao,
                        mock(AssessmentEvaluatorRegistry.class),
                        actors,
                        mock(AuditWriter.class));

        assertThat(service.result(7L, 12L)).isEqualTo(olderResult);
        assertThatThrownBy(() -> service.result(8L, 12L)).isInstanceOf(NotFoundException.class);
    }
}
