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
                        s -> {
                            var m = s.metadata();
                            var skills = s.skills().isEmpty() ? m.skills() : s.skills();
                            var outline =
                                    s.taskOutline().stream()
                                            .map(
                                                    t ->
                                                            new ExperienceTaskOutline(
                                                                    t.id(),
                                                                    t.position(),
                                                                    t.title(),
                                                                    t.description(),
                                                                    t.required(),
                                                                    t.taskType(),
                                                                    t.translations()))
                                            .toList();
                            return new Experience(
                                    s.id(),
                                    s.slug(),
                                    new ExperienceMetadata(
                                            m.title(),
                                            m.careerTrack(),
                                            m.difficulty(),
                                            m.estimatedMinutes(),
                                            m.translations(),
                                            m.targetRole(),
                                            m.experienceLevel(),
                                            m.workMode(),
                                            m.location(),
                                            m.salaryMin(),
                                            m.salaryMax(),
                                            m.salaryCurrency(),
                                            m.salaryNegotiable(),
                                            m.applicationDeadline(),
                                            m.experienceMode(),
                                            skills),
                                    s.media() == null
                                            ? null
                                            : new ExperienceMedia(
                                                    s.media().cardImageUrl(),
                                                    s.media().companyLogoUrl()),
                                    s.enterpriseId(),
                                    s.enterpriseName(),
                                    outline);
                        })
                .toList();
    }
}
