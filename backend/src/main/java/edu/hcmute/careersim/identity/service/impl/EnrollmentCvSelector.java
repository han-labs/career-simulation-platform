package edu.hcmute.careersim.identity.service.impl;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.EnrollmentCvAccess;
import edu.hcmute.careersim.identity.dao.CandidateProfileDao;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Cv;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EnrollmentCvSelector implements EnrollmentCvAccess {
    private final CandidateProfileDao dao;

    public Long resolve(long student, Long requestedCv) {
        String selected =
                requestedCv == null
                        ? dao.cvs(student).stream()
                                .filter(Cv::defaultCv)
                                .findFirst()
                                .map(Cv::id)
                                .orElse(null)
                        : Long.toString(requestedCv);
        return selected == null ? null : dao.cv(student, CoreValues.id(selected)).file();
    }
}
