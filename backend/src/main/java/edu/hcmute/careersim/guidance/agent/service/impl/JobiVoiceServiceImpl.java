package edu.hcmute.careersim.guidance.agent.service.impl;

import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService;
import edu.hcmute.careersim.guidance.agent.service.StudentAgentService;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber.Connection;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class JobiVoiceServiceImpl implements JobiVoiceService {
    private static final int MAX_BYTES = 4 * 1024 * 1024;
    private final StudentAgentService sessions;
    private final VoiceTranscriber transcriber;
    private final Semaphore capacity = new Semaphore(3);
    private AiFeatureRegionAccess aiRegions;

    @Autowired(required = false)
    public void setAiRegions(AiFeatureRegionAccess aiRegions) {
        this.aiRegions = aiRegions;
    }

    @Override
    public VoiceProvider provider() {
        if (isRegionDisabled()) {
            return null;
        }
        return transcriber.activeProvider();
    }

    @Override
    public VoiceProvider provider(long student, UUID session) {
        sessions.session(student, session);
        return provider();
    }

    @Override
    public String transcribe(
            long student, UUID session, String provider, String contentType, InputStream audio) {
        sessions.session(student, session);
        VoiceProvider consent = VoiceProvider.require(provider);
        requireAvailable();
        String mime =
                contentType == null
                        ? ""
                        : contentType.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        String extension =
                switch (mime) {
                    case "audio/webm" -> "webm";
                    case "audio/mp4" -> "mp4";
                    case "audio/ogg" -> "ogg";
                    default -> throw invalidAudio();
                };
        byte[] bytes = readAudio(audio);
        boolean valid =
                bytes.length >= 16
                        && switch (extension) {
                            case "webm" -> matches(bytes, 0, 0x1a, 0x45, 0xdf, 0xa3);
                            case "mp4" -> matches(bytes, 4, 'f', 't', 'y', 'p');
                            case "ogg" -> matches(bytes, 0, 'O', 'g', 'g', 'S');
                            default -> false;
                        };
        if (!valid) throw invalidAudio();
        // Recheck after reading the upload, before sending the clip outside JobVibe.
        sessions.session(student, session);
        return dispatch(
                () -> {
                    long startedAtNanos = System.nanoTime();
                    var connection = requireConnection();
                    if (connection.provider() != consent)
                        throw new ApiException(
                                ErrorCode.CONFLICT,
                                "The voice provider changed. Confirm again before recording.");
                    try {
                        String transcript =
                                transcriber.transcribe(connection, bytes, mime, extension);
                        recordVoiceUsage(
                                connection.provider().name(),
                                connection.model(),
                                "SUCCEEDED",
                                startedAtNanos,
                                student,
                                session,
                                "Voice transcription completed");
                        return transcript;
                    } catch (RuntimeException ex) {
                        recordVoiceUsage(
                                connection.provider().name(),
                                connection.model(),
                                "FAILED",
                                startedAtNanos,
                                student,
                                session,
                                "Voice transcription failed");
                        throw ex;
                    }
                });
    }

    private boolean isRegionDisabled() {
        return aiRegions != null
                && aiRegions
                        .runtimeConfig(AiRegionKey.JOBI_VOICE)
                        .map(AiRegionRuntimeConfig::isExplicitlyDisabled)
                        .orElse(false);
    }

    private void recordVoiceUsage(
            String usedProvider,
            String modelName,
            String outcome,
            long startedAtNanos,
            long student,
            UUID session,
            String summary) {
        if (aiRegions == null) return;
        int latencyMs = (int) Math.max(0L, (System.nanoTime() - startedAtNanos) / 1_000_000L);
        aiRegions.recordBestEffort(
                new AiRegionUsageRecord(
                        AiRegionKey.JOBI_VOICE,
                        usedProvider,
                        modelName,
                        outcome,
                        latencyMs,
                        student,
                        session == null ? null : "session:" + session,
                        summary));
    }

    @Override
    public String checkSample() {
        return dispatch(() -> sample(requireConnection()));
    }

    @Override
    public void checkKey(VoiceProvider provider, String model, String apiKey) {
        dispatch(
                () -> {
                    transcriber.checkKey(transcriber.testConnection(provider, model, apiKey));
                    return null;
                });
    }

    @Override
    public String checkSample(VoiceProvider provider, String model, String apiKey) {
        return dispatch(() -> sample(transcriber.testConnection(provider, model, apiKey)));
    }

    private String sample(Connection connection) {
        var resource = new ClassPathResource("guidance/voice/jobi-synthetic-sample.wav");
        try (var audio = resource.getInputStream()) {
            return transcriber.transcribe(connection, readAudio(audio), "audio/wav", "wav");
        } catch (IOException failure) {
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, "Voice sample is unavailable.");
        }
    }

    private void requireAvailable() {
        if (provider() == null)
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, "Voice input is unavailable.");
    }

    private Connection requireConnection() {
        var connection = transcriber.activeConnection();
        if (connection == null)
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, "Voice input is unavailable.");
        return connection;
    }

    private <T> T dispatch(Supplier<T> operation) {
        if (!capacity.tryAcquire())
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, "Voice input is busy.");
        try {
            return operation.get();
        } finally {
            capacity.release();
        }
    }

    private static byte[] readAudio(InputStream audio) {
        try {
            byte[] content = audio.readNBytes(MAX_BYTES + 1);
            if (content.length == 0 || content.length > MAX_BYTES) throw invalidAudio();
            return content;
        } catch (IOException failure) {
            throw invalidAudio();
        }
    }

    private static boolean matches(byte[] bytes, int offset, int... signature) {
        for (int i = 0; i < signature.length; i++)
            if (Byte.toUnsignedInt(bytes[offset + i]) != signature[i]) return false;
        return true;
    }

    private static ApiException invalidAudio() {
        return new ApiException(
                ErrorCode.DOMAIN_VALIDATION, "The voice recording could not be read.");
    }
}
