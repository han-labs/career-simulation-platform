package edu.hcmute.careersim.enterprise.service.impl;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.dao.CompanyFollowDao;
import edu.hcmute.careersim.enterprise.dto.CompanyFollowContracts.FollowedCompany;
import edu.hcmute.careersim.enterprise.service.CompanyFollowService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CompanyFollowServiceImpl implements CompanyFollowService {
    private static final int MAX_FOLLOWED_COMPANIES = 100;
    private final ActorAccess actors;
    private final CompanyFollowDao dao;

    @Transactional(readOnly = true)
    public List<FollowedCompany> list(long student) {
        ActorAccess.requireRole(actors.requireId(student), "STUDENT");
        return dao.list(student);
    }

    @Transactional
    public void set(long student, long enterprise, boolean followed) {
        ActorAccess.requireRole(actors.lock(student), "STUDENT");
        if (!followed) {
            dao.unfollow(student, enterprise);
            return;
        }
        if (dao.isFollowed(student, enterprise)) {
            return;
        }
        if (dao.followedCount(student) >= MAX_FOLLOWED_COMPANIES) {
            CoreValues.invalid("At most 100 companies can be followed.");
        }
        if (!dao.followVerified(student, enterprise) && !dao.isFollowed(student, enterprise)) {
            throw new NotFoundException("Company profile unavailable.");
        }
    }
}
