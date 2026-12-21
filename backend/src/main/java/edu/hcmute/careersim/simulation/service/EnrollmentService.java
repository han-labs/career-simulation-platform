package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.simulation.dto.ScenarioContracts.EnrollRequest;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Enrollment;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.IntegrityEventInput;
import java.util.List;

public interface EnrollmentService {
    Enrollment enroll(long actor, long version);

    Enrollment enroll(long actor, long version, Long cv);

    Enrollment enroll(long actor, long version, EnrollRequest request);

    Enrollment read(long actor, long id);

    void recordIntegrityEvent(long actor, long id, IntegrityEventInput event);

    edu.hcmute.careersim.simulation.dto.ScenarioContracts.Results results(long actor, long id);

    List<Enrollment> list(long actor, long after, int limit);

    List<Enrollment> list(long actor, long after, int limit, Long scenarioVersionId);

    default List<Enrollment> listRecent(long actor, int limit) {
        return list(actor, 0, limit);
    }

    edu.hcmute.careersim.simulation.dto.ScenarioContracts.OwnActivity activity(long actor);

    edu.hcmute.careersim.simulation.dto.ScenarioContracts.SubmissionSummary submissionSummary(
            long actor, long enrollmentId);

    edu.hcmute.careersim.simulation.dto.ScenarioContracts.StudentActivityResponse activityOverview(
            long actor, int limit);
}
