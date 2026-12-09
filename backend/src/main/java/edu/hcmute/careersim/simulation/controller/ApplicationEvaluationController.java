package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import edu.hcmute.careersim.simulation.service.ApplicationEvaluationService;
import jakarta.validation.Valid;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/enterprise/applications/{enrollmentId}")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class ApplicationEvaluationController {
    private final ActorAccess actors;
    private final ApplicationEvaluationService service;

    @GetMapping("/evaluation")
    public ApiResponse<ApplicationEvaluation> evaluation(
            Principal principal, @PathVariable String enrollmentId) {
        return ApiResponse.success(
                service.getOrEvaluate(actors.require(principal).id(), CoreValues.id(enrollmentId)));
    }

    @PostMapping("/feedback-draft")
    public ApiResponse<ApplicationEvaluation> draftFeedback(
            Principal principal,
            @PathVariable String enrollmentId,
            @Valid @RequestBody FeedbackDraftRequest request) {
        return ApiResponse.success(
                service.draftFeedback(
                        actors.require(principal).id(), CoreValues.id(enrollmentId), request));
    }

    @PostMapping("/feedback")
    public ApiResponse<ApplicationEvaluation> saveFeedback(
            Principal principal,
            @PathVariable String enrollmentId,
            @Valid @RequestBody SaveFeedbackRequest request) {
        return ApiResponse.success(
                service.saveFeedback(
                        actors.require(principal).id(), CoreValues.id(enrollmentId), request));
    }
}
