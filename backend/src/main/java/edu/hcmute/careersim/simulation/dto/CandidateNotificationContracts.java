package edu.hcmute.careersim.simulation.dto;

import java.time.Instant;
import java.util.List;

public final class CandidateNotificationContracts {
    private CandidateNotificationContracts() {}

    public record NotificationItem(
            String id,
            String kind,
            String title,
            String body,
            String companyName,
            String jobTitle,
            String enrollmentId,
            String enterpriseId,
            String emailDeliveryStatus,
            Instant readAt,
            Instant createdAt) {}

    public record NotificationPage(List<NotificationItem> items, long unreadCount) {}

    public record NotificationReadResult(NotificationItem item, long unreadCount) {}

    public record NotificationReadAllResult(int updatedCount, long unreadCount) {}
}
