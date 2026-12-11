package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.storage.ProfileFileResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import edu.hcmute.careersim.simulation.service.ApplicationEvaluationService;
import jakarta.validation.Valid;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/enterprise/applications")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class ApplicationEvaluationController {
    private final ActorAccess actors;
    private final ApplicationEvaluationService service;

    @GetMapping("/{enrollmentId}/evaluation")
    public ApiResponse<ApplicationEvaluation> evaluation(
            Principal principal, @PathVariable String enrollmentId) {
        return ApiResponse.success(
                service.getOrEvaluate(actors.require(principal).id(), CoreValues.id(enrollmentId)));
    }

    @GetMapping("/{enrollmentId}/cv")
    public ResponseEntity<byte[]> applicationCv(
            Principal principal,
            @PathVariable String enrollmentId,
            @RequestParam(defaultValue = "false") boolean inline) {
        return ProfileFileResponse.of(
                service.readApplicationCv(
                        actors.require(principal).id(), CoreValues.id(enrollmentId)),
                inline);
    }

    @PostMapping("/{enrollmentId}/feedback-draft")
    public ApiResponse<ApplicationEvaluation> draftFeedback(
            Principal principal,
            @PathVariable String enrollmentId,
            @Valid @RequestBody FeedbackDraftRequest request) {
        return ApiResponse.success(
                service.draftFeedback(
                        actors.require(principal).id(), CoreValues.id(enrollmentId), request));
    }

    @PostMapping("/{enrollmentId}/feedback")
    public ApiResponse<ApplicationEvaluation> saveFeedback(
            Principal principal,
            @PathVariable String enrollmentId,
            @Valid @RequestBody SaveFeedbackRequest request) {
        return ApiResponse.success(
                service.saveFeedback(
                        actors.require(principal).id(), CoreValues.id(enrollmentId), request));
    }

    @PatchMapping("/{enrollmentId}/stage")
    public ApiResponse<StageUpdateResult> updateStage(
            Principal principal,
            @PathVariable String enrollmentId,
            @Valid @RequestBody StageUpdateRequest request) {
        return ApiResponse.success(
                service.updateStage(
                        actors.require(principal).id(), CoreValues.id(enrollmentId), request));
    }

    @PostMapping("/{enrollmentId}/decision")
    public ApiResponse<ApplicationDecisionResult> decide(
            Principal principal,
            @PathVariable String enrollmentId,
            @Valid @RequestBody ApplicationDecisionRequest request) {
        return ApiResponse.success(
                service.decide(
                        actors.require(principal).id(), CoreValues.id(enrollmentId), request));
    }

    @PostMapping("/bulk-decision")
    public ApiResponse<BulkDecisionResponse> bulkDecide(
            Principal principal, @Valid @RequestBody BulkDecisionRequest request) {
        return ApiResponse.success(service.bulkDecide(actors.require(principal).id(), request));
    }
}
