package edu.hcmute.careersim.guidance.agent.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.*;
import edu.hcmute.careersim.guidance.agent.service.AdminAiFeatureRegionService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/admin/ai-regions")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class AdminAiFeatureRegionController {
    private final ActorAccess actors;
    private final AdminAiFeatureRegionService service;

    @GetMapping
    public ApiResponse<RegionListResponse> listRegions(
            Principal principal,
            @RequestParam(defaultValue = "7d") String range,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to) {
        long adminId = actors.admin(principal).id();
        RegionListResponse response =
                (from == null && to == null)
                        ? service.listRegions(adminId, range)
                        : service.listRegions(adminId, range, from, to);
        return ApiResponse.success(response);
    }

    @GetMapping("/{regionKey}/logs")
    public ApiResponse<RegionLogsResponse> regionLogs(
            Principal principal,
            @PathVariable String regionKey,
            @RequestParam(defaultValue = "25") int limit,
            @RequestParam(required = false) String outcome) {
        long adminId = actors.admin(principal).id();
        RegionLogsResponse response =
                (outcome == null || outcome.isBlank())
                        ? service.regionLogs(adminId, regionKey, limit)
                        : service.regionLogs(adminId, regionKey, limit, outcome);
        return ApiResponse.success(response);
    }

    @PutMapping("/{regionKey}/config")
    public ApiResponse<RegionSummary> updateConfig(
            Principal principal,
            @PathVariable String regionKey,
            @Valid @RequestBody RegionConfigUpdateRequest request) {
        return ApiResponse.success(
                service.updateConfig(actors.admin(principal).id(), regionKey, request));
    }

    @PostMapping("/{regionKey}/test")
    public ApiResponse<RegionTestResult> testRegion(
            Principal principal,
            @PathVariable String regionKey,
            @Valid @RequestBody(required = false) RegionTestRequest request) {
        return ApiResponse.success(
                service.testRegion(actors.admin(principal).id(), regionKey, request));
    }
}
