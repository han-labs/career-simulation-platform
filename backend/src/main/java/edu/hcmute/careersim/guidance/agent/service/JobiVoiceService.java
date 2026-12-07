package edu.hcmute.careersim.guidance.agent.service;

import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import java.io.InputStream;
import java.util.UUID;

public interface JobiVoiceService {
    VoiceProvider provider();

    VoiceProvider provider(long student, UUID session);

    String transcribe(
            long student, UUID session, String provider, String contentType, InputStream audio);

    String checkSample();

    void checkKey(VoiceProvider provider, String model, String apiKey);

    String checkSample(VoiceProvider provider, String model, String apiKey);
}
