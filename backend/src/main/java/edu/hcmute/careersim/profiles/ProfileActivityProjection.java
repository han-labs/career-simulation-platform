package edu.hcmute.careersim.profiles;

import edu.hcmute.careersim.assessment.access.VersionedAssessmentAccess;
import edu.hcmute.careersim.assessment.dto.VersionedAssessmentContracts.Result;
import edu.hcmute.careersim.identity.access.ProfileActivityAccess;
import edu.hcmute.careersim.simulation.access.ParticipationEvidenceAccess;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Participation;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ProfileActivityProjection implements ProfileActivityAccess {
    private final ParticipationEvidenceAccess evidence;
    private final VersionedAssessmentAccess assessment;

    public List<String> completedExperiences(long student) {
        return evidence.completions(student).stream()
                .map(c -> c.certificateSnapshot().path("scenarioTitle").asText(""))
                .filter(title -> !title.isBlank())
                .distinct()
                .limit(12)
                .toList();
    }

    public List<String> practicedSkills(long student) {
        return evidence.readOwned(student, 100).stream()
                .map(Participation::skillNameSnapshot)
                .distinct()
                .limit(24)
                .toList();
    }

    public List<String> assessmentTypes(long student) {
        return assessment.readOwned(student).stream()
                .map(Result::assessmentTypeCode)
                .distinct()
                .limit(12)
                .toList();
    }
}
