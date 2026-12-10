package edu.hcmute.careersim.enterprise.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import edu.hcmute.careersim.common.security.SecretCipher;
import edu.hcmute.careersim.enterprise.dao.EnterpriseEmailDao.ConfigRow;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class EnterpriseEmailSenderAndCipherTest {
    private final ObjectMapper mapper = new ObjectMapper().findAndRegisterModules();

    @Test
    void secretCipherEncryptsAndDecryptsWithAadAndRejectsMismatch() {
        var cipher = new SecretCipher("", "", "test-signing-key-material-2026", false);
        String ciphertext = cipher.encrypt("re_live_secret_token", "enterprise-email:42");

        assertThat(ciphertext).isNotBlank().doesNotContain("re_live_secret_token");
        assertThat(cipher.decrypt(ciphertext, "enterprise-email:42"))
                .isEqualTo("re_live_secret_token");
        assertThatThrownBy(() -> cipher.decrypt(ciphertext, "enterprise-email:99"))
                .isInstanceOf(IllegalStateException.class);
        assertThat(cipher.encrypt("", "aad")).isEmpty();
    }

    @Test
    void senderRejectsHeaderInjectionAttempts() {
        var sender = new EnterpriseEmailSender(mapper, "http://127.0.0.1:9");
        var cfg =
                new ConfigRow(
                        1L,
                        "RESEND",
                        "Company",
                        "hr@company.test",
                        "",
                        null,
                        587,
                        null,
                        null,
                        true,
                        "enc",
                        Instant.now());

        assertThatThrownBy(
                        () ->
                                sender.send(
                                        cfg,
                                        "re_key",
                                        "victim@test.com\r\nBcc:evil@test.com",
                                        "Hello",
                                        "Body"))
                .isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(
                        () -> sender.send(cfg, "re_key", "victim@test.com", "Bad\nSubject", "Body"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void senderDeliversRealHttpPostToResendEndpoint() throws Exception {
        var capturedAuth = new AtomicReference<String>();
        var capturedBody = new AtomicReference<String>();

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(
                "/emails",
                exchange -> {
                    capturedAuth.set(exchange.getRequestHeaders().getFirst("Authorization"));
                    capturedBody.set(
                            new String(
                                    exchange.getRequestBody().readAllBytes(),
                                    StandardCharsets.UTF_8));
                    byte[] resp = "{\"id\":\"email_123\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.sendResponseHeaders(200, resp.length);
                    exchange.getResponseBody().write(resp);
                    exchange.close();
                });
        server.start();
        try {
            var sender =
                    new EnterpriseEmailSender(
                            mapper, "http://127.0.0.1:" + server.getAddress().getPort());
            var cfg =
                    new ConfigRow(
                            1L,
                            "RESEND",
                            "JobVibe Demo HR",
                            "hr@jobvibe.test",
                            "reply@jobvibe.test",
                            null,
                            587,
                            null,
                            null,
                            true,
                            "enc",
                            Instant.now());
            sender.send(cfg, "re_test_123", "student@jobvibe.test", "Invite", "Welcome!");
            assertThat(capturedAuth.get()).isEqualTo("Bearer re_test_123");
            assertThat(capturedBody.get())
                    .contains("student@jobvibe.test")
                    .contains("Invite")
                    .contains("Welcome!");
        } finally {
            server.stop(0);
        }
    }
}
