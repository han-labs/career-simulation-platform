package edu.hcmute.careersim.guidance.agent.service;

import static edu.hcmute.careersim.guidance.agent.dto.AgentUsageContracts.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.dao.AgentUsageDao;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

class AgentUsageQueryTest {
    private static final Instant FROM = Instant.parse("2025-01-01T00:00:00Z");

    private AgentUsageDao dao;
    private ActorAccess actors;
    private AgentUsageQuery query;

    @BeforeEach
    void setUp() {
        dao = mock(AgentUsageDao.class);
        actors = mock(ActorAccess.class);
        when(actors.requireId(1L))
                .thenReturn(new Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));
        when(dao.summary(any()))
                .thenReturn(
                        new Summary(0L, 0L, 0L, 0L, 0L, 0L, null, 0L, 0L, 0L, 0L, null, 0L, 0L));
        when(dao.trend(any(), anyString())).thenReturn(List.of());
        when(dao.options(any())).thenReturn(new Options(List.of(), List.of(), false));
        when(dao.recent(any(), any())).thenReturn(List.of());
        query = new AgentUsageQuery(dao, actors);
    }

    @Test
    void choosesHourDayMonthBucketsAndAllowsUpTo3660Days() {
        assertThat(
                        query.dashboard(
                                        1L,
                                        new Filter(
                                                FROM,
                                                FROM.plus(Duration.ofHours(48)),
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                20,
                                                null))
                                .bucketUnit())
                .isEqualTo("hour");
        assertThat(
                        query.dashboard(
                                        1L,
                                        new Filter(
                                                FROM,
                                                FROM.plus(Duration.ofDays(180)),
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                20,
                                                null))
                                .bucketUnit())
                .isEqualTo("day");
        assertThat(
                        query.dashboard(
                                        1L,
                                        new Filter(
                                                FROM,
                                                FROM.plus(Duration.ofDays(180)).plusSeconds(1),
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                20,
                                                null))
                                .bucketUnit())
                .isEqualTo("month");
        assertThat(
                        query.dashboard(
                                        1L,
                                        new Filter(
                                                FROM,
                                                FROM.plus(Duration.ofDays(3660)),
                                                null,
                                                null,
                                                null,
                                                null,
                                                null,
                                                20,
                                                null))
                                .bucketUnit())
                .isEqualTo("month");

        verify(dao, times(2)).trend(any(), eq("month"));

        Instant overLimit = FROM.plus(Duration.ofDays(3660)).plusNanos(1);
        assertThatThrownBy(
                        () ->
                                query.dashboard(
                                        1L,
                                        new Filter(
                                                FROM, overLimit, null, null, null, null, null, 20,
                                                null)))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        assertThatThrownBy(() -> query.query(1L, FROM, overLimit, null))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));

        when(dao.aggregate(FROM, FROM.plus(Duration.ofDays(1000)), null)).thenReturn(Map.of());
        query.query(1L, FROM, FROM.plus(Duration.ofDays(1000)), null);
        verify(dao).aggregate(FROM, FROM.plus(Duration.ofDays(1000)), null);
    }

    @Test
    void encodesAndDecodesCursorsAcrossAllSortModesAndRejectsTampering() {
        Instant to = FROM.plus(Duration.ofDays(30));
        UUID id1 = UUID.fromString("11111111-1111-1111-1111-111111111111");
        UUID id2 = UUID.fromString("22222222-2222-2222-2222-222222222222");
        Execution e1 =
                new Execution(
                        id1.toString(),
                        FROM.plusSeconds(100),
                        FROM.plusSeconds(101),
                        "STUDENT_CHAT",
                        null,
                        null,
                        null,
                        null,
                        "h",
                        "gemini",
                        "gemini/gemini-2.5-flash",
                        "SUCCEEDED",
                        null,
                        420L,
                        10L,
                        20L,
                        new BigDecimal("0.02500000"),
                        "ESTIMATED",
                        1L,
                        List.of("profile.me"),
                        0L,
                        1L,
                        null,
                        List.of());
        Execution e2 =
                new Execution(
                        id2.toString(),
                        FROM.plusSeconds(50),
                        FROM.plusSeconds(51),
                        "STUDENT_CHAT",
                        null,
                        null,
                        null,
                        null,
                        "h",
                        "gemini",
                        "gemini/gemini-2.5-flash",
                        "FAILED",
                        "OTHER",
                        null,
                        null,
                        null,
                        null,
                        "UNKNOWN",
                        0L,
                        List.of(),
                        0L,
                        1L,
                        null,
                        List.of());
        when(dao.recent(any(), any())).thenReturn(List.of(e1, e2));

        Dashboard latencyPage =
                query.dashboard(
                        1L,
                        new Filter(
                                FROM, to, null, null, null, null, null, 1, null, "LATENCY_DESC"));
        assertThat(latencyPage.nextCursor()).isNotNull();

        ArgumentCaptor<Position> posCaptor = ArgumentCaptor.forClass(Position.class);
        query.dashboard(
                1L,
                new Filter(
                        FROM,
                        to,
                        null,
                        null,
                        null,
                        null,
                        null,
                        1,
                        latencyPage.nextCursor(),
                        "latency_desc"));
        verify(dao, times(2)).recent(any(), posCaptor.capture());
        assertThat(posCaptor.getValue().sortLatency()).isEqualTo(420L);
        assertThat(posCaptor.getValue().id()).isEqualTo(id1);

        Dashboard costPage =
                query.dashboard(
                        1L,
                        new Filter(FROM, to, null, null, null, null, null, 1, null, "cost_desc"));
        query.dashboard(
                1L,
                new Filter(
                        FROM,
                        to,
                        null,
                        null,
                        null,
                        null,
                        null,
                        1,
                        costPage.nextCursor(),
                        "cost_desc"));
        verify(dao, times(4)).recent(any(), posCaptor.capture());
        assertThat(posCaptor.getValue().sortCost()).isEqualByComparingTo("0.02500000");

        // Cross-sort replay, unknown sort, negative metrics < -1 must fail with DOMAIN_VALIDATION
        String badNegLatencyCursor =
                Base64.getUrlEncoder()
                        .withoutPadding()
                        .encodeToString(
                                ("latency_desc|-2|" + FROM.plusSeconds(10) + "|" + id1)
                                        .getBytes(StandardCharsets.UTF_8));
        for (Filter invalid :
                List.of(
                        new Filter(FROM, to, null, null, null, null, null, 20, null, "cost_asc"),
                        new Filter(
                                FROM,
                                to,
                                null,
                                null,
                                null,
                                null,
                                null,
                                20,
                                latencyPage.nextCursor(),
                                "cost_desc"),
                        new Filter(
                                FROM,
                                to,
                                null,
                                null,
                                null,
                                null,
                                null,
                                20,
                                costPage.nextCursor(),
                                "newest"),
                        new Filter(
                                FROM,
                                to,
                                null,
                                null,
                                null,
                                null,
                                null,
                                20,
                                badNegLatencyCursor,
                                "latency_desc"))) {
            assertThatThrownBy(() -> query.dashboard(1L, invalid))
                    .isInstanceOfSatisfying(
                            ApiException.class,
                            ex ->
                                    assertThat(ex.getErrorCode())
                                            .isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        }
    }

    @Test
    @SuppressWarnings("unchecked")
    void agentUsageDaoSqlIncludesAllSixDomainToolsMonthTruncAndDeterministicSorts() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        List<String> captured = new ArrayList<>();
        when(jdbc.query(anyString(), any(RowMapper.class), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            captured.add(inv.getArgument(0));
                            return List.of();
                        });
        when(jdbc.queryForList(anyString(), any(Object[].class)))
                .thenAnswer(
                        inv -> {
                            captured.add(inv.getArgument(0));
                            return List.of();
                        });

        AgentUsageDao realDao = new AgentUsageDao(jdbc);
        Instant to = FROM.plus(Duration.ofDays(400));
        UUID cursorId = UUID.randomUUID();

        realDao.trend(new Filter(FROM, to, null, null, null, null, null, 20, null), "month");
        realDao.recent(
                new Filter(FROM, to, null, null, null, null, null, 20, null, "oldest"),
                new Position(FROM.plusSeconds(1), cursorId));
        realDao.recent(
                new Filter(FROM, to, null, null, null, null, null, 20, null, "latency_desc"),
                new Position(FROM.plusSeconds(1), cursorId, 120L, null));
        realDao.recent(
                new Filter(FROM, to, null, null, null, null, null, 20, null, "cost_desc"),
                new Position(FROM.plusSeconds(1), cursorId, null, new BigDecimal("0.01")));
        realDao.aggregate(FROM, to, null);

        assertThat(captured)
                .anySatisfy(sql -> assertThat(sql).contains("date_trunc('month',e.started_at"))
                .anySatisfy(
                        sql ->
                                assertThat(sql)
                                        .contains(
                                                "AND (e.started_at,e.id)>(?,?::uuid)",
                                                "ORDER BY e.started_at ASC,e.id ASC"))
                .anySatisfy(
                        sql ->
                                assertThat(sql)
                                        .contains(
                                                "(COALESCE(e.latency_ms,-1),e.started_at,e.id)<(?::bigint,?,?::uuid)",
                                                "ORDER BY COALESCE(e.latency_ms,-1) DESC,e.started_at DESC,e.id DESC"))
                .anySatisfy(
                        sql ->
                                assertThat(sql)
                                        .contains(
                                                "(COALESCE(e.estimated_cost,-1),e.started_at,e.id)<(?::numeric,?,?::uuid)",
                                                "ORDER BY COALESCE(e.estimated_cost,-1) DESC,e.started_at DESC,e.id DESC"))
                .allSatisfy(
                        sql -> {
                            if (sql.contains("ACTUAL_NATIVE_CALL")) {
                                assertThat(sql)
                                        .contains(
                                                "'kb.search','assessment.lookup','simulation.explore','simulation.myEvidence','profile.me','jobs.recommend'");
                            }
                        });
    }
}
