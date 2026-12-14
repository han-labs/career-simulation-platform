package edu.hcmute.careersim.guidance.agent.infrastructure;

import static org.assertj.core.api.Assertions.*;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber.Connection;
import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class ProviderVoiceTranscriberTest {
    private final RestClient.Builder builder = RestClient.builder();
    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    @Test
    void openaiMetadataProbeUsesNoAudioAndSampleUsesTheSelectedModel() {
        var selected = new Connection(VoiceProvider.OPENAI, "gpt-transcribe", "openai-fixture");
        server.expect(requestTo("https://api.openai.com/v1/models/gpt-transcribe"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer openai-fixture"))
                .andExpect(content().string(""))
                .andRespond(withSuccess("{\"id\":\"gpt-transcribe\"}", MediaType.APPLICATION_JSON));
        server.expect(requestTo("https://api.openai.com/v1/audio/transcriptions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer openai-fixture"))
                .andExpect(content().string(containsString("filename=\"recording.wav\"")))
                .andExpect(content().string(containsString("gpt-transcribe")))
                .andRespond(
                        withSuccess(
                                "{\"text\":\"Sample transcript\"}", MediaType.APPLICATION_JSON));
        var adapter = enabled();
        adapter.checkKey(selected);
        assertThat(adapter.transcribe(selected, new byte[16], "audio/wav", "wav"))
                .isEqualTo("Sample transcript");
        server.verify();
    }

    @Test
    void sendsOnlyTheAudioFixedModelAndResponseFormatAndReturnsEditableText() {
        server.expect(requestTo(VoiceProvider.GROQ.baseUrl + "/audio/transcriptions"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("Authorization", "Bearer fixture-only"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.MULTIPART_FORM_DATA))
                .andExpect(content().string(containsString("filename=\"recording.webm\"")))
                .andExpect(content().string(containsString("whisper-large-v3-turbo")))
                .andExpect(content().string(containsString("name=\"response_format\"")))
                .andRespond(
                        withSuccess(
                                "{\"text\":\"  Xin chào Jobi.  \"}", MediaType.APPLICATION_JSON));
        assertThat(
                        enabled()
                                .transcribe(
                                        enabled().activeConnection(),
                                        new byte[16],
                                        "audio/webm",
                                        "webm"))
                .isEqualTo("Xin chào Jobi.");
        server.verify();
    }

    @Test
    void missingKeyOrDisabledFeatureDoesNotCallGroq() {
        for (var adapter :
                new ProviderVoiceTranscriber[] {
                    new ProviderVoiceTranscriber(builder.build(), false, "fixture-only", null),
                    new ProviderVoiceTranscriber(builder.build(), true, " ", null)
                }) {
            assertThat(adapter.activeProvider()).isNull();
            assertThat(adapter.activeConnection()).isNull();
        }
        server.verify();
    }

    @Test
    void providerThrottlingReturnsASafeFailureWithoutRetryOrGlobalChatThrottle() {
        server.expect(requestTo(VoiceProvider.GROQ.baseUrl + "/audio/transcriptions"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS).body("private fixture body"));
        assertThatThrownBy(
                        () ->
                                enabled()
                                        .transcribe(
                                                enabled().activeConnection(),
                                                new byte[16],
                                                "audio/webm",
                                                "webm"))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure -> {
                            assertThat(failure.getErrorCode())
                                    .isEqualTo(ErrorCode.SERVICE_UNAVAILABLE);
                            assertThat(failure)
                                    .hasNoCause()
                                    .hasMessageNotContaining("private fixture body");
                        });
        server.verify();
    }

    @Test
    void blankTranscriptIsARecoverableInputFailure() {
        server.expect(requestTo(VoiceProvider.GROQ.baseUrl + "/audio/transcriptions"))
                .andRespond(withSuccess("{\"text\":\"   \"}", MediaType.APPLICATION_JSON));
        assertThatThrownBy(
                        () ->
                                enabled()
                                        .transcribe(
                                                enabled().activeConnection(),
                                                new byte[16],
                                                "audio/webm",
                                                "webm"))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure ->
                                assertThat(failure.getErrorCode())
                                        .isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        server.verify();
    }

    @Test
    void retriesOnceOnTransientTransportResetForGroqKeyProbe() {
        var selected = new Connection(VoiceProvider.GROQ, "whisper-large-v3-turbo", "groq-fixture");
        server.expect(requestTo(VoiceProvider.GROQ.baseUrl + "/models/whisper-large-v3-turbo"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer groq-fixture"))
                .andRespond(withException(new IOException("Connection reset")));
        server.expect(requestTo(VoiceProvider.GROQ.baseUrl + "/models/whisper-large-v3-turbo"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("Authorization", "Bearer groq-fixture"))
                .andRespond(
                        withSuccess(
                                "{\"id\":\"whisper-large-v3-turbo\"}", MediaType.APPLICATION_JSON));
        enabled().checkKey(selected);
        server.verify();
    }

    private ProviderVoiceTranscriber enabled() {
        return new ProviderVoiceTranscriber(builder.build(), true, "fixture-only", null);
    }
}
