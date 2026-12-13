package edu.hcmute.careersim.guidance.recommendation.service;

import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.*;

public interface JobRecommendationService {
    RecommendationFeed recommendForStudent(
            long studentId, int limit, boolean refreshAi, String queryFilter);

    JobFitPreview fitPreview(long studentId, String slug);

    RecommendationFeed sandboxRecommend(int limit, String queryFilter);
}
