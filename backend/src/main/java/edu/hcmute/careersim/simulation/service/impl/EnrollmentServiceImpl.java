package edu.hcmute.careersim.simulation.service.impl;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.*;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.EnrollmentCvAccess;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.simulation.access.ParticipationEvidenceAccess;
import edu.hcmute.careersim.simulation.dao.*;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import edu.hcmute.careersim.simulation.service.CompletionService;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EnrollmentServiceImpl implements EnrollmentService, ParticipationEvidenceAccess {
    @Transactional(readOnly = true)
    public boolean ownsFinal(long actor, String submission, String version, String skill) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return dao.ownsFinal(actor, CoreValues.id(submission), CoreValues.id(version), skill);
    }

    private final EnrollmentDao dao;
    private final LearningPolicyDao learning;
    private final ScenarioDao scenarios;
    private final CompletionDao completions;
    private final ActorAccess actors;
    private final AuditWriter audit;
    private final EnrollmentCvAccess cvs;
    private final CompletionService completion;
    private final ConsentService consents;

    public EnrollmentServiceImpl(
            EnrollmentDao dao,
            LearningPolicyDao learning,
            ScenarioDao scenarios,
            CompletionDao completions,
            ActorAccess actors,
            AuditWriter audit,
            EnrollmentCvAccess cvs,
            CompletionService completion) {
        this(dao, learning, scenarios, completions, actors, audit, cvs, completion, null);
    }

    @Autowired
    public EnrollmentServiceImpl(
            EnrollmentDao dao,
            LearningPolicyDao learning,
            ScenarioDao scenarios,
            CompletionDao completions,
            ActorAccess actors,
            AuditWriter audit,
            EnrollmentCvAccess cvs,
            CompletionService completion,
            ConsentService consents) {
        this.dao = dao;
        this.learning = learning;
        this.scenarios = scenarios;
        this.completions = completions;
        this.actors = actors;
        this.audit = audit;
        this.cvs = cvs;
        this.completion = completion;
        this.consents = consents;
    }

    @Transactional(readOnly = true)
    public OwnActivity activity(long actor) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return dao.activity(actor);
    }

    @Override
    @Transactional(readOnly = true)
    public SubmissionSummary submissionSummary(long actor, long enrollmentId) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return dao.submissionSummary(actor, enrollmentId)
                .orElseThrow(
                        () ->
                                new NotFoundException(
                                        "Submission summary not found for this student."));
    }

    @Override
    @Transactional(readOnly = true)
    public StudentActivityResponse activityOverview(long actor, int limit) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return new StudentActivityResponse(dao.activity(actor), dao.activityEntries(actor, limit));
    }

    @Transactional
    public Enrollment enroll(long actor, long version) {
        return enroll(actor, version, (EnrollRequest) null);
    }

    @Transactional
    public Enrollment enroll(long actor, long version, Long cv) {
        return enroll(actor, version, cv == null ? null : new EnrollRequest(Long.toString(cv)));
    }

    @Transactional
    public Enrollment enroll(long actor, long version, EnrollRequest request) {
        ActorAccess.requireRole(actors.lock(actor), "STUDENT");
        boolean resubmit = request != null && Boolean.TRUE.equals(request.resubmit());
        boolean recruitmentConsentAccepted =
                request != null && Boolean.TRUE.equals(request.recruitmentConsentAccepted());
        Long requestedCv = resolveRequestedCv(request);
        String applicantName =
                sanitizeText(
                        request == null ? null : request.applicantName(), 160, "applicantName");
        String applicantEmail = sanitizeEmail(request == null ? null : request.applicantEmail());
        String applicantPhone =
                sanitizeText(
                        request == null ? null : request.applicantPhone(), 40, "applicantPhone");
        String applicantNote =
                sanitizeText(
                        request == null ? null : request.applicantNote(), 2000, "applicantNote");

        if (resubmit) {
            var active = dao.existingActive(actor, version);
            if (active.isPresent()) {
                throw new ApiException(
                        ErrorCode.CONFLICT,
                        "Complete or use your active attempt before re-applying.");
            }
            var v = scenarios.version(version, false);
            var root = scenarios.root(CoreValues.id(v.scenarioId()), true);
            if (!"PUBLISHED".equals(v.status()) || !"AVAILABLE".equals(root.status()))
                throw new NotFoundException("Scenario version unavailable for enrollment.");
            if (isDeadlineExpired(v.metadata().applicationDeadline())) {
                throw new ApiException(
                        ErrorCode.CONFLICT,
                        "This job posting has passed its application deadline.");
            }
            enforceClosedBookAttemptLimit(actor, v);
            Long resolvedCv = cvs.resolve(actor, requestedCv);
            int nextAttempt = dao.maxAttemptNumber(actor, version) + 1;
            boolean resubmittedAfterReview =
                    nextAttempt > 1
                            && dao.hadPriorReviewOrEvaluation(actor, CoreValues.id(v.scenarioId()));
            long id =
                    dao.enroll(
                            actor,
                            version,
                            resolvedCv,
                            nextAttempt,
                            resubmittedAfterReview,
                            applicantName,
                            applicantEmail,
                            applicantPhone,
                            applicantNote,
                            true);
            audit.record(
                    actor,
                    "REAPPLIED",
                    "simulation_enrollment",
                    id,
                    Map.of("status", "REAPPLIED", "count", nextAttempt));
            if (recruitmentConsentAccepted) {
                grantApplicationConsents(actor, v);
            }
            if ("CV_ONLY".equals(v.metadata().experienceMode()) && resolvedCv != null) {
                completion.completeIfEligible(actor, id);
            }
            return read(actor, id);
        }

        var existing = dao.existing(actor, version);
        if (existing.isPresent()) {
            if (applicantName != null
                    || applicantEmail != null
                    || applicantPhone != null
                    || applicantNote != null) {
                var existingRow = dao.owned(actor, existing.get(), false);
                if (!"COMPLETED".equals(existingRow.status())) {
                    dao.fillMissingContact(
                            existingRow.id(),
                            applicantName,
                            applicantEmail,
                            applicantPhone,
                            applicantNote);
                }
            }
            if (recruitmentConsentAccepted) {
                var v = scenarios.version(version, false);
                grantApplicationConsents(actor, v);
            }
            return read(actor, existing.get());
        }
        var v = scenarios.version(version, false);
        var root = scenarios.root(CoreValues.id(v.scenarioId()), true);
        if (!"PUBLISHED".equals(v.status()) || !"AVAILABLE".equals(root.status()))
            throw new NotFoundException("Scenario version unavailable for enrollment.");
        if (isDeadlineExpired(v.metadata().applicationDeadline())) {
            throw new ApiException(
                    ErrorCode.CONFLICT, "This job posting has passed its application deadline.");
        }
        enforceClosedBookAttemptLimit(actor, v);
        Long resolvedCv = cvs.resolve(actor, requestedCv);
        boolean hasContactSnapshot =
                applicantName != null
                        || applicantEmail != null
                        || applicantPhone != null
                        || applicantNote != null;
        long id =
                hasContactSnapshot
                        ? dao.enroll(
                                actor,
                                version,
                                resolvedCv,
                                1,
                                false,
                                applicantName,
                                applicantEmail,
                                applicantPhone,
                                applicantNote,
                                false)
                        : dao.enroll(actor, version, resolvedCv);
        audit.record(actor, "ENROLLED", "simulation_enrollment", id, Map.of());
        if (recruitmentConsentAccepted) {
            grantApplicationConsents(actor, v);
        }
        if ("CV_ONLY".equals(v.metadata().experienceMode()) && resolvedCv != null) {
            completion.completeIfEligible(actor, id);
        }
        return read(actor, id);
    }

    private static boolean isDeadlineExpired(Instant deadline) {
        if (deadline == null) {
            return false;
        }
        ZoneId vnZone = ZoneId.of("Asia/Ho_Chi_Minh");
        LocalDate todayVn = LocalDate.now(vnZone);
        LocalDate deadlineVn = deadline.atZone(vnZone).toLocalDate();
        LocalDate deadlineUtc = deadline.atZone(ZoneOffset.UTC).toLocalDate();
        if (deadlineVn.isBefore(todayVn)) {
            return true;
        }
        if (deadlineUtc.isBefore(todayVn)) {
            int utcHour = deadline.atZone(ZoneOffset.UTC).getHour();
            return deadline.isBefore(Instant.now()) || utcHour >= 22;
        }
        return false;
    }

    private void grantApplicationConsents(long actor, Version version) {
        if (consents == null || version == null || version.enterpriseId() == null) {
            return;
        }
        consents.grantApplicationConsentsInTransaction(
                actor, CoreValues.id(version.enterpriseId()));
    }

    private static Long resolveRequestedCv(EnrollRequest request) {
        if (request == null) return null;
        if (request.cvId() != null && !request.cvId().isBlank()) {
            return CoreValues.id(request.cvId());
        }
        if (request.cvSubmissionId() != null && !request.cvSubmissionId().isBlank()) {
            return CoreValues.id(request.cvSubmissionId());
        }
        return null;
    }

    private static String sanitizeText(String raw, int maxLen, String field) {
        if (raw == null || raw.isBlank()) return null;
        String clean = raw.strip();
        if (clean.length() > maxLen) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, field + " exceeds " + maxLen + " characters.");
        }
        return clean;
    }

    private static String sanitizeEmail(String raw) {
        String clean = sanitizeText(raw, 255, "applicantEmail");
        if (clean == null) return null;
        if (clean.contains("\r")
                || clean.contains("\n")
                || !clean.contains("@")
                || !clean.contains(".")) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid applicantEmail.");
        }
        return clean;
    }

    @Transactional(readOnly = true)
    public Enrollment read(long actor, long id) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        var e = dao.owned(actor, id, false);
        var v = scenarios.version(e.version(), false);
        if ("SUSPENDED".equals(v.availabilityStatus()))
            throw new ApiException(ErrorCode.FORBIDDEN, "Scenario access is suspended.");
        Set<String> done = dao.finalTasks(id);
        var progress = learning.progress(id, e.version());
        Set<String> accessible =
                progress.stream()
                        .filter(TaskProgress::accessible)
                        .map(TaskProgress::taskId)
                        .collect(java.util.stream.Collectors.toSet());
        var tasks =
                v.tasks().stream()
                        .map(
                                t ->
                                        new Task(
                                                t.id(),
                                                t.position(),
                                                t.title(),
                                                accessible.contains(t.id())
                                                        ? t.workplaceContext()
                                                        : null,
                                                accessible.contains(t.id())
                                                        ? sanitizeTaskInstructions(
                                                                t.taskType(), t.instructions())
                                                        : null,
                                                t.required(),
                                                accessible.contains(t.id())
                                                        ? sanitizeTaskTranslations(
                                                                t.taskType(), t.translations())
                                                        : titleTranslations(t.translations()),
                                                accessible.contains(t.id())
                                                        ? t.definitions()
                                                        : List.of(),
                                                t.resources().stream()
                                                        .filter(
                                                                r ->
                                                                        accessible.contains(t.id())
                                                                                && (!Boolean.FALSE
                                                                                                .equals(
                                                                                                        v.metadata()
                                                                                                                .researchAllowed())
                                                                                        || r
                                                                                                        .externalUrl()
                                                                                                == null)
                                                                                && ("TASK_ACCESS"
                                                                                                .equals(
                                                                                                        r
                                                                                                                .releasePolicy())
                                                                                        || done
                                                                                                .contains(
                                                                                                        t
                                                                                                                .id())))
                                                        .toList(),
                                                List.of(),
                                                null,
                                                t.taskType(),
                                                null))
                        .toList();
        EnrollmentDao.CompanyMetadata company = dao.companyMetadata(e.version());
        String scenarioSlug =
                company != null && company.scenarioSlug() != null
                        ? company.scenarioSlug()
                        : v.slug();
        Metadata publicMeta = scenarios.publicMetadata(v.metadata());
        Metadata effectiveMeta = publicMeta != null ? publicMeta : v.metadata();
        ClosedBookPolicy closedBookPolicy =
                effectiveMeta != null && Boolean.FALSE.equals(effectiveMeta.researchAllowed())
                        ? ClosedBookPolicy.resolve(
                                effectiveMeta.closedBookPolicy(),
                                effectiveMeta.researchAllowed(),
                                effectiveMeta.estimatedMinutes())
                        : null;
        Instant anchor = e.enrolled() != null ? e.enrolled() : e.started();
        Instant deadlineAt =
                closedBookPolicy != null
                                && anchor != null
                                && closedBookPolicy.timeLimitMinutes() != null
                        ? anchor.plusSeconds(closedBookPolicy.timeLimitMinutes() * 60L)
                        : null;
        int interruptionCount = closedBookPolicy != null ? dao.countIntegrityEvents(id) : 0;
        return new Enrollment(
                Long.toString(id),
                v.id(),
                e.status(),
                e.revision(),
                e.enrolled(),
                e.started(),
                e.completed(),
                dao.completionId(id).orElse(null),
                publicMeta,
                tasks,
                dao.required(e.version()),
                dao.finalRequired(id, e.version()),
                "RECRUITMENT".equals(v.metadata().experienceMode())
                        ? "RECRUITMENT"
                        : learning.ordered(e.version()) ? "ORDERED_SELF_REVIEW" : "LEGACY",
                progress,
                e.attemptNumber(),
                e.resubmittedAfterReview(),
                e.applicantName(),
                e.applicantEmail(),
                e.applicantPhone(),
                company == null ? null : company.enterpriseName(),
                company == null ? null : company.enterpriseLogoUrl(),
                scenarioSlug,
                deadlineAt,
                closedBookPolicy,
                interruptionCount);
    }

    private void enforceClosedBookAttemptLimit(long actor, Version v) {
        if (v == null
                || v.metadata() == null
                || !Boolean.FALSE.equals(v.metadata().researchAllowed())) {
            return;
        }
        ClosedBookPolicy policy =
                ClosedBookPolicy.resolve(
                        v.metadata().closedBookPolicy(),
                        v.metadata().researchAllowed(),
                        v.metadata().estimatedMinutes());
        int maxAttempts = policy != null && policy.maxAttempts() != null ? policy.maxAttempts() : 1;
        int existingAttempts = dao.countScenarioAttempts(actor, CoreValues.id(v.scenarioId()));
        if (existingAttempts >= maxAttempts) {
            throw new ApiException(
                    ErrorCode.CONFLICT,
                    "This Closed-Book assessment allows at most " + maxAttempts + " attempt(s).");
        }
    }

    @Transactional
    public void recordIntegrityEvent(long actor, long id, IntegrityEventInput event) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        var enrollment = dao.owned(actor, id, true);
        long task = CoreValues.id(event.taskId());
        if (!dao.restrictedVersion(enrollment.version())
                || learning.progress(id, enrollment.version()).stream()
                        .noneMatch(
                                progress ->
                                        progress.taskId().equals(event.taskId())
                                                && progress.accessible())) {
            throw new NotFoundException("Restricted attempt task is unavailable.");
        }
        dao.recordIntegrityEvent(id, enrollment.version(), task, event);
    }

    @Transactional(readOnly = true)
    public Results results(long actor, long id) {
        var enrollment =
                read(actor, id); // Reuse current actor, ownership and suspended-version checks.
        var tasks =
                enrollment.tasks().stream()
                        .map(
                                t -> {
                                    var submission =
                                            dao.submission(id, CoreValues.id(t.id()), false);
                                    return submission
                                            .map(
                                                    s ->
                                                            new TaskResult(
                                                                    t.id(),
                                                                    s.status(),
                                                                    s.submitted(),
                                                                    "FINAL".equals(s.status())
                                                                                    && "QUIZ"
                                                                                            .equals(
                                                                                                    t
                                                                                                            .taskType())
                                                                                    && !"RECRUITMENT"
                                                                                            .equals(
                                                                                                    enrollment
                                                                                                            .metadata()
                                                                                                            .experienceMode())
                                                                            ? learning.score(s.id())
                                                                            : null,
                                                                    learning.reviewed(s.id())))
                                            .orElseGet(
                                                    () ->
                                                            new TaskResult(
                                                                    t.id(),
                                                                    "NOT_STARTED",
                                                                    null,
                                                                    null,
                                                                    null));
                                })
                        .toList();
        return new Results(
                enrollment.id(),
                tasks,
                dao.practicedSkills(id),
                enrollment.completionId() == null
                        ? null
                        : completions.read(actor, CoreValues.id(enrollment.completionId())));
    }

    private static String sanitizeTaskInstructions(String taskType, String instructions) {
        if (!"SCREENING_QUIZ".equals(taskType) || instructions == null || instructions.isBlank()) {
            return instructions;
        }
        try {
            var root = CoreValues.json(instructions);
            if (!root.isArray()) {
                return instructions;
            }
            var sanitized =
                    com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.arrayNode();
            for (var item : root) {
                if (item.isObject()) {
                    var copy = ((com.fasterxml.jackson.databind.node.ObjectNode) item).deepCopy();
                    copy.remove(List.of("correctOption", "answerKey", "correctAnswer"));
                    sanitized.add(copy);
                } else {
                    sanitized.add(item);
                }
            }
            return CoreValues.write(sanitized);
        } catch (RuntimeException ignored) {
            return instructions;
        }
    }

    private static com.fasterxml.jackson.databind.JsonNode sanitizeTaskTranslations(
            String taskType, com.fasterxml.jackson.databind.JsonNode translations) {
        if (!"SCREENING_QUIZ".equals(taskType)
                || translations == null
                || !translations.isObject()) {
            return translations;
        }
        var copy = ((com.fasterxml.jackson.databind.node.ObjectNode) translations).deepCopy();
        copy.fields()
                .forEachRemaining(
                        entry -> {
                            if (entry.getValue().isObject()) {
                                var langNode =
                                        (com.fasterxml.jackson.databind.node.ObjectNode)
                                                entry.getValue();
                                if (langNode.hasNonNull("instructions")
                                        && langNode.get("instructions").isTextual()) {
                                    langNode.put(
                                            "instructions",
                                            sanitizeTaskInstructions(
                                                    taskType,
                                                    langNode.get("instructions").asText()));
                                }
                            }
                        });
        return copy;
    }

    private com.fasterxml.jackson.databind.JsonNode titleTranslations(
            com.fasterxml.jackson.databind.JsonNode translations) {
        var safe = com.fasterxml.jackson.databind.node.JsonNodeFactory.instance.objectNode();
        translations
                .fields()
                .forEachRemaining(
                        entry -> {
                            var title = entry.getValue().get("title");
                            if (title != null) safe.putObject(entry.getKey()).set("title", title);
                        });
        return safe;
    }

    @Transactional(readOnly = true)
    public List<Enrollment> list(long actor, long after, int limit) {
        return list(actor, after, limit, null);
    }

    @Transactional(readOnly = true)
    public List<Enrollment> list(long actor, long after, int limit, Long scenarioVersionId) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return dao.list(actor, after, Math.max(1, Math.min(limit, 100)), scenarioVersionId).stream()
                .map(id -> read(actor, id))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<Enrollment> listRecent(long actor, int limit) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return dao.listRecent(actor, Math.max(1, Math.min(limit, 50))).stream()
                .map(id -> read(actor, id))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<Participation> readOwned(long actor, int limit) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return dao.participation(actor, Math.max(1, Math.min(limit, 100)));
    }

    @Transactional(readOnly = true)
    public List<Completion> completions(long actor) {
        ActorAccess.requireRole(actors.requireId(actor), "STUDENT");
        return completions.list(actor);
    }
}
