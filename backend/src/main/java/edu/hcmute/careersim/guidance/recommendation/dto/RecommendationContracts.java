package edu.hcmute.careersim.guidance.recommendation.dto;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;

/** Shared Wave 7 recommendation & fit-preview contracts consumed by frontend and Jobi tools. */
public final class RecommendationContracts {
    private RecommendationContracts() {}

    public record SignalSummary(
            int profileSkillsCount,
            boolean hasCv,
            boolean hasQuiz,
            boolean hasMemory,
            List<String> topRiasec) {}

    public record ScoreBreakdown(
            int skill, int roleLevel, int location, int affinity, int freshness) {}

    public record RecommendedJob(
            String scenarioId,
            String scenarioVersionId,
            String slug,
            String title,
            String company,
            String companyId,
            String location,
            String workMode,
            String experienceLevel,
            String experienceMode,
            Long salaryMin,
            Long salaryMax,
            String salaryCurrency,
            boolean salaryNegotiable,
            int estimatedMinutes,
            Instant applicationDeadline,
            int matchScore,
            String fitTier,
            List<String> matchedSkills,
            List<String> missingSkills,
            List<String> reasons,
            String aiReason,
            String exploreTip,
            boolean alreadyApplied,
            ScoreBreakdown breakdown,
            JsonNode translations) {}

    public record RecommendationFeed(
            boolean coldStart,
            String provenance,
            SignalSummary signalSummary,
            List<RecommendedJob> items) {}

    public record JobFitPreview(
            String slug,
            int matchScore,
            String fitTier,
            List<String> matchedSkills,
            List<String> missingSkills,
            List<String> reasons,
            ScoreBreakdown breakdown,
            boolean coldStart,
            boolean alreadyApplied) {}
}
