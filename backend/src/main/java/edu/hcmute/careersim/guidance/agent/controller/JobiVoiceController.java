package edu.hcmute.careersim.guidance.agent.controller;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.guidance.agent.domain.VoiceProvider;
import edu.hcmute.careersim.guidance.agent.service.JobiVoiceService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.io.IOException;
import java.security.Principal;
import java.util.UUID;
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
public class JobiVoiceController {
    private final JobiVoiceService voice;
    private final ActorAccess actors;

    @GetMapping("/v2/agent-sessions/{id}/voice")
    public ResponseEntity<ApiResponse<Availability>> available(
            Principal principal, @PathVariable UUID id) {
        return privateResponse(availability(voice.provider(actors.student(principal).id(), id)));
    }

    @PostMapping(
            path = "/v2/agent-sessions/{id}/voice",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<Transcript>> transcribe(
            Principal principal,
            @PathVariable UUID id,
            @RequestPart("audio") MultipartFile file,
            @RequestParam(defaultValue = "false") boolean confirmed,
            @RequestParam(defaultValue = "groq") String provider) {
        long student = actors.student(principal).id();
        if (!confirmed)
            throw new ApiException(ErrorCode.FORBIDDEN, "Confirm voice processing first.");
        try (var audio = file.getInputStream()) {
            return privateResponse(
                    new Transcript(
                            voice.transcribe(student, id, provider, file.getContentType(), audio)));
        } catch (IOException failure) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "The voice recording could not be read.");
        }
    }

    @GetMapping("/v2/agent-sessions/{id}/tts/config")
    public ResponseEntity<ApiResponse<JobiVoiceService.StudentTtsConfig>> ttsConfig(
            Principal principal, @PathVariable UUID id) {
        long student = actors.student(principal).id();
        return privateResponse(voice.studentTtsConfig(student, id));
    }

    @PostMapping("/v2/agent-sessions/{id}/tts")
    public ResponseEntity<byte[]> synthesizeTts(
            Principal principal, @PathVariable UUID id, @RequestBody SpeakRequest input) {
        long student = actors.student(principal).id();
        byte[] audio = voice.synthesizeStudentTts(student, id, input == null ? null : input.text());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("audio/mpeg"))
                .cacheControl(CacheControl.noStore())
                .body(audio);
    }

    @GetMapping("/v2/admin/jobi-voice")
    public ResponseEntity<ApiResponse<Availability>> adminAvailable(Principal principal) {
        actors.admin(principal);
        return privateResponse(availability(voice.provider()));
    }

    @PostMapping("/v2/admin/jobi-voice")
    public ResponseEntity<ApiResponse<Transcript>> adminCheck(Principal principal) {
        actors.admin(principal);
        return privateResponse(new Transcript(voice.checkSample()));
    }

    private static <T> ResponseEntity<ApiResponse<T>> privateResponse(T data) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(data));
    }

    private Availability availability(VoiceProvider provider) {
        return new Availability(
                provider != null,
                provider == null ? null : provider.id,
                provider != null ? null : voice.availabilityReason());
    }

    public record Availability(boolean available, String provider, String reason) {
        public Availability(boolean available, String provider) {
            this(available, provider, null);
        }
    }

    public record Transcript(String text) {}

    public record SpeakRequest(String text) {}
}
