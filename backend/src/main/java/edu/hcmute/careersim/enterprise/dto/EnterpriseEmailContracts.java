package edu.hcmute.careersim.enterprise.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class EnterpriseEmailContracts {
    private EnterpriseEmailContracts() {}

    public record EmailConfigResponse(
            String provider,
            String fromName,
            String fromEmail,
            String replyTo,
            String smtpHost,
            int smtpPort,
            String smtpUsername,
            boolean hasSmtpPassword,
            boolean smtpTls,
            boolean hasResendApiKey,
            boolean configured,
            Instant updatedAt) {}

    public record EmailConfigUpdateRequest(
            @NotBlank String provider,
            @Size(max = 160) String fromName,
            @Size(max = 255) String fromEmail,
            @Size(max = 255) String replyTo,
            @Size(max = 255) String smtpHost,
            Integer smtpPort,
            @Size(max = 255) String smtpUsername,
            @Size(max = 500) String smtpPassword,
            Boolean smtpTls,
            @Size(max = 500) String resendApiKey) {}

    public record EmailTestRequest(@NotBlank @Email @Size(max = 255) String toEmail) {}

    public record EmailTestResult(boolean sent, String provider, String status, String message) {}

    public record EmailTemplateResponse(
            String id,
            String enterpriseId,
            String templateType,
            String name,
            String subjectTemplate,
            String bodyTemplate,
            @JsonProperty("defaultTemplate") boolean defaultTemplate,
            Instant createdAt,
            Instant updatedAt) {}

    public record EmailTemplateUpsertRequest(
            @NotBlank String templateType,
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Size(max = 300) String subjectTemplate,
            @NotBlank @Size(max = 10000) String bodyTemplate,
            @JsonAlias("isDefault") Boolean defaultTemplate) {}
}
