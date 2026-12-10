package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dao.ApplicationTrackingDao;
import edu.hcmute.careersim.simulation.dao.RecruitmentDao;
import edu.hcmute.careersim.simulation.domain.ApplicationReviewStage;
import edu.hcmute.careersim.simulation.dto.ApplicationTrackingContracts.Page;
import edu.hcmute.careersim.simulation.dto.ApplicationTrackingContracts.Review;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ApplicationTrackingService {
    private static final int PAGE_SIZE = 20;
    private final ActorAccess actors;
    private final EnterpriseAccess enterprises;
    private final ApplicationTrackingDao dao;
    private final RecruitmentDao recruitment;

    @Transactional(readOnly = true)
    public Page applications(long student, long before) {
        ActorAccess.requireRole(actors.requireId(student), "STUDENT");
        var rows = dao.applications(student, before, PAGE_SIZE + 1);
        var items = List.copyOf(rows.subList(0, Math.min(PAGE_SIZE, rows.size())));
        return new Page(
                items, rows.size() > PAGE_SIZE ? items.get(PAGE_SIZE - 1).reference() : null);
    }

    @Transactional(readOnly = true)
    public Review review(long actor, long enterprise, long enrollment) {
        enterprises.requireMember(actor, enterprise);
        requireSharedStudent(enterprise, enrollment);
        return dao.review(enrollment);
    }

    @Transactional
    public Review update(long actor, long enterprise, long enrollment, String value) {
        enterprises.requireMember(actor, enterprise);
        if (!recruitment.lockActiveMember(actor, enterprise))
            throw new ApiException(ErrorCode.FORBIDDEN);
        var stage =
                switch (value == null ? "" : value) {
                    case "REVIEWING" -> ApplicationReviewStage.REVIEWING;
                    case "REVIEWED" -> ApplicationReviewStage.REVIEWED;
                    case "INVITED" -> ApplicationReviewStage.INVITED;
                    case "NOT_SUITABLE" -> ApplicationReviewStage.NOT_SUITABLE;
                    default ->
                            throw new ApiException(
                                    ErrorCode.DOMAIN_VALIDATION, "Invalid review stage.");
                };
        // Consent changes take this same actor lock. Check sharing again after acquiring it.
        long student = requireSharedStudent(enterprise, enrollment);
        ActorAccess.requireRole(actors.lock(student), "STUDENT");
        requireSharedStudent(enterprise, enrollment);
        var previous = dao.review(enrollment);
        if (stage == ApplicationReviewStage.REVIEWING && previous.reviewStartedAt() != null
                || stage == ApplicationReviewStage.REVIEWED && previous.reviewedAt() != null)
            return previous;
        if (stage == ApplicationReviewStage.REVIEWED && previous.reviewStartedAt() == null)
            throw new ApiException(
                    ErrorCode.CONFLICT, "Start the review before marking it reviewed.");
        dao.record(enrollment, stage, actor);
        return dao.review(enrollment);
    }

    private long requireSharedStudent(long enterprise, long enrollment) {
        return dao.sharedStudent(enterprise, enrollment)
                .orElseThrow(
                        () -> new ApiException(ErrorCode.NOT_FOUND, "Application is unavailable."));
    }
}
