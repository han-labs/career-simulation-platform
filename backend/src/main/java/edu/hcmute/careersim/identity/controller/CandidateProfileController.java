package edu.hcmute.careersim.identity.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.storage.ProfileFileResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.*;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class CandidateProfileController {
    private final ActorAccess actors;
    private final CandidateProfileService profiles;

    @GetMapping("/me/candidate-profile")
    public ApiResponse<Owner> mine(Principal p) {
        return ApiResponse.success(profiles.mine(actors.student(p).id()));
    }

    @PutMapping("/me/candidate-profile")
    public ApiResponse<Owner> edit(
            Principal p,
            @RequestHeader(value = "If-Match", required = false) String revision,
            @RequestHeader(value = "X-Education-Revision", required = false) String education,
            @Valid @RequestBody Edit body) {
        return ApiResponse.success(
                profiles.update(
                        actors.student(p).id(),
                        CoreValues.revision(revision),
                        CoreValues.revision(education),
                        body));
    }

    @GetMapping("/me/cvs")
    public ApiResponse<java.util.List<Cv>> cvs(Principal p) {
        return ApiResponse.success(profiles.cvs(actors.student(p).id()));
    }

    @PostMapping("/me/cvs")
    public ApiResponse<Cv> addCv(Principal p, @Valid @RequestBody CvEdit body) {
        return ApiResponse.success(profiles.addCv(actors.student(p).id(), body));
    }

    @PutMapping("/me/cvs/{id}")
    public ApiResponse<Cv> updateCv(
            Principal p,
            @PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String revision,
            @Valid @RequestBody CvEdit body) {
        return ApiResponse.success(
                profiles.updateCv(
                        actors.student(p).id(),
                        CoreValues.id(id),
                        CoreValues.revision(revision),
                        body));
    }

    @DeleteMapping("/me/cvs/{id}")
    public ApiResponse<Boolean> removeCv(
            Principal p,
            @PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String revision) {
        profiles.removeCv(actors.student(p).id(), CoreValues.id(id), CoreValues.revision(revision));
        return ApiResponse.success(true);
    }

    @GetMapping("/me/candidate-profile/media/{kind}")
    public ResponseEntity<byte[]> ownImage(Principal p, @PathVariable String kind) {
        return ProfileFileResponse.of(profiles.ownAsset(actors.student(p).id(), kind, null));
    }

    @GetMapping("/me/cvs/{id}/download")
    public ResponseEntity<byte[]> ownCv(
            Principal p,
            @PathVariable String id,
            @RequestParam(defaultValue = "false") boolean inline) {
        return ProfileFileResponse.of(
                profiles.ownAsset(actors.student(p).id(), "cv", CoreValues.id(id)), inline);
    }

    @GetMapping("/public/candidate-profiles/{key}")
    public ResponseEntity<ApiResponse<Published>> profile(@PathVariable UUID key) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Robots-Tag", "noindex, nofollow")
                .body(ApiResponse.success(profiles.shared(key)));
    }

    @GetMapping("/public/candidate-profiles/{key}/media/{kind}")
    public ResponseEntity<byte[]> sharedImage(@PathVariable UUID key, @PathVariable String kind) {
        return ProfileFileResponse.of(profiles.sharedAsset(key, kind, null));
    }

    @GetMapping("/public/candidate-profiles/{key}/cvs/{id}")
    public ResponseEntity<byte[]> sharedCv(
            @PathVariable UUID key,
            @PathVariable String id,
            @RequestParam(defaultValue = "false") boolean inline) {
        return ProfileFileResponse.of(profiles.sharedAsset(key, "cv", CoreValues.id(id)), inline);
    }
}
