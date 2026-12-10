package edu.hcmute.careersim.enterprise.service;

import edu.hcmute.careersim.enterprise.dto.CompanyFollowContracts.FollowedCompany;
import java.util.List;

public interface CompanyFollowService {
    List<FollowedCompany> list(long student);

    void set(long student, long enterprise, boolean followed);
}
