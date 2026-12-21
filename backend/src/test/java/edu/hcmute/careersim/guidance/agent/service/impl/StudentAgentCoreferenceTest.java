package edu.hcmute.careersim.guidance.agent.service.impl;

import static org.assertj.core.api.Assertions.assertThat;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.dto.StudentAgentContracts.Run;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class StudentAgentCoreferenceTest {

    @Test
    void extractsBoundedRecentJobsAndCompaniesFromSucceededRuns() {
        var toolSteps =
                CoreValues.tree(
                        List.of(
                                Map.of(
                                        "name",
                                        "simulation.explore",
                                        "evidence",
                                        List.of(
                                                Map.of(
                                                        "referenceId",
                                                        "JE:101",
                                                        "kind",
                                                        "PUBLISHED_JOB_EXPERIENCE",
                                                        "access",
                                                        "PUBLIC",
                                                        "versionId",
                                                        "101",
                                                        "text",
                                                        "...",
                                                        "data",
                                                        Map.of(
                                                                "slug",
                                                                "backend-engineer-intern",
                                                                "title",
                                                                "Backend Engineer Intern",
                                                                "company",
                                                                "JobVibe Demo Company")))),
                                Map.of(
                                        "name",
                                        "jobs.recommend",
                                        "evidence",
                                        List.of(
                                                Map.of(
                                                        "referenceId",
                                                        "JR:feed",
                                                        "kind",
                                                        "JOB_RECOMMENDATIONS",
                                                        "access",
                                                        "OWNER",
                                                        "versionId",
                                                        "CURRENT",
                                                        "text",
                                                        "...",
                                                        "data",
                                                        Map.of(
                                                                "items",
                                                                List.of(
                                                                        Map.of(
                                                                                "slug",
                                                                                "backend-engineer-intern",
                                                                                "title",
                                                                                "Backend Engineer Intern",
                                                                                "company",
                                                                                "JobVibe Demo Company"),
                                                                        Map.of(
                                                                                "slug",
                                                                                "ai-engineer-intern",
                                                                                "title",
                                                                                "AI Engineer Intern",
                                                                                "company",
                                                                                "NovaAI Lab"))))))));

        var olderToolSteps =
                CoreValues.tree(
                        List.of(
                                Map.of(
                                        "name",
                                        "simulation.myEvidence",
                                        "evidence",
                                        List.of(
                                                Map.of(
                                                        "referenceId",
                                                        "AP:recent",
                                                        "kind",
                                                        "OWN_APPLICATION_HISTORY",
                                                        "access",
                                                        "OWNER",
                                                        "versionId",
                                                        "CURRENT",
                                                        "text",
                                                        "...",
                                                        "data",
                                                        Map.of(
                                                                "recent",
                                                                List.of(
                                                                        Map.of(
                                                                                "slug",
                                                                                "qa-intern",
                                                                                "title",
                                                                                "QA Automation Intern",
                                                                                "company",
                                                                                "QualityFirst"))))))));

        var run1 =
                new Run(
                        "exec-1",
                        "sess-1",
                        "CHAT",
                        "SUCCEEDED",
                        null,
                        null,
                        toolSteps,
                        "MODEL_WITH_VALIDATED_EVIDENCE",
                        "cfg-1",
                        "hash",
                        10L,
                        10L,
                        null,
                        "ESTIMATED",
                        100L,
                        false,
                        2L,
                        null,
                        null);
        var run2 =
                new Run(
                        "exec-2",
                        "sess-1",
                        "CHAT",
                        "SUCCEEDED",
                        null,
                        null,
                        olderToolSteps,
                        "MODEL_WITH_VALIDATED_EVIDENCE",
                        "cfg-1",
                        "hash",
                        10L,
                        10L,
                        null,
                        "ESTIMATED",
                        100L,
                        false,
                        1L,
                        null,
                        null);

        Map<String, Object> discussed =
                StudentAgentServiceImpl.extractRecentDiscussedEntities(List.of(run1, run2));

        @SuppressWarnings("unchecked")
        List<Map<String, String>> jobs = (List<Map<String, String>>) discussed.get("recentJobs");
        @SuppressWarnings("unchecked")
        List<String> companies = (List<String>) discussed.get("recentCompanies");

        assertThat(jobs)
                .extracting(m -> m.get("slug"))
                .containsExactly("backend-engineer-intern", "ai-engineer-intern", "qa-intern");
        assertThat(companies).containsExactly("JobVibe Demo Company", "NovaAI Lab", "QualityFirst");
    }

    @Test
    void returnsEmptyMapWhenRunsHaveNoDiscussedJobsOrCompanies() {
        assertThat(StudentAgentServiceImpl.extractRecentDiscussedEntities(List.of())).isEmpty();
    }
}
