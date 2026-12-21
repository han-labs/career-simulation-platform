package edu.hcmute.careersim.guidance.agent.service;

import static edu.hcmute.careersim.guidance.agent.dto.AgentUsageContracts.*;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Aggregate projections only. No Student identifiers, prompts, reports, arguments or transcripts.
 */
@Service
@RequiredArgsConstructor
public class AgentUsageQuery implements AgentUsageService {
    private static final Duration MAX_WINDOW = Duration.ofDays(3660);
    private static final Set<String> VALID_SORTS =
            Set.of("newest", "oldest", "latency_desc", "cost_desc");

    private final edu.hcmute.careersim.guidance.agent.dao.AgentUsageDao usage;
    private final ActorAccess actors;

    @org.springframework.transaction.annotation.Transactional(
            readOnly = true,
            isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public Dashboard dashboard(long admin, Filter f) {
        ActorAccess.requireRole(actors.requireId(admin), "ADMIN");
        if (f == null
                || f.from() == null
                || f.to() == null
                || !f.to().isAfter(f.from())
                || Duration.between(f.from(), f.to()).compareTo(MAX_WINDOW) > 0
                || f.limit() < 1
                || f.limit() > 50
                || f.outcome() != null
                        && !Set.of(
                                        "ACCEPTED",
                                        "RUNNING",
                                        "SUCCEEDED",
                                        "FAILED",
                                        "REFUSED",
                                        "CANCELLED")
                                .contains(f.outcome())
                || f.mode() != null
                        && !Set.of("STUDENT_CHAT", "ADMIN_PREVIEW", "KB_TEST").contains(f.mode())
                || f.provider() != null && !f.provider().matches("[A-Za-z0-9][A-Za-z0-9._-]{0,39}")
                || f.model() != null && !f.model().matches("[A-Za-z0-9][A-Za-z0-9._:/-]{0,179}"))
            CoreValues.invalid(
                    "Invalid usage filters; select a positive range of at most 3660 days and limit 1 to 50.");
        String sort = normalizeSort(f.sort());
        Position position =
                f.cursor() == null ? null : parseCursor(f.cursor(), sort, f.from(), f.to());
        Filter effectiveFilter =
                new Filter(
                        f.from(),
                        f.to(),
                        f.agent(),
                        f.provider(),
                        f.model(),
                        f.outcome(),
                        f.mode(),
                        f.limit(),
                        f.cursor(),
                        sort);
        Duration span = Duration.between(f.from(), f.to());
        String unit;
        if (span.compareTo(Duration.ofHours(48)) <= 0) {
            unit = "hour";
        } else if (span.compareTo(Duration.ofDays(180)) <= 0) {
            unit = "day";
        } else {
            unit = "month";
        }
        var summary = usage.summary(effectiveFilter);
        var trend = usage.trend(effectiveFilter, unit);
        var rows = usage.recent(effectiveFilter, position);
        String next = rows.size() > f.limit() ? encodeCursor(rows.get(f.limit() - 1), sort) : null;
        return new Dashboard(
                f.from(),
                f.to(),
                unit,
                summary,
                trend,
                usage.options(effectiveFilter),
                rows.stream().limit(f.limit()).toList(),
                next);
    }

    public Map<String, Object> query(long admin, Instant from, Instant to, String mode) {
        ActorAccess.requireRole(actors.requireId(admin), "ADMIN");
        if (from == null
                || to == null
                || !to.isAfter(from)
                || Duration.between(from, to).compareTo(MAX_WINDOW) > 0
                || mode != null
                        && !Set.of("STUDENT_CHAT", "ADMIN_PREVIEW", "KB_TEST").contains(mode))
            CoreValues.invalid("Invalid usage range or mode.");
        return usage.aggregate(from, to, mode);
    }

    private static String normalizeSort(String rawSort) {
        if (rawSort == null || rawSort.isBlank()) {
            return "newest";
        }
        String normalized = rawSort.trim().toLowerCase(Locale.ROOT);
        if (!VALID_SORTS.contains(normalized)) {
            CoreValues.invalid("Invalid usage sort option.");
        }
        return normalized;
    }

    private static Position parseCursor(String rawCursor, String sort, Instant from, Instant to) {
        try {
            if (rawCursor.length() > 256 || !rawCursor.matches("[A-Za-z0-9_-]+")) {
                throw new IllegalArgumentException();
            }
            var parts =
                    new String(Base64.getUrlDecoder().decode(rawCursor), StandardCharsets.UTF_8)
                            .split("\\|", -1);
            Position parsed =
                    switch (sort) {
                        case "latency_desc" -> {
                            if (parts.length != 4 || !"latency_desc".equals(parts[0])) {
                                throw new IllegalArgumentException();
                            }
                            long latency = Long.parseLong(parts[1]);
                            if (latency < -1L) {
                                throw new IllegalArgumentException();
                            }
                            yield new Position(
                                    Instant.parse(parts[2]),
                                    UUID.fromString(parts[3]),
                                    latency,
                                    null);
                        }
                        case "cost_desc" -> {
                            if (parts.length != 4 || !"cost_desc".equals(parts[0])) {
                                throw new IllegalArgumentException();
                            }
                            BigDecimal cost = new BigDecimal(parts[1]);
                            if (cost.compareTo(BigDecimal.valueOf(-1)) != 0
                                    && cost.compareTo(BigDecimal.ZERO) < 0) {
                                throw new IllegalArgumentException();
                            }
                            yield new Position(
                                    Instant.parse(parts[2]), UUID.fromString(parts[3]), null, cost);
                        }
                        default -> {
                            if (parts.length != 2) {
                                throw new IllegalArgumentException();
                            }
                            yield new Position(Instant.parse(parts[0]), UUID.fromString(parts[1]));
                        }
                    };
            if (parsed.startedAt().isBefore(from) || !parsed.startedAt().isBefore(to)) {
                throw new IllegalArgumentException();
            }
            return parsed;
        } catch (RuntimeException invalid) {
            CoreValues.invalid("Invalid usage cursor.");
            return null;
        }
    }

    private static String encodeCursor(Execution last, String sort) {
        String raw =
                switch (sort) {
                    case "latency_desc" ->
                            "latency_desc|"
                                    + (last.latencyMs() == null ? -1L : last.latencyMs())
                                    + "|"
                                    + last.startedAt()
                                    + "|"
                                    + last.id();
                    case "cost_desc" ->
                            "cost_desc|"
                                    + (last.estimatedCostUsd() == null
                                            ? "-1"
                                            : last.estimatedCostUsd().toPlainString())
                                    + "|"
                                    + last.startedAt()
                                    + "|"
                                    + last.id();
                    default -> last.startedAt() + "|" + last.id();
                };
        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }
}
