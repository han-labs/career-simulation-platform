package edu.hcmute.careersim.enterprise.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.DiscoveryResponse;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteRequest;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteResponse;
import edu.hcmute.careersim.enterprise.service.EnterpriseTalentDiscoveryService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/enterprise/talent-discovery")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class EnterpriseTalentDiscoveryController {
    private final ActorAccess actors;
    private final EnterpriseTalentDiscoveryService service;

    @GetMapping
    public ApiResponse<DiscoveryResponse> discover(
            Principal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String skill,
            @RequestParam(required = false) String educationLevel,
            @RequestParam(required = false) Boolean hasCv,
            @RequestParam(required = false) Boolean hasPracticedSkills,
            @RequestParam(required = false) String scenarioId,
            @RequestParam(defaultValue = "relevance") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return ApiResponse.success(
                service.discover(
                        actors.require(principal).id(),
                        q,
                        skill,
                        educationLevel,
                        hasCv,
                        hasPracticedSkills,
                        scenarioId,
                        sort,
                        page,
                        size));
    }

    @PostMapping("/{publicKey}/invite")
    public ApiResponse<InviteResponse> invite(
            Principal principal,
            @PathVariable UUID publicKey,
            @Valid @RequestBody InviteRequest request) {
        return ApiResponse.success(
                service.invite(actors.require(principal).id(), publicKey, request));
    }
}
