package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.dao.AgentTtsConfigDao;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels;
import edu.hcmute.careersim.guidance.agent.service.StudentAgentService;
import edu.hcmute.careersim.guidance.agent.service.TtsSpeechSynthesizer;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber;
import edu.hcmute.careersim.guidance.agent.service.VoiceTranscriber.Connection;
import edu.hcmute.careersim.guidance.agent.service.impl.JobiVoiceServiceImpl;
import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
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

    @Test
    void acceptsWebmVideoMimeOggWavAndMp3AndRejectsBadMagicBytes() {
        when(transcriber.activeProvider()).thenReturn(VoiceProvider.GROQ);
        when(transcriber.activeConnection()).thenReturn(GROQ);

        byte[] webm = new byte[16];
        webm[0] = 0x1a;
        webm[1] = 0x45;
        webm[2] = (byte) 0xdf;
        webm[3] = (byte) 0xa3;
        when(transcriber.transcribe(GROQ, webm, "audio/webm", "webm")).thenReturn("WebM OK");
        assertThat(voice.transcribe(7, SESSION, "groq", "video/webm;codecs=vp8,opus", stream(webm)))
                .isEqualTo("WebM OK");

        byte[] ogg = new byte[16];
        ogg[0] = 'O';
        ogg[1] = 'g';
        ogg[2] = 'g';
        ogg[3] = 'S';
        when(transcriber.transcribe(GROQ, ogg, "audio/ogg", "ogg")).thenReturn("Ogg OK");
        assertThat(voice.transcribe(7, SESSION, "groq", "audio/ogg", stream(ogg)))
                .isEqualTo("Ogg OK");

        byte[] wav = new byte[16];
        wav[0] = 'R';
        wav[1] = 'I';
        wav[2] = 'F';
        wav[3] = 'F';
        wav[8] = 'W';
        wav[9] = 'A';
        wav[10] = 'V';
        wav[11] = 'E';
        when(transcriber.transcribe(GROQ, wav, "audio/wav", "wav")).thenReturn("Wav OK");
        assertThat(voice.transcribe(7, SESSION, "groq", "audio/wav", stream(wav)))
                .isEqualTo("Wav OK");

        byte[] mp3Id3 = new byte[16];
        mp3Id3[0] = 'I';
        mp3Id3[1] = 'D';
        mp3Id3[2] = '3';
        when(transcriber.transcribe(GROQ, mp3Id3, "audio/mpeg", "mp3")).thenReturn("Mp3 ID3");
        assertThat(voice.transcribe(7, SESSION, "groq", "audio/mpeg", stream(mp3Id3)))
                .isEqualTo("Mp3 ID3");

        byte[] mp3Frame = new byte[16];
        mp3Frame[0] = (byte) 0xFF;
        mp3Frame[1] = (byte) 0xFB;
        when(transcriber.transcribe(GROQ, mp3Frame, "audio/mpeg", "mp3")).thenReturn("Mp3 Frame");
        assertThat(voice.transcribe(7, SESSION, "groq", "audio/mp3", stream(mp3Frame)))
                .isEqualTo("Mp3 Frame");

        assertInvalid("audio/webm", new byte[16]);
        assertInvalid("audio/wav", new byte[16]);
        assertInvalid("audio/mpeg", new byte[16]);
        assertInvalid("audio/ogg", new byte[16]);
    }

    @Test
    void adminTranscribeUsesActiveConnectionOrExplicitOverrideWithoutStudentSessions() {
        byte[] wav = new byte[16];
        wav[0] = 'R';
        wav[1] = 'I';
        wav[2] = 'F';
        wav[3] = 'F';
        wav[8] = 'W';
        wav[9] = 'A';
        wav[10] = 'V';
        wav[11] = 'E';

        when(transcriber.activeProvider()).thenReturn(VoiceProvider.GROQ);
        when(transcriber.activeConnection()).thenReturn(GROQ);
        when(transcriber.transcribe(GROQ, wav, "audio/wav", "wav")).thenReturn("Saved test");
        assertThat(voice.adminTranscribe(99L, null, null, null, "audio/wav", stream(wav)))
                .isEqualTo("Saved test");

        var custom = new Connection(VoiceProvider.OPENAI, "gpt-4o-transcribe", "sk-custom");
        when(transcriber.testConnection(VoiceProvider.OPENAI, "gpt-4o-transcribe", "sk-custom"))
                .thenReturn(custom);
        when(transcriber.transcribe(custom, wav, "audio/wav", "wav")).thenReturn("Override test");
        assertThat(
                        voice.adminTranscribe(
                                99L,
                                "openai",
                                "gpt-4o-transcribe",
                                "sk-custom",
                                "audio/wav",
                                stream(wav)))
                .isEqualTo("Override test");
        verifyNoInteractions(sessions);
    }

    @Test
    void synthesizeStudentTtsRecordsJobiVoiceTelemetryOnSuccessAndFailure() {
        var ttsDao = mock(AgentTtsConfigDao.class);
        var managed = mock(ManagedAgentModels.class);
        var synth = mock(TtsSpeechSynthesizer.class);
        List<AiRegionUsageRecord> records = new ArrayList<>();
        AiFeatureRegionAccess regionAccess =
                new AiFeatureRegionAccess() {
                    @Override
                    public Optional<edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig>
                            runtimeConfig(String regionKey) {
                        return Optional.empty();
                    }

                    @Override
                    public void recordUsage(AiRegionUsageRecord record) {
                        records.add(record);
                    }
                };
        voice.setTtsDao(ttsDao);
        voice.setManagedModels(managed);
        voice.setSpeechSynthesizer(synth);
        voice.setAiRegions(regionAccess);

        when(ttsDao.selection())
                .thenReturn(
                        new AgentTtsConfigDao.TtsSelection(
                                "OPENAI", "gpt-4o-mini-tts", "alloy", null, true));
        when(managed.resolveReusableOpenAiKey()).thenReturn(Optional.of("sk-reused"));
        when(synth.synthesizeMp3("sk-reused", "gpt-4o-mini-tts", "alloy", "Hello Jobi"))
                .thenReturn(new byte[] {1, 2, 3});

        assertThat(voice.synthesizeStudentTts(7L, SESSION, "Hello Jobi"))
                .containsExactly((byte) 1, (byte) 2, (byte) 3);

        when(synth.synthesizeMp3("sk-reused", "gpt-4o-mini-tts", "alloy", "Boom"))
                .thenThrow(new ApiException(ErrorCode.SERVICE_UNAVAILABLE, "Upstream failed"));
        assertThatThrownBy(() -> voice.synthesizeStudentTts(7L, SESSION, "Boom"))
                .isInstanceOf(ApiException.class);

        assertThat(records).hasSize(2);
        assertThat(records.get(0).regionKey()).isEqualTo(AiRegionKey.JOBI_VOICE);
        assertThat(records.get(0).outcome()).isEqualTo("SUCCEEDED");
        assertThat(records.get(0).actorUserId()).isEqualTo(7L);
        assertThat(records.get(0).referenceId()).isEqualTo("session:" + SESSION);
        assertThat(records.get(1).regionKey()).isEqualTo(AiRegionKey.JOBI_VOICE);
        assertThat(records.get(1).outcome()).isEqualTo("FAILED");
    }

    @Test
    void availabilityReasonDistinguishesNotConfiguredFromRegionDisabledAndErrorsAreClear() {
        when(transcriber.activeProvider()).thenReturn(null);
        assertThat(voice.availabilityReason()).isEqualTo("NOT_CONFIGURED");
        assertThat(voice.provider()).isNull();

        assertThatThrownBy(voice::checkSample)
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure -> {
                            assertThat(failure.getErrorCode())
                                    .isEqualTo(ErrorCode.SERVICE_UNAVAILABLE);
                            assertThat(failure.getMessage()).contains("Admin → Voice Settings");
                        });

        AiFeatureRegionAccess disabledRegion = mock(AiFeatureRegionAccess.class);
        when(disabledRegion.runtimeConfig(AiRegionKey.JOBI_VOICE))
                .thenReturn(
                        Optional.of(
                                new edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig(
                                        AiRegionKey.JOBI_VOICE,
                                        "OPENAI",
                                        "gpt-4o-transcribe",
                                        "",
                                        "",
                                        false,
                                        15000)));
        voice.setAiRegions(disabledRegion);
        when(transcriber.activeProvider()).thenReturn(VoiceProvider.OPENAI);
        assertThat(voice.availabilityReason()).isEqualTo("REGION_DISABLED");
        assertThat(voice.provider()).isNull();

        assertThatThrownBy(
                        () ->
                                voice.transcribe(
                                        7, SESSION, "openai", "audio/webm", stream(new byte[16])))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        failure -> {
                            assertThat(failure.getErrorCode())
                                    .isEqualTo(ErrorCode.SERVICE_UNAVAILABLE);
                            assertThat(failure.getMessage()).contains("Admin → AI Feature Regions");
                        });

        AiFeatureRegionAccess enabledRegion = mock(AiFeatureRegionAccess.class);
        when(enabledRegion.runtimeConfig(AiRegionKey.JOBI_VOICE))
                .thenReturn(
                        Optional.of(
                                new edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig(
                                        AiRegionKey.JOBI_VOICE,
                                        "SYSTEM_DEFAULT",
                                        "",
                                        "",
                                        "",
                                        true,
                                        15000)));
        voice.setAiRegions(enabledRegion);
        assertThat(voice.availabilityReason()).isNull();
        assertThat(voice.provider()).isEqualTo(VoiceProvider.OPENAI);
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
