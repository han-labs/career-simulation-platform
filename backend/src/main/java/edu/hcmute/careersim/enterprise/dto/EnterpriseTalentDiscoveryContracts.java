package edu.hcmute.careersim.enterprise.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

/** Contracts for Opt-In Enterprise Talent Discovery & Invitation APIs (Zero Private PII). */
public final class EnterpriseTalentDiscoveryContracts {
    private EnterpriseTalentDiscoveryContracts() {}

    public record SelectedJob(
            String scenarioId,
            String title,
            String targetRole,
            String careerTrack,
            List<String> requiredSkills) {}

    public record SharedCvRef(String id, String title) {}

    public record MatchSummary(
            int matchPercent,
            String fitTier,
            List<String> matchedSkills,
            List<String> missingSkills,
            List<String> reasons) {}

    public record CandidateCard(
            String publicKey,
            String displayName,
            String headline,
            String schoolName,
            String educationLevel,
            String major,
            Integer graduationYear,
            String location,
            boolean hasAvatar,
            List<String> skills,
            List<String> practicedSkills,
            int completedExperienceCount,
            List<String> completedQuizTypes,
            int projectCount,
            List<SharedCvRef> sharedCvs,
            boolean invitedForSelectedJob,
            MatchSummary match) {}

    public record DiscoveryResponse(
            String mode,
            SelectedJob selectedJob,
            long total,
            int page,
            int size,
            int totalPages,
            List<String> availableSkills,
            List<CandidateCard> items) {}

    public record InviteRequest(
            @NotBlank @Size(max = 40) String scenarioId, @Size(max = 500) String message) {}

    public record InviteResponse(
            boolean invited, String publicKey, String scenarioId, Instant sentAt) {}
}
