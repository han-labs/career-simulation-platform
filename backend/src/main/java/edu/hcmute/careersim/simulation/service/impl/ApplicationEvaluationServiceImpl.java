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
import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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
        var context = dao.loadOwnedContext(enrollmentId, enterpriseId);
        // Auto-record REVIEWING milestone when HR opens Candidate Evaluation
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        var cachedOpt = dao.findByEnrollment(enrollmentId, context);
        if (cachedOpt.isPresent()) {
            ApplicationEvaluation cached = cachedOpt.get();
            if (!needsRecompute(cached, context)) {
                return cached;
            }
        }
        return generateAndPersist(context);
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
        var context = dao.loadOwnedContext(enrollmentId, enterpriseId);
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        if (dao.findByEnrollment(enrollmentId, context).isEmpty()) {
            generateAndPersist(context);
        }
        String draft = ai.draftFeedback(context.targetRole(), request.hrDecision());
        return dao.updateDecisionAndEmail(
                enrollmentId, draft, request.hrDecision(), null, null, null, context);
    }

    @Override
    @Transactional
    public ApplicationEvaluation saveFeedback(
            long actor, long enrollmentId, SaveFeedbackRequest request) {
        long enterpriseId = requireEnterpriseActor(actor, true);
        var context = dao.loadOwnedContext(enrollmentId, enterpriseId);
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        if (dao.findByEnrollment(enrollmentId, context).isEmpty()) {
            generateAndPersist(context);
        }
        Instant sentAt = request.sendEmail() ? Instant.now() : null;
        return dao.updateDecisionAndEmail(
                enrollmentId,
                request.feedbackText().strip(),
                request.hrDecision(),
                sentAt,
                null,
                null,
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
        var context = dao.loadOwnedContext(enrollmentId, enterpriseId);
        dao.recordStageIfAbsent(enrollmentId, ApplicationReviewStage.REVIEWING, actor);
        if (dao.findByEnrollment(enrollmentId, context).isEmpty()) {
            generateAndPersist(context);
        }

        String feedback = request.feedbackText().strip();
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
        return dao.upsert(eval, context);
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
