package edu.hcmute.careersim.simulation.service.impl;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.simulation.dao.ScenarioDao;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary;
import edu.hcmute.careersim.simulation.service.SavedScenarioService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SavedScenarioServiceImpl implements SavedScenarioService {
    private final ActorAccess actors;
    private final ScenarioDao dao;

    @Transactional(readOnly = true)
    public List<Summary> list(long student) {
        ActorAccess.requireRole(actors.requireId(student), "STUDENT");
        return dao.catalog(null, 100, "", null, student);
    }

    @Transactional
    public void set(long student, long scenario, boolean saved) {
        ActorAccess.requireRole(actors.lock(student), "STUDENT");
        if (!saved) {
            dao.unsave(student, scenario);
            return;
        }
        if (dao.isSaved(student, scenario)) return;
        if (dao.savedCount(student) >= 100)
            CoreValues.invalid("At most 100 experiences can be saved.");
        if (!dao.savePublished(student, scenario))
            throw new NotFoundException("Published scenario not found.");
    }
}
