package edu.hcmute.careersim.enterprise.service.impl;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.security.SecretCipher;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess;
import edu.hcmute.careersim.enterprise.dao.EnterpriseEmailDao;
import edu.hcmute.careersim.enterprise.dao.EnterpriseEmailDao.ConfigRow;
import edu.hcmute.careersim.enterprise.dto.EnterpriseEmailContracts.*;
import edu.hcmute.careersim.enterprise.service.EnterpriseEmailService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class EnterpriseEmailServiceImpl
        implements EnterpriseEmailService, EnterpriseEmailDispatchAccess {
    private static final Set<String> PROVIDERS = Set.of("DISABLED", "SMTP", "RESEND");
    private static final Set<String> TEMPLATE_TYPES = Set.of("INVITE", "REJECT");
    private static final Pattern BLANK_FEEDBACK_HEADER_LINE =
            Pattern.compile(
                    "(?im)^[ \\t]*(?:(?:constructive|hr)[ \\t]+)?feedback[ \\t]*:[ \\t]*(?:\\n[ \\t]*)*\\{\\{feedback\\}\\}[ \\t]*$");
    private static final Pattern EXCESS_NEWLINES = Pattern.compile("\\n{3,}");

    private final ActorAccess actors;
    private final EnterpriseAccess enterprises;
    private final EnterpriseEmailDao dao;
    private final SecretCipher cipher;
    private final EnterpriseEmailSender sender;
    private final AuditWriter audit;

    @Override
    @Transactional(readOnly = true)
    public EmailConfigResponse getConfig(long actor) {
        long enterpriseId = requireEnterprise(actor, false);
        return dao.findConfig(enterpriseId)
                .map(EnterpriseEmailServiceImpl::toResponse)
                .orElseGet(
                        () ->
                                new EmailConfigResponse(
                                        "DISABLED",
                                        "",
                                        "",
                                        "",
                                        "",
                                        587,
                                        "",
                                        false,
                                        true,
                                        false,
                                        false,
                                        null));
    }

    @Override
    @Transactional
    public EmailConfigResponse updateConfig(long actor, EmailConfigUpdateRequest request) {
        long enterpriseId = requireEnterprise(actor, true);
        if (request == null || request.provider() == null) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Email provider is required.");
        }
        String provider = request.provider().strip().toUpperCase();
        if (!PROVIDERS.contains(provider)) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Unsupported email provider.");
        }
        var existing = dao.findConfig(enterpriseId).orElse(null);

        String fromName = normalizeHeaderValue(request.fromName(), "fromName", 160);
        String fromEmail = normalizeHeaderValue(request.fromEmail(), "fromEmail", 255);
        String replyTo = normalizeHeaderValue(request.replyTo(), "replyTo", 255);
        String smtpHost = normalizeHeaderValue(request.smtpHost(), "smtpHost", 255);
        int smtpPort = request.smtpPort() == null ? 587 : request.smtpPort();
        if (smtpPort < 1 || smtpPort > 65535) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "SMTP port must be between 1 and 65535.");
        }
        String smtpUsername = normalizeHeaderValue(request.smtpUsername(), "smtpUsername", 255);
        boolean smtpTls = request.smtpTls() == null || request.smtpTls();

        String aad = "enterprise-email:" + enterpriseId;
        String smtpPasswordEnc =
                request.smtpPassword() != null && !request.smtpPassword().isBlank()
                        ? cipher.encrypt(request.smtpPassword().replaceAll("\\s+", ""), aad)
                        : (existing == null ? null : existing.smtpPasswordEnc());
        String resendKeyEnc =
                request.resendApiKey() != null && !request.resendApiKey().isBlank()
                        ? cipher.encrypt(request.resendApiKey().strip(), aad)
                        : (existing == null ? null : existing.resendApiKeyEnc());

        if (!fromEmail.isBlank() && !isValidEmailAddress(fromEmail)) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid fromEmail address.");
        }
        if (!replyTo.isBlank() && !isValidEmailAddress(replyTo)) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid replyTo email address.");
        }

        if ("SMTP".equals(provider)) {
            if (smtpHost.isBlank() || fromEmail.isBlank()) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION, "SMTP requires smtpHost and fromEmail.");
            }
        } else if ("RESEND".equals(provider)) {
            if (fromEmail.isBlank() || resendKeyEnc == null || resendKeyEnc.isBlank()) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION,
                        "Resend requires fromEmail and a Resend API key.");
            }
        }

        ConfigRow saved =
                dao.upsertConfig(
                        enterpriseId,
                        provider,
                        fromName,
                        fromEmail,
                        replyTo,
                        smtpHost,
                        smtpPort,
                        smtpUsername,
                        smtpPasswordEnc,
                        smtpTls,
                        resendKeyEnc,
                        actor);
        audit.record(
                actor,
                "ENTERPRISE_EMAIL_CONFIG_UPDATED",
                "enterprise_email_config",
                enterpriseId,
                Map.of("status", provider));
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public EmailTestResult testConfig(long actor, EmailTestRequest request) {
        long enterpriseId = requireEnterprise(actor, false);
        if (request == null
                || request.toEmail() == null
                || !isValidEmailAddress(request.toEmail().strip())) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Valid recipient email is required.");
        }
        String toEmail = request.toEmail().strip();
        ConfigRow config = dao.findConfig(enterpriseId).orElse(null);
        if (config == null || !isConfigured(config)) {
            return new EmailTestResult(
                    false,
                    config == null ? "DISABLED" : config.provider(),
                    "IN_APP_ONLY",
                    "Email provider is not configured.");
        }
        try {
            String secret = decryptProviderSecret(config);
            sender.send(
                    config,
                    secret,
                    toEmail,
                    "JobVibe Enterprise Email Test",
                    "This is a test message confirming your JobVibe email configuration works.");
            return new EmailTestResult(
                    true, config.provider(), "SENT", "Test email dispatched successfully.");
        } catch (Exception ex) {
            return new EmailTestResult(false, config.provider(), "FAILED", ex.getMessage());
        }
    }

    @Override
    @Transactional
    public List<EmailTemplateResponse> listTemplates(long actor) {
        long enterpriseId = requireEnterprise(actor, false);
        dao.seedDefaultTemplatesIfEmpty(enterpriseId);
        return dao.listTemplates(enterpriseId);
    }

    @Override
    @Transactional
    public EmailTemplateResponse createTemplate(long actor, EmailTemplateUpsertRequest request) {
        long enterpriseId = requireEnterprise(actor, true);
        String type = normalizeTemplateType(request.templateType());
        String name = normalizeTemplateText(request.name(), "name", 160);
        String subject = normalizeTemplateSubject(request.subjectTemplate());
        String body = normalizeTemplateText(request.bodyTemplate(), "bodyTemplate", 10000);
        boolean isDefault = Boolean.TRUE.equals(request.defaultTemplate());
        return dao.createTemplate(enterpriseId, type, name, subject, body, isDefault);
    }

    @Override
    @Transactional
    public EmailTemplateResponse updateTemplate(
            long actor, long templateId, EmailTemplateUpsertRequest request) {
        long enterpriseId = requireEnterprise(actor, true);
        String type = normalizeTemplateType(request.templateType());
        String name = normalizeTemplateText(request.name(), "name", 160);
        String subject = normalizeTemplateSubject(request.subjectTemplate());
        String body = normalizeTemplateText(request.bodyTemplate(), "bodyTemplate", 10000);
        boolean isDefault = Boolean.TRUE.equals(request.defaultTemplate());
        return dao.updateTemplate(enterpriseId, templateId, type, name, subject, body, isDefault);
    }

    @Override
    @Transactional
    public void deleteTemplate(long actor, long templateId) {
        long enterpriseId = requireEnterprise(actor, true);
        dao.deleteTemplate(enterpriseId, templateId);
    }

    @Override
    @Transactional
    public DispatchResult dispatchDecisionEmail(DispatchCommand command) {
        dao.seedDefaultTemplatesIfEmpty(command.enterpriseId());
        EmailTemplateResponse template = null;
        if (command.templateId() != null) {
            template =
                    dao.findTemplate(command.enterpriseId(), command.templateId())
                            .orElseThrow(() -> new NotFoundException("Email template not found."));
        } else {
            template =
                    dao.findDefaultTemplate(command.enterpriseId(), command.templateType())
                            .orElse(null);
        }

        String rawSubject =
                command.customSubject() != null && !command.customSubject().isBlank()
                        ? command.customSubject().strip()
                        : (template != null
                                ? template.subjectTemplate()
                                : "Update on your {{jobTitle}} application at {{companyName}}");
        String rawBody =
                command.customBody() != null && !command.customBody().isBlank()
                        ? command.customBody().strip()
                        : (template != null
                                ? template.bodyTemplate()
                                : "Hi {{candidateName}},\n\n{{feedback}}\n\nBest regards,\n{{companyName}}");

        String resolvedSubject = sanitizeSubjectLine(renderVariables(rawSubject, command));
        String resolvedBody = renderVariables(rawBody, command);

        ConfigRow config = dao.findConfig(command.enterpriseId()).orElse(null);
        if (config == null || !isConfigured(config)) {
            return new DispatchResult(
                    "IN_APP_ONLY",
                    "Enterprise email delivery is disabled.",
                    resolvedSubject,
                    resolvedBody);
        }
        if (command.toEmail() == null || !isValidEmailAddress(command.toEmail().strip())) {
            return new DispatchResult(
                    "IN_APP_ONLY",
                    "Candidate contact email is unavailable.",
                    resolvedSubject,
                    resolvedBody);
        }
        try {
            String secret = decryptProviderSecret(config);
            sender.send(config, secret, command.toEmail().strip(), resolvedSubject, resolvedBody);
            return new DispatchResult("SENT", null, resolvedSubject, resolvedBody);
        } catch (Exception ex) {
            return new DispatchResult("FAILED", ex.getMessage(), resolvedSubject, resolvedBody);
        }
    }

    private long requireEnterprise(long actor, boolean lockActor) {
        ActorAccess.requireRole(
                lockActor ? actors.lock(actor) : actors.requireId(actor), "ENTERPRISE");
        var membership = enterprises.mine(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());
        enterprises.requireMember(actor, enterpriseId);
        return enterpriseId;
    }

    private String decryptProviderSecret(ConfigRow config) {
        String aad = "enterprise-email:" + config.enterpriseId();
        if ("SMTP".equals(config.provider())) {
            return cipher.decrypt(config.smtpPasswordEnc(), aad);
        }
        if ("RESEND".equals(config.provider())) {
            return cipher.decrypt(config.resendApiKeyEnc(), aad);
        }
        return "";
    }

    private static boolean isConfigured(ConfigRow config) {
        if ("SMTP".equals(config.provider())) {
            return config.smtpHost() != null
                    && !config.smtpHost().isBlank()
                    && config.fromEmail() != null
                    && !config.fromEmail().isBlank();
        }
        if ("RESEND".equals(config.provider())) {
            return config.resendApiKeyEnc() != null
                    && !config.resendApiKeyEnc().isBlank()
                    && config.fromEmail() != null
                    && !config.fromEmail().isBlank();
        }
        return false;
    }

    private static EmailConfigResponse toResponse(ConfigRow row) {
        return new EmailConfigResponse(
                row.provider(),
                row.fromName(),
                row.fromEmail(),
                row.replyTo(),
                row.smtpHost() == null ? "" : row.smtpHost(),
                row.smtpPort(),
                row.smtpUsername() == null ? "" : row.smtpUsername(),
                row.smtpPasswordEnc() != null && !row.smtpPasswordEnc().isBlank(),
                row.smtpTls(),
                row.resendApiKeyEnc() != null && !row.resendApiKeyEnc().isBlank(),
                isConfigured(row),
                row.updatedAt());
    }

    private static String renderVariables(String template, DispatchCommand cmd) {
        String candidate =
                cmd.candidateName() == null || cmd.candidateName().isBlank()
                        ? "Candidate"
                        : cmd.candidateName().strip();
        String jobTitle =
                cmd.jobTitle() == null || cmd.jobTitle().isBlank()
                        ? "this role"
                        : cmd.jobTitle().strip();
        String company =
                cmd.companyName() == null || cmd.companyName().isBlank()
                        ? "Our Company"
                        : cmd.companyName().strip();
        String feedback =
                cmd.feedback() == null || cmd.feedback().isBlank() ? "" : cmd.feedback().strip();
        String rendered =
                template.replace("{{candidateName}}", candidate)
                        .replace("{{jobTitle}}", jobTitle)
                        .replace("{{companyName}}", company);
        if (!feedback.isEmpty()) {
            return rendered.replace("{{feedback}}", feedback);
        }
        String normalized = rendered.replace("\r\n", "\n").replace('\r', '\n');
        normalized = BLANK_FEEDBACK_HEADER_LINE.matcher(normalized).replaceAll("");
        normalized = normalized.replace("{{feedback}}", "");
        normalized = normalized.replaceAll("(?m)^[ \\t]+$", "");
        return EXCESS_NEWLINES.matcher(normalized).replaceAll("\n\n").strip();
    }

    private static String sanitizeSubjectLine(String raw) {
        String clean = raw.replace("\r", " ").replace("\n", " ").strip();
        return clean.length() > 300 ? clean.substring(0, 300) : clean;
    }

    private static String normalizeTemplateType(String raw) {
        String normalized = raw == null ? "" : raw.strip().toUpperCase();
        if (!TEMPLATE_TYPES.contains(normalized)) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "templateType must be INVITE or REJECT.");
        }
        return normalized;
    }

    private static String normalizeTemplateText(String raw, String field, int max) {
        if (raw == null || raw.isBlank()) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, field + " is required.");
        }
        String clean = raw.strip();
        if (clean.length() > max) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, field + " exceeds " + max + " characters.");
        }
        return clean;
    }

    private static String normalizeTemplateSubject(String raw) {
        String clean = normalizeTemplateText(raw, "subjectTemplate", 300);
        if (clean.contains("\r") || clean.contains("\n")) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "subjectTemplate cannot contain newlines.");
        }
        return clean;
    }

    private static String normalizeHeaderValue(String raw, String field, int maxLen) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String clean = raw.strip();
        if (clean.length() > maxLen || clean.contains("\r") || clean.contains("\n")) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid " + field + ".");
        }
        return clean;
    }

    private static boolean isValidEmailAddress(String email) {
        return email != null
                && !email.contains("\r")
                && !email.contains("\n")
                && email.length() <= 255
                && email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    }
}
