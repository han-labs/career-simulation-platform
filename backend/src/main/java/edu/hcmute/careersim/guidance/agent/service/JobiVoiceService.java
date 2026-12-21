package edu.hcmute.careersim.guidance.agent.service;

import com.fasterxml.jackson.annotation.JsonAlias;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import java.io.InputStream;
import java.util.List;
import java.util.UUID;

public interface JobiVoiceService {
    record AdminTtsConfig(
            String mode,
            String model,
            String modelName,
            String voice,
            boolean stored,
            boolean keyConfigured,
            boolean reuseVoiceKey,
            boolean canReuseOpenAiKey,
            boolean storageReady,
            List<String> availableVoices) {}

    record AdminTtsUpdate(
            String mode,
            @JsonAlias("modelName") String model,
            String voice,
            String apiKey,
            Boolean reuseVoiceKey) {
        @Override
        public String toString() {
            return "AdminTtsUpdate[mode=" + mode + ", model=" + model + ", voice=" + voice + "]";
        }
    }

    record AdminTtsTest(
            String mode,
            @JsonAlias("modelName") String model,
            String voice,
            String apiKey,
            Boolean reuseVoiceKey,
            String text) {
        @Override
        public String toString() {
            return "AdminTtsTest[mode=" + mode + ", model=" + model + ", voice=" + voice + "]";
        }
    }

    record StudentTtsConfig(String mode, String voice, boolean available) {}

    record TtsTestOutcome(String mode, String voice, byte[] audioMp3) {}

    VoiceProvider provider();

    VoiceProvider provider(long student, UUID session);

    default String availabilityReason() {
        return provider() == null ? "NOT_CONFIGURED" : null;
    }

    String transcribe(
            long student, UUID session, String provider, String contentType, InputStream audio);

    default String adminTranscribe(
            long admin,
            String provider,
            String model,
            String apiKey,
            String contentType,
            InputStream audio) {
        return checkSample();
    }

    String checkSample();

    void checkKey(VoiceProvider provider, String model, String apiKey);

    String checkSample(VoiceProvider provider, String model, String apiKey);

    AdminTtsConfig adminTtsConfig();

    AdminTtsConfig saveAdminTtsConfig(long admin, AdminTtsUpdate input);

    TtsTestOutcome testAdminTts(long admin, AdminTtsTest input);

    StudentTtsConfig studentTtsConfig(long student, UUID session);

    byte[] synthesizeStudentTts(long student, UUID session, String text);
}
