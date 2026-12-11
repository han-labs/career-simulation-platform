package edu.hcmute.careersim.common.ai;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Shared provider URL validation and bounded HTTP text/JSON completion helper for functional AI
 * regions (GEMINI, OPENAI, GROQ).
 */
public final class AiProviderHttpClient {
    public static final String DEFAULT_GEMINI_BASE_URL =
            "https://generativelanguage.googleapis.com/v1beta";
    public static final String DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
    public static final String DEFAULT_GROQ_BASE_URL = "https://api.groq.com/openai/v1";
    private static final Set<String> BLOCKED_HOSTS =
            Set.of("metadata.google.internal", "169.254.169.254", "0.0.0.0", "::", "[::]");

    private AiProviderHttpClient() {}

    public static String validateSafeBaseUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return "";
        }
        String trimmed = rawUrl.strip();
        if (trimmed.length() > 500) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Base URL is too long.");
        }
        URI uri;
        try {
            uri = URI.create(trimmed);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Invalid provider base URL.");
        }
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!"https".equals(scheme) && !"http".equals(scheme)) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Provider base URL must use http:// or https://.");
        }
        String host = uri.getHost() == null ? "" : uri.getHost().trim().toLowerCase(Locale.ROOT);
        if (host.isBlank()
                || uri.getRawUserInfo() != null
                || uri.getRawQuery() != null
                || uri.getRawFragment() != null
                || BLOCKED_HOSTS.contains(host)
                || host.startsWith("169.254.")) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Disallowed provider base URL.");
        }
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    public static String defaultBaseUrl(String provider) {
        if (provider == null) return "";
        return switch (provider.toUpperCase(Locale.ROOT)) {
            case "GEMINI" -> DEFAULT_GEMINI_BASE_URL;
            case "OPENAI" -> DEFAULT_OPENAI_BASE_URL;
            case "GROQ" -> DEFAULT_GROQ_BASE_URL;
            default -> "";
        };
    }

    public static String defaultModel(String provider) {
        if (provider == null) return "gemini-2.5-flash";
        return switch (provider.toUpperCase(Locale.ROOT)) {
            case "OPENAI" -> "gpt-4o-mini";
            case "GROQ" -> "llama-3.3-70b-versatile";
            case "GEMINI", "SYSTEM_DEFAULT" -> "gemini-2.5-flash";
            default -> "";
        };
    }

    public static RestClient buildRestClient(
            RestClient.Builder builder, String baseUrl, int timeoutMs) {
        int clampedTimeout = Math.max(1000, Math.min(timeoutMs, 120000));
        int connectSeconds = Math.max(2, Math.min(5, clampedTimeout / 1000));
        var httpClient =
                HttpClient.newBuilder()
                        .connectTimeout(Duration.ofSeconds(connectSeconds))
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
        var factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofMillis(clampedTimeout));
        String safeBase = validateSafeBaseUrl(baseUrl);
        return builder.clone().baseUrl(safeBase).requestFactory(factory).build();
    }

    public static String generateContent(
            RestClient.Builder builder,
            String provider,
            String baseUrl,
            String apiKey,
            String model,
            String prompt,
            boolean expectJson,
            double temperature,
            int maxOutputTokens,
            int timeoutMs) {
        String normalizedProvider =
                provider == null ? "" : provider.trim().toUpperCase(Locale.ROOT);
        String effectiveBase =
                baseUrl == null || baseUrl.isBlank() ? defaultBaseUrl(normalizedProvider) : baseUrl;
        String effectiveModel =
                model == null || model.isBlank() ? defaultModel(normalizedProvider) : model.strip();
        RestClient client = buildRestClient(builder, effectiveBase, timeoutMs);

        if ("GEMINI".equals(normalizedProvider)) {
            Map<String, Object> generationConfig = new LinkedHashMap<>();
            if (expectJson) {
                generationConfig.put("responseMimeType", "application/json");
            }
            generationConfig.put("temperature", temperature);
            generationConfig.put("maxOutputTokens", maxOutputTokens);

            JsonNode response =
                    client.post()
                            .uri("/models/{model}:generateContent", effectiveModel)
                            .header("x-goog-api-key", apiKey)
                            .contentType(MediaType.APPLICATION_JSON)
                            .body(
                                    Map.of(
                                            "contents",
                                            List.of(
                                                    Map.of(
                                                            "role",
                                                            "user",
                                                            "parts",
                                                            List.of(Map.of("text", prompt)))),
                                            "generationConfig",
                                            generationConfig))
                            .retrieve()
                            .body(JsonNode.class);
            String raw =
                    response == null
                            ? ""
                            : response.path("candidates")
                                    .path(0)
                                    .path("content")
                                    .path("parts")
                                    .path(0)
                                    .path("text")
                                    .asText("");
            return expectJson ? stripCodeFence(raw) : raw.strip();
        }

        if ("OPENAI".equals(normalizedProvider) || "GROQ".equals(normalizedProvider)) {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("model", effectiveModel);
            payload.put("messages", List.of(Map.of("role", "user", "content", prompt)));
            payload.put("temperature", temperature);
            payload.put("max_tokens", maxOutputTokens);
            if (expectJson) {
                payload.put("response_format", Map.of("type", "json_object"));
            }
            JsonNode response =
                    client.post()
                            .uri("/chat/completions")
                            .header("Authorization", "Bearer " + apiKey)
                            .contentType(MediaType.APPLICATION_JSON)
                            .body(payload)
                            .retrieve()
                            .body(JsonNode.class);
            String raw =
                    response == null
                            ? ""
                            : response.path("choices")
                                    .path(0)
                                    .path("message")
                                    .path("content")
                                    .asText("");
            return expectJson ? stripCodeFence(raw) : raw.strip();
        }

        throw new IllegalArgumentException("Unsupported AI provider: " + provider);
    }

    public static String stripCodeFence(String raw) {
        if (raw == null) return "";
        String trimmed = raw.strip();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            int lastFence = trimmed.lastIndexOf("```");
            if (lastFence >= 0) {
                trimmed = trimmed.substring(0, lastFence);
            }
        }
        return trimmed.strip();
    }
}
