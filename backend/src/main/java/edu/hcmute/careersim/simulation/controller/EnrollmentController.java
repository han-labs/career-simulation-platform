package edu.hcmute.careersim.simulation.controller;

import edu.hcmute.careersim.common.response.ApiResponse;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import edu.hcmute.careersim.simulation.service.*;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/v2")
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.core-v2-enabled", havingValue = "true")
public class EnrollmentController {
    private final EnrollmentService enrollments;
    private final TaskSubmissionService submissions;
    private final ModelAnswerAccess answers;
    private final CompletionService completions;
    private final ActorAccess actors;

    public record EnrollInput(
            String scenarioVersionId,
            String cvId,
            String cvSubmissionId,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String applicantNote,
            Boolean resubmit,
            Boolean recruitmentConsentAccepted) {
        public EnrollInput(String cvId) {
            this(null, cvId, null, null, null, null, null, null, null);
        }

        public EnrollInput(
                String scenarioVersionId,
                String cvId,
                String cvSubmissionId,
                String applicantName,
                String applicantEmail,
                String applicantPhone,
                String applicantNote,
                Boolean resubmit) {
            this(
                    scenarioVersionId,
                    cvId,
                    cvSubmissionId,
                    applicantName,
                    applicantEmail,
                    applicantPhone,
                    applicantNote,
                    resubmit,
                    null);
        }
    }

    @PostMapping("/scenario-versions/{id}/enrollments")
    public ApiResponse<?> enroll(
            Principal p,
            @PathVariable String id,
            @RequestBody(required = false) EnrollInput input) {
        return ApiResponse.success(
                enrollments.enroll(
                        actors.student(p).id(), CoreValues.id(id), toEnrollRequest(input)));
    }

    @PostMapping("/enrollments")
    public ApiResponse<?> enrollAlias(
            Principal p, @RequestBody(required = false) EnrollInput input) {
        if (input == null
                || input.scenarioVersionId() == null
                || input.scenarioVersionId().isBlank()) {
            CoreValues.invalid("scenarioVersionId is required.");
        }
        return ApiResponse.success(
                enrollments.enroll(
                        actors.student(p).id(),
                        CoreValues.id(input.scenarioVersionId()),
                        toEnrollRequest(input)));
    }

    private static EnrollRequest toEnrollRequest(EnrollInput input) {
        if (input == null) return null;
        return new EnrollRequest(
                input.scenarioVersionId(),
                input.cvId(),
                input.cvSubmissionId(),
                input.applicantName(),
                input.applicantEmail(),
                input.applicantPhone(),
                input.applicantNote(),
                input.resubmit(),
                input.recruitmentConsentAccepted());
    }

    @GetMapping("/enrollments")
    public ApiResponse<?> list(
            Principal p,
            @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) String scenarioVersionId) {
        Long versionFilter =
                scenarioVersionId == null || scenarioVersionId.isBlank()
                        ? null
                        : CoreValues.id(scenarioVersionId);
        return ApiResponse.success(
                enrollments.list(
                        actors.student(p).id(),
                        cursor == null ? 0 : CoreValues.id(cursor),
                        limit,
                        versionFilter));
    }

    @GetMapping("/enrollments/{id}")
    public ApiResponse<?> read(Principal p, @PathVariable String id) {
        return ApiResponse.success(enrollments.read(actors.student(p).id(), CoreValues.id(id)));
    }

    @GetMapping("/enrollments/{id}/results")
    public ApiResponse<?> results(Principal p, @PathVariable String id) {
        return ApiResponse.success(enrollments.results(actors.student(p).id(), CoreValues.id(id)));
    }

    @GetMapping("/enrollments/{id}/submission-summary")
    public ApiResponse<?> submissionSummary(Principal p, @PathVariable String id) {
        return ApiResponse.success(
                enrollments.submissionSummary(actors.student(p).id(), CoreValues.id(id)));
    }

    @GetMapping("/me/activity")
    public ApiResponse<?> myActivity(Principal p, @RequestParam(defaultValue = "50") int limit) {
        return ApiResponse.success(enrollments.activityOverview(actors.student(p).id(), limit));
    }

    @PostMapping("/enrollments/{id}/integrity-events")
    public ApiResponse<?> recordIntegrityEvent(
            Principal p, @PathVariable String id, @Valid @RequestBody IntegrityEventInput event) {
        enrollments.recordIntegrityEvent(actors.student(p).id(), CoreValues.id(id), event);
        return ApiResponse.success(Map.of("recorded", true));
    }

    @GetMapping("/enrollments/{eid}/tasks/{tid}/submission")
    public ApiResponse<?> submission(
            Principal p, @PathVariable String eid, @PathVariable String tid) {
        return ApiResponse.success(
                submissions.read(actors.student(p).id(), CoreValues.id(eid), CoreValues.id(tid)));
    }

    @PutMapping("/enrollments/{eid}/tasks/{tid}/submission")
    public ApiResponse<?> save(
            Principal p,
            @PathVariable String eid,
            @PathVariable String tid,
            @RequestHeader(value = "If-Match", required = false) String rev,
            @Valid @RequestBody Items r) {
        return ApiResponse.success(
                submissions.save(
                        actors.student(p).id(),
                        CoreValues.id(eid),
                        CoreValues.id(tid),
                        CoreValues.revision(rev),
                        r));
    }

    @PostMapping("/enrollments/{eid}/tasks/{tid}/submission/finalize")
    public ApiResponse<?> finalizeTask(
            Principal p,
            @PathVariable String eid,
            @PathVariable String tid,
            @RequestHeader(value = "If-Match", required = false) String rev,
            @Valid @RequestBody Finalize r) {
        return ApiResponse.success(
                submissions.finalizeTask(
                        actors.student(p).id(),
                        CoreValues.id(eid),
                        CoreValues.id(tid),
                        CoreValues.revision(rev),
                        r));
    }

    @PostMapping("/enrollments/{eid}/tasks/{tid}/self-review")
    public ApiResponse<?> selfReview(
            Principal p, @PathVariable String eid, @PathVariable String tid) {
        return ApiResponse.success(
                submissions.selfReview(
                        actors.student(p).id(), CoreValues.id(eid), CoreValues.id(tid)));
    }

    @GetMapping("/enrollments/{eid}/tasks/{tid}/model-answer")
    public ApiResponse<?> answer(Principal p, @PathVariable String eid, @PathVariable String tid) {
        return ApiResponse.success(
                answers.readAnswer(actors.student(p).id(), CoreValues.id(eid), CoreValues.id(tid)));
    }

    @GetMapping("/completions/{id}")
    public ApiResponse<?> completion(Principal p, @PathVariable String id) {
        return ApiResponse.success(completions.read(actors.student(p).id(), CoreValues.id(id)));
    }

    @GetMapping("/completions/{id}/resume-snippet")
    public ApiResponse<?> snippet(Principal p, @PathVariable String id) {
        var c = completions.read(actors.student(p).id(), CoreValues.id(id));
        return ApiResponse.success(
                Map.of(
                        "text",
                        c.resumeSnippetText(),
                        "templateVersion",
                        c.snippetTemplateVersion()));
    }

    @GetMapping("/completions/{id}/certificate")
    public ResponseEntity<String> certificate(Principal p, @PathVariable String id) {
        return ResponseEntity.ok()
                .contentType(MediaType.TEXT_HTML)
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(completions.renderCertificate(actors.student(p).id(), CoreValues.id(id)));
    }
}
