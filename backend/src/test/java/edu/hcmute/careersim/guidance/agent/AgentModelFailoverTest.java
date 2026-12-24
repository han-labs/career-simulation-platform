package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.domain.*;
import edu.hcmute.careersim.guidance.agent.service.AgentModelProvider.*;
import edu.hcmute.careersim.guidance.infrastructure.AgentTransportBudget;
import edu.hcmute.careersim.guidance.service.*;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.*;
import java.util.concurrent.atomic.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class AgentModelFailoverTest {
    final List<Map<String, Object>> audit = new ArrayList<>();
    final List<Long> sleeps = new ArrayList<>();

    @AfterEach
    void clearCooldowns() {
        AgentModelFailover.clearRateLimitCooldowns();
    }

    AgentModelFailover policy() {
        return new AgentModelFailover(
                "gemini/primary",
                CoreValues.tree(Map.of("fallbackModelKeys", List.of("gemini/secondary"))),
                audit::add,
                sleeps::add,
                () -> 25);
    }

    SynGuidanceProvider.ProviderException remote(int status) {
        return new SynGuidanceProvider.ProviderException(
                SynGuidanceProvider.FailureKind.PROVIDER_HTTP_UNAVAILABLE,
                Map.of("providerHttpStatus", status));
    }

    Decision finalDecision() {
        return new Decision(null, List.of(), CoreValues.tree(Map.of("valid", true)));
    }

    @ParameterizedTest
    @ValueSource(ints = {408, 429, 500, 502, 503, 504})
    void retriesOnceThenUsesCompatibleFallbackWithoutToolDispatch(int status) {
        var calls = new ArrayList<String>();
        var p = policy();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            assertThat(
                            p.call(
                                            key -> {
                                                calls.add(key);
                                                if (key.endsWith("primary")) throw remote(status);
                                                return finalDecision();
                                            })
                                    .output()
                                    .path("valid")
                                    .asBoolean())
                    .isTrue();
            assertThat(calls)
                    .containsExactly("gemini/primary", "gemini/primary", "gemini/secondary");
            assertThat(sleeps).containsExactly(225L);
            assertThat(audit.get(2))
                    .containsEntry("effectiveModel", "gemini/secondary")
                    .containsEntry("reason", "PROVIDER_HTTP_UNAVAILABLE");
            assertThat(SynExecutionScope.trace().get("calls")).asList().hasSize(3);
        }
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 401, 402, 403, 409, 501})
    void rejectsNonTransientHttpWithoutRetryOrModelSwitch(int status) {
        var calls = new AtomicInteger();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            assertThatThrownBy(
                            () ->
                                    policy().call(
                                                    key -> {
                                                        calls.incrementAndGet();
                                                        throw remote(status);
                                                    }))
                    .isInstanceOf(SynGuidanceProvider.ProviderException.class);
        }
        assertThat(calls).hasValue(1);
        assertThat(sleeps).isEmpty();
    }

    @Test
    void missingModelSwitchesImmediatelyAndSafetyRefusalDoesNotSwitch() {
        var calls = new ArrayList<String>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            policy().call(
                            key -> {
                                calls.add(key);
                                if (key.endsWith("primary"))
                                    throw new SynGuidanceProvider.ProviderException(
                                            SynGuidanceProvider.FailureKind
                                                    .PROVIDER_MODEL_UNAVAILABLE);
                                return finalDecision();
                            });
            assertThat(calls).containsExactly("gemini/primary", "gemini/secondary");
            assertThat(sleeps).isEmpty();
            calls.clear();
            var refused =
                    policy().call(
                                    key -> {
                                        calls.add(key);
                                        return new Decision(
                                                null,
                                                List.of(),
                                                CoreValues.tree(Map.of("outcome", "REFUSED")));
                                    });
            assertThat(refused.output().path("outcome").asText()).isEqualTo("REFUSED");
            assertThat(calls).hasSize(1);
        }
    }

    @Test
    void capsTheEntireExecutionAndKeepsSelectedFallbackAcrossRounds() {
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            var p = policy();
            for (int i = 0; i < AgentModelFailover.MAX_ATTEMPTS; i++)
                p.call(key -> finalDecision());
            assertThatThrownBy(() -> p.call(key -> finalDecision()))
                    .isInstanceOf(SynGuidanceProvider.ProviderException.class);
            assertThat(audit).hasSize(AgentModelFailover.MAX_ATTEMPTS);
        }
    }

    @Test
    void neverRetriesAfterPublishingPartialText() {
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            assertThatThrownBy(
                            () ->
                                    policy().call(
                                                    key -> {
                                                        throw remote(503);
                                                    },
                                                    () -> false))
                    .isInstanceOf(SynGuidanceProvider.ProviderException.class);
            assertThat(audit).hasSize(1);
            assertThat(sleeps).isEmpty();
        }
    }

    @Test
    void switchesAfterTransportDeadlineWithoutRepeatingTheTimedOutModelButNotDnsTlsOrPermission() {
        for (String category : List.of("DNS", "TLS", "CONNECT")) {
            audit.clear();
            sleeps.clear();
            try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
                assertThatThrownBy(
                                () ->
                                        policy().call(
                                                        key -> {
                                                            throw new SynGuidanceProvider
                                                                    .ProviderException(
                                                                    SynGuidanceProvider.FailureKind
                                                                            .PROVIDER_NETWORK_UNAVAILABLE,
                                                                    Map.of(
                                                                            "networkCategory",
                                                                            category));
                                                        }))
                        .isInstanceOf(SynGuidanceProvider.ProviderException.class);
                assertThat(audit).hasSize(1);
                assertThat(sleeps).isEmpty();
            }
        }
        var count = new AtomicInteger();
        var selected = new ArrayList<String>();
        audit.clear();
        sleeps.clear();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            policy().call(
                            key -> {
                                selected.add(key);
                                if (count.getAndIncrement() == 0)
                                    throw new SynGuidanceProvider.ProviderException(
                                            SynGuidanceProvider.FailureKind
                                                    .PROVIDER_TRANSPORT_DEADLINE);
                                return finalDecision();
                            });
            assertThat(count).hasValue(2);
            assertThat(selected).containsExactly("gemini/primary", "gemini/secondary");
            assertThat(sleeps).isEmpty();
        }
    }

    @Test
    void remainingDeadlineBoundsAttemptAndCancelledBackoffCannotDispatchFallback() {
        var allowed = new AtomicBoolean(true);
        var p =
                new AgentModelFailover(
                        "gemini/primary",
                        CoreValues.tree(Map.of("fallbackModelKeys", List.of("gemini/secondary"))),
                        audit::add,
                        millis -> allowed.set(false),
                        () -> 0);
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(8), allowed::get)) {
            assertThatThrownBy(
                            () ->
                                    p.call(
                                            key -> {
                                                assertThat(
                                                                AgentTransportBudget.bound(
                                                                        Duration.ofSeconds(60)))
                                                        .isLessThan(Duration.ofSeconds(4));
                                                throw remote(503);
                                            }))
                    .isInstanceOfSatisfying(
                            SynGuidanceProvider.ProviderException.class,
                            e ->
                                    assertThat(e.kind())
                                            .isEqualTo(
                                                    SynGuidanceProvider.FailureKind
                                                            .CONSENT_REVOKED));
        }
        assertThat(audit).hasSize(1);
        assertThat(AgentTransportBudget.bound(Duration.ofSeconds(60)))
                .isEqualTo(Duration.ofSeconds(60));
    }

    @Test
    void invalidJsonGetsOnlyOneRegenerationAndNeverSavesInvalidOutput() {
        var seen = new ArrayList<String>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            var p = policy();
            assertThatThrownBy(
                            () ->
                                    p.call(
                                            key -> {
                                                seen.add(key);
                                                throw new SynGuidanceProvider.ProviderException(
                                                        SynGuidanceProvider.FailureKind
                                                                .MALFORMED_OUTPUT);
                                            }))
                    .isInstanceOf(SynGuidanceProvider.ProviderException.class);
        }
        assertThat(seen).containsExactly("gemini/primary", "gemini/secondary");
    }

    @Test
    void generationFallbackPreservesObservationsWithoutExecutingConfirmedWriteTwice() {
        var writes = new AtomicInteger();
        var decisions = new AtomicInteger();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            var p = policy();
            var output =
                    BoundedNativeExecution.execute(
                            3,
                            1,
                            true,
                            new BoundedNativeExecution.Host() {
                                public void checkpoint() {}

                                public Decision decide(boolean tools, List<Exchange> history) {
                                    if (history.isEmpty())
                                        return new Decision(
                                                null,
                                                List.of(
                                                        new Call(
                                                                "confirmed-operation-id",
                                                                "synthetic.confirmed",
                                                                CoreValues.tree(Map.of()))),
                                                null);
                                    assertThat(history).hasSize(1);
                                    assertThat(history.get(0).observations()).hasSize(1);
                                    return p.call(
                                            key -> {
                                                if (decisions.getAndIncrement() < 2)
                                                    throw remote(503);
                                                return finalDecision();
                                            });
                                }

                                public JsonNode output(Decision d) {
                                    return d.output();
                                }

                                public List<JsonNode> tools(Decision d) {
                                    writes.incrementAndGet();
                                    return List.of(
                                            CoreValues.tree(
                                                    Map.of(
                                                            "operationId",
                                                            "confirmed-operation-id",
                                                            "saved",
                                                            true)));
                                }
                            });
            assertThat(output.path("valid").asBoolean()).isTrue();
            assertThat(writes).hasValue(1);
        }
    }

    @Test
    void schemaFailureRepairsInExistingRoundBudgetWithoutReplayingTools() {
        var tools = new AtomicInteger();
        var outputs = new AtomicInteger();
        var p = policy();
        var output =
                BoundedNativeExecution.execute(
                        4,
                        1,
                        true,
                        new BoundedNativeExecution.Host() {
                            public void checkpoint() {}

                            public Decision decide(boolean allowed, List<Exchange> history) {
                                return history.isEmpty()
                                        ? new Decision(
                                                null,
                                                List.of(
                                                        new Call(
                                                                "one",
                                                                "read",
                                                                CoreValues.tree(Map.of()))),
                                                null)
                                        : finalDecision();
                            }

                            public List<JsonNode> tools(Decision d) {
                                tools.incrementAndGet();
                                return List.of(CoreValues.tree(Map.of("data", "authorized")));
                            }

                            public JsonNode output(Decision d) {
                                if (outputs.getAndIncrement() == 0)
                                    throw new SynGuidanceProvider.ProviderException(
                                            SynGuidanceProvider.FailureKind.MALFORMED_OUTPUT);
                                return d.output();
                            }

                            public boolean recoverInvalidOutput() {
                                return p.repairInvalidOutput();
                            }
                        });
        assertThat(output.path("valid").asBoolean()).isTrue();
        assertThat(tools).hasValue(1);
        assertThat(outputs).hasValue(2);
    }

    @Test
    void auditKeepsOnlyNumericHttpCategoryAndNeverCopiesPrivateDiagnostics() {
        var count = new AtomicInteger();
        var model = policy();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(60), () -> true)) {
            model.call(
                    key -> {
                        if (count.incrementAndGet() == 1)
                            throw new SynGuidanceProvider.ProviderException(
                                    SynGuidanceProvider.FailureKind.PROVIDER_HTTP_UNAVAILABLE,
                                    Map.of(
                                            "providerHttpStatus",
                                            503,
                                            "rawBody",
                                            "PRIVATE_DIAGNOSTIC",
                                            "Authorization",
                                            "PRIVATE_DIAGNOSTIC"));
                        return finalDecision();
                    });
        }
        assertThat(audit.get(0))
                .containsEntry("providerHttpStatus", 503)
                .containsEntry("httpStatusClass", "5xx");
        assertThat(CoreValues.write(audit))
                .doesNotContain("PRIVATE_DIAGNOSTIC", "rawBody", "Authorization");
    }

    @Test
    void connectTimeoutRetriesOnceOnPrimaryBeforeSwitchingToSecondary() {
        var calls = new ArrayList<String>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(55), () -> true)) {
            var decision =
                    policy().call(
                                    key -> {
                                        calls.add(key);
                                        if (key.endsWith("primary")) {
                                            throw new SynGuidanceProvider.ProviderException(
                                                    SynGuidanceProvider.FailureKind
                                                            .PROVIDER_NETWORK_UNAVAILABLE,
                                                    Map.of("networkCategory", "CONNECT_TIMEOUT"));
                                        }
                                        return finalDecision();
                                    });
            assertThat(decision.output().path("valid").asBoolean()).isTrue();
            assertThat(calls)
                    .containsExactly("gemini/primary", "gemini/primary", "gemini/secondary");
            assertThat(sleeps).containsExactly(225L);
            assertThat(audit.get(2))
                    .containsEntry("effectiveModel", "gemini/secondary")
                    .containsEntry("reason", "PROVIDER_NETWORK_UNAVAILABLE");
        }
    }

    @Test
    void liveFiftyFiveSecondScopeGrantsTwentySecondPrimaryAndTwentyFiveSecondSecondaryCap() {
        var observedCaps = new LinkedHashMap<String, Duration>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(55), () -> true)) {
            var decision =
                    policy().call(
                                    key -> {
                                        observedCaps.put(
                                                key,
                                                AgentTransportBudget.bound(Duration.ofSeconds(60)));
                                        if (key.endsWith("primary")) {
                                            throw new SynGuidanceProvider.ProviderException(
                                                    SynGuidanceProvider.FailureKind
                                                            .PROVIDER_TRANSPORT_DEADLINE);
                                        }
                                        return finalDecision();
                                    });
            assertThat(decision.output().path("valid").asBoolean()).isTrue();
        }
        assertThat(observedCaps.get("gemini/primary"))
                .isBetween(Duration.ofSeconds(19), Duration.ofSeconds(20));
        assertThat(observedCaps.get("gemini/secondary"))
                .isBetween(Duration.ofSeconds(23), Duration.ofSeconds(25));
    }

    @Test
    void sharedRateLimitCooldownSkipsPrimaryAcrossExecutionsUntilCooldownExpires() {
        Instant t0 = Instant.parse("2026-12-24T12:00:00Z");
        var now = new AtomicReference<>(t0);
        Clock fakeClock =
                new Clock() {
                    @Override
                    public ZoneOffset getZone() {
                        return ZoneOffset.UTC;
                    }

                    @Override
                    public Clock withZone(java.time.ZoneId zone) {
                        return this;
                    }

                    @Override
                    public Instant instant() {
                        return now.get();
                    }
                };
        var exp = CoreValues.tree(Map.of("fallbackModelKeys", List.of("gemini/flash-lite")));

        // Turn 1: primary hits 429 -> retries once -> falls back to secondary & starts 45s cooldown
        var turn1Calls = new ArrayList<String>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(55), () -> true)) {
            var turn1 =
                    new AgentModelFailover(
                            "gemini/hydrogen-cool",
                            exp,
                            audit::add,
                            sleeps::add,
                            () -> 25,
                            true,
                            fakeClock);
            turn1.call(
                    key -> {
                        turn1Calls.add(key);
                        if ("gemini/hydrogen-cool".equals(key)) {
                            throw new SynGuidanceProvider.ProviderException(
                                    SynGuidanceProvider.FailureKind.PROVIDER_RATE_LIMITED,
                                    Map.of("providerHttpStatus", 429));
                        }
                        return finalDecision();
                    });
        }
        assertThat(turn1Calls)
                .containsExactly(
                        "gemini/hydrogen-cool", "gemini/hydrogen-cool", "gemini/flash-lite");

        // Turn 2 (within 45s): skips straight to healthy secondary without burning 429 on primary
        now.set(t0.plusSeconds(20));
        audit.clear();
        var turn2Calls = new ArrayList<String>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(55), () -> true)) {
            var turn2 =
                    new AgentModelFailover(
                            "gemini/hydrogen-cool",
                            exp,
                            audit::add,
                            sleeps::add,
                            () -> 25,
                            true,
                            fakeClock);
            turn2.call(
                    key -> {
                        turn2Calls.add(key);
                        return finalDecision();
                    });
        }
        assertThat(turn2Calls).containsExactly("gemini/flash-lite");
        assertThat(audit.get(0))
                .containsEntry("requestedModel", "gemini/hydrogen-cool")
                .containsEntry("effectiveModel", "gemini/flash-lite")
                .containsEntry("fallbackFrom", "gemini/hydrogen-cool")
                .containsEntry("reason", "PROVIDER_RATE_LIMITED");

        // Turn 3 (after 45s cooldown expires): returns cleanly to primary model
        now.set(t0.plusSeconds(46));
        var turn3Calls = new ArrayList<String>();
        try (var scope = SynExecutionScope.open(Duration.ofSeconds(55), () -> true)) {
            var turn3 =
                    new AgentModelFailover(
                            "gemini/hydrogen-cool",
                            exp,
                            audit::add,
                            sleeps::add,
                            () -> 25,
                            true,
                            fakeClock);
            turn3.call(
                    key -> {
                        turn3Calls.add(key);
                        return finalDecision();
                    });
        }
        assertThat(turn3Calls).containsExactly("gemini/hydrogen-cool");
    }
}
