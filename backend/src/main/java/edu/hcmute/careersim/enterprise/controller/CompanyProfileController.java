package edu.hcmute.careersim.enterprise.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.storage.ProfileFileResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.dto.CompanyProfileContracts.*;
import edu.hcmute.careersim.enterprise.service.CompanyProfileService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class CompanyProfileController {
    private final ActorAccess actors;
    private final CompanyProfileService companies;

    @GetMapping("/enterprises/me/profile")
    public ApiResponse<Owner> mine(Principal p) {
        return ApiResponse.success(companies.mine(actors.require(p).id()));
    }

    @GetMapping("/enterprises/me/profile/experiences")
    public ApiResponse<List<Experience>> ownExperiences(Principal p) {
        return ApiResponse.success(companies.ownExperiences(actors.require(p).id()));
    }

    @PutMapping("/enterprises/me/profile")
    public ApiResponse<Owner> save(
            Principal p,
            @RequestHeader(value = "If-Match", required = false) String revision,
            @Valid @RequestBody Edit edit) {
        return ApiResponse.success(
                companies.update(actors.require(p).id(), CoreValues.revision(revision), edit));
    }

    @GetMapping("/enterprises/me/profile/media/{kind}")
    public ResponseEntity<byte[]> ownImage(Principal p, @PathVariable String kind) {
        return ProfileFileResponse.of(companies.ownImage(actors.require(p).id(), kind));
    }

    @GetMapping("/public/company-profiles/{id}")
    public ResponseEntity<ApiResponse<Published>> published(@PathVariable String id) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(companies.published(CoreValues.id(id))));
    }

    @GetMapping("/public/company-profiles/{id}/media/{kind}")
    public ResponseEntity<byte[]> publicImage(@PathVariable String id, @PathVariable String kind) {
        return ProfileFileResponse.of(companies.publicImage(CoreValues.id(id), kind));
    }
}
