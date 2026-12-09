package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;

public interface ApplicationEvaluationService {
    ApplicationEvaluation getOrEvaluate(long actor, long enrollmentId);

    ApplicationEvaluation draftFeedback(
            long actor, long enrollmentId, FeedbackDraftRequest request);

    ApplicationEvaluation saveFeedback(long actor, long enrollmentId, SaveFeedbackRequest request);
}
