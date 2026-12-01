package edu.hcmute.careersim.simulation.controller;

import static edu.hcmute.careersim.simulation.domain.RecruitmentPolicy.*;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.domain.AnalyticsFilter;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.*;
import edu.hcmute.careersim.simulation.service.RecruitmentService;
import java.security.Principal;
import java.time.LocalDate;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class RecruitmentController {
    private final ActorAccess actors;
    private final RecruitmentService service;

    @PostMapping("/enterprise/recruitment/previews")
    public ApiResponse<Preview> preview(
            Principal principal,
            @RequestBody JsonNode request,
            @RequestParam(required = false) String scenarioId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate to,
            @RequestParam(required = false) String status) {
        fields(request, "references", "limit");
        List<Long> ids = new ArrayList<>();
        if (request.has("references")) {
            var refs = request.path("references");
            if (!refs.isArray() || refs.isEmpty() || refs.size() > LIMIT)
                CoreValues.invalid("Select between 1 and 20 completion references.");
            for (var ref : refs) ids.add(CoreValues.id(ref.isTextual() ? ref.asText() : null));
        }
        if (request.has("limit")
                && (!request.path("limit").isIntegralNumber()
                        || !request.path("limit").canConvertToInt()))
            CoreValues.invalid("Select between 1 and 20 recipients.");
        return ApiResponse.success(
                service.preview(
                        actors.require(principal).id(),
                        AnalyticsFilter.of(scenarioId, from, to, status),
                        ids,
                        request.path("limit").asInt(LIMIT)));
    }

    @PostMapping("/enterprise/recruitment/previews/{id}/send")
    public ApiResponse<SendResult> send(
            Principal principal, @PathVariable UUID id, @RequestBody JsonNode request) {
        return ApiResponse.success(
                service.send(actors.require(principal).id(), id, draft(request)));
    }

    @PostMapping("/enterprise/recruitment/invitations/{id}/retry")
    public ApiResponse<Status> retry(Principal principal, @PathVariable String id) {
        return ApiResponse.success(
                service.retry(actors.require(principal).id(), CoreValues.id(id)));
    }

    @GetMapping("/me/recruitment/invitations")
    public ApiResponse<Inbox> inbox(
            Principal principal, @RequestParam(required = false) String before) {
        return ApiResponse.success(
                service.inbox(
                        actors.student(principal).id(),
                        before == null ? 0 : CoreValues.id(before)));
    }

    @PutMapping("/me/recruitment/invitations/{id}/response")
    public ApiResponse<Received> respond(
            Principal principal, @PathVariable String id, @RequestBody JsonNode request) {
        fields(request, "response");
        return ApiResponse.success(
                service.respond(
                        actors.student(principal).id(),
                        CoreValues.id(id),
                        request.path("response").asText()));
    }

    @GetMapping("/completions/{id}/recruitment-consent")
    public ApiResponse<ConsentSettings> consent(Principal principal, @PathVariable String id) {
        return ApiResponse.success(
                service.consentSettings(actors.student(principal).id(), CoreValues.id(id)));
    }

    @PutMapping("/completions/{id}/recruitment-consent")
    public ApiResponse<ConsentSettings> setConsent(
            Principal principal, @PathVariable String id, @RequestBody JsonNode request) {
        fields(request, "purpose", "enabled");
        if (!request.path("enabled").isBoolean())
            CoreValues.invalid("Choose whether to allow this permission.");
        return ApiResponse.success(
                service.setConsent(
                        actors.student(principal).id(),
                        CoreValues.id(id),
                        request.path("purpose").asText(),
                        request.path("enabled").asBoolean()));
    }
}
