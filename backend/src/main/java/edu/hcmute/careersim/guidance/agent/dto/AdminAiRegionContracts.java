package edu.hcmute.careersim.guidance.agent.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Locked Wave 5 API contracts for Admin AI Functional Regions management and telemetry. */
public final class AdminAiRegionContracts {
    private AdminAiRegionContracts() {}

    public record RegionSummary(
            String regionKey,
            String displayName,
            String description,
            String provider,
            String modelName,
            String baseUrl,
            boolean enabled,
            boolean hasApiKey,
            int timeoutMs,
            String managedBy,
            long requests,
            long succeeded,
            long fallback,
            long failed,
            long avgLatencyMs,
            Instant lastUsedAt,
            Instant updatedAt,
            long totalTokens,
            BigDecimal estimatedCostUsd) {
        public RegionSummary(
                String regionKey,
                String displayName,
                String description,
                String provider,
                String modelName,
                String baseUrl,
                boolean enabled,
                boolean hasApiKey,
                int timeoutMs,
                String managedBy,
                long requests,
                long succeeded,
                long fallback,
                long failed,
                long avgLatencyMs,
                Instant lastUsedAt,
                Instant updatedAt) {
            this(
                    regionKey,
                    displayName,
                    description,
                    provider,
                    modelName,
                    baseUrl,
                    enabled,
                    hasApiKey,
                    timeoutMs,
                    managedBy,
                    requests,
                    succeeded,
                    fallback,
                    failed,
                    avgLatencyMs,
                    lastUsedAt,
                    updatedAt,
                    0L,
                    BigDecimal.ZERO);
        }
    }

    public record EnterpriseRegionUsage(
            String enterpriseId,
            String enterpriseName,
            String regionKey,
            long totalRequests,
            long aiRequests,
            long fallbackRequests,
            long totalTokens,
            BigDecimal estimatedCostUsd) {}

    public record GlobalRegionSummary(
            long totalRequests,
            long succeeded,
            long fallback,
            long failed,
            long avgLatencyMs,
            long totalTokens,
            BigDecimal estimatedCostUsd) {
        public static GlobalRegionSummary empty() {
            return new GlobalRegionSummary(0L, 0L, 0L, 0L, 0L, 0L, BigDecimal.ZERO);
        }
    }

    public record RegionListResponse(
            String range,
            List<RegionSummary> items,
            List<EnterpriseRegionUsage> enterpriseUsage,
            GlobalRegionSummary summary) {
        public RegionListResponse(String range, List<RegionSummary> items) {
            this(range, items, List.of(), GlobalRegionSummary.empty());
        }

        public RegionListResponse(
                String range,
                List<RegionSummary> items,
                List<EnterpriseRegionUsage> enterpriseUsage) {
            this(range, items, enterpriseUsage, GlobalRegionSummary.empty());
        }
    }

    public record RegionLogEntry(
            String id,
            String regionKey,
            String provider,
            String modelName,
            String outcome,
            Integer latencyMs,
            String referenceId,
            String summary,
            Instant createdAt) {}

    public record RegionLogsResponse(String regionKey, List<RegionLogEntry> items) {}

    public record RegionConfigUpdateRequest(
            @NotBlank @Pattern(regexp = "SYSTEM_DEFAULT|GEMINI|OPENAI|GROQ|DISABLED")
                    String provider,
            @Size(max = 160) String modelName,
            @Size(max = 500) String baseUrl,
            @Size(max = 500) String apiKey,
            Boolean clearApiKey,
            Boolean enabled,
            @Min(1000) @Max(120000) Integer timeoutMs) {}

    public record RegionTestRequest(@Size(max = 500) String samplePrompt) {}

    public record RegionTestResult(
            boolean ok, String provider, String modelName, int latencyMs, String message) {}
}
