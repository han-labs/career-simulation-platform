package edu.hcmute.careersim.common.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.security.SecretCipher;
import org.junit.jupiter.api.Test;

class Wave7SecurityGuardsTest {

    @Test
    void validateSafeBaseUrlBlocksLoopbackPrivateMetadataAndNonHttpsInProd() {
        for (String blocked :
                new String[] {
                    "http://api.openai.com/v1",
                    "file:///etc/passwd",
                    "http://127.0.0.1:8080/v1",
                    "https://127.0.0.1/v1",
                    "http://localhost:8080/v1",
                    "https://10.0.0.5/v1",
                    "https://172.16.10.2/v1",
                    "https://192.168.1.50/v1",
                    "http://169.254.169.254/latest/meta-data",
                    "https://100.64.1.2/v1",
                    "https://metadata.google.internal/v1",
                    "https://ai-proxy.local/v1",
                    "https://[::1]/v1",
                    "https://user:pass@api.openai.com/v1"
                }) {
            assertThatThrownBy(() -> AiProviderHttpClient.validateSafeBaseUrl(blocked, false))
                    .as("Expected SSRF URL to be blocked: %s", blocked)
                    .isInstanceOf(ApiException.class)
                    .extracting(e -> ((ApiException) e).getErrorCode())
                    .isEqualTo(ErrorCode.DOMAIN_VALIDATION);
        }

        assertThat(AiProviderHttpClient.validateSafeBaseUrl("https://api.openai.com/v1/", false))
                .isEqualTo("https://api.openai.com/v1");
        assertThat(
                        AiProviderHttpClient.validateSafeBaseUrl(
                                "https://api.groq.com/openai/v1", false))
                .isEqualTo("https://api.groq.com/openai/v1");

        // Loopback opt-in for WireMock tests still keeps non-loopback private networks blocked
        assertThat(AiProviderHttpClient.validateSafeBaseUrl("http://127.0.0.1:9001/v1/", true))
                .isEqualTo("http://127.0.0.1:9001/v1");
        assertThatThrownBy(
                        () -> AiProviderHttpClient.validateSafeBaseUrl("https://10.0.0.1/v1", true))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(
                        () ->
                                AiProviderHttpClient.validateSafeBaseUrl(
                                        "http://api.openai.com/v1", true))
                .isInstanceOf(ApiException.class);
    }

    @Test
    void aiQuotaGuardEnforcesPerUserAndGlobalDailyLimitsWith429() {
        var guard = new AiQuotaGuard(2, 3);
        guard.checkQuota(10L);
        guard.checkQuota(10L);
        assertThatThrownBy(() -> guard.checkQuota(10L))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.TOO_MANY_REQUESTS);

        // User 20 still allowed once until global cap = 3
        guard.checkQuota(20L);
        assertThat(guard.tryConsume(20L)).isFalse();
        assertThatThrownBy(() -> guard.checkQuota(20L))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getErrorCode())
                .isEqualTo(ErrorCode.TOO_MANY_REQUESTS);
    }

    @Test
    void secretCipherRefusesJwtFallbackInProdProfile() {
        var nonProd = new SecretCipher("", "", "dev-jwt-signing-material", false, false);
        String encrypted = nonProd.encrypt("secret-value", "ai-region:HR");
        assertThat(nonProd.decrypt(encrypted, "ai-region:HR")).isEqualTo("secret-value");

        var prodWithoutDedicated =
                new SecretCipher("", "", "prod-jwt-signing-material", false, true);
        assertThatThrownBy(() -> prodWithoutDedicated.encrypt("secret-value", "ai-region:HR"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT signing key fallback is forbidden");
    }
}
