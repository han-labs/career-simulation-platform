package edu.hcmute.careersim.guidance.agent.domain;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.guidance.agent.service.AgentModelProvider.Decision;
import edu.hcmute.careersim.guidance.infrastructure.AgentTransportBudget;
import edu.hcmute.careersim.guidance.service.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

/**
 * Per execution ordered failover across configured models (same- or cross-provider). Never invokes
 * or replays a tool.
 */
public final class AgentModelFailover {
    public static final int MAX_ATTEMPTS = 8;
    public static final Duration RATE_LIMIT_COOLDOWN = Duration.ofSeconds(45);
    private static final int MAX_COOLDOWN_ENTRIES = 128;
    private static final ConcurrentHashMap<String, Instant> RATE_LIMIT_COOLDOWNS =
            new ConcurrentHashMap<>();
    private final List<String> models;
    private final Consumer<Map<String, Object>> audit;
    private final LongConsumer sleep;
    private final IntSupplier jitter;
    private final boolean useSharedCooldown;
    private final Clock clock;
    private int index, attempts, repairs;
    private String fallbackReason = "PRIMARY";

    public AgentModelFailover(
            String primary, JsonNode experience, Consumer<Map<String, Object>> audit) {
        this(
                primary,
                experience,
                audit,
                millis -> {
                    try {
                        Thread.sleep(millis);
                    } catch (InterruptedException interrupted) {
                        Thread.currentThread().interrupt();
                        throw failure(SynGuidanceProvider.FailureKind.CONSENT_REVOKED);
                    }
                },
                () -> java.util.concurrent.ThreadLocalRandom.current().nextInt(51),
                true,
                Clock.systemUTC());
    }

    public AgentModelFailover(
            String primary,
            JsonNode experience,
            Consumer<Map<String, Object>> audit,
            LongConsumer sleep,
            IntSupplier jitter) {
        this(primary, experience, audit, sleep, jitter, false, Clock.systemUTC());
    }

    public AgentModelFailover(
            String primary,
            JsonNode experience,
            Consumer<Map<String, Object>> audit,
            LongConsumer sleep,
            IntSupplier jitter,
            boolean useSharedCooldown,
            Clock clock) {
        var chain = new ArrayList<String>();
        chain.add(primary);
        if (experience != null)
            experience.path("fallbackModelKeys").forEach(n -> chain.add(n.asText()));
        models = List.copyOf(chain);
        this.audit = audit;
        this.sleep = sleep;
        this.jitter = jitter;
        this.useSharedCooldown = useSharedCooldown;
        this.clock = clock == null ? Clock.systemUTC() : clock;
        if (useSharedCooldown && models.size() > 1) {
            Instant now = this.clock.instant();
            for (int i = 0; i < models.size(); i++) {
                if (!isCoolingDown(models.get(i), now)) {
                    if (i > 0) {
                        this.index = i;
                        this.fallbackReason =
                                SynGuidanceProvider.FailureKind.PROVIDER_RATE_LIMITED.name();
                    }
                    break;
                }
            }
        }
    }

    public static void clearRateLimitCooldowns() {
        RATE_LIMIT_COOLDOWNS.clear();
    }

    public boolean buffered() {
        return models.size() > 1;
    }

    public Decision call(Function<String, Decision> dispatch) {
        return call(dispatch, () -> true);
    }

    public Decision call(Function<String, Decision> dispatch, BooleanSupplier safeToRetry) {
        int retry = 0;
        String reason = fallbackReason;
        while (attempts < MAX_ATTEMPTS) {
            SynExecutionScope.checkExternal();
            var left = SynExecutionScope.remaining(Duration.ofSeconds(60));
            // Leave time for a compatible fallback; do not stretch a short execution.
            var cap =
                    models.size() == 1
                            ? left
                            : index + 1 < models.size()
                                    ? Duration.ofMillis(
                                            Math.max(1, Math.min(20000, left.toMillis() * 2 / 5)))
                                    : Duration.ofMillis(Math.min(25000, left.toMillis()));
            String key = models.get(index);
            long started = System.nanoTime();
            attempts++;
            try {
                var result =
                        SynExecutionScope.observe(
                                "AGENT_MODEL",
                                () -> AgentTransportBudget.within(cap, () -> dispatch.apply(key)));
                record(key, reason, "SUCCEEDED", started);
                return result;
            } catch (SynGuidanceProvider.ProviderException failure) {
                record(key, failure.kind().name(), "FAILED", started, failure.diagnostics());
                if (useSharedCooldown && isRateLimited(failure)) {
                    recordCooldown(key, clock.instant());
                }
                if (!safeToRetry.getAsBoolean()) throw failure;
                if (failure.kind() == SynGuidanceProvider.FailureKind.MALFORMED_OUTPUT
                        && repairInvalidOutput()) {
                    reason = "STRUCTURED_OUTPUT_INVALID";
                    retry = 0;
                    continue;
                }
                if (!retryable(failure)
                        && failure.kind()
                                != SynGuidanceProvider.FailureKind.PROVIDER_MODEL_UNAVAILABLE)
                    throw failure;
                reason = failure.kind().name();
                if (retryable(failure)
                        && failure.kind()
                                != SynGuidanceProvider.FailureKind.PROVIDER_TRANSPORT_DEADLINE
                        && retry == 0
                        && attempts < MAX_ATTEMPTS
                        && left.toMillis() > 1500) {
                    retry++;
                    pause(200L * (1L << (retry - 1)) + jitter.getAsInt());
                    continue;
                }
                if (index + 1 >= models.size()) throw failure;
                index++;
                retry = 0;
                fallbackReason = reason;
            }
        }
        throw failure(SynGuidanceProvider.FailureKind.ITERATION_LIMIT);
    }

    private void pause(long millis) {
        // Cancellation/consent is checked on both sides of the bounded backoff.
        SynExecutionScope.checkExternal();
        if (SynExecutionScope.remaining(Duration.ofSeconds(60)).toMillis() <= millis + 250)
            throw failure(SynGuidanceProvider.FailureKind.PROVIDER_TRANSPORT_DEADLINE);
        sleep.accept(millis);
        SynExecutionScope.checkExternal();
    }

    public boolean repairInvalidOutput() {
        if (repairs++ > 0 || attempts >= MAX_ATTEMPTS) return false;
        if (index + 1 < models.size()) index++;
        fallbackReason = "STRUCTURED_OUTPUT_INVALID";
        return true;
    }

    private boolean retryable(SynGuidanceProvider.ProviderException failure) {
        Object status = failure.diagnostics().get("providerHttpStatus");
        if (status instanceof Number n)
            return Set.of(408, 429, 500, 502, 503, 504).contains(n.intValue());
        if (failure.kind() == SynGuidanceProvider.FailureKind.PROVIDER_TRANSPORT_DEADLINE)
            return true;
        return failure.kind() == SynGuidanceProvider.FailureKind.PROVIDER_NETWORK_UNAVAILABLE
                && Set.of(
                                "CONNECT_TIMEOUT",
                                "CONNECTION_RESET",
                                "CONNECTION_FAILURE",
                                "TRANSPORT_TIMEOUT",
                                "BODY_TIMEOUT",
                                "TRANSPORT_DEADLINE")
                        .contains(failure.diagnostics().get("networkCategory"));
    }

    private void record(String effective, String reason, String status, long at) {
        record(effective, reason, status, at, Map.of());
    }

    private void record(
            String effective,
            String reason,
            String status,
            long at,
            Map<String, Object> diagnostics) {
        var step =
                new LinkedHashMap<String, Object>(
                        Map.of(
                                "type",
                                "MODEL_ATTEMPT",
                                "requestedModel",
                                models.get(0),
                                "effectiveModel",
                                effective,
                                "attempt",
                                attempts,
                                "fallbackFrom",
                                index == 0 ? "" : models.get(index - 1),
                                "reason",
                                reason,
                                "status",
                                status,
                                "elapsedMs",
                                (System.nanoTime() - at) / 1000000));
        if (diagnostics.get("providerHttpStatus") instanceof Number n
                && n.intValue() >= 100
                && n.intValue() <= 599) {
            step.put("providerHttpStatus", n.intValue());
            step.put("httpStatusClass", (n.intValue() / 100) + "xx");
        }
        audit.accept(step);
    }

    private static boolean isRateLimited(SynGuidanceProvider.ProviderException failure) {
        if (failure.kind() == SynGuidanceProvider.FailureKind.PROVIDER_RATE_LIMITED) {
            return true;
        }
        Object status = failure.diagnostics().get("providerHttpStatus");
        return status instanceof Number n && n.intValue() == 429;
    }

    private static boolean isCoolingDown(String modelKey, Instant now) {
        if (modelKey == null || modelKey.isBlank()) {
            return false;
        }
        Instant until = RATE_LIMIT_COOLDOWNS.get(modelKey);
        if (until == null) {
            return false;
        }
        if (!until.isAfter(now)) {
            RATE_LIMIT_COOLDOWNS.remove(modelKey, until);
            return false;
        }
        return true;
    }

    private static void recordCooldown(String modelKey, Instant now) {
        if (modelKey == null || modelKey.isBlank()) {
            return;
        }
        RATE_LIMIT_COOLDOWNS.entrySet().removeIf(entry -> !entry.getValue().isAfter(now));
        if (RATE_LIMIT_COOLDOWNS.size() >= MAX_COOLDOWN_ENTRIES
                && !RATE_LIMIT_COOLDOWNS.containsKey(modelKey)) {
            RATE_LIMIT_COOLDOWNS.entrySet().stream()
                    .min(Map.Entry.comparingByValue())
                    .map(Map.Entry::getKey)
                    .ifPresent(RATE_LIMIT_COOLDOWNS::remove);
        }
        RATE_LIMIT_COOLDOWNS.put(modelKey, now.plus(RATE_LIMIT_COOLDOWN));
    }

    private static SynGuidanceProvider.ProviderException failure(
            SynGuidanceProvider.FailureKind kind) {
        return new SynGuidanceProvider.ProviderException(kind);
    }
}
