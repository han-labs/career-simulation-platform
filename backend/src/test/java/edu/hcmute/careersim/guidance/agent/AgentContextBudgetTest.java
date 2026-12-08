package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.assertThat;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.domain.AgentContextBudget;
import java.util.*;
import org.junit.jupiter.api.Test;

class AgentContextBudgetTest {
    @Test
    void accountsForUtf8AndDropsOldPairsBeforeTheCurrentRequest() {
        var input = new LinkedHashMap<String, Object>();
        input.put("request", "Vị trí đó cần làm gì?");
        input.put("taskType", "CHAT");
        input.put(
                "recentNarrativeNotVerifiedEvidence",
                List.of(
                        Map.of("user", "cũ ".repeat(5400), "assistant", "old"),
                        Map.of("user", "JD gần đây", "assistant", "new")));
        var packed = AgentContextBudget.fit(input);
        var json = CoreValues.json(packed);
        assertThat(AgentContextBudget.bytes(packed)).isLessThan(14_000);
        assertThat(json.path("request").asText()).isEqualTo("Vị trí đó cần làm gì?");
        assertThat(json.path("recentNarrativeNotVerifiedEvidence")).hasSize(1);
        assertThat(packed).contains("JD gần đây").doesNotContain("old");
    }
}
