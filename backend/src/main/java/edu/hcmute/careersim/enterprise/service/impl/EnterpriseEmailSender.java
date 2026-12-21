package edu.hcmute.careersim.enterprise.service.impl;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.enterprise.dao.EnterpriseEmailDao.ConfigRow;
import jakarta.mail.Authenticator;
import jakarta.mail.Message;
import jakarta.mail.PasswordAuthentication;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Properties;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Real outbound email transport supporting SMTP (Jakarta Mail) and Resend HTTP API. */
@Component
public class EnterpriseEmailSender {
    static final int TIMEOUT_MS = 10_000;

    private final ObjectMapper mapper;
    private final String resendBaseUrl;
    private final HttpClient httpClient;

    @Autowired
    public EnterpriseEmailSender(
            ObjectMapper mapper,
            @Value("${app.email.resend-base-url:https://api.resend.com}") String resendBaseUrl) {
        this.mapper = mapper;
        this.resendBaseUrl =
                resendBaseUrl == null || resendBaseUrl.isBlank()
                        ? "https://api.resend.com"
                        : resendBaseUrl.strip().replaceAll("/+$", "");
        this.httpClient =
                HttpClient.newBuilder().connectTimeout(Duration.ofMillis(TIMEOUT_MS)).build();
    }

    public void send(
            ConfigRow config, String decryptedSecret, String toEmail, String subject, String body) {
        validateHeader(toEmail, "recipient email");
        validateHeader(config.fromEmail(), "sender email");
        validateHeader(subject, "subject");
        String safeFromName = sanitizeHeaderOptional(config.fromName());
        String safeReplyTo = sanitizeHeaderOptional(config.replyTo());

        if ("SMTP".equals(config.provider())) {
            sendSmtp(
                    config,
                    decryptedSecret,
                    toEmail.strip(),
                    safeFromName,
                    safeReplyTo,
                    subject,
                    body);
            return;
        }
        if ("RESEND".equals(config.provider())) {
            sendResend(
                    config,
                    decryptedSecret,
                    toEmail.strip(),
                    safeFromName,
                    safeReplyTo,
                    subject,
                    body);
            return;
        }
        throw new IllegalStateException(
                "Email provider is disabled or unsupported: " + config.provider());
    }

    private void sendSmtp(
            ConfigRow config,
            String password,
            String toEmail,
            String fromName,
            String replyTo,
            String subject,
            String body) {
        if (config.smtpHost() == null || config.smtpHost().isBlank()) {
            throw new IllegalStateException("SMTP host is not configured.");
        }
        try {
            Properties props = buildSmtpProperties(config);
            boolean hasUser = config.smtpUsername() != null && !config.smtpUsername().isBlank();
            String cleanPassword = normalizeSmtpPassword(password);

            Session session =
                    hasUser
                            ? Session.getInstance(
                                    props,
                                    new Authenticator() {
                                        @Override
                                        protected PasswordAuthentication
                                                getPasswordAuthentication() {
                                            return new PasswordAuthentication(
                                                    config.smtpUsername().strip(), cleanPassword);
                                        }
                                    })
                            : Session.getInstance(props);

            MimeMessage message = new MimeMessage(session);
            if (!fromName.isBlank()) {
                message.setFrom(new InternetAddress(config.fromEmail().strip(), fromName, "UTF-8"));
            } else {
                message.setFrom(new InternetAddress(config.fromEmail().strip()));
            }
            message.setRecipient(Message.RecipientType.TO, new InternetAddress(toEmail));
            if (!replyTo.isBlank()) {
                message.setReplyTo(InternetAddress.parse(replyTo));
            }
            message.setSubject(subject, StandardCharsets.UTF_8.name());
            message.setText(body == null ? "" : body, StandardCharsets.UTF_8.name());
            Transport.send(message);
        } catch (Exception ex) {
            throw new IllegalStateException("SMTP delivery failed: " + ex.getMessage(), ex);
        }
    }

    static Properties buildSmtpProperties(ConfigRow config) {
        Properties props = new Properties();
        props.put("mail.smtp.host", config.smtpHost() == null ? "" : config.smtpHost().strip());
        props.put("mail.smtp.port", Integer.toString(config.smtpPort()));
        props.put("mail.smtp.connectiontimeout", Integer.toString(TIMEOUT_MS));
        props.put("mail.smtp.timeout", Integer.toString(TIMEOUT_MS));
        props.put("mail.smtp.writetimeout", Integer.toString(TIMEOUT_MS));
        props.put("mail.smtp.starttls.enable", Boolean.toString(config.smtpTls()));
        if (config.smtpPort() == 465) {
            props.put("mail.smtp.ssl.enable", "true");
        }
        if (config.smtpTls() || config.smtpPort() == 587 || config.smtpPort() == 465) {
            props.put("mail.smtp.ssl.protocols", "TLSv1.2 TLSv1.3");
        }
        boolean hasUser = config.smtpUsername() != null && !config.smtpUsername().isBlank();
        props.put("mail.smtp.auth", Boolean.toString(hasUser));
        return props;
    }

    static String normalizeSmtpPassword(String raw) {
        return raw == null ? "" : raw.replaceAll("\\s+", "");
    }

    private void sendResend(
            ConfigRow config,
            String apiKey,
            String toEmail,
            String fromName,
            String replyTo,
            String subject,
            String body) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("Resend API key is not configured.");
        }
        try {
            var payload = new LinkedHashMap<String, Object>();
            String fromHeader =
                    fromName.isBlank()
                            ? config.fromEmail().strip()
                            : fromName + " <" + config.fromEmail().strip() + ">";
            payload.put("from", fromHeader);
            payload.put("to", java.util.List.of(toEmail));
            payload.put("subject", subject);
            payload.put("text", body == null ? "" : body);
            if (!replyTo.isBlank()) {
                payload.put("reply_to", replyTo);
            }
            String jsonBody = mapper.writeValueAsString(payload);
            HttpRequest req =
                    HttpRequest.newBuilder()
                            .uri(URI.create(resendBaseUrl + "/emails"))
                            .timeout(Duration.ofMillis(TIMEOUT_MS))
                            .header("Authorization", "Bearer " + apiKey.strip())
                            .header("Content-Type", "application/json")
                            .POST(
                                    HttpRequest.BodyPublishers.ofString(
                                            jsonBody, StandardCharsets.UTF_8))
                            .build();
            HttpResponse<String> resp =
                    httpClient.send(
                            req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException("Resend API returned HTTP " + resp.statusCode());
            }
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Resend delivery failed: " + ex.getMessage(), ex);
        }
    }

    public static void validateHeader(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(field + " is required.");
        }
        if (containsControlChars(value)) {
            throw new IllegalArgumentException(
                    field + " contains invalid newline or control characters.");
        }
    }

    public static String sanitizeHeaderOptional(String value) {
        if (value == null || value.isBlank()) return "";
        String clean = value.strip();
        if (containsControlChars(clean)) {
            throw new IllegalArgumentException(
                    "Header field contains invalid newline or control characters.");
        }
        return clean;
    }

    private static boolean containsControlChars(String value) {
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            if (c == '\r' || c == '\n' || c == '\0' || (c < 0x20 && c != '\t')) {
                return true;
            }
        }
        return false;
    }
}
