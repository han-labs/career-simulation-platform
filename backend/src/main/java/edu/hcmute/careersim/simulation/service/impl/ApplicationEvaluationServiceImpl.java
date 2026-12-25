package edu.hcmute.careersim.simulation.service.impl;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchCommand;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.adapter.ApplicationEvaluationAiAdapter;
import edu.hcmute.careersim.simulation.dao.ApplicationEvaluationDao;
import edu.hcmute.careersim.simulation.dao.ApplicationEvaluationDao.EnrollmentContext;
import edu.hcmute.careersim.simulation.dao.CandidateNotificationDao;
import edu.hcmute.careersim.simulation.dao.RecruitmentDao;
import edu.hcmute.careersim.simulation.domain.ApplicationReviewStage;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import edu.hcmute.careersim.simulation.service.ApplicationEvaluationService;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
public class ApplicationEvaluationServiceImpl implements ApplicationEvaluationService {
    private static final Logger log =
            LoggerFactory.getLogger(ApplicationEvaluationServiceImpl.class);
    private static final int MAX_CV_TEXT_CHARS = 15_000;
    private static final int MAX_DELIVERABLE_TEXT_CHARS = 6_000;
    private static final int MAX_WORK_SAMPLE_TOTAL_CHARS = 18_000;
    private static final Set<String> TEXT_EXTENSIONS =
            Set.of(
                    ".txt",
                    ".md",
                    ".markdown",
                    ".py",
                    ".java",
                    ".js",
                    ".ts",
                    ".jsx",
                    ".tsx",
                    ".sql",
                    ".json",
                    ".csv",
                    ".yml",
                    ".yaml",
                    ".xml",
                    ".html",
                    ".css",
                    ".sh",
                    ".go",
                    ".rs",
                    ".kt",
                    ".c",
                    ".cpp",
                    ".h");

    private final ActorAccess actors;
    private final EnterpriseAccess enterprise;
    private final ApplicationEvaluationDao dao;
    private final ApplicationEvaluationAiAdapter ai;
    private final FileAssetService fileAssets;
    private final EnterpriseEmailDispatchAccess emailDispatch;
    private final CandidateNotificationDao notifications;
    private final RecruitmentDao recruitment;
    private final AuditWriter audit;
    private final PlatformTransactionManager transactionManager;

    @Override
    @Transactional
    public ApplicationEvaluation getOrEvaluate(long actor, long enrollmentId) {
        long enterpriseId = requireEnterpriseActor(actor, false);
        var context = enrichWorkSample(dao.loadOwnedContext(enrollmentId, enterpriseId));
        // Auto-record REVIEWING milestone when HR opens Candidate Evaluation
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        var cachedOpt = dao.findByEnrollment(enrollmentId, context);
        if (cachedOpt.isPresent()) {
            ApplicationEvaluation cached = cachedOpt.get();
            if (!needsRecompute(cached, context)) {
                return attachIntegrityAlert(cached, context);
            }
        }
        return generateAndPersist(context);
    }

    private static ApplicationEvaluation attachIntegrityAlert(
            ApplicationEvaluation eval, EnrollmentContext context) {
        if (eval == null
                || eval.integrityAlert() != null
                || context == null
                || context.integrityAlert() == null) {
            return eval;
        }
        return new ApplicationEvaluation(
                eval.enrollmentId(),
                eval.cvMatchPercent(),
                eval.cvMatchBreakdown(),
                eval.objectiveWorkSummary(),
                eval.rubricAssessment(),
                eval.suggestedInterviewQuestions(),
                eval.feedbackDraft(),
                eval.hrDecision(),
                eval.feedbackSentAt(),
                eval.provenance(),
                eval.updatedAt(),
                eval.fitSignal(),
                eval.fitSummary(),
                eval.workTakeaway(),
                eval.quizTakeaway(),
                eval.quizAnswers(),
                eval.originalWorkSample(),
                eval.hasCv(),
                eval.cvFileName(),
                eval.emailDeliveryStatus(),
                eval.emailDeliveryError(),
                eval.cvMatchDetails(),
                eval.rubricWeightedScore(),
                eval.workExecutiveSummary(),
                eval.quizSummary(),
                context.integrityAlert());
    }

    private boolean needsRecompute(ApplicationEvaluation cached, EnrollmentContext context) {
        if (cached.fitSignal() == null
                || cached.fitSignal().isBlank()
                || cached.fitSummary() == null
                || cached.fitSummary().isBlank()) {
            return true;
        }
        if (cached.cvMatchDetails() == null) {
            return true;
        }
        if (cached.rubricWeightedScore() == null
                && context.rubricJson() != null
                && !context.rubricJson().isBlank()
                && !"[]".equals(context.rubricJson().strip())) {
            return true;
        }
        if (cached.quizSummary() == null
                && context.quizAnswers() != null
                && !context.quizAnswers().isEmpty()) {
            return true;
        }
        if (ai.hasStaleNonAnswerInflation(
                cached, context.originalWorkSample(), context.workSampleText())) {
            return true;
        }
        if (ai.hasStaleQuizVerdicts(cached, context.quizAnswers())) {
            return true;
        }
        if (context.cvFileId() == null) {
            return false;
        }
        if (cached.cvMatchPercent() == null) {
            return true;
        }
        if (cached.cvMatchPercent() == 0 && "FALLBACK".equalsIgnoreCase(cached.provenance())) {
            String cvText = extractCvEvidenceText(context);
            return ai.estimateDeterministicCvMatch(
                            context.jdSkills(), context.jobDescription(), cvText)
                    > 0;
        }
        return false;
    }

    @Override
    @Transactional(readOnly = true)
    public FileAssetService.Download readApplicationCv(long actor, long enrollmentId) {
        long enterpriseId = requireEnterpriseActor(actor, false);
        long fileId = dao.requireCvFileId(enrollmentId, enterpriseId);
        return fileAssets.readAssociated(fileId);
    }

    @Override
    @Transactional
    public ApplicationEvaluation draftFeedback(
            long actor, long enrollmentId, FeedbackDraftRequest request) {
        long enterpriseId = requireEnterpriseActor(actor, true);
        var context = enrichWorkSample(dao.loadOwnedContext(enrollmentId, enterpriseId));
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        var currentOpt = dao.findByEnrollment(enrollmentId, context);
        ApplicationEvaluation evaluation = currentOpt.orElseGet(() -> generateAndPersist(context));
        String draft = ai.draftFeedback(context.targetRole(), request.hrDecision(), evaluation);
        return dao.updateDecisionAndEmail(
                enrollmentId, draft, request.hrDecision(), null, null, null, context);
    }

    @Override
    @Transactional
    public ApplicationEvaluation saveFeedback(
            long actor, long enrollmentId, SaveFeedbackRequest request) {
        long enterpriseId = requireEnterpriseActor(actor, true);
        var context = enrichWorkSample(dao.loadOwnedContext(enrollmentId, enterpriseId));
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        var currentOpt = dao.findByEnrollment(enrollmentId, context);
        if (currentOpt.isEmpty()) {
            currentOpt = Optional.of(generateAndPersist(context));
        }
        String feedback = request.feedbackText() == null ? "" : request.feedbackText().strip();
        String effDecision =
                request.hrDecision() != null ? request.hrDecision() : currentOpt.get().hrDecision();
        Instant sentAt = null;
        String emailStatus = "IN_APP_ONLY";
        String emailError = null;
        if (request.sendEmail()) {
            String templateType = "NOT_SUITABLE".equals(effDecision) ? "REJECT" : "INVITE";
            boolean neutralDecision =
                    !"SHORTLISTED".equals(effDecision) && !"NOT_SUITABLE".equals(effDecision);
            String customSubject =
                    neutralDecision
                            ? "Feedback on your {{jobTitle}} application at {{companyName}}"
                            : null;
            String customBody =
                    neutralDecision
                            ? "Hi {{candidateName}},\n\n{{feedback}}\n\nBest regards,\n{{companyName}}"
                            : null;
            var dispatchResult =
                    emailDispatch.dispatchDecisionEmail(
                            new DispatchCommand(
                                    enterpriseId,
                                    templateType,
                                    context.candidateEmail(),
                                    context.candidateName(),
                                    context.scenarioTitle(),
                                    context.companyName(),
                                    feedback,
                                    null,
                                    customSubject,
                                    customBody));
            emailStatus = dispatchResult.status();
            emailError = dispatchResult.error();
            if ("SENT".equals(emailStatus)) {
                sentAt = Instant.now();
            }
        }
        return dao.updateDecisionAndEmail(
                enrollmentId,
                feedback,
                request.hrDecision(),
                sentAt,
                emailStatus,
                emailError,
                context);
    }

    @Override
    @Transactional
    public StageUpdateResult updateStage(
            long actor, long enrollmentId, StageUpdateRequest request) {
        long enterpriseId = requireEnterpriseActor(actor, true);
        if (!recruitment.lockActiveMember(actor, enterpriseId)) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        dao.loadOwnedContext(enrollmentId, enterpriseId);
        ApplicationReviewStage stage = ApplicationReviewStage.valueOf(request.stage());
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        if (stage == ApplicationReviewStage.INVITED
                || stage == ApplicationReviewStage.NOT_SUITABLE) {
            dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWED, actor);
        }
        if (stage != ApplicationReviewStage.REVIEWING) {
            dao.recordStageIfAbsent(enrollmentId, stage, actor);
        }
        return dao.stageSummary(enrollmentId, stage.name());
    }

    @Override
    @Transactional
    public ApplicationDecisionResult decide(
            long actor, long enrollmentId, ApplicationDecisionRequest request) {
        return decideSingleInternal(actor, enrollmentId, request);
    }

    @Override
    public BulkDecisionResponse bulkDecide(long actor, BulkDecisionRequest request) {
        long enterpriseId = requireEnterpriseActor(actor, false);
        boolean skipAlreadyDecided =
                request.skipAlreadyDecided() == null || request.skipAlreadyDecided();
        var results = new ArrayList<BulkDecisionItemResult>(request.enrollmentIds().size());
        int succeeded = 0;
        int skipped = 0;
        int failed = 0;

        var txTemplate = new TransactionTemplate(transactionManager);
        txTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);

        for (String rawId : request.enrollmentIds()) {
            try {
                long enrollmentId = CoreValues.id(rawId);
                if (skipAlreadyDecided) {
                    var existingStatus = dao.findDecisionStatus(enrollmentId, enterpriseId);
                    if (existingStatus.isPresent()) {
                        var status = existingStatus.get();
                        boolean decided =
                                "SHORTLISTED".equals(status.hrDecision())
                                        || "NOT_SUITABLE".equals(status.hrDecision());
                        if (decided && !status.resubmittedAfterReview()) {
                            skipped++;
                            results.add(
                                    new BulkDecisionItemResult(
                                            rawId,
                                            true,
                                            "SKIPPED_ALREADY_DECIDED",
                                            "SKIPPED",
                                            "Already decided earlier (skipped by safe mode)"));
                            continue;
                        }
                    }
                }
                var itemDecision =
                        new ApplicationDecisionRequest(
                                request.decision(),
                                request.feedbackText(),
                                request.sendEmail(),
                                request.templateId(),
                                request.customSubject(),
                                request.customBody());
                ApplicationDecisionResult single =
                        txTemplate.execute(
                                status -> decideSingleInternal(actor, enrollmentId, itemDecision));
                succeeded++;
                results.add(
                        new BulkDecisionItemResult(
                                rawId,
                                true,
                                single == null ? request.decision() : single.hrDecision(),
                                single == null ? "IN_APP_ONLY" : single.emailStatus(),
                                single != null && single.emailError() != null
                                        ? single.emailError()
                                        : "Decision applied."));
            } catch (Exception ex) {
                failed++;
                results.add(
                        new BulkDecisionItemResult(
                                rawId,
                                false,
                                "ERROR",
                                null,
                                ex.getMessage() == null
                                        ? "Unable to process candidate."
                                        : ex.getMessage()));
            }
        }
        final int finalSucceeded = succeeded;
        final int finalSkipped = skipped;
        txTemplate.executeWithoutResult(
                status ->
                        audit.record(
                                actor,
                                "APPLICATION_BULK_DECISION",
                                "enterprise",
                                enterpriseId,
                                Map.of(
                                        "status",
                                        request.decision(),
                                        "count",
                                        finalSucceeded,
                                        "reason",
                                        "skipped:"
                                                + finalSkipped
                                                + ",override:"
                                                + (!skipAlreadyDecided))));
        return new BulkDecisionResponse(
                request.enrollmentIds().size(), succeeded, skipped, failed, List.copyOf(results));
    }

    private ApplicationDecisionResult decideSingleInternal(
            long actor, long enrollmentId, ApplicationDecisionRequest request) {
        long enterpriseId = requireEnterpriseActor(actor, true);
        if (!recruitment.lockActiveMember(actor, enterpriseId)) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        var context = enrichWorkSample(dao.loadOwnedContext(enrollmentId, enterpriseId));
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        if (dao.findByEnrollment(enrollmentId, context).isEmpty()) {
            generateAndPersist(context);
        }

        String feedback = request.feedbackText() == null ? "" : request.feedbackText().strip();
        boolean invite = "SHORTLISTED".equals(request.decision());
        String templateType = invite ? "INVITE" : "REJECT";
        Long templateId =
                request.templateId() == null || request.templateId().isBlank()
                        ? null
                        : CoreValues.id(request.templateId());

        var dispatchResult =
                emailDispatch.dispatchDecisionEmail(
                        new DispatchCommand(
                                enterpriseId,
                                templateType,
                                request.sendEmail() ? context.candidateEmail() : null,
                                context.candidateName(),
                                context.scenarioTitle(),
                                context.companyName(),
                                feedback,
                                templateId,
                                request.customSubject(),
                                request.customBody()));

        String emailStatus = request.sendEmail() ? dispatchResult.status() : "IN_APP_ONLY";
        String emailError = request.sendEmail() ? dispatchResult.error() : null;
        String storedFeedback =
                dispatchResult.resolvedBody() != null && !dispatchResult.resolvedBody().isBlank()
                        ? dispatchResult.resolvedBody()
                        : feedback;

        ApplicationEvaluation updatedEval =
                dao.updateDecisionAndEmail(
                        enrollmentId,
                        storedFeedback,
                        request.decision(),
                        Instant.now(),
                        emailStatus,
                        emailError,
                        context);

        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWED, actor);
        ApplicationReviewStage decisionStage =
                invite ? ApplicationReviewStage.INVITED : ApplicationReviewStage.NOT_SUITABLE;
        dao.recordStageIfAbsent(enrollmentId, decisionStage, actor);

        if (invite && context.candidateEmail() != null) {
            dao.syncInvitationForDecision(
                    enterpriseId,
                    context.studentId(),
                    context.completionId(),
                    dispatchResult.resolvedSubject(),
                    dispatchResult.resolvedBody(),
                    "SENT".equals(emailStatus));
        }

        var notification =
                notifications.create(
                        context.studentId(),
                        enterpriseId,
                        enrollmentId,
                        invite ? "APPLICATION_INVITE" : "APPLICATION_REJECT",
                        dispatchResult.resolvedSubject(),
                        dispatchResult.resolvedBody(),
                        context.companyName(),
                        context.scenarioTitle(),
                        emailStatus);

        audit.record(
                actor,
                "APPLICATION_DECISION_SENT",
                "simulation_enrollment",
                enrollmentId,
                Map.of("status", request.decision() + ":" + emailStatus));

        return new ApplicationDecisionResult(
                Long.toString(enrollmentId),
                request.decision(),
                decisionStage.name(),
                emailStatus,
                emailError,
                notification.id(),
                updatedEval);
    }

    private EnrollmentContext enrichWorkSample(EnrollmentContext context) {
        if (context == null
                || context.originalWorkSample() == null
                || context.originalWorkSample().isEmpty()) {
            return context;
        }
        List<SubmittedTaskEvidence> enrichedTasks =
                new ArrayList<>(context.originalWorkSample().size());
        List<String> extractedSections = new ArrayList<>();
        for (SubmittedTaskEvidence task : context.originalWorkSample()) {
            List<DeliverableEvidence> rawDeliverables =
                    task.deliverables() == null ? List.of() : task.deliverables();
            List<DeliverableEvidence> enrichedDeliverables =
                    new ArrayList<>(rawDeliverables.size());
            for (DeliverableEvidence d : rawDeliverables) {
                DeliverableEvidence enriched = inspectDeliverable(d);
                enrichedDeliverables.add(enriched);
                if ("EXTRACTED_TEXT".equals(enriched.inspectionStatus())
                        || "BINARY_MANUAL_REVIEW".equals(enriched.inspectionStatus())) {
                    String content = enriched.contentText();
                    if (content != null && !content.isBlank()) {
                        extractedSections.add(
                                "[Deliverable: "
                                        + task.taskTitle()
                                        + " / "
                                        + d.definitionName()
                                        + " ("
                                        + enriched.inspectionStatus()
                                        + ")]:\n"
                                        + content);
                    }
                }
            }
            enrichedTasks.add(
                    new SubmittedTaskEvidence(
                            task.taskId(),
                            task.position(),
                            task.taskTitle(),
                            task.taskType(),
                            List.copyOf(enrichedDeliverables)));
        }
        String baseWork = context.workSampleText() == null ? "" : context.workSampleText();
        String combinedWork =
                extractedSections.isEmpty()
                        ? baseWork
                        : (baseWork.isBlank()
                                ? String.join("\n\n", extractedSections)
                                : baseWork + "\n\n" + String.join("\n\n", extractedSections));
        if (combinedWork.length() > MAX_WORK_SAMPLE_TOTAL_CHARS) {
            combinedWork = combinedWork.substring(0, MAX_WORK_SAMPLE_TOTAL_CHARS);
        }
        return new EnrollmentContext(
                context.enrollmentId(),
                context.enterpriseId(),
                context.studentId(),
                context.scenarioVersionId(),
                context.scenarioTitle(),
                context.companyName(),
                context.targetRole(),
                context.experienceMode(),
                context.jdSkills(),
                context.jobDescription(),
                context.rubricJson(),
                context.cvFileId(),
                context.cvFileName(),
                context.candidateName(),
                context.candidateEmail(),
                context.completionId(),
                context.candidateProfileSummary(),
                List.copyOf(enrichedTasks),
                context.quizAnswers(),
                combinedWork,
                context.integrityAlert());
    }

    private DeliverableEvidence inspectDeliverable(DeliverableEvidence d) {
        if (d.fileAssetId() != null && !d.fileAssetId().isBlank()) {
            String fallbackName =
                    d.fileName() != null && !d.fileName().isBlank()
                            ? d.fileName()
                            : "file-" + d.fileAssetId();
            String fallbackMime =
                    d.mimeType() != null && !d.mimeType().isBlank()
                            ? d.mimeType()
                            : "application/octet-stream";
            try {
                var download = fileAssets.readAssociated(CoreValues.id(d.fileAssetId()));
                String fileName =
                        d.fileName() != null && !d.fileName().isBlank()
                                ? d.fileName()
                                : (download.asset().originalName() != null
                                        ? download.asset().originalName()
                                        : fallbackName);
                String rawMime =
                        d.mimeType() != null && !d.mimeType().isBlank()
                                ? d.mimeType()
                                : (download.asset().mimeType() != null
                                        ? download.asset().mimeType()
                                        : fallbackMime);
                String mime = rawMime.toLowerCase(Locale.ROOT);
                String lowerName = fileName.toLowerCase(Locale.ROOT);
                byte[] bytes = download.bytes();
                if (mime.contains("pdf") || lowerName.endsWith(".pdf")) {
                    String pdfText = extractPdfDeliverableText(bytes, fileName);
                    if (!pdfText.isBlank()) {
                        return new DeliverableEvidence(
                                d.definitionName(),
                                d.format(),
                                capDeliverableText(pdfText),
                                d.contentUrl(),
                                d.fileAssetId(),
                                fileName,
                                rawMime,
                                "EXTRACTED_TEXT");
                    }
                    return new DeliverableEvidence(
                            d.definitionName(),
                            d.format(),
                            "[Attached PDF has no extractable text: "
                                    + fileName
                                    + " ("
                                    + rawMime
                                    + ") — requires manual HR inspection]",
                            d.contentUrl(),
                            d.fileAssetId(),
                            fileName,
                            rawMime,
                            "BINARY_MANUAL_REVIEW");
                }
                if (isTextLikeDeliverable(mime, lowerName, bytes)) {
                    String decoded =
                            normalizeDeliverableText(new String(bytes, StandardCharsets.UTF_8));
                    if (!decoded.isBlank()) {
                        return new DeliverableEvidence(
                                d.definitionName(),
                                d.format(),
                                capDeliverableText(decoded),
                                d.contentUrl(),
                                d.fileAssetId(),
                                fileName,
                                rawMime,
                                "EXTRACTED_TEXT");
                    }
                }
                return new DeliverableEvidence(
                        d.definitionName(),
                        d.format(),
                        "[Attached binary file: "
                                + fileName
                                + " ("
                                + rawMime
                                + ") — requires manual HR inspection]",
                        d.contentUrl(),
                        d.fileAssetId(),
                        fileName,
                        rawMime,
                        "BINARY_MANUAL_REVIEW");
            } catch (Exception ex) {
                log.warn(
                        "Unable to inspect FILE deliverable assetId={}: {}",
                        d.fileAssetId(),
                        ex.getMessage());
                return new DeliverableEvidence(
                        d.definitionName(),
                        d.format(),
                        "[Attached file unavailable for automated text extraction: "
                                + fallbackName
                                + " ("
                                + fallbackMime
                                + ") — requires manual HR inspection]",
                        d.contentUrl(),
                        d.fileAssetId(),
                        d.fileName(),
                        d.mimeType(),
                        "BINARY_MANUAL_REVIEW");
            }
        }
        if ("URL".equalsIgnoreCase(d.format())
                || (d.contentUrl() != null
                        && !d.contentUrl().isBlank()
                        && (d.contentText() == null || d.contentText().isBlank()))) {
            return new DeliverableEvidence(
                    d.definitionName(),
                    d.format(),
                    d.contentText(),
                    d.contentUrl(),
                    d.fileAssetId(),
                    d.fileName(),
                    d.mimeType(),
                    "URL_REFERENCE");
        }
        if ("FILE".equalsIgnoreCase(d.format())) {
            String status =
                    d.contentText() != null && !d.contentText().isBlank()
                            ? "EXTRACTED_TEXT"
                            : "BINARY_MANUAL_REVIEW";
            return new DeliverableEvidence(
                    d.definitionName(),
                    d.format(),
                    d.contentText(),
                    d.contentUrl(),
                    d.fileAssetId(),
                    d.fileName(),
                    d.mimeType(),
                    status);
        }
        return new DeliverableEvidence(
                d.definitionName(),
                d.format(),
                d.contentText(),
                d.contentUrl(),
                d.fileAssetId(),
                d.fileName(),
                d.mimeType(),
                "TEXT_INLINE");
    }

    private String extractPdfDeliverableText(byte[] bytes, String fileName) {
        if (bytes == null || bytes.length == 0) {
            return "";
        }
        try (PDDocument doc = Loader.loadPDF(bytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            return normalizeDeliverableText(stripper.getText(doc));
        } catch (Exception ex) {
            log.warn(
                    "Unable to extract PDF text from deliverable {}: {}",
                    fileName,
                    ex.getMessage());
            return "";
        }
    }

    private static boolean isTextLikeDeliverable(String mime, String lowerName, byte[] bytes) {
        if (bytes == null || bytes.length == 0) {
            return false;
        }
        int checkLen = Math.min(bytes.length, 4096);
        for (int i = 0; i < checkLen; i++) {
            if (bytes[i] == 0) {
                return false;
            }
        }
        if (mime.startsWith("text/")
                || "application/json".equals(mime)
                || "application/xml".equals(mime)
                || "application/x-yaml".equals(mime)
                || "application/yaml".equals(mime)
                || "application/javascript".equals(mime)
                || "application/x-python-code".equals(mime)
                || "application/sql".equals(mime)) {
            return true;
        }
        for (String ext : TEXT_EXTENSIONS) {
            if (lowerName.endsWith(ext)) {
                return true;
            }
        }
        return false;
    }

    private static String normalizeDeliverableText(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        return Normalizer.normalize(raw, Normalizer.Form.NFKC)
                .replace('\u00A0', ' ')
                .replace("\r\n", "\n")
                .replace('\r', '\n')
                .replaceAll("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]", "")
                .strip();
    }

    private static String capDeliverableText(String text) {
        return text.length() <= MAX_DELIVERABLE_TEXT_CHARS
                ? text
                : text.substring(0, MAX_DELIVERABLE_TEXT_CHARS);
    }

    private ApplicationEvaluation generateAndPersist(EnrollmentContext context) {
        String cvText = extractCvEvidenceText(context);
        ApplicationEvaluation eval =
                ai.evaluateRich(
                        Long.toString(context.enrollmentId()),
                        context.targetRole(),
                        context.experienceMode(),
                        context.jdSkills(),
                        context.jobDescription(),
                        cvText,
                        context.workSampleText(),
                        context.rubricJson(),
                        context.quizAnswers(),
                        context.originalWorkSample(),
                        context.cvFileId() != null,
                        context.cvFileName(),
                        context.enterpriseId());
        return attachIntegrityAlert(dao.upsert(eval, context), context);
    }

    private String extractCvEvidenceText(EnrollmentContext context) {
        String profileSummary =
                context.candidateProfileSummary() == null
                        ? ""
                        : context.candidateProfileSummary().strip();
        if (context.cvFileId() != null) {
            try {
                var download = fileAssets.readAssociated(context.cvFileId());
                String mime =
                        download.asset().mimeType() == null
                                ? ""
                                : download.asset().mimeType().toLowerCase(Locale.ROOT);
                if (mime.contains("pdf")
                        || mime.isBlank()
                        || "application/octet-stream".equals(mime)) {
                    try (PDDocument doc = Loader.loadPDF(download.bytes())) {
                        PDFTextStripper stripper = new PDFTextStripper();
                        stripper.setSortByPosition(true);
                        String rawText = stripper.getText(doc);
                        String normalized = normalizeExtractedText(rawText);
                        if (!normalized.isBlank()) {
                            String combined =
                                    normalized.length() < 40 && !profileSummary.isBlank()
                                            ? normalized + "\n" + profileSummary
                                            : normalized;
                            return combined.length() <= MAX_CV_TEXT_CHARS
                                    ? combined
                                    : combined.substring(0, MAX_CV_TEXT_CHARS);
                        }
                    }
                }
            } catch (Exception ex) {
                log.warn(
                        "Unable to extract PDF text for cvFileId={}: {}",
                        context.cvFileId(),
                        ex.getMessage());
            }
        }
        return profileSummary;
    }

    private static String normalizeExtractedText(String raw) {
        if (raw == null || raw.isBlank()) return "";
        return Normalizer.normalize(raw, Normalizer.Form.NFKC)
                .replace('\u00A0', ' ')
                .replaceAll("[\\t\\x0B\\f\\r]+", " ")
                .replaceAll(" +", " ")
                .strip();
    }

    private long requireEnterpriseActor(long actor, boolean lock) {
        ActorAccess.requireRole(lock ? actors.lock(actor) : actors.requireId(actor), "ENTERPRISE");
        var membership = enterprise.mine(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());
        enterprise.requireMember(actor, enterpriseId);
        return enterpriseId;
    }
}
