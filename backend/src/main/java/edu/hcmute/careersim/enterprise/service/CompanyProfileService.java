package edu.hcmute.careersim.enterprise.service;

import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.enterprise.dto.CompanyProfileContracts.*;
import java.util.List;

public interface CompanyProfileService {
    Owner mine(long actor);

    Owner update(long actor, long revision, Edit edit);

    Published published(long enterprise);

    List<Experience> ownExperiences(long actor);

    Download ownImage(long actor, String kind);

    Download publicImage(long enterprise, String kind);
}
