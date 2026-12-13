package edu.hcmute.careersim.common.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

/** AES-256-GCM cipher for encrypting sensitive per-tenant secrets at rest. */
@Service
public class SecretCipher {
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecureRandom random = new SecureRandom();
    private final String emailKey;
    private final String agentKey;
    private final String jwtSigningKey;
    private final boolean allowEphemeral;
    private final boolean prodProfile;
    private volatile SecretKey cachedKey;

    @Autowired
    public SecretCipher(
            @Value("${app.email.encryption-key:}") String emailKey,
            @Value("${app.agent-model-credential-key:}") String agentKey,
            @Value("${app.auth.jwt.signing-key:}") String jwtSigningKey,
            @Value("${app.auth.jwt.allow-ephemeral-key:false}") boolean allowEphemeral,
            Environment environment) {
        this(
                emailKey,
                agentKey,
                jwtSigningKey,
                allowEphemeral,
                environment != null
                        && Arrays.stream(environment.getActiveProfiles())
                                .anyMatch(
                                        p ->
                                                "prod".equalsIgnoreCase(p)
                                                        || "production".equalsIgnoreCase(p)));
    }

    public SecretCipher(
            String emailKey, String agentKey, String jwtSigningKey, boolean allowEphemeral) {
        this(emailKey, agentKey, jwtSigningKey, allowEphemeral, false);
    }

    public SecretCipher(
            String emailKey,
            String agentKey,
            String jwtSigningKey,
            boolean allowEphemeral,
            boolean prodProfile) {
        this.emailKey = emailKey;
        this.agentKey = agentKey;
        this.jwtSigningKey = jwtSigningKey;
        this.allowEphemeral = allowEphemeral;
        this.prodProfile = prodProfile;
    }

    public String encrypt(String plaintext, String aad) {
        if (plaintext == null || plaintext.isBlank()) {
            return "";
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secretKey(), new GCMParameterSpec(TAG_BITS, iv));
            if (aad != null && !aad.isBlank()) {
                cipher.updateAAD(("jobvibe:" + aad.strip()).getBytes(StandardCharsets.UTF_8));
            }
            byte[] encrypted = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            byte[] combined =
                    ByteBuffer.allocate(IV_BYTES + encrypted.length).put(iv).put(encrypted).array();
            return Base64.getEncoder().encodeToString(combined);
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt secret", ex);
        }
    }

    public String decrypt(String encoded, String aad) {
        if (encoded == null || encoded.isBlank()) {
            return "";
        }
        try {
            byte[] raw = Base64.getDecoder().decode(encoded);
            if (raw.length <= IV_BYTES) {
                throw new IllegalStateException("Encrypted secret payload is malformed");
            }
            ByteBuffer buffer = ByteBuffer.wrap(raw);
            byte[] iv = new byte[IV_BYTES];
            buffer.get(iv);
            byte[] cipherBytes = new byte[buffer.remaining()];
            buffer.get(cipherBytes);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(TAG_BITS, iv));
            if (aad != null && !aad.isBlank()) {
                cipher.updateAAD(("jobvibe:" + aad.strip()).getBytes(StandardCharsets.UTF_8));
            }
            return new String(cipher.doFinal(cipherBytes), StandardCharsets.UTF_8);
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to decrypt secret", ex);
        }
    }

    private SecretKey secretKey() {
        SecretKey existing = cachedKey;
        if (existing != null) {
            return existing;
        }
        synchronized (this) {
            if (cachedKey != null) {
                return cachedKey;
            }
            byte[] keyBytes = resolveKeyBytes();
            cachedKey = new SecretKeySpec(keyBytes, "AES");
            return cachedKey;
        }
    }

    private byte[] resolveKeyBytes() {
        if (emailKey != null && !emailKey.isBlank()) {
            return decode32ByteKey(emailKey, "app.email.encryption-key");
        }
        if (agentKey != null && !agentKey.isBlank()) {
            return decode32ByteKey(agentKey, "app.agent-model-credential-key");
        }
        if (jwtSigningKey != null && !jwtSigningKey.isBlank()) {
            if (prodProfile) {
                throw new IllegalStateException(
                        "Dedicated app.email.encryption-key or app.agent-model-credential-key is required in production; JWT signing key fallback is forbidden.");
            }
            return sha256("jobvibe:enterprise-email-secret:" + jwtSigningKey.strip());
        }
        if (allowEphemeral && !prodProfile) {
            byte[] ephemeral = new byte[32];
            random.nextBytes(ephemeral);
            return ephemeral;
        }
        throw new IllegalStateException(
                "Email secret encryption key is not configured (set app.email.encryption-key or JWT signing key)");
    }

    private static byte[] decode32ByteKey(String raw, String propertyName) {
        try {
            byte[] decoded = Base64.getDecoder().decode(raw.strip());
            if (decoded.length != 32) {
                throw new IllegalStateException(
                        propertyName + " must decode to 32 bytes for AES-256-GCM");
            }
            return decoded;
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException(propertyName + " is not valid Base64", ex);
        }
    }

    private static byte[] sha256(String material) {
        try {
            return MessageDigest.getInstance("SHA-256")
                    .digest(material.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
