package edu.hcmute.careersim.enterprise.access;

/**
 * Internal boundary allowing recruitment workflows to send HR emails via enterprise email config.
 */
public interface EnterpriseEmailDispatchAccess {
    DispatchResult dispatchDecisionEmail(DispatchCommand command);

    record DispatchCommand(
            long enterpriseId,
            String templateType,
            String toEmail,
            String candidateName,
            String jobTitle,
            String companyName,
            String feedback,
            Long templateId,
            String customSubject,
            String customBody) {}

    record DispatchResult(
            String status, String error, String resolvedSubject, String resolvedBody) {}
}
