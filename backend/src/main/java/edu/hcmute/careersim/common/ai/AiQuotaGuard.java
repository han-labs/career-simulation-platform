package edu.hcmute.careersim.common.ai;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Enforces bounded daily external AI call quotas per user and platform-wide to prevent runaway
 * spend and DoS loops. Falls back to in-memory tracking when JdbcTemplate is unavailable in pure
 * unit tests.
 */
@Component
public class AiQuotaGuard {
    private final JdbcTemplate jdbc;
    private final int dailyUserLimit;
    private final int dailyGlobalLimit;
    private final AtomicReference<LocalDate> windowDate =
            new AtomicReference<>(LocalDate.now(ZoneOffset.UTC));
    private final AtomicInteger globalInMemory = new AtomicInteger(0);
    private final ConcurrentHashMap<Long, AtomicInteger> userInMemory = new ConcurrentHashMap<>();

    @Autowired
    public AiQuotaGuard(
            ObjectProvider<JdbcTemplate> jdbcProvider,
            @Value("${app.ai.quota.daily-user-limit:100}") int dailyUserLimit,
            @Value("${app.ai.quota.daily-global-limit:1000}") int dailyGlobalLimit,
            @Value("${app.ai.allow-local-base-url:false}") boolean allowLocalBaseUrl) {
        this(
                jdbcProvider == null ? null : jdbcProvider.getIfAvailable(),
                dailyUserLimit,
                dailyGlobalLimit,
                allowLocalBaseUrl);
    }

    public AiQuotaGuard(int dailyUserLimit, int dailyGlobalLimit) {
        this((JdbcTemplate) null, dailyUserLimit, dailyGlobalLimit, false);
    }

    private AiQuotaGuard(
            JdbcTemplate jdbc,
            int dailyUserLimit,
            int dailyGlobalLimit,
            boolean allowLocalBaseUrl) {
        this.jdbc = jdbc;
        this.dailyUserLimit = Math.max(1, dailyUserLimit);
        this.dailyGlobalLimit = Math.max(1, dailyGlobalLimit);
        AiProviderHttpClient.setAllowLocalBaseUrlDefault(allowLocalBaseUrl);
    }

    public int dailyUserLimit() {
        return dailyUserLimit;
    }

    public int dailyGlobalLimit() {
        return dailyGlobalLimit;
    }

    /**
     * Throws HTTP 429 when daily user or global AI limit has been reached, otherwise reserves 1.
     */
    public void checkQuota(Long userId) {
        if (!tryConsume(userId)) {
            throw new ApiException(
                    ErrorCode.TOO_MANY_REQUESTS,
                    "Daily AI usage quota reached. Deterministic functionality remains available.");
        }
    }

    /**
     * Returns true and consumes 1 quota slot if within limits, or false when quota is exhausted.
     */
    public boolean tryConsume(Long userId) {
        rollDateIfNeeded();
        int globalUsed = Math.max(globalInMemory.get(), queryGlobalDbCount());
        if (globalUsed >= dailyGlobalLimit) {
            return false;
        }
        if (userId != null) {
            int userUsed =
                    Math.max(
                            userInMemory
                                    .computeIfAbsent(userId, ignored -> new AtomicInteger(0))
                                    .get(),
                            queryUserDbCount(userId));
            if (userUsed >= dailyUserLimit) {
                return false;
            }
            userInMemory.get(userId).incrementAndGet();
        }
        globalInMemory.incrementAndGet();
        return true;
    }

    private void rollDateIfNeeded() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate prev = windowDate.get();
        if (!today.equals(prev) && windowDate.compareAndSet(prev, today)) {
            globalInMemory.set(0);
            userInMemory.clear();
        }
    }

    private int queryGlobalDbCount() {
        if (jdbc == null) {
            return 0;
        }
        try {
            Integer regionCalls =
                    jdbc.queryForObject(
                            """
                    SELECT COUNT(*)
                    FROM public.ai_feature_usage_log
                    WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
                      AND provenance <> 'FALLBACK'
                      AND outcome IN ('SUCCEEDED', 'FAILED')
                    """,
                            Integer.class);
            return regionCalls == null ? 0 : regionCalls;
        } catch (Exception ignored) {
            return 0;
        }
    }

    private int queryUserDbCount(long userId) {
        if (jdbc == null) {
            return 0;
        }
        try {
            Integer userCalls =
                    jdbc.queryForObject(
                            """
                    SELECT COUNT(*)
                    FROM public.ai_feature_usage_log
                    WHERE actor_user_id = ?
                      AND created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
                      AND provenance <> 'FALLBACK'
                      AND outcome IN ('SUCCEEDED', 'FAILED')
                    """,
                            Integer.class,
                            userId);
            return userCalls == null ? 0 : userCalls;
        } catch (Exception ignored) {
            return 0;
        }
    }
}
