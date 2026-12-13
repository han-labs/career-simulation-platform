package edu.hcmute.careersim.guidance.agent.service;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.dao.AgentModelCredentialDao;
import edu.hcmute.careersim.guidance.agent.dao.AgentModelCredentialDao.Entry;
import edu.hcmute.careersim.guidance.agent.dao.AgentModelCredentialDao.VoiceCredential;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.dto.AgentModelContracts.ModelInput;
import edu.hcmute.careersim.guidance.service.SynGuidanceProvider.FailureKind;
import edu.hcmute.careersim.guidance.service.SynGuidanceProvider.ProviderException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class ManagedAgentModels {
    private static final int IV_BYTES = 12;
    private static final String MARKER = "/managed-";
    private final SecureRandom random = new SecureRandom();
    private final AgentModelCredentialDao dao;
    private final SecretKey masterKey;

    public ManagedAgentModels(
            AgentModelCredentialDao dao,
            @Value("${app.agent-model-credential-key:}") String value) {
        this.dao = dao;
        if (value.isBlank()) {
            masterKey = null;
            return;
        }
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(value.strip());
            if (bytes.length != 32) throw new IllegalArgumentException();
        } catch (IllegalArgumentException invalid) {
            throw new IllegalStateException(
                    "AGENT_MODEL_CREDENTIAL_KEY must encode 32 random bytes.");
        }
        masterKey = new SecretKeySpec(bytes, "AES");
    }

    public List<AgentModelProvider.Model> models() {
        return dao.list().stream().map(this::model).toList();
    }

    public Optional<String> savedVoiceModel(VoiceProvider provider) {
        return dao.findVoice(provider.id).map(saved -> saved.entry().model());
    }

    public boolean voiceStorageReady() {
        return masterKey != null;
    }

    public Optional<VoiceProvider> activeVoiceProvider() {
        return dao.activeVoice().map(saved -> VoiceProvider.require(saved.entry().provider()));
    }

    public Optional<VoiceTranscriber.Connection> activeVoiceConnection() {
        return dao.activeVoice()
                .map(
                        saved ->
                                new VoiceTranscriber.Connection(
                                        VoiceProvider.require(saved.entry().provider()),
                                        saved.entry().model(),
                                        voiceKey(saved)));
    }

    @Transactional
    public void saveVoice(long actor, VoiceProvider provider, String name, String key) {
        validateVoiceInput(name, key);
        dao.lockVoiceSelection();
        var saved = dao.findVoice(provider.id).orElse(null);
        String secret = key == null || key.isEmpty() ? voiceKey(saved) : key;
        var entry =
                new Entry(
                        saved == null ? UUID.randomUUID() : saved.entry().id(), provider.id, name);
        dao.saveVoice(entry, encrypted(entry, secret), actor);
    }

    public Optional<String> savedVoiceKey(VoiceProvider provider) {
        return dao.findVoice(provider.id).map(this::voiceKey);
    }

    public static void validateVoiceInput(String name, String key) {
        if (name == null
                || !name.matches("[A-Za-z0-9][A-Za-z0-9._:-]{0,127}")
                || (key != null && !key.isEmpty() && !key.matches("[!-~]{1,4096}")))
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Enter a valid voice model ID and API key.");
    }

    private String voiceKey(VoiceCredential saved) {
        if (saved == null)
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Enter an API key for this voice provider.");
        try {
            return decrypted(saved.entry(), saved.encryptedKey());
        } catch (ProviderException failure) {
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE,
                    "The saved voice key could not be read. Enter a new key.");
        }
    }

    public static void validateNew(ModelInput input) {
        boolean hasDirectKey =
                input != null
                        && input.apiKey() != null
                        && !input.apiKey().isBlank()
                        && input.apiKey().strip().matches("[!-~]{1,4096}");
        boolean hasReuseRef =
                input != null
                        && input.provider() != null
                        && input.reuseKeyFromModelKey() != null
                        && !input.reuseKeyFromModelKey().isBlank()
                        && input.reuseKeyFromModelKey()
                                .strip()
                                .matches("(openai|gemini|groq)/managed-[0-9a-f-]{36}")
                        && input.reuseKeyFromModelKey()
                                .strip()
                                .startsWith(input.provider() + MARKER);
        boolean validModel =
                input != null
                        && input.model() != null
                        && !input.model().contains("..")
                        && input.model()
                                .strip()
                                .matches(
                                        "gemini".equals(input.provider())
                                                ? "[A-Za-z0-9][A-Za-z0-9._-]{0,127}"
                                                : "[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}");
        if (input == null
                || input.modelKey() != null
                || !("openai".equals(input.provider())
                        || "gemini".equals(input.provider())
                        || "groq".equals(input.provider()))
                || !validModel
                || (!hasDirectKey && !hasReuseRef)) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION,
                    "Select a provider and enter a valid model ID and API key.");
        }
    }

    public AgentModelProvider.Model add(long actor, ModelInput input) {
        validateNew(input);
        boolean isReusingKey =
                input.reuseKeyFromModelKey() != null && !input.reuseKeyFromModelKey().isBlank();
        if (isReusingKey
                && dao.list().stream()
                        .anyMatch(
                                existing ->
                                        existing.provider().equals(input.provider())
                                                && existing.model()
                                                        .equals(input.model().strip()))) {
            throw new ApiException(
                    ErrorCode.CONFLICT,
                    "A managed credential already exists for this provider and model ID.");
        }
        String rawSecret = resolveSecretForNew(input);
        var entry = new Entry(UUID.randomUUID(), input.provider(), input.model().strip());
        dao.insert(entry, encrypted(entry, rawSecret), actor);
        return model(entry);
    }

    public String resolveSecretForNew(ModelInput input) {
        validateNew(input);
        if (input.apiKey() != null && !input.apiKey().isBlank()) {
            return input.apiKey().strip();
        }
        String ref = input.reuseKeyFromModelKey();
        if (ref == null || ref.isBlank()) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION,
                    "Enter an API key or choose an existing connection to reuse.");
        }
        String[] parts = ref.strip().split(MARKER, 2);
        if (parts.length != 2 || !input.provider().equals(parts[0])) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION,
                    "Shared API key must reference a managed connection of the same provider.");
        }
        UUID sourceId;
        try {
            sourceId = UUID.fromString(parts[1]);
        } catch (IllegalArgumentException invalid) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid source connection.");
        }
        Entry source =
                dao.find(sourceId, parts[0])
                        .orElseThrow(
                                () ->
                                        new edu.hcmute.careersim.common.exception.NotFoundException(
                                                "Source model connection was not found."));
        byte[] stored = dao.encryptedKey(source).orElseThrow(ManagedAgentModels::unavailable);
        return decrypted(source, stored);
    }

    public AgentModelProvider.Model rotate(ModelInput input) {
        if (input == null
                || input.provider() != null
                || input.model() != null
                || input.modelKey() == null
                || !input.modelKey().matches("(openai|gemini|groq)/managed-[0-9a-f-]{36}")
                || input.apiKey() == null
                || !input.apiKey().matches("[!-~]{1,4096}"))
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION,
                    "Choose a stored connection and enter a new API key.");
        String[] parts = input.modelKey().split(MARKER, 2);
        UUID id;
        try {
            id = UUID.fromString(parts[1]);
        } catch (IllegalArgumentException invalid) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid stored connection.");
        }
        Entry entry =
                dao.find(id, parts[0])
                        .orElseThrow(
                                () ->
                                        new edu.hcmute.careersim.common.exception.NotFoundException(
                                                "Stored connection was not found."));
        dao.rotate(entry, encrypted(entry, input.apiKey()));
        return model(entry);
    }

    private byte[] encrypted(Entry entry, String secret) {
        if (masterKey == null) {
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE,
                    "Model key storage is unavailable. Ask your deployment administrator.");
        }
        byte[] iv = new byte[IV_BYTES];
        random.nextBytes(iv);
        try {
            byte[] encrypted =
                    cipher(Cipher.ENCRYPT_MODE, entry, iv)
                            .doFinal(secret.getBytes(StandardCharsets.UTF_8));
            return ByteBuffer.allocate(iv.length + encrypted.length).put(iv).put(encrypted).array();
        } catch (GeneralSecurityException error) {
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE,
                    "Model key storage is unavailable. Ask your deployment administrator.");
        }
    }

    public String apiKey(AgentModelProvider.Model model) {
        if (masterKey == null) throw unavailable();
        var entry =
                new Entry(
                        UUID.fromString(
                                model.key()
                                        .substring(model.key().indexOf(MARKER) + MARKER.length())),
                        model.provider(),
                        model.model());
        byte[] stored = dao.encryptedKey(entry).orElseThrow(ManagedAgentModels::unavailable);
        return decrypted(entry, stored);
    }

    private String decrypted(Entry entry, byte[] stored) {
        if (masterKey == null) throw unavailable();
        if (stored.length <= IV_BYTES) throw unavailable();
        var envelope = ByteBuffer.wrap(stored);
        byte[] iv = new byte[IV_BYTES];
        envelope.get(iv);
        try {
            return new String(
                    cipher(Cipher.DECRYPT_MODE, entry, iv)
                            .doFinal(stored, IV_BYTES, envelope.remaining()),
                    StandardCharsets.UTF_8);
        } catch (GeneralSecurityException error) {
            throw unavailable();
        }
    }

    private AgentModelProvider.Model model(Entry entry) {
        return new AgentModelProvider.Model(
                entry.provider() + MARKER + entry.id(),
                entry.provider(),
                entry.model(),
                masterKey != null,
                true);
    }

    private Cipher cipher(int operation, Entry entry, byte[] iv) throws GeneralSecurityException {
        var cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(operation, masterKey, new GCMParameterSpec(128, iv));
        cipher.updateAAD(
                (entry.id() + "|" + entry.provider() + "|" + entry.model())
                        .getBytes(StandardCharsets.UTF_8));
        return cipher;
    }

    public boolean canReuseOpenAiKey() {
        return dao.findVoice(VoiceProvider.OPENAI.id).isPresent()
                || dao.list().stream().anyMatch(e -> "openai".equals(e.provider()));
    }

    public Optional<String> resolveReusableOpenAiKey() {
        var voiceSaved = dao.findVoice(VoiceProvider.OPENAI.id);
        if (voiceSaved.isPresent()) {
            return Optional.of(voiceKey(voiceSaved.get()));
        }
        return dao.list().stream()
                .filter(e -> "openai".equals(e.provider()))
                .findFirst()
                .flatMap(e -> dao.encryptedKey(e).map(bytes -> decrypted(e, bytes)));
    }

    public byte[] encryptSecretForPurpose(Entry entry, String secret) {
        return encrypted(entry, secret);
    }

    public Optional<String> decryptStoredCredential(Entry entry, byte[] stored) {
        try {
            return Optional.of(decrypted(entry, stored));
        } catch (ProviderException ignored) {
            return Optional.empty();
        }
    }

    private static ProviderException unavailable() {
        return new ProviderException(FailureKind.PROVIDER_NOT_CONFIGURED);
    }
}
