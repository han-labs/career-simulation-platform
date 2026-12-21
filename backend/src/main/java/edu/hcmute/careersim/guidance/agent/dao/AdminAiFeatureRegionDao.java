package edu.hcmute.careersim.guidance.agent.dao;

import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.EnterpriseRegionUsage;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.RegionLogEntry;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class AdminAiFeatureRegionDao {
    private static final Set<String> ALLOWED_OUTCOMES =
            Set.of("SUCCEEDED", "FALLBACK", "FAILED", "REFUSED");

    private final JdbcTemplate jdbc;

    public record ConfigRow(
            String regionKey,
            String displayName,
            String description,
            String provider,
            String modelName,
            String baseUrl,
            String apiKeyCiphertext,
            boolean enabled,
            int timeoutMs,
            Instant updatedAt) {}

    public record RegionStats(
            long requests,
            long succeeded,
            long fallback,
            long failed,
            long avgLatencyMs,
            Instant lastUsedAt,
            long totalTokens,
            BigDecimal estimatedCostUsd) {
        public RegionStats(
                long requests,
                long succeeded,
                long fallback,
                long failed,
                long avgLatencyMs,
                Instant lastUsedAt) {
            this(
                    requests,
                    succeeded,
                    fallback,
                    failed,
                    avgLatencyMs,
                    lastUsedAt,
                    0L,
                    BigDecimal.ZERO);
        }

        public static RegionStats empty() {
            return new RegionStats(0L, 0L, 0L, 0L, 0L, null, 0L, BigDecimal.ZERO);
        }

        public RegionStats mergeWith(RegionStats other) {
            if (other == null
                    || (other.requests() == 0L
                            && other.totalTokens() == 0L
                            && (other.estimatedCostUsd() == null
                                    || other.estimatedCostUsd().signum() == 0))) {
                return this;
            }
            if (this.requests == 0L
                    && this.totalTokens == 0L
                    && (this.estimatedCostUsd == null || this.estimatedCostUsd.signum() == 0)) {
                return other;
            }
            long totalReqs = this.requests + other.requests();
            long combinedLatency =
                    totalReqs == 0L
                            ? 0L
                            : Math.round(
                                    ((this.avgLatencyMs * (double) this.requests)
                                                    + (other.avgLatencyMs()
                                                            * (double) other.requests()))
                                            / totalReqs);
            Instant latest = this.lastUsedAt;
            if (latest == null
                    || (other.lastUsedAt() != null && other.lastUsedAt().isAfter(latest))) {
                latest = other.lastUsedAt();
            }
            BigDecimal leftCost =
                    this.estimatedCostUsd == null ? BigDecimal.ZERO : this.estimatedCostUsd;
            BigDecimal rightCost =
                    other.estimatedCostUsd() == null ? BigDecimal.ZERO : other.estimatedCostUsd();
            return new RegionStats(
                    totalReqs,
                    this.succeeded + other.succeeded(),
                    this.fallback + other.fallback(),
                    this.failed + other.failed(),
                    combinedLatency,
                    latest,
                    this.totalTokens + other.totalTokens(),
                    leftCost.add(rightCost));
        }
    }

    public List<ConfigRow> findAllConfigs() {
        return jdbc.query(
                """
                SELECT region_key, display_name, description, provider,
                       COALESCE(model_name, '') AS model_name,
                       COALESCE(base_url, '') AS base_url,
                       api_key_ciphertext, enabled, timeout_ms, updated_at
                FROM public.ai_feature_region_config
                ORDER BY CASE region_key
                    WHEN 'JOBI_AGENT' THEN 1
                    WHEN 'ENTERPRISE_JD_GENERATOR' THEN 2
                    WHEN 'HR_FIT_EVALUATION' THEN 3
                    WHEN 'JOBI_VOICE' THEN 4
                    WHEN 'CAREER_GUIDANCE' THEN 5
                    ELSE 99
                END, region_key
                """,
                (rs, n) -> mapConfig(rs));
    }

    public Optional<ConfigRow> findConfig(String regionKey) {
        return jdbc
                .query(
                        """
                        SELECT region_key, display_name, description, provider,
                               COALESCE(model_name, '') AS model_name,
                               COALESCE(base_url, '') AS base_url,
                               api_key_ciphertext, enabled, timeout_ms, updated_at
                        FROM public.ai_feature_region_config
                        WHERE region_key = ?
                        """,
                        (rs, n) -> mapConfig(rs),
                        regionKey)
                .stream()
                .findFirst();
    }

    public int updateConfig(
            String regionKey,
            String provider,
            String modelName,
            String baseUrl,
            String apiKeyCiphertext,
            boolean enabled,
            int timeoutMs,
            long updatedBy) {
        return jdbc.update(
                """
                UPDATE public.ai_feature_region_config
                SET provider = ?,
                    model_name = ?,
                    base_url = ?,
                    api_key_ciphertext = ?,
                    enabled = ?,
                    timeout_ms = ?,
                    updated_by = ?,
                    updated_at = NOW()
                WHERE region_key = ?
                """,
                provider,
                modelName,
                baseUrl,
                apiKeyCiphertext,
                enabled,
                timeoutMs,
                updatedBy,
                regionKey);
    }

    public void insertUsageLog(AiRegionUsageRecord record) {
        String outcome =
                record.outcome() != null && ALLOWED_OUTCOMES.contains(record.outcome())
                        ? record.outcome()
                        : "FALLBACK";
        jdbc.update(
                """
                INSERT INTO public.ai_feature_usage_log (
                    region_key, provider, model_name, outcome, latency_ms,
                    actor_user_id, reference_id, summary,
                    enterprise_id, prompt_tokens, completion_tokens, estimated_cost_usd, provenance
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                truncate(record.regionKey(), 64),
                truncate(record.provider(), 64),
                truncate(record.modelName(), 160),
                outcome,
                record.latencyMs(),
                record.actorUserId(),
                truncate(record.referenceId(), 120),
                truncate(record.summary(), 500),
                record.enterpriseId(),
                record.promptTokens(),
                record.completionTokens(),
                record.estimatedCostUsd(),
                truncate(record.provenance(), 32));
    }

    public List<EnterpriseRegionUsage> aggregateEnterpriseUsage(Instant since) {
        return aggregateEnterpriseUsage(since, null);
    }

    public List<EnterpriseRegionUsage> aggregateEnterpriseUsage(Instant since, Instant until) {
        List<Object> params = new ArrayList<>(2);
        String timeClause = buildTimeClause("u.created_at", since, until, params);
        return jdbc.query(
                """
                SELECT u.enterprise_id::text AS enterprise_id,
                       e.name AS enterprise_name,
                       u.region_key,
                       count(*) AS total_requests,
                       count(*) FILTER (WHERE u.provenance = 'AI') AS ai_requests,
                       count(*) FILTER (WHERE u.provenance <> 'AI') AS fallback_requests,
                       COALESCE(sum(COALESCE(u.prompt_tokens, 0) + COALESCE(u.completion_tokens, 0)), 0) AS total_tokens,
                       COALESCE(sum(COALESCE(u.estimated_cost_usd, 0)), 0)::numeric(12,6) AS estimated_cost_usd
                FROM public.ai_feature_usage_log u
                JOIN public.enterprise e ON e.id = u.enterprise_id
                WHERE u.enterprise_id IS NOT NULL AND %s
                GROUP BY u.enterprise_id, e.name, u.region_key
                ORDER BY total_requests DESC, e.name ASC, u.region_key ASC
                """
                        .formatted(timeClause),
                (rs, n) -> {
                    BigDecimal cost = rs.getBigDecimal("estimated_cost_usd");
                    return new EnterpriseRegionUsage(
                            rs.getString("enterprise_id"),
                            rs.getString("enterprise_name"),
                            rs.getString("region_key"),
                            rs.getLong("total_requests"),
                            rs.getLong("ai_requests"),
                            rs.getLong("fallback_requests"),
                            rs.getLong("total_tokens"),
                            cost == null ? BigDecimal.ZERO : cost);
                },
                params.toArray());
    }

    public Map<String, RegionStats> aggregateStats(Instant since) {
        return aggregateStats(since, null);
    }

    public Map<String, RegionStats> aggregateStats(Instant since, Instant until) {
        Map<String, RegionStats> stats = new HashMap<>();

        List<Object> logParams = new ArrayList<>(2);
        String logRange = buildTimeClause("created_at", since, until, logParams);
        jdbc.query(
                """
                SELECT region_key,
                       count(*) AS requests,
                       count(*) FILTER (WHERE outcome = 'SUCCEEDED') AS succeeded,
                       count(*) FILTER (WHERE outcome = 'FALLBACK') AS fallback,
                       count(*) FILTER (WHERE outcome IN ('FAILED', 'REFUSED')) AS failed,
                       COALESCE(round(avg(latency_ms) FILTER (WHERE latency_ms IS NOT NULL))::bigint, 0) AS avg_latency,
                       max(created_at) AS last_used_at,
                       COALESCE(sum(COALESCE(prompt_tokens, 0) + COALESCE(completion_tokens, 0)), 0)::bigint AS total_tokens,
                       COALESCE(sum(estimated_cost_usd), 0)::numeric(12,6) AS estimated_cost_usd
                FROM public.ai_feature_usage_log
                WHERE %s
                GROUP BY region_key
                """
                        .formatted(logRange),
                rs -> {
                    Timestamp last = rs.getTimestamp("last_used_at");
                    BigDecimal cost = rs.getBigDecimal("estimated_cost_usd");
                    stats.put(
                            rs.getString("region_key"),
                            new RegionStats(
                                    rs.getLong("requests"),
                                    rs.getLong("succeeded"),
                                    rs.getLong("fallback"),
                                    rs.getLong("failed"),
                                    rs.getLong("avg_latency"),
                                    last == null ? null : last.toInstant(),
                                    rs.getLong("total_tokens"),
                                    cost == null ? BigDecimal.ZERO : cost));
                },
                logParams.toArray());

        List<Object> agentParams = new ArrayList<>(2);
        String agentRange = buildTimeClause("started_at", since, until, agentParams);
        RegionStats agentExecStats =
                jdbc.queryForObject(
                        """
                        SELECT count(*) AS requests,
                               count(*) FILTER (WHERE status = 'SUCCEEDED') AS succeeded,
                               count(*) FILTER (WHERE status IN ('FAILED', 'REFUSED')) AS failed,
                               COALESCE(round(avg(latency_ms) FILTER (WHERE latency_ms IS NOT NULL))::bigint, 0) AS avg_latency,
                               max(started_at) AS last_used_at,
                               COALESCE(sum(COALESCE(input_tokens, 0) + COALESCE(output_tokens, 0)), 0)::bigint AS total_tokens,
                               COALESCE(sum(estimated_cost), 0)::numeric(12,6) AS estimated_cost_usd
                        FROM public.agent_execution
                        WHERE %s
                        """
                                .formatted(agentRange),
                        (rs, n) -> {
                            Timestamp last = rs.getTimestamp("last_used_at");
                            BigDecimal cost = rs.getBigDecimal("estimated_cost_usd");
                            return new RegionStats(
                                    rs.getLong("requests"),
                                    rs.getLong("succeeded"),
                                    0L,
                                    rs.getLong("failed"),
                                    rs.getLong("avg_latency"),
                                    last == null ? null : last.toInstant(),
                                    rs.getLong("total_tokens"),
                                    cost == null ? BigDecimal.ZERO : cost);
                        },
                        agentParams.toArray());
        if (agentExecStats != null) {
            stats.put(
                    AiRegionKey.JOBI_AGENT,
                    stats.getOrDefault(AiRegionKey.JOBI_AGENT, RegionStats.empty())
                            .mergeWith(agentExecStats));
        }

        RegionStats hrLogStats =
                stats.getOrDefault(AiRegionKey.HR_FIT_EVALUATION, RegionStats.empty());
        if (hrLogStats.requests() == 0L) {
            List<Object> hrParams = new ArrayList<>(2);
            String hrRange = buildTimeClause("updated_at", since, until, hrParams);
            RegionStats hrHistorical =
                    jdbc.queryForObject(
                            """
                            SELECT count(*) AS requests,
                                   count(*) FILTER (WHERE provenance = 'AI') AS succeeded,
                                   count(*) FILTER (WHERE provenance = 'FALLBACK') AS fallback,
                                   max(updated_at) AS last_used_at
                            FROM public.application_ai_evaluation
                            WHERE %s
                            """
                                    .formatted(hrRange),
                            (rs, n) -> {
                                Timestamp last = rs.getTimestamp("last_used_at");
                                return new RegionStats(
                                        rs.getLong("requests"),
                                        rs.getLong("succeeded"),
                                        rs.getLong("fallback"),
                                        0L,
                                        0L,
                                        last == null ? null : last.toInstant());
                            },
                            hrParams.toArray());
            if (hrHistorical != null && hrHistorical.requests() > 0L) {
                stats.put(AiRegionKey.HR_FIT_EVALUATION, hrHistorical);
            }
        }

        List<Object> guidanceParams = new ArrayList<>(2);
        String guidanceRange = buildTimeClause("created_at", since, until, guidanceParams);
        RegionStats guidanceLegacy =
                jdbc.queryForObject(
                        """
                        SELECT count(*) AS requests,
                               count(*) FILTER (WHERE source = 'AI' AND status = 'READY') AS succeeded,
                               count(*) FILTER (WHERE source = 'FALLBACK' OR status = 'REPLACED_BY_FALLBACK') AS fallback,
                               count(*) FILTER (WHERE source = 'AI' AND status = 'FAILED') AS failed,
                               COALESCE(round(avg(NULLIF(to_jsonb(g)->>'generation_ms', '')::integer))::bigint, 0) AS avg_latency,
                               max(created_at) AS last_used_at
                        FROM public.guidance_reports g
                        WHERE %s
                        """
                                .formatted(guidanceRange),
                        (rs, n) -> {
                            Timestamp last = rs.getTimestamp("last_used_at");
                            return new RegionStats(
                                    rs.getLong("requests"),
                                    rs.getLong("succeeded"),
                                    rs.getLong("fallback"),
                                    rs.getLong("failed"),
                                    rs.getLong("avg_latency"),
                                    last == null ? null : last.toInstant());
                        },
                        guidanceParams.toArray());
        if (guidanceLegacy != null && guidanceLegacy.requests() > 0L) {
            stats.put(
                    AiRegionKey.CAREER_GUIDANCE,
                    stats.getOrDefault(AiRegionKey.CAREER_GUIDANCE, RegionStats.empty())
                            .mergeWith(guidanceLegacy));
        }

        return stats;
    }

    private static String buildTimeClause(
            String column, Instant since, Instant until, List<Object> params) {
        List<String> parts = new ArrayList<>(2);
        if (since != null) {
            parts.add(column + " >= ?");
            params.add(Timestamp.from(since));
        }
        if (until != null) {
            parts.add(column + " < ?");
            params.add(Timestamp.from(until));
        }
        return parts.isEmpty() ? "1=1" : String.join(" AND ", parts);
    }

    public List<RegionLogEntry> logsForRegion(String regionKey, int limit) {
        return logsForRegion(regionKey, limit, null);
    }

    public List<RegionLogEntry> logsForRegion(String regionKey, int limit, String outcome) {
        String outcomeFilter = normalizeOutcomeFilter(outcome);
        if (AiRegionKey.JOBI_AGENT.equals(regionKey)) {
            StringBuilder sql =
                    new StringBuilder(
                            """
                            SELECT id, region_key, provider, model_name, outcome,
                                   latency_ms, reference_id, summary, created_at
                            FROM (
                                SELECT id::text AS id,
                                       'JOBI_AGENT' AS region_key,
                                       CASE
                                           WHEN position('/' IN COALESCE(model_key, '')) > 0
                                           THEN split_part(model_key, '/', 1)
                                           ELSE 'AGENT_BUILDER'
                                       END AS provider,
                                       COALESCE(model_key, 'Agent Builder Managed') AS model_name,
                                       CASE
                                           WHEN status IN ('SUCCEEDED', 'REFUSED', 'FAILED') THEN status
                                           ELSE 'FAILED'
                                       END AS outcome,
                                       latency_ms::integer AS latency_ms,
                                       CASE
                                           WHEN session_id IS NOT NULL THEN 'session:' || session_id::text
                                           ELSE 'exec:' || id::text
                                       END AS reference_id,
                                       execution_mode || ' · ' || task_type ||
                                           COALESCE(' (' || refusal_or_error_code || ')', '') AS summary,
                                       started_at AS created_at
                                FROM public.agent_execution
                            ) agent_logs
                            """);
            List<Object> params = new ArrayList<>();
            if (outcomeFilter != null) {
                sql.append(" WHERE outcome = ? ");
                params.add(outcomeFilter);
            }
            sql.append(" ORDER BY created_at DESC LIMIT ? ");
            params.add(limit);
            return jdbc.query(sql.toString(), (rs, n) -> mapLogEntry(rs), params.toArray());
        }

        if (AiRegionKey.HR_FIT_EVALUATION.equals(regionKey)) {
            StringBuilder sql =
                    new StringBuilder(
                            """
                            SELECT id, region_key, provider, model_name, outcome,
                                   latency_ms, reference_id, summary, created_at
                            FROM (
                                SELECT id::text AS id,
                                       region_key,
                                       COALESCE(provider, '') AS provider,
                                       COALESCE(model_name, '') AS model_name,
                                       outcome,
                                       latency_ms,
                                       reference_id,
                                       COALESCE(summary, '') AS summary,
                                       created_at
                                FROM public.ai_feature_usage_log
                                WHERE region_key = 'HR_FIT_EVALUATION'
                                UNION ALL
                                SELECT 'eval-' || e.id::text AS id,
                                       'HR_FIT_EVALUATION' AS region_key,
                                       CASE WHEN e.provenance = 'AI' THEN 'GEMINI' ELSE 'FALLBACK' END AS provider,
                                       CASE WHEN e.provenance = 'AI' THEN 'gemini-2.5-flash' ELSE 'deterministic-rubric-v2' END AS model_name,
                                       CASE WHEN e.provenance = 'AI' THEN 'SUCCEEDED' ELSE 'FALLBACK' END AS outcome,
                                       NULL::integer AS latency_ms,
                                       'enrollment:' || e.enrollment_id::text AS reference_id,
                                       '3-pillar fit evaluation' ||
                                           CASE WHEN e.cv_match_percent IS NOT NULL
                                                THEN ' (CV match ' || e.cv_match_percent || '%)'
                                                ELSE ''
                                           END AS summary,
                                       e.updated_at AS created_at
                                FROM public.application_ai_evaluation e
                                WHERE NOT EXISTS (
                                    SELECT 1 FROM public.ai_feature_usage_log u
                                    WHERE u.region_key = 'HR_FIT_EVALUATION'
                                      AND u.reference_id = 'enrollment:' || e.enrollment_id::text
                                )
                            ) combined
                            """);
            List<Object> params = new ArrayList<>();
            if (outcomeFilter != null) {
                sql.append(" WHERE outcome = ? ");
                params.add(outcomeFilter);
            }
            sql.append(" ORDER BY created_at DESC LIMIT ? ");
            params.add(limit);
            return jdbc.query(sql.toString(), (rs, n) -> mapLogEntry(rs), params.toArray());
        }

        if (AiRegionKey.CAREER_GUIDANCE.equals(regionKey)) {
            StringBuilder sql =
                    new StringBuilder(
                            """
                            SELECT id, region_key, provider, model_name, outcome,
                                   latency_ms, reference_id, summary, created_at
                            FROM (
                                SELECT id::text AS id,
                                       region_key,
                                       COALESCE(provider, '') AS provider,
                                       COALESCE(model_name, '') AS model_name,
                                       outcome,
                                       latency_ms,
                                       reference_id,
                                       COALESCE(summary, '') AS summary,
                                       created_at
                                FROM public.ai_feature_usage_log
                                WHERE region_key = 'CAREER_GUIDANCE'
                                UNION ALL
                                SELECT 'rep-' || g.id::text AS id,
                                       'CAREER_GUIDANCE' AS region_key,
                                       g.source AS provider,
                                       COALESCE(g.model_name, 'standard-policy') AS model_name,
                                       CASE
                                           WHEN g.source = 'AI' AND g.status = 'READY' THEN 'SUCCEEDED'
                                           WHEN g.status = 'FAILED' THEN 'FAILED'
                                           ELSE 'FALLBACK'
                                       END AS outcome,
                                       NULLIF(to_jsonb(g)->>'generation_ms', '')::integer AS latency_ms,
                                       COALESCE('assess:' || g.assessment_attempt_id::text, 'sim:' || g.simulation_attempt_id::text) AS reference_id,
                                       COALESCE(to_jsonb(g)->>'action_type', 'CAREER_GUIDANCE') AS summary,
                                       g.created_at AS created_at
                                FROM public.guidance_reports g
                            ) combined
                            """);
            List<Object> params = new ArrayList<>();
            if (outcomeFilter != null) {
                sql.append(" WHERE outcome = ? ");
                params.add(outcomeFilter);
            }
            sql.append(" ORDER BY created_at DESC LIMIT ? ");
            params.add(limit);
            return jdbc.query(sql.toString(), (rs, n) -> mapLogEntry(rs), params.toArray());
        }

        StringBuilder sql =
                new StringBuilder(
                        """
                        SELECT id::text AS id,
                               region_key,
                               COALESCE(provider, '') AS provider,
                               COALESCE(model_name, '') AS model_name,
                               outcome,
                               latency_ms,
                               reference_id,
                               COALESCE(summary, '') AS summary,
                               created_at
                        FROM public.ai_feature_usage_log
                        WHERE region_key = ?
                        """);
        List<Object> params = new ArrayList<>();
        params.add(regionKey);
        if (outcomeFilter != null) {
            sql.append(" AND outcome = ? ");
            params.add(outcomeFilter);
        }
        sql.append(" ORDER BY created_at DESC, id DESC LIMIT ? ");
        params.add(limit);
        return jdbc.query(sql.toString(), (rs, n) -> mapLogEntry(rs), params.toArray());
    }

    private static String normalizeOutcomeFilter(String outcome) {
        if (outcome == null || outcome.isBlank()) {
            return null;
        }
        String normalized = outcome.trim().toUpperCase(Locale.ROOT);
        if ("ALL".equals(normalized)) {
            return null;
        }
        if (!ALLOWED_OUTCOMES.contains(normalized)) {
            CoreValues.invalid(
                    "Unsupported outcome filter; expected SUCCEEDED, FALLBACK, FAILED, REFUSED, or ALL.");
        }
        return normalized;
    }

    private static ConfigRow mapConfig(java.sql.ResultSet rs) throws java.sql.SQLException {
        Timestamp updated = rs.getTimestamp("updated_at");
        return new ConfigRow(
                rs.getString("region_key"),
                rs.getString("display_name"),
                rs.getString("description"),
                rs.getString("provider"),
                rs.getString("model_name"),
                rs.getString("base_url"),
                rs.getString("api_key_ciphertext"),
                rs.getBoolean("enabled"),
                rs.getInt("timeout_ms"),
                updated == null ? Instant.now() : updated.toInstant());
    }

    private static RegionLogEntry mapLogEntry(java.sql.ResultSet rs) throws java.sql.SQLException {
        Timestamp created = rs.getTimestamp("created_at");
        return new RegionLogEntry(
                rs.getString("id"),
                rs.getString("region_key"),
                rs.getString("provider"),
                rs.getString("model_name"),
                rs.getString("outcome"),
                rs.getObject("latency_ms", Integer.class),
                rs.getString("reference_id"),
                rs.getString("summary"),
                created == null ? null : created.toInstant());
    }

    private static String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
