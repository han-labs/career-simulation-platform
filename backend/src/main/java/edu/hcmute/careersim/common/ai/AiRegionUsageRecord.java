package edu.hcmute.careersim.common.ai;

/** Non-PII operational telemetry record written to ai_feature_usage_log. */
public record AiRegionUsageRecord(
        String regionKey,
        String provider,
        String modelName,
        String outcome,
        Integer latencyMs,
        Long actorUserId,
        String referenceId,
        String summary) {}
