package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.simulation.dao.RecruitmentDao;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/** An invitation becomes visible in CareerSim only after the inbox transition commits. */
@Component
@RequiredArgsConstructor
public class InvitationInboxDelivery {
    private final RecruitmentDao dao;

    public void deliver(long invitation) {
        dao.deliver(invitation);
    }
}
