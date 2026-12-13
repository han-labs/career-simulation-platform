package edu.hcmute.careersim.guidance.agent.service.impl;

import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiQuotaGuard;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.dao.AgentModelCredentialDao.Entry;
import edu.hcmute.careersim.guidance.agent.dao.AgentTtsConfigDao;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService;
import edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels;
import edu.hcmute.careersim.guidance.agent.service.StudentAgentService;
import edu.hcmute.careersim.guidance.agent.service.TtsSpeechSynthesizer;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber.Connection;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class JobiVoiceServiceImpl implements JobiVoiceService {
    private static final int MAX_BYTES = 4 * 1024 * 1024;
    private static final int MAX_TTS_CHARS = 1200;
    private static final List<String> DEFAULT_VOICES =
            List.of("alloy", "coral", "nova", "shimmer", "echo", "onyx");
    private static final Set<String> ALLOWED_VOICES =
            Set.of(
                    "alloy", "coral", "nova", "shimmer", "echo", "onyx", "ash", "ballad", "fable",
                    "sage", "verse");
    private final StudentAgentService sessions;
    private final VoiceTranscriber transcriber;
    private final Semaphore capacity = new Semaphore(3);
    private AiFeatureRegionAccess aiRegions;
    private AgentTtsConfigDao ttsDao;
    private ManagedAgentModels managedModels;
    private TtsSpeechSynthesizer speechSynthesizer;
    private AiQuotaGuard quotaGuard;
    private String openAiEnvKey = "";

    @Autowired(required = false)
    public void setAiRegions(AiFeatureRegionAccess aiRegions) {
        this.aiRegions = aiRegions;
    }

    @Autowired(required = false)
    public void setTtsDao(AgentTtsConfigDao ttsDao) {
        this.ttsDao = ttsDao;
    }

    @Autowired(required = false)
    public void setManagedModels(ManagedAgentModels managedModels) {
        this.managedModels = managedModels;
    }

    @Autowired(required = false)
    public void setSpeechSynthesizer(TtsSpeechSynthesizer speechSynthesizer) {
        this.speechSynthesizer = speechSynthesizer;
    }

    @Autowired(required = false)
    public void setQuotaGuard(AiQuotaGuard quotaGuard) {
        this.quotaGuard = quotaGuard;
    }

    @Autowired(required = false)
    public void setOpenAiEnvKey(@Value("${app.ai.api-key:}") String openAiEnvKey) {
        this.openAiEnvKey = openAiEnvKey == null ? "" : openAiEnvKey.strip();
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

    @Override
    public AdminTtsConfig adminTtsConfig() {
        var selection = currentTtsSelection();
        boolean stored =
                selection.credentialId() != null
                        || (ttsDao != null && ttsDao.findOpenAiTtsCredential().isPresent());
        boolean canReuse = managedModels != null && managedModels.canReuseOpenAiKey();
        boolean storageReady = managedModels != null && managedModels.voiceStorageReady();
        return new AdminTtsConfig(
                selection.mode(),
                selection.modelName(),
                selection.modelName(),
                selection.voice(),
                stored,
                stored || (selection.reuseVoiceKey() && canReuse) || !openAiEnvKey.isBlank(),
                selection.reuseVoiceKey(),
                canReuse,
                storageReady,
                DEFAULT_VOICES);
    }

    @Override
    @Transactional
    public AdminTtsConfig saveAdminTtsConfig(long admin, AdminTtsUpdate input) {
        if (ttsDao == null) {
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE, "TTS configuration store is unavailable.");
        }
        String mode = normalizeTtsMode(input == null ? null : input.mode());
        String model = normalizeTtsModel(input == null ? null : input.model());
        String voice = normalizeTtsVoice(input == null ? null : input.voice());
        boolean reuseVoiceKey = input != null && Boolean.TRUE.equals(input.reuseVoiceKey());
        String suppliedKey = input == null || input.apiKey() == null ? "" : input.apiKey().strip();

        var existing = currentTtsSelection();
        UUID credentialId = existing.credentialId();
        if (!suppliedKey.isEmpty()) {
            if (!suppliedKey.matches("[!-~]{1,4096}")) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION, "Enter a valid OpenAI API key.");
            }
            if (managedModels == null || !managedModels.voiceStorageReady()) {
                throw new ApiException(
                        ErrorCode.SERVICE_UNAVAILABLE,
                        "Key storage is unavailable. Ask your deployment administrator.");
            }
            var existingCred = ttsDao.findOpenAiTtsCredential();
            UUID entryId = existingCred.map(c -> c.entry().id()).orElseGet(UUID::randomUUID);
            var entry = new Entry(entryId, "openai", "tts");
            byte[] encrypted = managedModels.encryptSecretForPurpose(entry, suppliedKey);
            credentialId = ttsDao.upsertOpenAiTtsCredential(entryId, encrypted, admin);
            reuseVoiceKey = false;
        } else if ("OPENAI".equals(mode)) {
            if (reuseVoiceKey) {
                boolean hasReusable =
                        (managedModels != null && managedModels.canReuseOpenAiKey())
                                || !openAiEnvKey.isBlank();
                if (!hasReusable) {
                    throw new ApiException(
                            ErrorCode.DOMAIN_VALIDATION,
                            "No saved OpenAI Voice or Chat API key is available to reuse.");
                }
            } else {
                boolean hasStored =
                        credentialId != null
                                || ttsDao.findOpenAiTtsCredential().isPresent()
                                || !openAiEnvKey.isBlank();
                if (!hasStored) {
                    throw new ApiException(
                            ErrorCode.DOMAIN_VALIDATION,
                            "Enter an OpenAI API key or enable reusing the saved OpenAI key.");
                }
            }
        }
        ttsDao.saveSelection(mode, model, voice, credentialId, reuseVoiceKey, admin);
        return adminTtsConfig();
    }

    @Override
    public TtsTestOutcome testAdminTts(long admin, AdminTtsTest input) {
        var existing = currentTtsSelection();
        String mode =
                input == null || input.mode() == null || input.mode().isBlank()
                        ? existing.mode()
                        : normalizeTtsMode(input.mode());
        String voice =
                input == null || input.voice() == null || input.voice().isBlank()
                        ? existing.voice()
                        : normalizeTtsVoice(input.voice());
        if ("DISABLED".equals(mode)) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION,
                    "Enable Browser or OpenAI TTS before testing playback.");
        }
        if ("BROWSER".equals(mode)) {
            return new TtsTestOutcome("BROWSER", voice, new byte[0]);
        }
        String model =
                input == null || input.model() == null || input.model().isBlank()
                        ? existing.modelName()
                        : normalizeTtsModel(input.model());
        boolean reuseVoiceKey =
                input != null && input.reuseVoiceKey() != null
                        ? input.reuseVoiceKey()
                        : existing.reuseVoiceKey();
        String apiKey =
                resolveOpenAiTtsKey(input == null ? null : input.apiKey(), reuseVoiceKey, existing);
        String text =
                input == null || input.text() == null || input.text().isBlank()
                        ? "Hello! I am Jobi, your AI career companion on JobVibe."
                        : normalizeTtsText(input.text());
        if (quotaGuard != null) {
            quotaGuard.checkQuota(admin);
        }
        byte[] mp3 = dispatch(() -> requireSynthesizer().synthesizeMp3(apiKey, model, voice, text));
        return new TtsTestOutcome("OPENAI", voice, mp3);
    }

    @Override
    public StudentTtsConfig studentTtsConfig(long student, UUID session) {
        sessions.session(student, session);
        var selection = currentTtsSelection();
        if ("DISABLED".equals(selection.mode())) {
            return new StudentTtsConfig("DISABLED", selection.voice(), false);
        }
        if ("OPENAI".equals(selection.mode())) {
            boolean ready = hasUsableOpenAiTtsKey(selection);
            return new StudentTtsConfig("OPENAI", selection.voice(), ready);
        }
        return new StudentTtsConfig("BROWSER", selection.voice(), true);
    }

    @Override
    public byte[] synthesizeStudentTts(long student, UUID session, String text) {
        sessions.session(student, session);
        var selection = currentTtsSelection();
        if (!"OPENAI".equals(selection.mode())) {
            throw new ApiException(
                    ErrorCode.CONFLICT,
                    "Server OpenAI TTS is not enabled. Use browser speech synthesis.");
        }
        String cleanText = normalizeTtsText(text);
        String apiKey = resolveOpenAiTtsKey(null, selection.reuseVoiceKey(), selection);
        if (quotaGuard != null) {
            quotaGuard.checkQuota(student);
        }
        return dispatch(
                () ->
                        requireSynthesizer()
                                .synthesizeMp3(
                                        apiKey,
                                        selection.modelName(),
                                        selection.voice(),
                                        cleanText));
    }

    private AgentTtsConfigDao.TtsSelection currentTtsSelection() {
        if (ttsDao == null) {
            return new AgentTtsConfigDao.TtsSelection(
                    "BROWSER", "gpt-4o-mini-tts", "alloy", null, false);
        }
        return ttsDao.selection();
    }

    private TtsSpeechSynthesizer requireSynthesizer() {
        if (speechSynthesizer == null) {
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE, "Text-to-speech synthesis is unavailable.");
        }
        return speechSynthesizer;
    }

    private boolean hasUsableOpenAiTtsKey(AgentTtsConfigDao.TtsSelection selection) {
        try {
            return !resolveOpenAiTtsKey(null, selection.reuseVoiceKey(), selection).isBlank();
        } catch (ApiException unavailable) {
            return false;
        }
    }

    private String resolveOpenAiTtsKey(
            String supplied, boolean reuseVoiceKey, AgentTtsConfigDao.TtsSelection selection) {
        if (supplied != null && !supplied.isBlank()) {
            String trimmed = supplied.strip();
            if (!trimmed.matches("[!-~]{1,4096}")) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION, "Enter a valid OpenAI API key.");
            }
            return trimmed;
        }
        if (reuseVoiceKey && managedModels != null) {
            Optional<String> reused = managedModels.resolveReusableOpenAiKey();
            if (reused.isPresent()) {
                return reused.get();
            }
        }
        if (ttsDao != null && managedModels != null) {
            var stored = ttsDao.findOpenAiTtsCredential();
            if (stored.isPresent()) {
                Optional<String> decrypted =
                        managedModels.decryptStoredCredential(
                                stored.get().entry(), stored.get().encryptedKey());
                if (decrypted.isPresent()) {
                    return decrypted.get();
                }
            }
        }
        if (!reuseVoiceKey && managedModels != null) {
            Optional<String> reused = managedModels.resolveReusableOpenAiKey();
            if (reused.isPresent()) {
                return reused.get();
            }
        }
        if (!openAiEnvKey.isBlank()) {
            return openAiEnvKey;
        }
        throw new ApiException(
                ErrorCode.DOMAIN_VALIDATION, "OpenAI TTS API key is not configured.");
    }

    private static String normalizeTtsMode(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Choose a supported TTS mode.");
        }
        String mode = raw.strip().toUpperCase(Locale.ROOT);
        if (!Set.of("BROWSER", "OPENAI", "DISABLED").contains(mode)) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Choose a supported TTS mode.");
        }
        return mode;
    }

    private static String normalizeTtsModel(String raw) {
        String model = raw == null || raw.isBlank() ? "gpt-4o-mini-tts" : raw.strip();
        if (model.contains("..") || !model.matches("[A-Za-z0-9][A-Za-z0-9._:-]{0,127}")) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Enter a valid OpenAI TTS model ID.");
        }
        return model;
    }

    private static String normalizeTtsVoice(String raw) {
        String voice =
                raw == null || raw.isBlank() ? "alloy" : raw.strip().toLowerCase(Locale.ROOT);
        if (!ALLOWED_VOICES.contains(voice)) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Choose a supported TTS voice.");
        }
        return voice;
    }

    private static String normalizeTtsText(String raw) {
        if (raw == null) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Enter text to synthesize.");
        }
        String clean =
                raw.codePoints()
                        .filter(c -> !Character.isISOControl(c) || c == ' ' || c == '\n')
                        .collect(
                                StringBuilder::new,
                                StringBuilder::appendCodePoint,
                                StringBuilder::append)
                        .toString()
                        .strip();
        if (clean.isEmpty() || clean.length() > MAX_TTS_CHARS) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION,
                    "TTS text must be between 1 and " + MAX_TTS_CHARS + " characters.");
        }
        return clean;
    }

    private static ApiException invalidAudio() {
        return new ApiException(
                ErrorCode.DOMAIN_VALIDATION, "The voice recording could not be read.");
    }
}
