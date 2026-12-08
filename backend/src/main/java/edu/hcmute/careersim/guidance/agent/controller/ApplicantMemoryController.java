package edu.hcmute.careersim.guidance.agent.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.guidance.agent.dto.StudentAgentContracts.MemorySettings;
import edu.hcmute.careersim.guidance.agent.service.ApplicantMemory;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.security.Principal;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2/agents/{agent}/memory")
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class ApplicantMemoryController {
    private final ApplicantMemory memory;
    private final ActorAccess actors;

    public ApplicantMemoryController(ApplicantMemory memory, ActorAccess actors) {
        this.memory = memory;
        this.actors = actors;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<MemorySettings>> read(
            Principal actor, @PathVariable UUID agent) {
        return response(memory.settings(actors.student(actor).id(), agent));
    }

    @PutMapping
    public ResponseEntity<ApiResponse<MemorySettings>> save(
            Principal actor, @PathVariable UUID agent, @RequestBody MemorySettings request) {
        return response(memory.save(actors.student(actor).id(), agent, request));
    }

    private ResponseEntity<ApiResponse<MemorySettings>> response(MemorySettings value) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(ApiResponse.success(value));
    }
}
