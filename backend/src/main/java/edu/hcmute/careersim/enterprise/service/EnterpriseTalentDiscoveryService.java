package edu.hcmute.careersim.enterprise.service;

import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.DiscoveryResponse;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteRequest;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteResponse;
import java.util.UUID;

public interface EnterpriseTalentDiscoveryService {
    DiscoveryResponse discover(
            long actor,
            String q,
            String skill,
            String educationLevel,
            Boolean hasCv,
            Boolean hasPracticedSkills,
            String scenarioId,
            String sort,
            int page,
            int size);

    InviteResponse invite(long actor, UUID publicKey, InviteRequest request);
}
