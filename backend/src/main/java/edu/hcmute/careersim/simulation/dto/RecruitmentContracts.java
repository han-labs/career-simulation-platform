package edu.hcmute.careersim.simulation.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class RecruitmentContracts {
    private RecruitmentContracts() {}

    public record Draft(String title, String body, String nextStep) {}

    public record Reference(String reference, String programTitle, int versionNumber) {}

    public record Preview(UUID previewId, List<Reference> recipients, long skipped) {}

    public record Status(
            String id, String reference, String deliveryStatus, String responseStatus) {}

    public record SendResult(List<Status> invitations, int skipped, boolean deliveryFailed) {}

    public record Received(
            String id,
            String enterprise,
            String programTitle,
            int versionNumber,
            String title,
            String body,
            @JsonInclude(JsonInclude.Include.NON_NULL) String nextStep,
            String responseStatus,
            @JsonInclude(JsonInclude.Include.NON_NULL) Instant sentAt,
            @JsonInclude(JsonInclude.Include.NON_NULL) String source,
            @JsonInclude(JsonInclude.Include.NON_NULL) String scenarioSlug) {
        public Received(
                String id,
                String enterprise,
                String programTitle,
                int versionNumber,
                String title,
                String body,
                String nextStep,
                String responseStatus) {
            this(
                    id,
                    enterprise,
                    programTitle,
                    versionNumber,
                    title,
                    body,
                    nextStep,
                    responseStatus,
                    null,
                    null,
                    null);
        }
    }

    public record Inbox(List<Received> invitations, String nextBefore) {}

    public record ConsentSettings(
            String enterprise,
            boolean completionShare,
            boolean recruitmentContact,
            boolean profileShare,
            boolean submissionShare) {}
}
