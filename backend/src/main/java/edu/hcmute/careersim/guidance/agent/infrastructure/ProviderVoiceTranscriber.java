package edu.hcmute.careersim.guidance.agent.infrastructure;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Optional;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Component
public class ProviderVoiceTranscriber implements VoiceTranscriber {
    private static final Logger log = LoggerFactory.getLogger(ProviderVoiceTranscriber.class);
    private static final String USER_AGENT = "JobVibe-Voice/1.0";
    private final RestClient client;
    private final boolean enabled;
    private final String key;
    private final ManagedAgentModels managed;

    @Autowired
    public ProviderVoiceTranscriber(
            RestClient.Builder builder,
            ObjectProvider<ManagedAgentModels> managed,
            @Value("${JOBI_VOICE_ENABLED:false}") boolean enabled,
            @Value("${GROQ_STT_API_KEY:}") String key) {
        this(
                builder.clone().requestFactory(requestFactory()).build(),
                enabled,
                key,
                managed.getIfAvailable());
    }

    ProviderVoiceTranscriber(
            RestClient client, boolean enabled, String key, ManagedAgentModels managed) {
        this.client = client;
        this.enabled = enabled;
        this.key = key.strip();
        this.managed = managed;
    }

    private static JdkClientHttpRequestFactory requestFactory() {
        var http =
                HttpClient.newBuilder()
                        .version(HttpClient.Version.HTTP_1_1)
                        .connectTimeout(Duration.ofSeconds(10))
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(25));
        return factory;
    }

    @Override
    public VoiceProvider activeProvider() {
        var provider =
                managed == null ? Optional.<VoiceProvider>empty() : managed.activeVoiceProvider();
        if (provider.isPresent()) return managed.voiceStorageReady() ? provider.get() : null;
        return enabled && !key.isEmpty() ? VoiceProvider.GROQ : null;
    }

    @Override
    public Connection activeConnection() {
        var saved =
                managed == null ? Optional.<Connection>empty() : managed.activeVoiceConnection();
        return saved.orElseGet(
                () ->
                        enabled && !key.isEmpty()
                                ? new Connection(
                                        VoiceProvider.GROQ, VoiceProvider.GROQ.defaultModel, key)
                                : null);
    }

    @Override
    public Connection testConnection(VoiceProvider provider, String model, String apiKey) {
        ManagedAgentModels.validateVoiceInput(model, apiKey);
        String credential = apiKey;
        if (credential == null || credential.isEmpty()) {
            credential =
                    (managed == null ? Optional.<String>empty() : managed.savedVoiceKey(provider))
                            .orElse(provider == VoiceProvider.GROQ && enabled ? key : "");
        }
        if (credential.isEmpty())
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Enter an API key for this voice provider.");
        return new Connection(provider, model, credential);
    }

    @Override
    public void checkKey(Connection connection) {
        JsonNode body =
                executeWithTransportRetry(
                        connection.provider().id,
                        "checkKey",
                        () ->
                                client.get()
                                        .uri(
                                                connection.provider().baseUrl + "/models/{model}",
                                                connection.model())
                                        .headers(
                                                request -> {
                                                    request.setBearerAuth(connection.apiKey());
                                                    request.set(HttpHeaders.USER_AGENT, USER_AGENT);
                                                })
                                        .retrieve()
                                        .body(JsonNode.class));
        if (body == null || !connection.model().equals(body.path("id").asText()))
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE,
                    "The provider returned an invalid model response.");
    }

    @Override
    public String transcribe(
            Connection connection, byte[] audio, String contentType, String extension) {
        var resource =
                new ByteArrayResource(audio) {
                    @Override
                    public String getFilename() {
                        return "recording." + extension;
                    }
                };
        var headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(contentType));
        var parts = new LinkedMultiValueMap<String, Object>();
        parts.add("file", new HttpEntity<>(resource, headers));
        parts.add("model", connection.model());
        parts.add("response_format", "json");

        JsonNode body =
                executeWithTransportRetry(
                        connection.provider().id,
                        "transcribe",
                        () ->
                                client.post()
                                        .uri(
                                                connection.provider().baseUrl
                                                        + "/audio/transcriptions")
                                        .headers(
                                                request -> {
                                                    request.setBearerAuth(connection.apiKey());
                                                    request.set(HttpHeaders.USER_AGENT, USER_AGENT);
                                                })
                                        .contentType(MediaType.MULTIPART_FORM_DATA)
                                        .body(parts)
                                        .retrieve()
                                        .body(JsonNode.class));

        if (body == null || !body.path("text").isTextual()) throw unavailable();
        String text = body.path("text").textValue().strip();
        if (text.isEmpty() || text.length() > 2000)
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "No usable transcript was returned.");
        return text;
    }

    private <T> T executeWithTransportRetry(
            String providerId, String operation, Supplier<T> request) {
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                return request.get();
            } catch (RestClientResponseException failure) {
                int status = failure.getStatusCode().value();
                log.warn(
                        "Voice {} rejected by provider={} status={}",
                        operation,
                        providerId,
                        status);
                throw providerError(status);
            } catch (RestClientException failure) {
                log.warn(
                        "Voice {} transport error for provider={} attempt={}: {}: {}",
                        operation,
                        providerId,
                        attempt,
                        failure.getClass().getSimpleName(),
                        failure.getMessage());
                if (attempt == 2) {
                    throw unavailable();
                }
            }
        }
        throw unavailable();
    }

    private static ApiException unavailable() {
        return new ApiException(
                ErrorCode.SERVICE_UNAVAILABLE, "Voice transcription is temporarily unavailable.");
    }

    private static ApiException providerError(int status) {
        return switch (status) {
            case 401, 403 ->
                    new ApiException(
                            ErrorCode.DOMAIN_VALIDATION,
                            "The voice provider rejected the API key or its permissions.");
            case 400, 404, 422 ->
                    new ApiException(
                            ErrorCode.DOMAIN_VALIDATION,
                            "The voice provider rejected this model or request.");
            case 402, 429 ->
                    new ApiException(
                            ErrorCode.SERVICE_UNAVAILABLE,
                            "The voice provider reached a quota or billing limit.");
            default -> unavailable();
        };
    }
}
