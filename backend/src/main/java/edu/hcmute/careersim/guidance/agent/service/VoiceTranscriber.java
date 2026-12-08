package edu.hcmute.careersim.guidance.agent.service;

import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;

public interface VoiceTranscriber {
    record Connection(VoiceProvider provider, String model, String apiKey) {
        @Override
        public String toString() {
            return "Voice connection[" + provider.id + "]";
        }
    }

    VoiceProvider activeProvider();

    Connection activeConnection();

    Connection testConnection(VoiceProvider provider, String model, String apiKey);

    void checkKey(Connection connection);

    String transcribe(Connection connection, byte[] audio, String contentType, String extension);
}
