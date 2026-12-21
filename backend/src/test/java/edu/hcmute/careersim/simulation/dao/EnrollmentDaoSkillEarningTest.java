package edu.hcmute.careersim.simulation.dao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.simulation.dao.EnrollmentDao.SkillCandidateRow;
import edu.hcmute.careersim.simulation.domain.SubstantiveSubmissionPolicy.DeliverableEvidenceItem;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.RowMapper;

class EnrollmentDaoSkillEarningTest {

    private static SkillCandidateRow row(
            long subId,
            long scenarioId,
            long enrollmentId,
            String skillCode,
            String skillName,
            Instant submittedAt,
            String taskType,
            String instructions,
            boolean researchAllowed,
            String provenanceJson,
            String hrDecision,
            Integer rubricScore,
            int interruptions) {
        return new SkillCandidateRow(
                subId,
                500L + subId,
                300L + subId,
                scenarioId,
                enrollmentId,
                skillCode,
                skillName,
                submittedAt,
                "Design Grounding Pipeline",
                instructions,
                taskType,
                researchAllowed,
                45,
                provenanceJson,
                hrDecision,
                rubricScore,
                interruptions);
    }

    @Test
    void gate1BlocksNonAnswersBlankAndFailedScreeningQuizzesWhileGrantingSubstantiveWork() {
        Instant t1 = Instant.parse("2026-12-20T10:00:00Z");

        var nonAnswerText =
                row(
                        1L,
                        10L,
                        100L,
                        "JAVA",
                        "Java",
                        t1,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var tooShortDots =
                row(2L, 11L, 101L, "SQL", "SQL", t1, "PRACTICAL", null, true, "{}", null, null, 0);
        var failedQuiz =
                row(
                        3L,
                        12L,
                        102L,
                        "RAG",
                        "RAG Pipelines",
                        t1,
                        "SCREENING_QUIZ",
                        """
                        [{"id":"q1","question":"Best retrieval index?","correctOption":"pgvector HNSW"}]
                        """,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var passedQuiz =
                row(
                        4L,
                        13L,
                        103L,
                        "PGVECTOR",
                        "pgvector",
                        t1,
                        "SCREENING_QUIZ",
                        """
                        [{"id":"q1","question":"Best retrieval index?","correctOption":"pgvector HNSW"}]
                        """,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var validText =
                row(
                        5L,
                        14L,
                        104L,
                        "SPRING",
                        "Spring Boot",
                        t1,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var validFile =
                row(
                        6L,
                        15L,
                        105L,
                        "DOCKER",
                        "Docker",
                        t1,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);

        Map<Long, List<DeliverableEvidenceItem>> deliverables =
                Map.of(
                        1L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT", "i dont know", null, null, null)),
                        2L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT", "............", null, null, null)),
                        3L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "JSON", null, null, null, "{\"q1\":\"No index\"}")),
                        4L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "JSON",
                                                null,
                                                null,
                                                null,
                                                "{\"q1\":\"pgvector HNSW\"}")),
                        5L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Implemented idempotent REST API with PostgreSQL.",
                                                null,
                                                null,
                                                null)),
                        6L, List.of(new DeliverableEvidenceItem("FILE", null, null, "991", null)));

        var candidates =
                List.of(nonAnswerText, tooShortDots, failedQuiz, passedQuiz, validText, validFile);

        var earned = EnrollmentDao.filterEligibleParticipation(candidates, deliverables, 20);
        assertThat(earned)
                .extracting(p -> p.skillCode())
                .containsExactly("PGVECTOR", "SPRING", "DOCKER");

        assertThat(
                        EnrollmentDao.filterEligiblePracticedSkillNames(
                                List.of(nonAnswerText, tooShortDots), deliverables))
                .isEmpty();
        assertThat(
                        EnrollmentDao.filterEligiblePracticedSkillNames(
                                List.of(validText, validFile), deliverables))
                .containsExactly("Docker", "Spring Boot");
    }

    @Test
    void gate2BlocksNotSuitableLowRubricScoreAndHighRiskClosedBookEnrollments() {
        Instant t1 = Instant.parse("2026-12-20T11:00:00Z");

        var notSuitable =
                row(
                        10L,
                        20L,
                        200L,
                        "JAVA",
                        "Java",
                        t1,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        "NOT_SUITABLE",
                        70,
                        0);
        var lowRubric =
                row(
                        11L,
                        21L,
                        201L,
                        "SQL",
                        "SQL",
                        t1,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        "PENDING",
                        45,
                        0);
        var closedBookExceeded =
                row(
                        12L,
                        22L,
                        202L,
                        "SEC",
                        "AppSec",
                        t1,
                        "PRACTICAL",
                        null,
                        false,
                        "{\"closedBookPolicy\":{\"maxInterruptions\":2,\"maxAttempts\":1,\"timeLimitMinutes\":45}}",
                        "SHORTLISTED",
                        85,
                        3);
        var closedBookClean =
                row(
                        13L,
                        23L,
                        203L,
                        "API",
                        "REST APIs",
                        t1,
                        "PRACTICAL",
                        null,
                        false,
                        "{\"closedBookPolicy\":{\"maxInterruptions\":2,\"maxAttempts\":1,\"timeLimitMinutes\":45}}",
                        "SHORTLISTED",
                        85,
                        2);

        Map<Long, List<DeliverableEvidenceItem>> deliverables =
                Map.of(
                        10L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Designed Spring Boot API service",
                                                null,
                                                null,
                                                null)),
                        11L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Normalized SQL query tables",
                                                null,
                                                null,
                                                null)),
                        12L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Configured OWASP headers and CSP",
                                                null,
                                                null,
                                                null)),
                        13L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Documented RFC7807 ProblemDetail contract",
                                                null,
                                                null,
                                                null)));

        var candidates = List.of(notSuitable, lowRubric, closedBookExceeded, closedBookClean);
        var earned = EnrollmentDao.filterEligibleParticipation(candidates, deliverables, 20);
        assertThat(earned).extracting(p -> p.skillCode()).containsExactly("API");
        assertThat(
                        EnrollmentDao.filterEligiblePracticedSkillNames(
                                List.of(notSuitable, lowRubric, closedBookExceeded), deliverables))
                .isEmpty();
    }

    @Test
    void gate3DeduplicatesRepeatedOpenBookAttemptsPerScenarioAndSkill() {
        Instant newer = Instant.parse("2026-12-20T12:00:00Z");
        Instant older = Instant.parse("2026-12-19T12:00:00Z");

        var attempt2Java =
                row(
                        20L,
                        30L,
                        302L,
                        "JAVA",
                        "Java",
                        newer,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var attempt1Java =
                row(
                        21L,
                        30L,
                        301L,
                        "JAVA",
                        "Java",
                        older,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var attempt1Sql =
                row(
                        22L,
                        30L,
                        301L,
                        "SQL",
                        "SQL",
                        older,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);
        var distinctScenarioJava =
                row(
                        23L,
                        31L,
                        303L,
                        "JAVA",
                        "Java",
                        older,
                        "PRACTICAL",
                        null,
                        true,
                        "{}",
                        null,
                        null,
                        0);

        Map<Long, List<DeliverableEvidenceItem>> deliverables =
                Map.of(
                        20L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Attempt 2 Java microservice implementation",
                                                null,
                                                null,
                                                null)),
                        21L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Attempt 1 Java microservice implementation",
                                                null,
                                                null,
                                                null)),
                        22L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Indexed PostgreSQL query columns",
                                                null,
                                                null,
                                                null)),
                        23L,
                                List.of(
                                        new DeliverableEvidenceItem(
                                                "TEXT",
                                                "Second scenario backend delivery",
                                                null,
                                                null,
                                                null)));

        var earned =
                EnrollmentDao.filterEligibleParticipation(
                        List.of(attempt2Java, attempt1Java, attempt1Sql, distinctScenarioJava),
                        deliverables,
                        10);

        assertThat(earned)
                .extracting(p -> p.submissionId() + ":" + p.skillCode())
                .containsExactly("20:JAVA", "22:SQL", "23:JAVA");
    }

    @Test
    void upgradeSchemaWithoutEvalOrIntegrityTablesQueriesCleanlyUsingToRegclassGuards() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForObject(
                        eq("SELECT to_regclass(?) IS NOT NULL"), eq(Boolean.class), anyString()))
                .thenReturn(false);
        when(jdbc.query(anyString(), any(RowMapper.class), any(), any())).thenReturn(List.of());
        when(jdbc.query(anyString(), any(RowMapper.class), any())).thenReturn(List.of());

        EnrollmentDao dao = new EnrollmentDao(jdbc);

        assertThat(dao.participation(7L, 20)).isEmpty();
        assertThat(dao.practicedSkills(99L)).isEmpty();

        verify(jdbc, times(2))
                .queryForObject(
                        "SELECT to_regclass(?) IS NOT NULL",
                        Boolean.class,
                        "public.task_learning_policy");
        verify(jdbc, times(2))
                .queryForObject(
                        "SELECT to_regclass(?) IS NOT NULL",
                        Boolean.class,
                        "public.application_ai_evaluation");
        verify(jdbc, times(2))
                .queryForObject(
                        "SELECT to_regclass(?) IS NOT NULL",
                        Boolean.class,
                        "public.simulation_integrity_event");
        verify(jdbc, never()).query(anyString(), any(RowCallbackHandler.class), any());
    }
}
