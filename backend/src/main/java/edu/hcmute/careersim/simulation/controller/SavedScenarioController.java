package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.service.SavedScenarioService;
import java.security.Principal;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/me/saved-scenarios")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class SavedScenarioController {
    private final ActorAccess actors;
    private final SavedScenarioService saved;

    @GetMapping
    public ApiResponse<?> list(Principal p) {
        return ApiResponse.success(saved.list(actors.student(p).id()));
    }

    @PutMapping("/{id}")
    public ApiResponse<Boolean> save(Principal p, @PathVariable String id) {
        saved.set(actors.student(p).id(), CoreValues.id(id), true);
        return ApiResponse.success(true);
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Boolean> remove(Principal p, @PathVariable String id) {
        saved.set(actors.student(p).id(), CoreValues.id(id), false);
        return ApiResponse.success(true);
    }
}
