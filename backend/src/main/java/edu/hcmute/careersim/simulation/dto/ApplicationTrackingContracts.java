package edu.hcmute.careersim.simulation.dto;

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
            String experienceMode) {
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
                    null);
        }
    }

    public record Page(List<Entry> items, String nextBefore) {}

    public record Review(Instant reviewStartedAt, Instant reviewedAt) {}

    public record Update(String stage) {}
}
