package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.simulation.dto.ExperienceGeneratorContracts.*;

public interface ExperienceDraftGenerator {
    GeneratedExperienceDraft generate(GenerateExperienceDraftRequest request);

    default GeneratedExperienceDraft generate(
            GenerateExperienceDraftRequest request, Long enterpriseId) {
        return generate(request);
    }
}
