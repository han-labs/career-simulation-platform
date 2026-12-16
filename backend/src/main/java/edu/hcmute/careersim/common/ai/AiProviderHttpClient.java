package edu.hcmute.careersim.common.ai;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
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
            Set.of(
                    "metadata.google.internal",
                    "metadata",
                    "169.254.169.254",
                    "100.100.100.200",
                    "0.0.0.0",
                    "::",
                    "[::]");
    private static final Pattern IPV4_LITERAL = Pattern.compile("^(?:[0-9]{1,3}\\.){3}[0-9]{1,3}$");
    private static volatile boolean allowLocalBaseUrlDefault = false;

    private AiProviderHttpClient() {}

    public static void setAllowLocalBaseUrlDefault(boolean allow) {
        allowLocalBaseUrlDefault = allow;
    }

    public static String validateSafeBaseUrl(String rawUrl) {
        return validateSafeBaseUrl(rawUrl, allowLocalBaseUrlDefault);
    }

    public static String validateSafeBaseUrl(String rawUrl, boolean allowLoopback) {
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
        if (!"https".equals(scheme) && !(allowLoopback && "http".equals(scheme))) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Provider base URL must use https://.");
        }
        String rawHost = uri.getHost() == null ? "" : uri.getHost().trim().toLowerCase(Locale.ROOT);
        String host =
                rawHost.startsWith("[") && rawHost.endsWith("]")
                        ? rawHost.substring(1, rawHost.length() - 1)
                        : rawHost;
        if (host.isBlank()
                || uri.getRawUserInfo() != null
                || uri.getRawQuery() != null
                || uri.getRawFragment() != null
                || BLOCKED_HOSTS.contains(rawHost)
                || BLOCKED_HOSTS.contains(host)
                || host.startsWith("169.254.")
                || host.endsWith(".internal")
                || host.endsWith(".local")) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Disallowed provider base URL.");
        }
        boolean isLoopbackHost =
                "localhost".equals(host)
                        || host.endsWith(".localhost")
                        || "127.0.0.1".equals(host)
                        || "::1".equals(host);
        if (isLoopbackHost && !allowLoopback) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Disallowed provider base URL.");
        }
        if ("http".equals(scheme) && !isLoopbackHost) {
            throw new ApiException(
                    ErrorCode.DOMAIN_VALIDATION, "Provider base URL must use https://.");
        }
        if (!isLoopbackHost && !host.contains(".") && !host.contains(":")) {
            throw new ApiException(ErrorCode.DOMAIN_VALIDATION, "Disallowed provider base URL.");
        }
        try {
            InetAddress[] resolved = InetAddress.getAllByName(host);
            for (InetAddress addr : resolved) {
                if (isBlockedAddress(addr, allowLoopback)) {
                    throw new ApiException(
                            ErrorCode.DOMAIN_VALIDATION, "Disallowed provider base URL.");
                }
                if ("http".equals(scheme) && !addr.isLoopbackAddress()) {
                    throw new ApiException(
                            ErrorCode.DOMAIN_VALIDATION, "Provider base URL must use https://.");
                }
            }
        } catch (UnknownHostException ex) {
            if (isIpLiteral(host)) {
                throw new ApiException(
                        ErrorCode.DOMAIN_VALIDATION, "Disallowed provider base URL.");
            }
        }
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private static boolean isIpLiteral(String host) {
        return IPV4_LITERAL.matcher(host).matches() || host.contains(":");
    }

    private static boolean isBlockedAddress(InetAddress addr, boolean allowLoopback) {
        if (addr.isLoopbackAddress()) {
            return !allowLoopback;
        }
        if (addr.isAnyLocalAddress()
                || addr.isLinkLocalAddress()
                || addr.isSiteLocalAddress()
                || addr.isMulticastAddress()) {
            return true;
        }
        byte[] bytes = addr.getAddress();
        if (bytes.length == 4) {
            int b0 = Byte.toUnsignedInt(bytes[0]);
            int b1 = Byte.toUnsignedInt(bytes[1]);
            if (b0 == 0 || b0 == 10 || b0 == 127) {
                return !(allowLoopback && b0 == 127);
            }
            if (b0 == 169 && b1 == 254) return true;
            if (b0 == 172 && b1 >= 16 && b1 <= 31) return true;
            if (b0 == 192 && b1 == 168) return true;
            if (b0 == 100 && (b1 & 0xC0) == 64) return true; // CGNAT 100.64.0.0/10
            if (b0 == 198 && (b1 == 18 || b1 == 19)) return true; // Benchmark 198.18.0.0/15
        } else if (bytes.length == 16) {
            int b0 = Byte.toUnsignedInt(bytes[0]);
            int b1 = Byte.toUnsignedInt(bytes[1]);
            if ((b0 & 0xFE) == 0xFC) return true; // Unique local fc00::/7
            if (b0 == 0xFE && (b1 & 0xC0) == 0x80) return true; // Link-local fe80::/10
        }
        return false;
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
        return buildRestClient(builder, baseUrl, timeoutMs, allowLocalBaseUrlDefault);
    }

    public static RestClient buildRestClient(
            RestClient.Builder builder, String baseUrl, int timeoutMs, boolean allowLoopback) {
        int clampedTimeout = Math.max(1000, Math.min(timeoutMs, 120000));
        int connectSeconds = Math.max(5, Math.min(10, clampedTimeout / 1000));
        var httpClient =
                HttpClient.newBuilder()
                        .version(HttpClient.Version.HTTP_1_1)
                        .connectTimeout(Duration.ofSeconds(connectSeconds))
                        .followRedirects(HttpClient.Redirect.NEVER)
                        .build();
        var factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofMillis(clampedTimeout));
        String safeBase = validateSafeBaseUrl(baseUrl, allowLoopback);
        return builder.clone()
                .baseUrl(safeBase)
                .defaultHeader("User-Agent", "JobVibe-AI/1.0")
                .requestFactory(factory)
                .build();
    }

    public record CompletionResult(
            String content,
            Integer promptTokens,
            Integer completionTokens,
            BigDecimal estimatedCostUsd) {}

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
        return generateCompletion(
                        builder,
                        provider,
                        baseUrl,
                        apiKey,
                        model,
                        prompt,
                        expectJson,
                        temperature,
                        maxOutputTokens,
                        timeoutMs)
                .content();
    }

    public static CompletionResult generateCompletion(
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
            String cleaned = expectJson ? stripCodeFence(raw) : raw.strip();
            JsonNode usage = response == null ? null : response.path("usageMetadata");
            Integer promptTokens =
                    usage != null && usage.hasNonNull("promptTokenCount")
                            ? usage.path("promptTokenCount").asInt()
                            : estimateTokens(prompt);
            Integer completionTokens =
                    usage != null && usage.hasNonNull("candidatesTokenCount")
                            ? usage.path("candidatesTokenCount").asInt()
                            : estimateTokens(cleaned);
            return new CompletionResult(
                    cleaned,
                    promptTokens,
                    completionTokens,
                    estimateCostUsd(
                            normalizedProvider, effectiveModel, promptTokens, completionTokens));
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
            String cleaned = expectJson ? stripCodeFence(raw) : raw.strip();
            JsonNode usage = response == null ? null : response.path("usage");
            Integer promptTokens =
                    usage != null && usage.hasNonNull("prompt_tokens")
                            ? usage.path("prompt_tokens").asInt()
                            : estimateTokens(prompt);
            Integer completionTokens =
                    usage != null && usage.hasNonNull("completion_tokens")
                            ? usage.path("completion_tokens").asInt()
                            : estimateTokens(cleaned);
            return new CompletionResult(
                    cleaned,
                    promptTokens,
                    completionTokens,
                    estimateCostUsd(
                            normalizedProvider, effectiveModel, promptTokens, completionTokens));
        }

        throw new IllegalArgumentException("Unsupported AI provider: " + provider);
    }

    public static int estimateTokens(String text) {
        if (text == null || text.isBlank()) return 0;
        return Math.max(1, (text.length() + 3) / 4);
    }

    public static BigDecimal estimateCostUsd(
            String provider, String model, Integer promptTokens, Integer completionTokens) {
        int inTok = promptTokens == null ? 0 : Math.max(0, promptTokens);
        int outTok = completionTokens == null ? 0 : Math.max(0, completionTokens);
        if (inTok == 0 && outTok == 0) {
            return BigDecimal.ZERO.setScale(6, RoundingMode.HALF_UP);
        }
        String p = provider == null ? "" : provider.trim().toUpperCase(Locale.ROOT);
        String m = model == null ? "" : model.trim().toLowerCase(Locale.ROOT);
        double inRatePerMillion;
        double outRatePerMillion;
        if ("OPENAI".equals(p)) {
            inRatePerMillion = m.contains("mini") ? 0.15 : 2.50;
            outRatePerMillion = m.contains("mini") ? 0.60 : 10.00;
        } else if ("GROQ".equals(p)) {
            inRatePerMillion = 0.05;
            outRatePerMillion = 0.08;
        } else if ("GEMINI".equals(p)) {
            inRatePerMillion = m.contains("pro") ? 1.25 : 0.10;
            outRatePerMillion = m.contains("pro") ? 5.00 : 0.40;
        } else {
            return BigDecimal.ZERO.setScale(6, RoundingMode.HALF_UP);
        }
        double usd = (inTok * inRatePerMillion + outTok * outRatePerMillion) / 1_000_000.0;
        return BigDecimal.valueOf(usd).setScale(6, RoundingMode.HALF_UP);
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
