package edu.hcmute.careersim.guidance.agent.domain;

import com.fasterxml.jackson.databind.node.ObjectNode;
import edu.hcmute.careersim.common.value.CoreValues;
import java.nio.charset.StandardCharsets;
import java.util.Map;

public final class AgentContextBudget {
    private static final int NARRATIVE_BYTES = 14_000;
    public static final int WIRE_BYTES = 64_000;

    private AgentContextBudget() {}

    public static String fit(Map<String, Object> input) {
        var body = (ObjectNode) CoreValues.tree(input);
        String value = CoreValues.write(body);
        if (bytes(value) <= NARRATIVE_BYTES) return value;

        body.remove("selfDeclaredProfileNotVerifiedEvidence");
        var history = body.withArray("recentNarrativeNotVerifiedEvidence");
        while (!history.isEmpty() && bytes(CoreValues.write(body)) > NARRATIVE_BYTES)
            history.remove(0);
        if (bytes(CoreValues.write(body)) > NARRATIVE_BYTES)
            body.remove("summaryNarrativeNotVerifiedEvidence");
        return CoreValues.write(body);
    }

    public static int bytes(String value) {
        return value.getBytes(StandardCharsets.UTF_8).length;
    }
}
