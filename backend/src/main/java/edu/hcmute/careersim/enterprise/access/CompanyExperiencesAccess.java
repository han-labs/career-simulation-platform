package edu.hcmute.careersim.enterprise.access;

import edu.hcmute.careersim.enterprise.dto.CompanyProfileContracts.Experience;
import java.util.List;

public interface CompanyExperiencesAccess {
    List<Experience> list(long enterprise);
}
