package edu.hcmute.careersim.enterprise.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;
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
            String companySize) {}

    public record Published(
            String name,
            String about,
            String industry,
            String location,
            String website,
            boolean logo,
            boolean cover,
            List<Experience> experiences,
            String companySize) {}

    public record Experience(
            String id, String slug, ExperienceMetadata metadata, ExperienceMedia media) {}

    public record ExperienceMetadata(
            String title,
            String careerTrack,
            String difficulty,
            int estimatedMinutes,
            JsonNode translations,
            String targetRole) {}

    public record ExperienceMedia(String cardImageUrl, String companyLogoUrl) {}
}
