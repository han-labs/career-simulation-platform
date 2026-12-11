package edu.hcmute.careersim.enterprise.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.dto.EnterpriseEmailContracts.*;
import edu.hcmute.careersim.enterprise.service.EnterpriseEmailService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/enterprise")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class EnterpriseEmailController {
    private final ActorAccess actors;
    private final EnterpriseEmailService service;

    @GetMapping("/email-config")
    public ApiResponse<EmailConfigResponse> getConfig(Principal principal) {
        return ApiResponse.success(service.getConfig(actors.require(principal).id()));
    }

    @PutMapping("/email-config")
    public ApiResponse<EmailConfigResponse> updateConfig(
            Principal principal, @Valid @RequestBody EmailConfigUpdateRequest request) {
        return ApiResponse.success(service.updateConfig(actors.require(principal).id(), request));
    }

    @PostMapping("/email-config/test")
    public ApiResponse<EmailTestResult> testConfig(
            Principal principal, @Valid @RequestBody EmailTestRequest request) {
        return ApiResponse.success(service.testConfig(actors.require(principal).id(), request));
    }

    @GetMapping("/email-templates")
    public ApiResponse<List<EmailTemplateResponse>> listTemplates(Principal principal) {
        return ApiResponse.success(service.listTemplates(actors.require(principal).id()));
    }

    @PostMapping("/email-templates")
    public ApiResponse<EmailTemplateResponse> createTemplate(
            Principal principal, @Valid @RequestBody EmailTemplateUpsertRequest request) {
        return ApiResponse.success(service.createTemplate(actors.require(principal).id(), request));
    }

    @PutMapping("/email-templates/{id}")
    public ApiResponse<EmailTemplateResponse> updateTemplate(
            Principal principal,
            @PathVariable String id,
            @Valid @RequestBody EmailTemplateUpsertRequest request) {
        return ApiResponse.success(
                service.updateTemplate(actors.require(principal).id(), CoreValues.id(id), request));
    }

    @DeleteMapping("/email-templates/{id}")
    public ApiResponse<Map<String, Boolean>> deleteTemplate(
            Principal principal, @PathVariable String id) {
        service.deleteTemplate(actors.require(principal).id(), CoreValues.id(id));
        return ApiResponse.success(Map.of("deleted", true));
    }
}
