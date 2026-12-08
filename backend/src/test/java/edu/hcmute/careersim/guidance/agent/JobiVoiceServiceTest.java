package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.StudentAgentService;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber;
import edu.hcmute.careersim.guidance.agent.service.impl.JobiVoiceServiceImpl;
import java.io.ByteArrayInputStream;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class JobiVoiceServiceTest {
    private static final UUID SESSION = UUID.randomUUID();
    private static final VoiceTranscriber.Connection GROQ =
            new VoiceTranscriber.Connection(VoiceProvider.GROQ, "fixture-model", "fixture-key");
    private final StudentAgentService sessions = mock(StudentAgentService.class);
    private final VoiceTranscriber transcriber = mock(VoiceTranscriber.class);
    private final JobiVoiceServiceImpl voice = new JobiVoiceServiceImpl(sessions, transcriber);

    @Test
    void confirmsSessionAuthorityBeforeDispatchAndKeepsTheBrowserFormat() {
        when(transcriber.activeProvider()).thenReturn(VoiceProvider.GROQ);
        when(transcriber.activeConnection()).thenReturn(GROQ);
        byte[] audio = new byte[16];
        audio[4] = 'f';
        audio[5] = 't';
        audio[6] = 'y';
        audio[7] = 'p';
        when(transcriber.transcribe(GROQ, audio, "audio/mp4", "mp4")).thenReturn("Xin chào");

        assertThat(
                        voice.transcribe(
                                7, SESSION, "groq", "audio/mp4;codecs=mp4a.40.2", stream(audio)))
                .isEqualTo("Xin chào");
        var order = inOrder(sessions, transcriber);
        order.verify(sessions).session(7, SESSION);
        order.verify(transcriber).activeProvider();
        order.verify(sessions).session(7, SESSION);
        order.verify(transcriber).activeConnection();
        order.verify(transcriber).transcribe(GROQ, audio, "audio/mp4", "mp4");
        verifyNoMoreInteractions(sessions, transcriber);
    }

    @Test
    void rejectsAnUploadWhenTheProviderChangedAfterConsent() {
        when(transcriber.activeProvider()).thenReturn(VoiceProvider.OPENAI);
        when(transcriber.activeConnection())
                .thenReturn(
                        new VoiceTranscriber.Connection(
                                VoiceProvider.OPENAI, "fixture-model", "fixture-key"));
        byte[] audio = new byte[16];
        audio[4] = 'f';
        audio[5] = 't';
        audio[6] = 'y';
        audio[7] = 'p';
        assertThatThrownBy(() -> voice.transcribe(7, SESSION, "groq", "audio/mp4", stream(audio)))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure ->
                                assertThat(failure.getErrorCode()).isEqualTo(ErrorCode.CONFLICT));
        verify(transcriber, never()).transcribe(any(), any(), any(), any());
    }

    @Test
    void foreignOrRevokedSessionNeverReachesTheExternalProvider() {
        when(sessions.session(8, SESSION)).thenThrow(new ApiException(ErrorCode.NOT_FOUND));
        assertThatThrownBy(() -> voice.provider(8, SESSION)).isInstanceOf(ApiException.class);
        assertThatThrownBy(
                        () ->
                                voice.transcribe(
                                        8, SESSION, "groq", "audio/webm", stream(new byte[16])))
                .isInstanceOf(ApiException.class);
        verifyNoInteractions(transcriber);
    }

    @Test
    void rejectsEmptyOversizedUnsupportedAndMismatchedAudio() {
        when(transcriber.activeProvider()).thenReturn(VoiceProvider.GROQ);
        when(transcriber.activeConnection()).thenReturn(GROQ);
        assertInvalid("audio/webm", new byte[0]);
        assertInvalid("audio/mp4", new byte[16]);
        assertInvalid("text/html", new byte[16]);
        assertInvalid("audio/webm", new byte[4 * 1024 * 1024 + 1]);
        verify(transcriber, never()).transcribe(any(), any(), any(), any());
    }

    @Test
    void disabledModeRemainsUnavailableAndReadsNoAudio() {
        assertThat(voice.provider(7, SESSION)).isNull();
        assertThatThrownBy(() -> voice.transcribe(7, SESSION, "groq", "audio/webm", null))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure ->
                                assertThat(failure.getErrorCode())
                                        .isEqualTo(ErrorCode.SERVICE_UNAVAILABLE));
        verify(transcriber, never()).transcribe(any(), any(), any(), any());
    }

    @Test
    void adminUsesBuiltInWavAndDoesNotTouchStudentSessions() {
        when(transcriber.activeProvider()).thenReturn(VoiceProvider.GROQ);
        when(transcriber.activeConnection()).thenReturn(GROQ);
        when(transcriber.transcribe(eq(GROQ), any(), eq("audio/wav"), eq("wav")))
                .thenReturn("Hello Jobi.");
        assertThat(voice.checkSample()).isEqualTo("Hello Jobi.");
        verify(transcriber)
                .transcribe(
                        eq(GROQ),
                        argThat(bytes -> bytes.length > 44 && bytes[0] == 'R' && bytes[8] == 'W'),
                        eq("audio/wav"),
                        eq("wav"));
        verifyNoInteractions(sessions);
    }

    private void assertInvalid(String type, byte[] bytes) {
        assertThatThrownBy(() -> voice.transcribe(7, SESSION, "groq", type, stream(bytes)))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure ->
                                assertThat(failure.getErrorCode())
                                        .isEqualTo(ErrorCode.DOMAIN_VALIDATION));
    }

    private static ByteArrayInputStream stream(byte[] bytes) {
        return new ByteArrayInputStream(bytes);
    }
}
