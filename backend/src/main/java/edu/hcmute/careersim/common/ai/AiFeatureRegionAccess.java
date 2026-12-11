package edu.hcmute.careersim.common.ai;

import java.util.Optional;

/**
 * ArchUnit-clean SPI allowing simulation and guidance modules to read AI region config and log
 * usage.
 */
public interface AiFeatureRegionAccess {
    Optional<AiRegionRuntimeConfig> runtimeConfig(String regionKey);

    void recordUsage(AiRegionUsageRecord record);

    default void recordBestEffort(AiRegionUsageRecord record) {
        try {
            recordUsage(record);
        } catch (Exception ignored) {
            // Usage telemetry is best-effort and must never break primary user flows.
        }
    }
}
