package edu.hcmute.careersim.enterprise.dao;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.enterprise.dto.EnterpriseEmailContracts.EmailTemplateResponse;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class EnterpriseEmailDao {
    private final JdbcTemplate jdbc;

    public record ConfigRow(
            long enterpriseId,
            String provider,
            String fromName,
            String fromEmail,
            String replyTo,
            String smtpHost,
            int smtpPort,
            String smtpUsername,
            String smtpPasswordEnc,
            boolean smtpTls,
            String resendApiKeyEnc,
            Instant updatedAt) {}

    public Optional<ConfigRow> findConfig(long enterpriseId) {
        return jdbc
                .query(
                        """
                        SELECT enterprise_id, provider, from_name, from_email, reply_to,
                               smtp_host, smtp_port, smtp_username, smtp_password_enc,
                               smtp_tls, resend_api_key_enc, updated_at
                        FROM public.enterprise_email_config
                        WHERE enterprise_id = ?
                        """,
                        (r, n) ->
                                new ConfigRow(
                                        r.getLong(1),
                                        r.getString(2),
                                        r.getString(3),
                                        r.getString(4),
                                        r.getString(5),
                                        r.getString(6),
                                        r.getInt(7),
                                        r.getString(8),
                                        r.getString(9),
                                        r.getBoolean(10),
                                        r.getString(11),
                                        r.getTimestamp(12).toInstant()),
                        enterpriseId)
                .stream()
                .findFirst();
    }

    public ConfigRow upsertConfig(
            long enterpriseId,
            String provider,
            String fromName,
            String fromEmail,
            String replyTo,
            String smtpHost,
            int smtpPort,
            String smtpUsername,
            String smtpPasswordEnc,
            boolean smtpTls,
            String resendApiKeyEnc,
            long updatedBy) {
        return jdbc.queryForObject(
                """
                INSERT INTO public.enterprise_email_config(
                    enterprise_id, provider, from_name, from_email, reply_to,
                    smtp_host, smtp_port, smtp_username, smtp_password_enc,
                    smtp_tls, resend_api_key_enc, updated_by, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT (enterprise_id) DO UPDATE SET
                    provider = EXCLUDED.provider,
                    from_name = EXCLUDED.from_name,
                    from_email = EXCLUDED.from_email,
                    reply_to = EXCLUDED.reply_to,
                    smtp_host = EXCLUDED.smtp_host,
                    smtp_port = EXCLUDED.smtp_port,
                    smtp_username = EXCLUDED.smtp_username,
                    smtp_password_enc = EXCLUDED.smtp_password_enc,
                    smtp_tls = EXCLUDED.smtp_tls,
                    resend_api_key_enc = EXCLUDED.resend_api_key_enc,
                    updated_by = EXCLUDED.updated_by,
                    updated_at = CURRENT_TIMESTAMP
                RETURNING enterprise_id, provider, from_name, from_email, reply_to,
                          smtp_host, smtp_port, smtp_username, smtp_password_enc,
                          smtp_tls, resend_api_key_enc, updated_at
                """,
                (r, n) ->
                        new ConfigRow(
                                r.getLong(1),
                                r.getString(2),
                                r.getString(3),
                                r.getString(4),
                                r.getString(5),
                                r.getString(6),
                                r.getInt(7),
                                r.getString(8),
                                r.getString(9),
                                r.getBoolean(10),
                                r.getString(11),
                                r.getTimestamp(12).toInstant()),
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
                resendApiKeyEnc,
                updatedBy);
    }

    public List<EmailTemplateResponse> listTemplates(long enterpriseId) {
        return jdbc.query(
                """
                SELECT id, enterprise_id, template_type, name, subject_template, body_template,
                       is_default, created_at, updated_at
                FROM public.enterprise_email_template
                WHERE enterprise_id = ?
                ORDER BY template_type ASC, is_default DESC, id ASC
                """,
                EnterpriseEmailDao::mapTemplate,
                enterpriseId);
    }

    public Optional<EmailTemplateResponse> findTemplate(long enterpriseId, long templateId) {
        return jdbc
                .query(
                        """
                        SELECT id, enterprise_id, template_type, name, subject_template, body_template,
                               is_default, created_at, updated_at
                        FROM public.enterprise_email_template
                        WHERE enterprise_id = ? AND id = ?
                        """,
                        EnterpriseEmailDao::mapTemplate,
                        enterpriseId,
                        templateId)
                .stream()
                .findFirst();
    }

    public Optional<EmailTemplateResponse> findDefaultTemplate(
            long enterpriseId, String templateType) {
        return jdbc
                .query(
                        """
                        SELECT id, enterprise_id, template_type, name, subject_template, body_template,
                               is_default, created_at, updated_at
                        FROM public.enterprise_email_template
                        WHERE enterprise_id = ? AND template_type = ?
                        ORDER BY is_default DESC, id ASC
                        LIMIT 1
                        """,
                        EnterpriseEmailDao::mapTemplate,
                        enterpriseId,
                        templateType)
                .stream()
                .findFirst();
    }

    public void seedDefaultTemplatesIfEmpty(long enterpriseId) {
        Integer count =
                jdbc.queryForObject(
                        "SELECT count(*) FROM public.enterprise_email_template WHERE enterprise_id = ?",
                        Integer.class,
                        enterpriseId);
        if (count != null && count > 0) {
            return;
        }
        createTemplate(
                enterpriseId,
                "INVITE",
                "Standard Interview Invitation",
                "Interview Invitation: {{jobTitle}} at {{companyName}}",
                """
                Hi {{candidateName}},

                Thank you for submitting your application and Job Explore work sample for the {{jobTitle}} role at {{companyName}}.

                Our hiring team reviewed your submission and would like to invite you to the next interview stage.

                HR Feedback:
                {{feedback}}

                Please reply to this email or check your JobVibe notifications with your available interview times.

                Best regards,
                {{companyName}} Talent Team
                """
                        .strip(),
                true);
        createTemplate(
                enterpriseId,
                "REJECT",
                "Thoughtful Application Update",
                "Update on your {{jobTitle}} application at {{companyName}}",
                """
                Hi {{candidateName}},

                Thank you very much for taking the time to apply and complete the Job Explore tasks for {{jobTitle}} at {{companyName}}.

                After careful review, we will not be moving forward with your candidacy for this opening right now.

                Constructive Feedback:
                {{feedback}}

                We genuinely appreciate your effort and wish you every success in your career journey.

                Warm regards,
                {{companyName}} Talent Team
                """
                        .strip(),
                true);
    }

    public EmailTemplateResponse createTemplate(
            long enterpriseId,
            String templateType,
            String name,
            String subjectTemplate,
            String bodyTemplate,
            boolean isDefault) {
        if (isDefault) {
            clearDefault(enterpriseId, templateType, null);
        }
        return jdbc.queryForObject(
                """
                INSERT INTO public.enterprise_email_template(
                    enterprise_id, template_type, name, subject_template, body_template, is_default
                )
                VALUES (?, ?, ?, ?, ?, ?)
                RETURNING id, enterprise_id, template_type, name, subject_template, body_template,
                          is_default, created_at, updated_at
                """,
                EnterpriseEmailDao::mapTemplate,
                enterpriseId,
                templateType,
                name,
                subjectTemplate,
                bodyTemplate,
                isDefault);
    }

    public EmailTemplateResponse updateTemplate(
            long enterpriseId,
            long templateId,
            String templateType,
            String name,
            String subjectTemplate,
            String bodyTemplate,
            boolean isDefault) {
        if (isDefault) {
            clearDefault(enterpriseId, templateType, templateId);
        }
        return jdbc
                .query(
                        """
                        UPDATE public.enterprise_email_template
                        SET template_type = ?,
                            name = ?,
                            subject_template = ?,
                            body_template = ?,
                            is_default = ?,
                            updated_at = CURRENT_TIMESTAMP
                        WHERE enterprise_id = ? AND id = ?
                        RETURNING id, enterprise_id, template_type, name, subject_template, body_template,
                                  is_default, created_at, updated_at
                        """,
                        EnterpriseEmailDao::mapTemplate,
                        templateType,
                        name,
                        subjectTemplate,
                        bodyTemplate,
                        isDefault,
                        enterpriseId,
                        templateId)
                .stream()
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Email template not found."));
    }

    public void deleteTemplate(long enterpriseId, long templateId) {
        int rows =
                jdbc.update(
                        "DELETE FROM public.enterprise_email_template WHERE enterprise_id = ? AND id = ?",
                        enterpriseId,
                        templateId);
        if (rows == 0) {
            throw new NotFoundException("Email template not found.");
        }
    }

    private void clearDefault(long enterpriseId, String templateType, Long exceptId) {
        if (exceptId == null) {
            jdbc.update(
                    "UPDATE public.enterprise_email_template SET is_default = false, updated_at = CURRENT_TIMESTAMP WHERE enterprise_id = ? AND template_type = ? AND is_default",
                    enterpriseId,
                    templateType);
        } else {
            jdbc.update(
                    "UPDATE public.enterprise_email_template SET is_default = false, updated_at = CURRENT_TIMESTAMP WHERE enterprise_id = ? AND template_type = ? AND id <> ? AND is_default",
                    enterpriseId,
                    templateType,
                    exceptId);
        }
    }

    private static EmailTemplateResponse mapTemplate(ResultSet r, int n) throws SQLException {
        return new EmailTemplateResponse(
                Long.toString(r.getLong(1)),
                Long.toString(r.getLong(2)),
                r.getString(3),
                r.getString(4),
                r.getString(5),
                r.getString(6),
                r.getBoolean(7),
                r.getTimestamp(8).toInstant(),
                r.getTimestamp(9).toInstant());
    }
}
