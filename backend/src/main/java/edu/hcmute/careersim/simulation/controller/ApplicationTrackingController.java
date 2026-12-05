package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dto.ApplicationTrackingContracts.*;
import edu.hcmute.careersim.simulation.service.ApplicationTrackingService;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class ApplicationTrackingController {
    private static final String REVIEW =
            "/enterprises/{enterpriseId}/analytics/participants/{reference}/review";
    private final ActorAccess actors;
    private final ApplicationTrackingService service;

    @GetMapping("/me/applications")
    public ResponseEntity<ApiResponse<Page>> applications(
            Principal principal, @RequestParam(required = false) String before) {
        var result =
                service.applications(
                        actors.student(principal).id(), before == null ? 0 : CoreValues.id(before));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(result));
    }

    @GetMapping(REVIEW)
    public ResponseEntity<ApiResponse<Review>> review(
            Principal principal,
            @PathVariable String enterpriseId,
            @PathVariable String reference) {
        var result =
                service.review(
                        actors.require(principal).id(),
                        CoreValues.id(enterpriseId),
                        CoreValues.id(reference));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(result));
    }

    @PutMapping(REVIEW)
    public ApiResponse<Review> update(
            Principal principal,
            @PathVariable String enterpriseId,
            @PathVariable String reference,
            @RequestBody Update update) {
        return ApiResponse.success(
                service.update(
                        actors.require(principal).id(),
                        CoreValues.id(enterpriseId),
                        CoreValues.id(reference),
                        update.stage()));
    }
}
