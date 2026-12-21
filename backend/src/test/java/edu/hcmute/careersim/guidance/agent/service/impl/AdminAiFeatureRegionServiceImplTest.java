package edu.hcmute.careersim.guidance.agent.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.security.SecretCipher;
import edu.hcmute.careersim.guidance.agent.dao.AdminAiFeatureRegionDao;
import edu.hcmute.careersim.guidance.agent.dao.AdminAiFeatureRegionDao.ConfigRow;
import edu.hcmute.careersim.guidance.agent.dao.AdminAiFeatureRegionDao.RegionStats;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.RegionListResponse;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.RegionLogEntry;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.web.client.RestClient;

class AdminAiFeatureRegionServiceImplTest {

    @Test
    void listRegionsComputesTokensCostAndWeightedLatencySummary() {
        AdminAiFeatureRegionDao dao = mock(AdminAiFeatureRegionDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        when(actors.requireId(1L))
                .thenReturn(new Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));

        ConfigRow agentCfg =
                new ConfigRow(
                        AiRegionKey.JOBI_AGENT,
                        "Jobi Agent",
                        "Career advisor",
                        "OPENAI",
                        "gpt-4o-mini",
                        "",
                        null,
                        true,
                        30000,
                        Instant.now());
        ConfigRow voiceCfg =
                new ConfigRow(
                        AiRegionKey.JOBI_VOICE,
                        "Jobi Voice",
                        "STT & TTS",
                        "GROQ",
                        "whisper-large-v3-turbo",
                        "",
                        null,
                        true,
                        15000,
                        Instant.now());
        when(dao.findAllConfigs()).thenReturn(List.of(agentCfg, voiceCfg));
        when(dao.aggregateStats(any()))
                .thenReturn(
                        Map.of(
                                AiRegionKey.JOBI_AGENT,
                                new RegionStats(
                                        3L,
                                        2L,
                                        0L,
                                        1L,
                                        200L,
                                        Instant.now(),
                                        1500L,
                                        new BigDecimal("0.004500")),
                                AiRegionKey.JOBI_VOICE,
                                new RegionStats(
                                        1L, 1L, 0L, 0L, 100L, Instant.now(), 0L, BigDecimal.ZERO)));
        when(dao.aggregateEnterpriseUsage(any())).thenReturn(List.of());

        var service =
                new AdminAiFeatureRegionServiceImpl(
                        dao,
                        actors,
                        new SecretCipher("", "", "test-key-2026", false),
                        RestClient.builder(),
                        "",
                        "",
                        "");

        RegionListResponse response = service.listRegions(1L, "7d");

        assertThat(response.items()).hasSize(2);
        assertThat(response.items().get(0).totalTokens()).isEqualTo(1500L);
        assertThat(response.items().get(0).estimatedCostUsd()).isEqualByComparingTo("0.004500");

        assertThat(response.summary()).isNotNull();
        assertThat(response.summary().totalRequests()).isEqualTo(4L);
        assertThat(response.summary().succeeded()).isEqualTo(3L);
        assertThat(response.summary().failed()).isEqualTo(1L);
        // Weighted average latency: (200 * 3 + 100 * 1) / 4 = 175
        assertThat(response.summary().avgLatencyMs()).isEqualTo(175L);
        assertThat(response.summary().totalTokens()).isEqualTo(1500L);
        assertThat(response.summary().estimatedCostUsd()).isEqualByComparingTo("0.004500");
    }

    @Test
    void regionLogsForwardsOutcomeFilterAndDaoRejectsInvalidOutcome() {
        AdminAiFeatureRegionDao mockDao = mock(AdminAiFeatureRegionDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        when(actors.requireId(1L))
                .thenReturn(new Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));
        when(mockDao.findConfig(AiRegionKey.JOBI_VOICE))
                .thenReturn(
                        java.util.Optional.of(
                                new ConfigRow(
                                        AiRegionKey.JOBI_VOICE,
                                        "Jobi Voice",
                                        "STT & TTS",
                                        "GROQ",
                                        "whisper-large-v3-turbo",
                                        "",
                                        null,
                                        true,
                                        15000,
                                        Instant.now())));
        when(mockDao.logsForRegion(AiRegionKey.JOBI_VOICE, 25, "FAILED"))
                .thenReturn(
                        List.of(
                                new RegionLogEntry(
                                        "1",
                                        AiRegionKey.JOBI_VOICE,
                                        "GROQ",
                                        "whisper-large-v3-turbo",
                                        "FAILED",
                                        95,
                                        "session:123",
                                        "STT failed",
                                        Instant.now())));

        var service =
                new AdminAiFeatureRegionServiceImpl(
                        mockDao,
                        actors,
                        new SecretCipher("", "", "test-key-2026", false),
                        RestClient.builder(),
                        "",
                        "",
                        "");
        var logs = service.regionLogs(1L, AiRegionKey.JOBI_VOICE, 25, "FAILED");
        assertThat(logs.items()).hasSize(1);
        verify(mockDao).logsForRegion(AiRegionKey.JOBI_VOICE, 25, "FAILED");

        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        AdminAiFeatureRegionDao realDao = new AdminAiFeatureRegionDao(jdbc);
        assertThatThrownBy(() -> realDao.logsForRegion(AiRegionKey.JOBI_VOICE, 25, "BOGUS"))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        verifyNoInteractions(jdbc);
    }

    @Test
    void listRegionsSupportsAllOneYearAndCustomFromToWhileRejectingInvalidBounds() {
        AdminAiFeatureRegionDao dao = mock(AdminAiFeatureRegionDao.class);
        ActorAccess actors = mock(ActorAccess.class);
        when(actors.requireId(1L))
                .thenReturn(new Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));
        when(dao.findAllConfigs()).thenReturn(List.of());
        when(dao.aggregateStats(any())).thenReturn(Map.of());
        when(dao.aggregateStats(any(), any())).thenReturn(Map.of());
        when(dao.aggregateEnterpriseUsage(any())).thenReturn(List.of());
        when(dao.aggregateEnterpriseUsage(any(), any())).thenReturn(List.of());

        var service =
                new AdminAiFeatureRegionServiceImpl(
                        dao,
                        actors,
                        new SecretCipher("", "", "test-key-2026", false),
                        RestClient.builder(),
                        "",
                        "",
                        "");

        assertThat(service.listRegions(1L, "1y").range()).isEqualTo("1y");
        assertThat(service.listRegions(1L, "366d").range()).isEqualTo("366d");
        assertThat(service.listRegions(1L, "all").range()).isEqualTo("all");
        verify(dao).aggregateStats(Instant.EPOCH);
        verify(dao).aggregateEnterpriseUsage(Instant.EPOCH);

        Instant from = Instant.parse("2025-01-01T00:00:00Z");
        Instant to = Instant.parse("2026-06-01T00:00:00Z");
        RegionListResponse custom = service.listRegions(1L, "7d", from, to);
        assertThat(custom.range()).isEqualTo("custom");
        verify(dao).aggregateStats(from, to);
        verify(dao).aggregateEnterpriseUsage(from, to);

        for (Runnable invalid :
                List.<Runnable>of(
                        () -> service.listRegions(1L, "99d"),
                        () -> service.listRegions(1L, "7d", from, null),
                        () -> service.listRegions(1L, "7d", null, to),
                        () -> service.listRegions(1L, "7d", from, from),
                        () -> service.listRegions(1L, "7d", to, from),
                        () ->
                                service.listRegions(
                                        1L,
                                        "7d",
                                        from,
                                        from.plus(Duration.ofDays(3660)).plusSeconds(1)))) {
            assertThatThrownBy(invalid::run)
                    .isInstanceOfSatisfying(
                            ApiException.class,
                            ex ->
                                    assertThat(ex.getErrorCode())
                                            .isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        }

        // Verify DAO binds both half-open bounds [from, to) across stats and enterprise queries
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        List<String> capturedSql = new ArrayList<>();
        when(jdbc.query(
                        anyString(),
                        any(org.springframework.jdbc.core.RowMapper.class),
                        any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            capturedSql.add(inv.getArgument(0));
                            return List.of();
                        });
        when(jdbc.queryForObject(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            capturedSql.add(inv.getArgument(0));
                            return RegionStats.empty();
                        });
        AdminAiFeatureRegionDao realDao = new AdminAiFeatureRegionDao(jdbc);
        realDao.aggregateEnterpriseUsage(from, to);
        realDao.aggregateStats(from, to);
        verify(jdbc)
                .query(
                        argThat((String s) -> s.contains("u.created_at >= ? AND u.created_at < ?")),
                        any(RowMapper.class),
                        eq(Timestamp.from(from)),
                        eq(Timestamp.from(to)));
        assertThat(capturedSql)
                .anySatisfy(s -> assertThat(s).contains("started_at >= ? AND started_at < ?"))
                .anySatisfy(s -> assertThat(s).contains("updated_at >= ? AND updated_at < ?"));
    }
}
