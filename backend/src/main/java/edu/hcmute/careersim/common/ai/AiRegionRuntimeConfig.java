package edu.hcmute.careersim.common.ai;

/** Runtime AI configuration snapshot for a single functional AI region. */
public record AiRegionRuntimeConfig(
        String regionKey,
        String provider,
        String modelName,
        String baseUrl,
        String apiKey,
        boolean enabled,
        int timeoutMs) {
    public boolean isExplicitlyDisabled() {
        return !enabled || "DISABLED".equalsIgnoreCase(provider);
    }

    public boolean isSystemDefault() {
        return "SYSTEM_DEFAULT".equalsIgnoreCase(provider);
    }
}
