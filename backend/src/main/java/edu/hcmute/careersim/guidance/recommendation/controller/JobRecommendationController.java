package edu.hcmute.careersim.guidance.recommendation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.*;
import edu.hcmute.careersim.guidance.recommendation.service.JobRecommendationService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class JobRecommendationController {
    private final JobRecommendationService recommendations;
    private final ActorAccess actors;

    @GetMapping("/v2/me/recommendations")
    public ResponseEntity<ApiResponse<RecommendationFeed>> recommend(
            Principal principal,
            @RequestParam(defaultValue = "6") int limit,
            @RequestParam(defaultValue = "false") boolean refreshAi) {
        long studentId = actors.require(principal).id();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                        ApiResponse.success(
                                recommendations.recommendForStudent(
                                        studentId, limit, refreshAi, null)));
    }

    @GetMapping("/v2/scenarios/{slug}/fit-preview")
    public ResponseEntity<ApiResponse<JobFitPreview>> fitPreview(
            Principal principal, @PathVariable String slug) {
        long studentId = actors.require(principal).id();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(recommendations.fitPreview(studentId, slug)));
    }
}
