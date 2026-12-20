package edu.hcmute.careersim.guidance.agent.controller;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService;
import edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import java.io.InputStream;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = {JobiVoiceController.class, VoiceConnectionController.class},
        properties = "app.agent-platform-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class JobiVoiceControllerTest {
    private static final UUID SESSION = UUID.randomUUID();
    private static final String PATH = "/v2/agent-sessions/" + SESSION + "/voice";
    private static final String ADMIN = "/v2/admin/jobi-voice";
    private final MockMultipartFile audio =
            new MockMultipartFile("audio", "recording.webm", "audio/webm", new byte[16]);

    @Autowired private MockMvc mvc;
    @MockitoBean private JobiVoiceService voice;
    @MockitoBean private ManagedAgentModels managed;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication authentication;
    @MockitoBean private BrowserCredentialCookies cookies;

    @BeforeEach
    void actorAccess() {
        when(actors.student(any())).thenCallRealMethod();
        when(actors.admin(any())).thenCallRealMethod();
        when(actors.require(any()))
                .thenAnswer(
                        invocation -> {
                            var principal =
                                    invocation.getArgument(0, java.security.Principal.class);
                            return new ActorAccess.Actor(
                                    7,
                                    "fixture@example.test",
                                    "Fixture",
                                    principal.getName(),
                                    0,
                                    0);
                        });
    }

    @Test
    void anonymousWrongRoleOrMissingCsrfCannotDispatch() throws Exception {
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(multipart(PATH).file(audio).param("confirmed", "true").with(csrf()))
                .andExpect(status().isUnauthorized());
        mvc.perform(
                        multipart(PATH)
                                .file(audio)
                                .param("confirmed", "true")
                                .with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isForbidden());
        mvc.perform(
                        multipart(PATH)
                                .file(audio)
                                .param("confirmed", "true")
                                .with(user("ADMIN").roles("ADMIN"))
                                .with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(post(ADMIN).with(user("STUDENT").roles("STUDENT")).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(post(ADMIN).with(user("ADMIN").roles("ADMIN")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(voice);
    }

    @Test
    void onlyAnAdminWithCsrfCanTestAnUnsavedVoiceConnection() throws Exception {
        String path = ADMIN + "/connection";
        String body =
                "{\"provider\":\"openai\",\"model\":\"gpt-transcribe\",\"apiKey\":\"fixture-key\"}";
        mvc.perform(
                        post(path + "/test-key")
                                .with(user("STUDENT").roles("STUDENT"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(body))
                .andExpect(status().isForbidden());
        mvc.perform(
                        post(path + "/test-voice")
                                .with(user("ADMIN").roles("ADMIN"))
                                .contentType("application/json")
                                .content(body))
                .andExpect(status().isForbidden());
        verifyNoInteractions(voice, managed);
        when(voice.checkSample(VoiceProvider.OPENAI, "gpt-transcribe", "fixture-key"))
                .thenReturn("Hello Jobi");
        mvc.perform(
                        post(path + "/test-key")
                                .with(user("ADMIN").roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.connected").value(true));
        mvc.perform(
                        post(path + "/test-voice")
                                .with(user("ADMIN").roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.text").value("Hello Jobi"));
        verify(voice).checkKey(VoiceProvider.OPENAI, "gpt-transcribe", "fixture-key");
        verifyNoInteractions(managed);
    }

    @Test
    void studentMustConfirmGroqProcessingAndSuccessIsNotCached() throws Exception {
        when(voice.transcribe(
                        eq(7L), eq(SESSION), eq("groq"), eq("audio/webm"), any(InputStream.class)))
                .thenReturn("Xin chào");
        mvc.perform(multipart(PATH).file(audio).with(user("STUDENT").roles("STUDENT")).with(csrf()))
                .andExpect(status().isForbidden());
        verifyNoInteractions(voice);
        mvc.perform(
                        multipart(PATH)
                                .file(audio)
                                .param("confirmed", "true")
                                .with(user("STUDENT").roles("STUDENT"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.text").value("Xin chào"));
    }

    @Test
    void foreignOwnerDeniedAndAdminSampleUsesNoStudentAudio() throws Exception {
        when(voice.provider(7, SESSION)).thenThrow(new ApiException(ErrorCode.NOT_FOUND));
        mvc.perform(get(PATH).with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isNotFound())
                .andExpect(
                        header().string(
                                        "Cache-Control",
                                        org.hamcrest.Matchers.containsString("no-store")));
        when(voice.provider()).thenReturn(VoiceProvider.OPENAI);
        when(voice.checkSample()).thenReturn("Hello Jobi.");
        mvc.perform(get(ADMIN).with(user("ADMIN").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.available").value(true))
                .andExpect(jsonPath("$.data.provider").value("openai"));
        mvc.perform(post(ADMIN).with(user("ADMIN").roles("ADMIN")).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.text").value("Hello Jobi."));
    }

    @Test
    void adminAndStudentTtsEndpointsEnforceAuthCsrfAndModes() throws Exception {
        mvc.perform(get("/v2/admin/jobi-voice/tts").with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isForbidden());

        when(voice.adminTtsConfig())
                .thenReturn(
                        new JobiVoiceService.AdminTtsConfig(
                                "BROWSER",
                                "gpt-4o-mini-tts",
                                "gpt-4o-mini-tts",
                                "alloy",
                                false,
                                false,
                                false,
                                true,
                                true,
                                java.util.List.of("alloy", "coral")));
        mvc.perform(get("/v2/admin/jobi-voice/tts").with(user("ADMIN").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("BROWSER"))
                .andExpect(jsonPath("$.data.canReuseOpenAiKey").value(true));

        when(voice.testAdminTts(eq(7L), any()))
                .thenReturn(
                        new JobiVoiceService.TtsTestOutcome(
                                "OPENAI", "alloy", new byte[] {1, 2, 3}));
        mvc.perform(
                        post("/v2/admin/jobi-voice/tts/test")
                                .with(user("ADMIN").roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"mode\":\"OPENAI\",\"voice\":\"alloy\",\"text\":\"Hi\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(content().contentType("audio/mpeg"))
                .andExpect(content().bytes(new byte[] {1, 2, 3}));

        when(voice.studentTtsConfig(7L, SESSION))
                .thenReturn(new JobiVoiceService.StudentTtsConfig("BROWSER", "alloy", true));
        mvc.perform(
                        get("/v2/agent-sessions/" + SESSION + "/tts/config")
                                .with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("BROWSER"));

        when(voice.synthesizeStudentTts(7L, SESSION, "Hello Jobi"))
                .thenThrow(new ApiException(ErrorCode.CONFLICT, "Browser mode active"));
        mvc.perform(
                        post("/v2/agent-sessions/" + SESSION + "/tts")
                                .with(user("STUDENT").roles("STUDENT"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"text\":\"Hello Jobi\"}"))
                .andExpect(status().isConflict());

        when(voice.adminTranscribe(
                        eq(7L),
                        eq("groq"),
                        eq("whisper-large-v3-turbo"),
                        eq("sk-temp"),
                        eq("audio/webm"),
                        any(InputStream.class)))
                .thenReturn("Live mic test ok");
        mvc.perform(
                        multipart(ADMIN + "/transcribe")
                                .file(audio)
                                .param("provider", "groq")
                                .param("model", "whisper-large-v3-turbo")
                                .param("apiKey", "sk-temp")
                                .with(user("STUDENT").roles("STUDENT"))
                                .with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(multipart(ADMIN + "/transcribe").file(audio).with(user("ADMIN").roles("ADMIN")))
                .andExpect(status().isForbidden());
        mvc.perform(
                        multipart(ADMIN + "/transcribe")
                                .file(audio)
                                .param("provider", "groq")
                                .param("model", "whisper-large-v3-turbo")
                                .param("apiKey", "sk-temp")
                                .with(user("ADMIN").roles("ADMIN"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.text").value("Live mic test ok"));
    }

    @Test
    void availabilityExposesDistinctReasonCodesWhenUnavailableOrDisabled() throws Exception {
        when(voice.provider()).thenReturn(null);
        when(voice.availabilityReason()).thenReturn("NOT_CONFIGURED");
        mvc.perform(get(ADMIN).with(user("ADMIN").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.available").value(false))
                .andExpect(jsonPath("$.data.provider").doesNotExist())
                .andExpect(jsonPath("$.data.reason").value("NOT_CONFIGURED"));

        when(voice.provider(7, SESSION)).thenReturn(null);
        when(voice.availabilityReason()).thenReturn("REGION_DISABLED");
        mvc.perform(get(PATH).with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.available").value(false))
                .andExpect(jsonPath("$.data.provider").doesNotExist())
                .andExpect(jsonPath("$.data.reason").value("REGION_DISABLED"));
    }
}
