package edu.hcmute.careersim.profiles;

import edu.hcmute.careersim.enterprise.access.CompanyExperiencesAccess;
import edu.hcmute.careersim.enterprise.dto.CompanyProfileContracts.*;
import edu.hcmute.careersim.simulation.access.ScenarioCatalogAccess;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class CompanyExperienceProjection implements CompanyExperiencesAccess {
    private final ScenarioCatalogAccess catalogue;

    public List<Experience> list(long enterprise) {
        return catalogue.companyExperiences(enterprise).stream()
                .map(
                        s ->
                                new Experience(
                                        s.id(),
                                        s.slug(),
                                        new ExperienceMetadata(
                                                s.metadata().title(),
                                                s.metadata().careerTrack(),
                                                s.metadata().difficulty(),
                                                s.metadata().estimatedMinutes(),
                                                s.metadata().translations(),
                                                s.metadata().targetRole()),
                                        s.media() == null
                                                ? null
                                                : new ExperienceMedia(
                                                        s.media().cardImageUrl(),
                                                        s.media().companyLogoUrl())))
                .toList();
    }
}
