package edu.hcmute.careersim.enterprise.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.dto.CompanyFollowContracts.FollowedCompany;
import edu.hcmute.careersim.enterprise.service.CompanyFollowService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.security.Principal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/me/followed-companies")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class CompanyFollowController {
    private final ActorAccess actors;
    private final CompanyFollowService followed;

    @GetMapping
    public ResponseEntity<ApiResponse<List<FollowedCompany>>> list(Principal p) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(followed.list(actors.student(p).id())));
    }

    @PutMapping("/{enterpriseId}")
    public ApiResponse<Boolean> follow(Principal p, @PathVariable String enterpriseId) {
        followed.set(actors.student(p).id(), CoreValues.id(enterpriseId), true);
        return ApiResponse.success(true);
    }

    @DeleteMapping("/{enterpriseId}")
    public ApiResponse<Boolean> unfollow(Principal p, @PathVariable String enterpriseId) {
        followed.set(actors.student(p).id(), CoreValues.id(enterpriseId), false);
        return ApiResponse.success(true);
    }
}
