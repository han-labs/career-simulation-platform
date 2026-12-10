package edu.hcmute.careersim.simulation.dto;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.List;

public final class ApplicationTrackingContracts {
    private ApplicationTrackingContracts() {}

    public record Entry(
            String reference,
            String title,
            String company,
            int versionNumber,
            Instant sharedAt,
            boolean sharingActive,
            Instant reviewStartedAt,
            Instant reviewedAt,
            Instant invitedAt,
            String slug,
            String enterpriseId,
            String companyLogoUrl,
            String location,
            String workMode,
            Long salaryMin,
            Long salaryMax,
            String salaryCurrency,
            Boolean salaryNegotiable,
            String experienceMode,
            JsonNode translations,
            boolean companyHasLogo,
            String enrollmentId,
            String hrDecision,
            String hrFeedback,
            int attemptNumber,
            boolean resubmittedAfterReview) {
        public Entry(
                String reference,
                String title,
                String company,
                int versionNumber,
                Instant sharedAt,
                boolean sharingActive,
                Instant reviewStartedAt,
                Instant reviewedAt,
                Instant invitedAt) {
            this(
                    reference,
                    title,
                    company,
                    versionNumber,
                    sharedAt,
                    sharingActive,
                    reviewStartedAt,
                    reviewedAt,
                    invitedAt,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    false,
                    reference,
                    null,
                    null,
                    1,
                    false);
        }

        public Entry(
                String reference,
                String title,
                String company,
                int versionNumber,
                Instant sharedAt,
                boolean sharingActive,
                Instant reviewStartedAt,
                Instant reviewedAt,
                Instant invitedAt,
                String slug,
                String enterpriseId,
                String companyLogoUrl,
                String location,
                String workMode,
                Long salaryMin,
                Long salaryMax,
                String salaryCurrency,
                Boolean salaryNegotiable,
                String experienceMode) {
            this(
                    reference,
                    title,
                    company,
                    versionNumber,
                    sharedAt,
                    sharingActive,
                    reviewStartedAt,
                    reviewedAt,
                    invitedAt,
                    slug,
                    enterpriseId,
                    companyLogoUrl,
                    location,
                    workMode,
                    salaryMin,
                    salaryMax,
                    salaryCurrency,
                    salaryNegotiable,
                    experienceMode,
                    null,
                    false,
                    reference,
                    null,
                    null,
                    1,
                    false);
        }

        public Entry(
                String reference,
                String title,
                String company,
                int versionNumber,
                Instant sharedAt,
                boolean sharingActive,
                Instant reviewStartedAt,
                Instant reviewedAt,
                Instant invitedAt,
                String slug,
                String enterpriseId,
                String companyLogoUrl,
                String location,
                String workMode,
                Long salaryMin,
                Long salaryMax,
                String salaryCurrency,
                Boolean salaryNegotiable,
                String experienceMode,
                JsonNode translations,
                boolean companyHasLogo) {
            this(
                    reference,
                    title,
                    company,
                    versionNumber,
                    sharedAt,
                    sharingActive,
                    reviewStartedAt,
                    reviewedAt,
                    invitedAt,
                    slug,
                    enterpriseId,
                    companyLogoUrl,
                    location,
                    workMode,
                    salaryMin,
                    salaryMax,
                    salaryCurrency,
                    salaryNegotiable,
                    experienceMode,
                    translations,
                    companyHasLogo,
                    reference,
                    null,
                    null,
                    1,
                    false);
        }
    }

    public record Page(List<Entry> items, String nextBefore) {}

    public record Review(Instant reviewStartedAt, Instant reviewedAt) {}

    public record Update(String stage) {}
}
