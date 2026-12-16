package edu.hcmute.careersim.guidance.agent.service;

import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.*;

public interface AdminAiFeatureRegionService {
    RegionListResponse listRegions(long actor, String range);

    RegionLogsResponse regionLogs(long actor, String regionKey, int limit);

    default RegionLogsResponse regionLogs(long actor, String regionKey, int limit, String outcome) {
        return regionLogs(actor, regionKey, limit);
    }

    RegionSummary updateConfig(long actor, String regionKey, RegionConfigUpdateRequest request);

    RegionTestResult testRegion(long actor, String regionKey, RegionTestRequest request);
}
