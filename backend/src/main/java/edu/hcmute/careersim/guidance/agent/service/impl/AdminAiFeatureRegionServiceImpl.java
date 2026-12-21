package edu.hcmute.careersim.guidance.agent.service.impl;

import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiProviderHttpClient;
import edu.hcmute.careersim.common.ai.AiQuotaGuard;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.security.SecretCipher;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.dao.AdminAiFeatureRegionDao;
import edu.hcmute.careersim.guidance.agent.dao.AdminAiFeatureRegionDao.ConfigRow;
import edu.hcmute.careersim.guidance.agent.dao.AdminAiFeatureRegionDao.RegionStats;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.*;
import edu.hcmute.careersim.guidance.agent.service.AdminAiFeatureRegionService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Service
public class AdminAiFeatureRegionServiceImpl
        implements AdminAiFeatureRegionService, AiFeatureRegionAccess {
    private static final Logger log =
            LoggerFactory.getLogger(AdminAiFeatureRegionServiceImpl.class);
    private static final Duration MAX_CUSTOM_WINDOW = Duration.ofDays(3660);

    private final AdminAiFeatureRegionDao dao;
    private final ActorAccess actors;
    private final SecretCipher cipher;
    private final RestClient.Builder restClientBuilder;
    private final String geminiEnvKey;
    private final String openAiEnvKey;
    private final String groqVoiceEnvKey;
    private AiQuotaGuard quotaGuard;
    private boolean allowLocalBaseUrl;

    @Autowired
    public AdminAiFeatureRegionServiceImpl(
            AdminAiFeatureRegionDao dao,
            ActorAccess actors,
            SecretCipher cipher,
            RestClient.Builder restClientBuilder,
            @Value("${app.ai.gemini.api-key:}") String geminiEnvKey,
            @Value("${app.ai.api-key:}") String openAiEnvKey,
            @Value("${GROQ_STT_API_KEY:}") String groqVoiceEnvKey) {
        this.dao = dao;
        this.actors = actors;
        this.cipher = cipher;
        this.restClientBuilder = restClientBuilder;
        this.geminiEnvKey = geminiEnvKey == null ? "" : geminiEnvKey.strip();
        this.openAiEnvKey = openAiEnvKey == null ? "" : openAiEnvKey.strip();
        this.groqVoiceEnvKey = groqVoiceEnvKey == null ? "" : groqVoiceEnvKey.strip();
    }

    @Autowired(required = false)
    public void setQuotaGuard(AiQuotaGuard quotaGuard) {
        this.quotaGuard = quotaGuard;
    }

    @Autowired(required = false)
    public void setAllowLocalBaseUrl(
            @Value("${app.ai.allow-local-base-url:false}") boolean allowLocalBaseUrl) {
        this.allowLocalBaseUrl = allowLocalBaseUrl;
    }

    @Override
    @Transactional(readOnly = true)
    public RegionListResponse listRegions(long actor, String range) {
        return listRegions(actor, range, null, null);
    }

    @Override
    @Transactional(readOnly = true)
    public RegionListResponse listRegions(long actor, String range, Instant from, Instant to) {
        requireAdmin(actor, false);
        String effectiveRange;
        Map<String, RegionStats> stats;
        List<EnterpriseRegionUsage> enterpriseUsage;
        if (from != null || to != null) {
            if (from == null || to == null) {
                CoreValues.invalid("Both from and to timestamps are required for custom range.");
            }
            if (!to.isAfter(from)) {
                CoreValues.invalid("Custom range end timestamp must be after start timestamp.");
            }
            if (Duration.between(from, to).compareTo(MAX_CUSTOM_WINDOW) > 0) {
                CoreValues.invalid("Custom range span must be at most 3660 days.");
            }
            effectiveRange = "custom";
            stats = dao.aggregateStats(from, to);
            enterpriseUsage = dao.aggregateEnterpriseUsage(from, to);
        } else {
            effectiveRange = normalizeRange(range);
            Instant since = sinceForRange(effectiveRange);
            stats = dao.aggregateStats(since);
            enterpriseUsage = dao.aggregateEnterpriseUsage(since);
        }
        List<ConfigRow> configs = dao.findAllConfigs();
        List<RegionSummary> items =
                configs.stream()
                        .map(
                                row ->
                                        toSummary(
                                                row,
                                                stats.getOrDefault(
                                                        row.regionKey(), RegionStats.empty())))
                        .toList();
        GlobalRegionSummary summary = summarizeGlobal(items);
        return new RegionListResponse(effectiveRange, items, enterpriseUsage, summary);
    }

    @Override
    @Transactional(readOnly = true)
    public RegionLogsResponse regionLogs(long actor, String regionKey, int limit) {
        return regionLogs(actor, regionKey, limit, null);
    }

    @Override
    @Transactional(readOnly = true)
    public RegionLogsResponse regionLogs(long actor, String regionKey, int limit, String outcome) {
        requireAdmin(actor, false);
        ConfigRow row = requireRegion(regionKey);
        int boundedLimit = Math.max(1, Math.min(limit, 100));
        return new RegionLogsResponse(
                row.regionKey(), dao.logsForRegion(row.regionKey(), boundedLimit, outcome));
    }

    @Override
    @Transactional
    public RegionSummary updateConfig(
            long actor, String regionKey, RegionConfigUpdateRequest request) {
        requireAdmin(actor, true);
        ConfigRow existing = requireRegion(regionKey);
        String provider = request.provider().trim().toUpperCase(Locale.ROOT);
        if (!AiRegionKey.VALID_PROVIDERS.contains(provider)) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Unsupported AI provider.");
        }
        String safeBaseUrl =
                AiProviderHttpClient.validateSafeBaseUrl(request.baseUrl(), allowLocalBaseUrl);
        String existingProvider =
                existing.provider() == null
                        ? "SYSTEM_DEFAULT"
                        : existing.provider().trim().toUpperCase(Locale.ROOT);
        String existingBaseUrl = normalizeStoredBase(existing.baseUrl());
        boolean providerChanged = !provider.equals(existingProvider);
        boolean baseUrlChanged = !safeBaseUrl.equals(existingBaseUrl);
        String modelName =
                request.modelName() != null && !request.modelName().isBlank()
                        ? request.modelName().strip()
                        : ("SYSTEM_DEFAULT".equals(provider) && !existing.modelName().isBlank()
                                ? existing.modelName()
                                : AiProviderHttpClient.defaultModel(provider));
        boolean enabled =
                request.enabled() != null ? request.enabled() : !"DISABLED".equals(provider);
        int timeoutMs =
                request.timeoutMs() == null
                        ? existing.timeoutMs()
                        : Math.max(1000, Math.min(request.timeoutMs(), 120000));

        boolean hasNewKey = request.apiKey() != null && !request.apiKey().isBlank();
        String nextCiphertext = existing.apiKeyCiphertext();
        if (Boolean.TRUE.equals(request.clearApiKey())
                || (!hasNewKey && (providerChanged || baseUrlChanged))) {
            nextCiphertext = null;
        } else if (hasNewKey) {
            nextCiphertext =
                    cipher.encrypt(request.apiKey().strip(), "ai-region:" + existing.regionKey());
        }

        dao.updateConfig(
                existing.regionKey(),
                provider,
                modelName,
                safeBaseUrl,
                nextCiphertext,
                enabled,
                timeoutMs,
                actor);

        ConfigRow updated = requireRegion(existing.regionKey());
        RegionStats stats =
                dao.aggregateStats(sinceForRange("7d"))
                        .getOrDefault(existing.regionKey(), RegionStats.empty());
        return toSummary(updated, stats);
    }

    @Override
    public RegionTestResult testRegion(long actor, String regionKey, RegionTestRequest request) {
        requireAdmin(actor, false);
        ConfigRow row = requireRegion(regionKey);
        long startNanos = System.nanoTime();

        if (!row.enabled() || "DISABLED".equalsIgnoreCase(row.provider())) {
            return new RegionTestResult(
                    false,
                    row.provider(),
                    row.modelName(),
                    elapsedMs(startNanos),
                    "Region is disabled (deterministic fallback active).");
        }

        if ("SYSTEM_DEFAULT".equalsIgnoreCase(row.provider())) {
            return new RegionTestResult(
                    true,
                    "SYSTEM_DEFAULT",
                    row.modelName(),
                    elapsedMs(startNanos),
                    "Region is configured in SYSTEM_DEFAULT mode (uses server environment key if set, otherwise deterministic fallback).");
        }

        String provider = row.provider().toUpperCase(Locale.ROOT);
        String modelName =
                row.modelName() == null || row.modelName().isBlank()
                        ? AiProviderHttpClient.defaultModel(provider)
                        : row.modelName();
        String apiKey = resolveApiKeyForTest(row, provider);
        if (apiKey.isBlank()) {
            return new RegionTestResult(
                    false,
                    provider,
                    modelName,
                    elapsedMs(startNanos),
                    "API key is required for custom provider.");
        }
        if (quotaGuard != null) {
            quotaGuard.checkQuota(actor);
        }

        String samplePrompt =
                request != null
                                && request.samplePrompt() != null
                                && !request.samplePrompt().isBlank()
                        ? request.samplePrompt().strip()
                        : "Reply concisely with OK.";
        try {
            if (AiRegionKey.JOBI_VOICE.equals(row.regionKey())
                    && ("OPENAI".equals(provider) || "GROQ".equals(provider))) {
                String baseUrl =
                        row.baseUrl() == null || row.baseUrl().isBlank()
                                ? AiProviderHttpClient.defaultBaseUrl(provider)
                                : row.baseUrl();
                RestClient client =
                        AiProviderHttpClient.buildRestClient(
                                restClientBuilder, baseUrl, row.timeoutMs(), allowLocalBaseUrl);
                client.get()
                        .uri("/models")
                        .header("Authorization", "Bearer " + apiKey)
                        .retrieve()
                        .toBodilessEntity();
            } else {
                AiProviderHttpClient.generateContent(
                        restClientBuilder,
                        provider,
                        row.baseUrl(),
                        apiKey,
                        modelName,
                        samplePrompt,
                        false,
                        0.0,
                        16,
                        row.timeoutMs());
            }
            return new RegionTestResult(
                    true,
                    provider,
                    modelName,
                    elapsedMs(startNanos),
                    "Successfully reached " + provider + " (" + modelName + ").");
        } catch (ResourceAccessException timeout) {
            return new RegionTestResult(
                    false,
                    provider,
                    modelName,
                    elapsedMs(startNanos),
                    "Provider connection timed out or unreachable.");
        } catch (RestClientResponseException httpEx) {
            return new RegionTestResult(
                    false,
                    provider,
                    modelName,
                    elapsedMs(startNanos),
                    "Provider rejected probe with HTTP " + httpEx.getStatusCode().value() + ".");
        } catch (Exception ex) {
            return new RegionTestResult(
                    false,
                    provider,
                    modelName,
                    elapsedMs(startNanos),
                    "Provider probe failed: "
                            + (ex.getMessage() == null ? "unexpected error" : ex.getMessage()));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AiRegionRuntimeConfig> runtimeConfig(String regionKey) {
        try {
            return dao.findConfig(regionKey)
                    .map(
                            row -> {
                                String decrypted = decryptSafely(row);
                                return new AiRegionRuntimeConfig(
                                        row.regionKey(),
                                        row.provider(),
                                        row.modelName(),
                                        row.baseUrl(),
                                        decrypted,
                                        row.enabled(),
                                        row.timeoutMs());
                            });
        } catch (Exception ex) {
            log.debug(
                    "AI region runtime lookup unavailable for {}: {}", regionKey, ex.getMessage());
            return Optional.empty();
        }
    }

    @Override
    @Transactional
    public void recordUsage(AiRegionUsageRecord record) {
        if (record == null || record.regionKey() == null || record.regionKey().isBlank()) {
            return;
        }
        dao.insertUsageLog(record);
    }

    private void requireAdmin(long actor, boolean lock) {
        ActorAccess.requireRole(lock ? actors.lock(actor) : actors.requireId(actor), "ADMIN");
    }

    private ConfigRow requireRegion(String regionKey) {
        return dao.findConfig(regionKey)
                .orElseThrow(() -> new NotFoundException("AI feature region not found."));
    }

    private String resolveApiKeyForTest(ConfigRow row, String provider) {
        String stored = decryptSafely(row);
        if (!stored.isBlank()) {
            return stored;
        }
        return switch (provider) {
            case "GEMINI" -> geminiEnvKey;
            case "OPENAI" -> openAiEnvKey;
            case "GROQ" -> AiRegionKey.JOBI_VOICE.equals(row.regionKey()) ? groqVoiceEnvKey : "";
            default -> "";
        };
    }

    private String decryptSafely(ConfigRow row) {
        if (row.apiKeyCiphertext() == null || row.apiKeyCiphertext().isBlank()) {
            return "";
        }
        try {
            return cipher.decrypt(row.apiKeyCiphertext(), "ai-region:" + row.regionKey());
        } catch (Exception ex) {
            log.warn("Unable to decrypt stored API key for region {}", row.regionKey());
            return "";
        }
    }

    private static GlobalRegionSummary summarizeGlobal(List<RegionSummary> items) {
        long totalRequests = 0L;
        long succeeded = 0L;
        long fallback = 0L;
        long failed = 0L;
        long weightedLatencySum = 0L;
        long totalTokens = 0L;
        BigDecimal estimatedCostUsd = BigDecimal.ZERO;
        for (RegionSummary item : items) {
            totalRequests += item.requests();
            succeeded += item.succeeded();
            fallback += item.fallback();
            failed += item.failed();
            weightedLatencySum += item.avgLatencyMs() * item.requests();
            totalTokens += item.totalTokens();
            if (item.estimatedCostUsd() != null) {
                estimatedCostUsd = estimatedCostUsd.add(item.estimatedCostUsd());
            }
        }
        long avgLatencyMs =
                totalRequests == 0L
                        ? 0L
                        : Math.round((double) weightedLatencySum / (double) totalRequests);
        return new GlobalRegionSummary(
                totalRequests,
                succeeded,
                fallback,
                failed,
                avgLatencyMs,
                totalTokens,
                estimatedCostUsd);
    }

    private static RegionSummary toSummary(ConfigRow row, RegionStats stats) {
        return new RegionSummary(
                row.regionKey(),
                row.displayName(),
                row.description(),
                row.provider(),
                row.modelName(),
                row.baseUrl(),
                row.enabled(),
                row.apiKeyCiphertext() != null && !row.apiKeyCiphertext().isBlank(),
                row.timeoutMs(),
                AiRegionKey.managedBy(row.regionKey()),
                stats.requests(),
                stats.succeeded(),
                stats.fallback(),
                stats.failed(),
                stats.avgLatencyMs(),
                stats.lastUsedAt(),
                row.updatedAt(),
                stats.totalTokens(),
                stats.estimatedCostUsd() == null ? BigDecimal.ZERO : stats.estimatedCostUsd());
    }

    private static String normalizeRange(String raw) {
        String clean = raw == null ? "7d" : raw.trim().toLowerCase(Locale.ROOT);
        return switch (clean) {
            case "24h", "7d", "30d", "1y", "366d", "all" -> clean;
            default -> {
                CoreValues.invalid("Unsupported range; expected 24h, 7d, 30d, 1y, 366d, or all.");
                yield "7d";
            }
        };
    }

    private static Instant sinceForRange(String range) {
        Instant now = Instant.now();
        return switch (range) {
            case "24h" -> now.minus(Duration.ofHours(24));
            case "30d" -> now.minus(Duration.ofDays(30));
            case "1y" -> now.minus(Duration.ofDays(365));
            case "366d" -> now.minus(Duration.ofDays(366));
            case "all" -> Instant.EPOCH;
            default -> now.minus(Duration.ofDays(7));
        };
    }

    private static String normalizeStoredBase(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return "";
        }
        String trimmed = rawUrl.strip();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private static int elapsedMs(long startNanos) {
        return (int) Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
    }
}
