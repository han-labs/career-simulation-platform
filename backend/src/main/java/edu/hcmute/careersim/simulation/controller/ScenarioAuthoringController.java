package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dto.ExperienceGeneratorContracts.*;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import edu.hcmute.careersim.simulation.service.ScenarioAuthoringService;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/v2")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class ScenarioAuthoringController {
    private final ScenarioAuthoringService service;
    private final ActorAccess actors;

    @GetMapping("/enterprise/scenario-versions")
    public ApiResponse<?> versions(Principal p) {
        return ApiResponse.success(service.versions(actors.require(p).id()));
    }

    @GetMapping("/enterprises/{id}/participation-summary")
    public ApiResponse<?> participation(Principal p, @PathVariable String id) {
        return ApiResponse.success(
                service.participation(actors.require(p).id(), CoreValues.id(id)));
    }

    @PostMapping("/enterprise/scenarios")
    public ApiResponse<?> create(Principal p, @Valid @RequestBody Create r) {
        return ApiResponse.success(service.create(actors.require(p).id(), r));
    }

    @PostMapping("/enterprise/scenarios/{id}/versions")
    public ApiResponse<?> clone(Principal p, @PathVariable String id, @RequestBody Clone r) {
        return ApiResponse.success(
                service.cloneVersion(
                        actors.require(p).id(),
                        CoreValues.id(id),
                        r.sourceVersionId() == null ? null : CoreValues.id(r.sourceVersionId())));
    }

    @GetMapping("/enterprise/scenario-versions/{id}")
    public ApiResponse<?> get(Principal p, @PathVariable String id) {
        return ApiResponse.success(service.get(actors.require(p).id(), CoreValues.id(id)));
    }

    @PutMapping("/enterprise/scenario-versions/{id}")
    public ApiResponse<?> update(
            Principal p,
            @PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String rev,
            @Valid @RequestBody Draft r) {
        return ApiResponse.success(
                service.update(
                        actors.require(p).id(), CoreValues.id(id), CoreValues.revision(rev), r));
    }

    @PostMapping("/enterprise/scenario-versions/{id}/publish")
    public ApiResponse<?> publish(
            Principal p,
            @PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String rev) {
        return ApiResponse.success(
                service.publish(
                        actors.require(p).id(), CoreValues.id(id), CoreValues.revision(rev)));
    }

    @PostMapping("/enterprise/scenarios/{id}/availability")
    public ApiResponse<?> availability(
            Principal p,
            @PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String rev,
            @Valid @RequestBody Availability r) {
        service.availability(
                actors.require(p).id(), CoreValues.id(id), CoreValues.revision(rev), r.status());
        return ApiResponse.success(true);
    }

    @DeleteMapping("/enterprise/scenarios/{scenarioId}")
    public ApiResponse<?> deleteScenario(Principal p, @PathVariable String scenarioId) {
        service.deleteScenario(actors.require(p).id(), CoreValues.id(scenarioId));
        return ApiResponse.success(Map.of("deleted", true));
    }

    @GetMapping("/enterprise/scenarios/{id}/classification")
    public ApiResponse<?> classification(Principal p, @PathVariable String id) {
        return ApiResponse.success(
                service.classification(actors.require(p).id(), CoreValues.id(id)));
    }

    @PutMapping("/enterprise/scenarios/{id}/classification")
    public ApiResponse<?> classify(
            Principal p,
            @PathVariable String id,
            @RequestHeader(value = "If-Match", required = false) String rev,
            @Valid @RequestBody ClassificationRequest request) {
        return ApiResponse.success(
                service.classify(
                        actors.require(p).id(),
                        CoreValues.id(id),
                        CoreValues.revision(rev),
                        request.industryCode()));
    }

    @GetMapping("/career-skills")
    public ApiResponse<?> skills(Principal p) {
        return ApiResponse.success(service.skills(actors.require(p).id()));
    }

    @PostMapping("/admin/career-skills")
    public ApiResponse<?> skill(Principal p, @Valid @RequestBody SkillRequest r) {
        return ApiResponse.success(service.skill(actors.admin(p).id(), r));
    }

    @PostMapping("/enterprise/experiences/generate-draft")
    public ApiResponse<?> generateExperienceDraft(
            Principal p, @Valid @RequestBody GenerateExperienceDraftRequest request) {
        return ApiResponse.success(
                service.generateExperienceDraft(actors.require(p).id(), request));
    }

    @PostMapping(
            value = "/enterprise/experiences/extract-jd",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<?> extractJdText(Principal p, @RequestPart("file") MultipartFile file) {
        return ApiResponse.success(service.extractJdText(actors.require(p).id(), file));
    }
}
