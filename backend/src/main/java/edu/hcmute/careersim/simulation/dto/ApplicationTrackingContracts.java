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
            Instant invitedAt) {}

    public record Page(List<Entry> items, String nextBefore) {}

    public record Review(Instant reviewStartedAt, Instant reviewedAt) {}

    public record Update(String stage) {}
}
