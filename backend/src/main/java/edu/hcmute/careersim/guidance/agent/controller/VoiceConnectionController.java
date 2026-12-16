package edu.hcmute.careersim.guidance.agent.controller;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService.AdminTtsConfig;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService.AdminTtsTest;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService.AdminTtsUpdate;
import edu.hcmute.careersim.guidance.agent.service.ManagedAgentModels;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.io.IOException;
import java.security.Principal;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class VoiceConnectionController {
    private final ManagedAgentModels models;
    private final JobiVoiceService voice;
    private final ActorAccess actors;

    @GetMapping("/v2/admin/jobi-voice/connection")
    public ResponseEntity<ApiResponse<Connection>> connection(
            Principal actor, @RequestParam(required = false) String provider) {
        actors.admin(actor);
        return privateResponse(view(provider == null ? null : VoiceProvider.require(provider)));
    }

    @PutMapping("/v2/admin/jobi-voice/connection")
    public ResponseEntity<ApiResponse<Connection>> save(Principal actor, @RequestBody Input input) {
        long admin = actors.admin(actor).id();
        var provider =
                input.provider() == null
                        ? VoiceProvider.GROQ
                        : VoiceProvider.require(input.provider());
        models.saveVoice(admin, provider, input.model(), input.apiKey());
        return privateResponse(view(provider));
    }

    @PostMapping("/v2/admin/jobi-voice/connection/test-key")
    public ResponseEntity<ApiResponse<KeyCheck>> checkKey(
            Principal actor, @RequestBody Input input) {
        actors.admin(actor);
        voice.checkKey(VoiceProvider.require(input.provider()), input.model(), input.apiKey());
        return privateResponse(new KeyCheck(true));
    }

    @PostMapping("/v2/admin/jobi-voice/connection/test-voice")
    public ResponseEntity<ApiResponse<JobiVoiceController.Transcript>> checkVoice(
            Principal actor, @RequestBody Input input) {
        actors.admin(actor);
        return privateResponse(
                new JobiVoiceController.Transcript(
                        voice.checkSample(
                                VoiceProvider.require(input.provider()),
                                input.model(),
                                input.apiKey())));
    }

    @PostMapping(
            path = "/v2/admin/jobi-voice/transcribe",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<JobiVoiceController.Transcript>> transcribeMic(
            Principal actor,
            @RequestPart("audio") MultipartFile file,
            @RequestParam(required = false) String provider,
            @RequestParam(required = false) String model,
            @RequestParam(required = false) String apiKey) {
        long admin = actors.admin(actor).id();
        try (var audio = file.getInputStream()) {
            return privateResponse(
                    new JobiVoiceController.Transcript(
                            voice.adminTranscribe(
                                    admin, provider, model, apiKey, file.getContentType(), audio)));
        } catch (IOException failure) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "The voice recording could not be read.");
        }
    }

    @GetMapping("/v2/admin/jobi-voice/tts")
    public ResponseEntity<ApiResponse<AdminTtsConfig>> ttsConfig(Principal actor) {
        actors.admin(actor);
        return privateResponse(voice.adminTtsConfig());
    }

    @PutMapping("/v2/admin/jobi-voice/tts")
    public ResponseEntity<ApiResponse<AdminTtsConfig>> saveTtsConfig(
            Principal actor, @RequestBody AdminTtsUpdate input) {
        long admin = actors.admin(actor).id();
        return privateResponse(voice.saveAdminTtsConfig(admin, input));
    }

    @PostMapping("/v2/admin/jobi-voice/tts/test")
    public ResponseEntity<?> testTts(Principal actor, @RequestBody AdminTtsTest input) {
        long admin = actors.admin(actor).id();
        var result = voice.testAdminTts(admin, input);
        if ("OPENAI".equals(result.mode())) {
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType("audio/mpeg"))
                    .cacheControl(CacheControl.noStore())
                    .body(result.audioMp3());
        }
        return privateResponse(Map.of("ok", true, "mode", result.mode(), "voice", result.voice()));
    }

    private Connection view(VoiceProvider selected) {
        var active = voice.provider();
        var provider = selected != null ? selected : active != null ? active : VoiceProvider.GROQ;
        var stored = models.savedVoiceModel(provider);
        return new Connection(
                active == provider,
                stored.isPresent(),
                stored.orElse(provider.defaultModel),
                provider.id,
                active == null ? null : active.id);
    }

    private static <T> ResponseEntity<ApiResponse<T>> privateResponse(T result) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(result));
    }

    public record Connection(
            boolean available,
            boolean stored,
            String model,
            String provider,
            String activeProvider) {}

    public record KeyCheck(boolean connected) {}

    public record Input(String provider, String model, String apiKey) {
        @Override
        public String toString() {
            return "Voice input[" + provider + "]";
        }
    }
}
