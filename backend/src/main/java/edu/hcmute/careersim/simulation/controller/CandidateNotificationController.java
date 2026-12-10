package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dto.CandidateNotificationContracts.*;
import edu.hcmute.careersim.simulation.service.CandidateNotificationService;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/me/notifications")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class CandidateNotificationController {
    private final ActorAccess actors;
    private final CandidateNotificationService service;

    @GetMapping
    public ResponseEntity<ApiResponse<NotificationPage>> list(
            Principal principal, @RequestParam(defaultValue = "40") int limit) {
        var result = service.list(actors.student(principal).id(), limit);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(result));
    }

    @PostMapping("/{id}/read")
    public ApiResponse<NotificationReadResult> markRead(
            Principal principal, @PathVariable String id) {
        return ApiResponse.success(
                service.markRead(actors.student(principal).id(), CoreValues.id(id)));
    }

    @PostMapping("/read-all")
    public ApiResponse<NotificationReadAllResult> markAllRead(Principal principal) {
        return ApiResponse.success(service.markAllRead(actors.student(principal).id()));
    }
}
