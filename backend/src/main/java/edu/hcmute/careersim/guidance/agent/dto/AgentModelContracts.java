package edu.hcmute.careersim.guidance.agent.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public final class AgentModelContracts {
    private AgentModelContracts() {}

    public record ModelInput(
            String modelKey,
            String provider,
            String model,
            @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String apiKey,
            String reuseKeyFromModelKey) {
        public ModelInput(String modelKey, String provider, String model, String apiKey) {
            this(modelKey, provider, model, apiKey, null);
        }

        @Override
        public String toString() {
            return "ModelInput[redacted]";
        }
    }

    public record ModelTest(boolean connected, String status, long elapsedMs) {}
}
