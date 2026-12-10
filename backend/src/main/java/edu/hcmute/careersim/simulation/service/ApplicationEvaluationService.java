package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;

public interface ApplicationEvaluationService {
    ApplicationEvaluation getOrEvaluate(long actor, long enrollmentId);

    FileAssetService.Download readApplicationCv(long actor, long enrollmentId);

    ApplicationEvaluation draftFeedback(
            long actor, long enrollmentId, FeedbackDraftRequest request);

    ApplicationEvaluation saveFeedback(long actor, long enrollmentId, SaveFeedbackRequest request);

    StageUpdateResult updateStage(long actor, long enrollmentId, StageUpdateRequest request);

    ApplicationDecisionResult decide(
            long actor, long enrollmentId, ApplicationDecisionRequest request);

    BulkDecisionResponse bulkDecide(long actor, BulkDecisionRequest request);
}
