package edu.hcmute.careersim.guidance.agent.infrastructure;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.service.TtsSpeechSynthesizer;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/** Calls OpenAI Text-to-Speech /v1/audio/speech with a strict 10s deadline and no redirects. */
@Component
public class OpenAiTtsSpeechSynthesizer implements TtsSpeechSynthesizer {
    private static final String DEFAULT_BASE = "https://api.openai.com/v1";
    private final RestClient client;

    @Autowired
    public OpenAiTtsSpeechSynthesizer(
            RestClient.Builder builder,
            @Value("${app.ai.base-url:https://api.openai.com/v1}") String baseUrl) {
        this(
                builder.clone()
                        .baseUrl(baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE : baseUrl)
                        .requestFactory(requestFactory())
                        .build());
    }

    OpenAiTtsSpeechSynthesizer(RestClient client) {
        this.client = client;
    }

    private static JdkClientHttpRequestFactory requestFactory() {
        var http =
                HttpClient.newBuilder()
                        .version(HttpClient.Version.HTTP_1_1)
                        .connectTimeout(Duration.ofSeconds(10))
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(15));
        return factory;
    }

    @Override
    public byte[] synthesizeMp3(String apiKey, String model, String voice, String text) {
        try {
            byte[] audio =
                    client.post()
                            .uri("/audio/speech")
                            .headers(h -> h.setBearerAuth(apiKey))
                            .contentType(MediaType.APPLICATION_JSON)
                            .accept(MediaType.parseMediaType("audio/mpeg"))
                            .body(
                                    Map.of(
                                            "model", model,
                                            "voice", voice,
                                            "input", text,
                                            "response_format", "mp3"))
                            .retrieve()
                            .body(byte[].class);
            if (audio == null || audio.length == 0) {
                throw new ApiException(
                        ErrorCode.SERVICE_UNAVAILABLE, "Speech synthesis returned empty audio.");
            }
            return audio;
        } catch (RestClientResponseException failure) {
            int status = failure.getStatusCode().value();
            if (status == 401 || status == 403) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION,
                        "OpenAI rejected the TTS API key or permissions.");
            }
            if (status == 400 || status == 404 || status == 422) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION,
                        "OpenAI rejected this TTS model or voice configuration.");
            }
            if (status == 402 || status == 429) {
                throw new ApiException(
                        ErrorCode.SERVICE_UNAVAILABLE,
                        "OpenAI TTS reached a quota or billing limit.");
            }
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE,
                    "Text-to-speech synthesis is temporarily unavailable.");
        } catch (RestClientException timeout) {
            throw new ApiException(
                    ErrorCode.SERVICE_UNAVAILABLE,
                    "Text-to-speech synthesis is temporarily unavailable.");
        }
    }
}
