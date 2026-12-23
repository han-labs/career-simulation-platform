package edu.hcmute.careersim.profiles;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import edu.hcmute.careersim.assessment.access.VersionedAssessmentAccess;
import edu.hcmute.careersim.assessment.dto.VersionedAssessmentContracts.Result;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.QuizHighlight;
import edu.hcmute.careersim.simulation.access.ParticipationEvidenceAccess;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ProfileActivityProjectionTest {
    @Test
    void derivesConciseLatestQuizHighlightPerTypeWithoutPrivateAnswers() {
        ParticipationEvidenceAccess evidence = mock(ParticipationEvidenceAccess.class);
        VersionedAssessmentAccess assessment = mock(VersionedAssessmentAccess.class);
        Instant newest = Instant.parse("2026-12-23T12:00:00Z");
        Instant older = Instant.parse("2026-12-01T12:00:00Z");

        when(assessment.readOwned(77L))
                .thenReturn(
                        List.of(
                                new Result(
                                        "102",
                                        "RIASEC",
                                        "1",
                                        "riasec-sum",
                                        "1",
                                        CoreValues.tree(
                                                Map.of("topDimensions", List.of("I", "R", "A"))),
                                        newest),
                                new Result(
                                        "100",
                                        "RIASEC",
                                        "1",
                                        "riasec-sum",
                                        "1",
                                        CoreValues.tree(
                                                Map.of("topDimensions", List.of("S", "E", "C"))),
                                        older),
                                new Result(
                                        "101",
                                        "INTERESTS",
                                        "2",
                                        "profile-sum",
                                        "1",
                                        CoreValues.tree(
                                                Map.of(
                                                        "topCategories",
                                                        List.of("ANALYTICAL", "TECHNICAL"))),
                                        newest)));

        ProfileActivityProjection projection = new ProfileActivityProjection(evidence, assessment);
        List<QuizHighlight> highlights = projection.quizHighlights(77L);

        assertThat(highlights).hasSize(2);
        assertThat(highlights.get(0).typeCode()).isEqualTo("RIASEC");
        assertThat(highlights.get(0).headline()).isEqualTo("I · R · A");
        assertThat(highlights.get(0).summary()).contains("Investigative · Realistic · Artistic");
        assertThat(highlights.get(0).calculatedAt()).isEqualTo(newest);

        assertThat(highlights.get(1).typeCode()).isEqualTo("INTERESTS");
        assertThat(highlights.get(1).headline()).isEqualTo("Analytical · Technical");
        assertThat(highlights.get(1).summary()).contains("Analytical · Technical");
    }
}
