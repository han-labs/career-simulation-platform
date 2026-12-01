package edu.hcmute.careersim.identity.service;

import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.*;
import java.util.List;
import java.util.UUID;

public interface CandidateProfileService {
    Owner mine(long student);

    Owner update(long student, long revision, long educationRevision, Edit edit);

    List<Cv> cvs(long student);

    Cv addCv(long student, CvEdit edit);

    Cv updateCv(long student, long id, long revision, CvEdit edit);

    void removeCv(long student, long id, long revision);

    Published shared(UUID key);

    Download ownAsset(long student, String kind, Long cv);

    Download sharedAsset(UUID key, String kind, Long cv);
}
