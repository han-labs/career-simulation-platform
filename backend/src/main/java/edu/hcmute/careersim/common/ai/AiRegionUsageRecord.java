package edu.hcmute.careersim.common.ai;

import java.math.BigDecimal;
import java.util.Locale;

/** Non-PII operational telemetry record written to ai_feature_usage_log. */
public record AiRegionUsageRecord(
        String regionKey,
        String provider,
        String modelName,
        String outcome,
        Integer latencyMs,
        Long actorUserId,
        String referenceId,
        String summary,
        Long enterpriseId,
        Integer promptTokens,
        Integer completionTokens,
        BigDecimal estimatedCostUsd,
        String provenance) {
    public AiRegionUsageRecord {
        provenance =
                provenance == null || provenance.isBlank()
                        ? "FALLBACK"
                        : provenance.trim().toUpperCase(Locale.ROOT);
    }

    public AiRegionUsageRecord(
            String regionKey,
            String provider,
            String modelName,
            String outcome,
            Integer latencyMs,
            Long actorUserId,
            String referenceId,
            String summary) {
        this(
                regionKey,
                provider,
                modelName,
                outcome,
                latencyMs,
                actorUserId,
                referenceId,
                summary,
                null,
                null,
                null,
                null,
                "SUCCEEDED".equalsIgnoreCase(outcome)
                                && !("FALLBACK".equalsIgnoreCase(provider)
                                        || "DISABLED".equalsIgnoreCase(provider)
                                        || "STANDARD".equalsIgnoreCase(provider))
                        ? "AI"
                        : "FALLBACK");
    }
}
