package edu.hcmute.careersim.simulation.service;

import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary;
import java.util.List;

public interface SavedScenarioService {
    List<Summary> list(long student);

    void set(long student, long scenario, boolean saved);
}
