package edu.hcmute.careersim.simulation.service.impl;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.adapter.ApplicationEvaluationAiAdapter;
import edu.hcmute.careersim.simulation.dao.ApplicationEvaluationDao;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import edu.hcmute.careersim.simulation.service.ApplicationEvaluationService;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ApplicationEvaluationServiceImpl implements ApplicationEvaluationService {
    private final ActorAccess actors;
    private final EnterpriseAccess enterprise;
    private final ApplicationEvaluationDao dao;
    private final ApplicationEvaluationAiAdapter ai;

    @Override
    @Transactional
    public ApplicationEvaluation getOrEvaluate(long actor, long enrollmentId) {
        ActorAccess.requireRole(actors.requireId(actor), "ENTERPRISE");
        var membership = enterprise.mine(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());
        enterprise.requireMember(actor, enterpriseId);
        var context = dao.loadOwnedContext(enrollmentId, enterpriseId);
        return dao.findByEnrollment(enrollmentId)
                .orElseGet(
                        () ->
                                dao.upsert(
                                        ai.evaluate(
                                                Long.toString(enrollmentId),
                                                context.targetRole(),
                                                context.jobDescription(),
                                                context.workSampleText(),
                                                context.rubricJson())));
    }

    @Override
    @Transactional
    public ApplicationEvaluation draftFeedback(
            long actor, long enrollmentId, FeedbackDraftRequest request) {
        ActorAccess.requireRole(actors.lock(actor), "ENTERPRISE");
        var membership = enterprise.mine(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());
        enterprise.requireMember(actor, enterpriseId);
        var context = dao.loadOwnedContext(enrollmentId, enterpriseId);
        if (dao.findByEnrollment(enrollmentId).isEmpty()) {
            getOrEvaluate(actor, enrollmentId);
        }
        String draft = ai.draftFeedback(context.targetRole(), request.hrDecision());
        return dao.updateFeedback(enrollmentId, draft, request.hrDecision(), null);
    }

    @Override
    @Transactional
    public ApplicationEvaluation saveFeedback(
            long actor, long enrollmentId, SaveFeedbackRequest request) {
        ActorAccess.requireRole(actors.lock(actor), "ENTERPRISE");
        var membership = enterprise.mine(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());
        enterprise.requireMember(actor, enterpriseId);
        dao.loadOwnedContext(enrollmentId, enterpriseId);
        if (dao.findByEnrollment(enrollmentId).isEmpty()) {
            getOrEvaluate(actor, enrollmentId);
        }
        Instant sentAt = request.sendEmail() ? Instant.now() : null;
        return dao.updateFeedback(
                enrollmentId, request.feedbackText().strip(), request.hrDecision(), sentAt);
    }
}
