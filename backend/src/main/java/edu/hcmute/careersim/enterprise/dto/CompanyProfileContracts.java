package edu.hcmute.careersim.enterprise.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public final class CompanyProfileContracts {
    private CompanyProfileContracts() {}

    public record Edit(
            @NotNull @Size(max = 3000) String about,
            @NotNull @Size(max = 120) String industry,
            @NotNull @Size(max = 180) String location,
            @NotNull @Size(max = 500) String website,
            String logoId,
            String coverId,
            @Size(max = 120) String companySize) {
        public Edit(
                String about,
                String industry,
                String location,
                String website,
                String logoId,
                String coverId) {
            this(about, industry, location, website, logoId, coverId, null);
        }
    }

    public record Owner(
            String enterpriseId,
            String name,
            String about,
            String industry,
            String location,
            String website,
            String logoId,
            String coverId,
            boolean published,
            long revision,
            String companySize,
            long followerCount) {
        public Owner(
                String enterpriseId,
                String name,
                String about,
                String industry,
                String location,
                String website,
                String logoId,
                String coverId,
                boolean published,
                long revision,
                String companySize) {
            this(
                    enterpriseId,
                    name,
                    about,
                    industry,
                    location,
                    website,
                    logoId,
                    coverId,
                    published,
                    revision,
                    companySize,
                    0L);
        }
    }

    public record Published(
            String name,
            String about,
            String industry,
            String location,
            String website,
            boolean logo,
            boolean cover,
            List<Experience> experiences,
            String companySize,
            long followerCount,
            String enterpriseId) {
        public Published(
                String name,
                String about,
                String industry,
                String location,
                String website,
                boolean logo,
                boolean cover,
                List<Experience> experiences,
                String companySize) {
            this(
                    name,
                    about,
                    industry,
                    location,
                    website,
                    logo,
                    cover,
                    experiences,
                    companySize,
                    0L,
                    null);
        }
    }

    public record ExperienceTaskOutline(
            String id,
            int position,
            String title,
            String description,
            boolean required,
            String taskType,
            JsonNode translations) {}

    public record Experience(
            String id,
            String slug,
            ExperienceMetadata metadata,
            ExperienceMedia media,
            String enterpriseId,
            String enterpriseName,
            List<ExperienceTaskOutline> taskOutline) {
        public Experience {
            taskOutline = taskOutline == null ? List.of() : List.copyOf(taskOutline);
        }

        public Experience(
                String id, String slug, ExperienceMetadata metadata, ExperienceMedia media) {
            this(id, slug, metadata, media, null, null, List.of());
        }
    }

    public record ExperienceMetadata(
            String title,
            String careerTrack,
            String difficulty,
            int estimatedMinutes,
            JsonNode translations,
            String targetRole,
            String experienceLevel,
            String workMode,
            String location,
            Long salaryMin,
            Long salaryMax,
            String salaryCurrency,
            Boolean salaryNegotiable,
            Instant applicationDeadline,
            String experienceMode,
            List<String> skills) {
        public ExperienceMetadata {
            skills = skills == null ? List.of() : List.copyOf(skills);
        }

        public ExperienceMetadata(
                String title,
                String careerTrack,
                String difficulty,
                int estimatedMinutes,
                JsonNode translations,
                String targetRole) {
            this(
                    title,
                    careerTrack,
                    difficulty,
                    estimatedMinutes,
                    translations,
                    targetRole,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    List.of());
        }
    }

    public record ExperienceMedia(String cardImageUrl, String companyLogoUrl) {}
}
