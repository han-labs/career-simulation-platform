package edu.hcmute.careersim.enterprise.service;

import edu.hcmute.careersim.enterprise.dto.EnterpriseEmailContracts.*;
import java.util.List;

public interface EnterpriseEmailService {
    EmailConfigResponse getConfig(long actor);

    EmailConfigResponse updateConfig(long actor, EmailConfigUpdateRequest request);

    EmailTestResult testConfig(long actor, EmailTestRequest request);

    List<EmailTemplateResponse> listTemplates(long actor);

    EmailTemplateResponse createTemplate(long actor, EmailTemplateUpsertRequest request);

    EmailTemplateResponse updateTemplate(
            long actor, long templateId, EmailTemplateUpsertRequest request);

    void deleteTemplate(long actor, long templateId);
}
