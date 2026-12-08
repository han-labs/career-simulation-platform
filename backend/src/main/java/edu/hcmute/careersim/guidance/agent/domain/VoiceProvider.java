package edu.hcmute.careersim.guidance.agent.domain;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import java.util.Arrays;

public enum VoiceProvider {
    GROQ("groq", "whisper-large-v3-turbo", "https://api.groq.com/openai/v1"),
    OPENAI("openai", "gpt-transcribe", "https://api.openai.com/v1");

    public final String id;
    public final String defaultModel;
    public final String baseUrl;

    VoiceProvider(String id, String defaultModel, String baseUrl) {
        this.id = id;
        this.defaultModel = defaultModel;
        this.baseUrl = baseUrl;
    }

    public static VoiceProvider require(String id) {
        return Arrays.stream(values())
                .filter(provider -> provider.id.equals(id))
                .findFirst()
                .orElseThrow(
                        () ->
                                new ApiException(
                                        ErrorCode.DOMAIN_VALIDATION,
                                        "Choose a supported voice provider."));
    }
}
