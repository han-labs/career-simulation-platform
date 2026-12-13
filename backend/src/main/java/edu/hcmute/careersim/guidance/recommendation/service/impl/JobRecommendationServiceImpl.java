package edu.hcmute.careersim.guidance.recommendation.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.ai.AiFeatureRegionAccess;
import edu.hcmute.careersim.common.ai.AiProviderHttpClient;
import edu.hcmute.careersim.common.ai.AiQuotaGuard;
import edu.hcmute.careersim.common.ai.AiRegionKey;
import edu.hcmute.careersim.common.ai.AiRegionRuntimeConfig;
import edu.hcmute.careersim.common.ai.AiRegionUsageRecord;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.recommendation.dao.RecommendationEvidenceDao;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateJob;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateSignals;
import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.*;
import edu.hcmute.careersim.guidance.recommendation.service.JobRecommendationService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.time.Instant;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

@Service
public class JobRecommendationServiceImpl implements JobRecommendationService {
    private static final Logger log = LoggerFactory.getLogger(JobRecommendationServiceImpl.class);

    private final RecommendationEvidenceDao dao;
    private final ActorAccess actors;
    private final ObjectMapper json;
    private final RestClient.Builder restClientBuilder;
    private final String defaultProvider;
    private final String geminiEnvKey;
    private final String geminiModel;
    private final String openAiEnvKey;
    private final String openAiModel;
    private final boolean allowLocalBaseUrl;
    private AiFeatureRegionAccess aiRegions;
    private AiQuotaGuard quotaGuard;

    @Autowired
    public JobRecommendationServiceImpl(
            RecommendationEvidenceDao dao,
            ActorAccess actors,
            ObjectMapper json,
            RestClient.Builder restClientBuilder,
            @Value("${app.ai.provider:disabled}") String defaultProvider,
            @Value("${app.ai.gemini.api-key:}") String geminiEnvKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String geminiModel,
            @Value("${app.ai.api-key:}") String openAiEnvKey,
            @Value("${app.ai.model:gpt-4o-mini}") String openAiModel,
            @Value("${app.ai.allow-local-base-url:false}") boolean allowLocalBaseUrl) {
        this.dao = dao;
        this.actors = actors;
        this.json = json;
        this.restClientBuilder = restClientBuilder;
        this.defaultProvider = defaultProvider == null ? "disabled" : defaultProvider.strip();
        this.geminiEnvKey = geminiEnvKey == null ? "" : geminiEnvKey.strip();
        this.geminiModel = geminiModel == null ? "gemini-2.5-flash" : geminiModel.strip();
        this.openAiEnvKey = openAiEnvKey == null ? "" : openAiEnvKey.strip();
        this.openAiModel = openAiModel == null ? "gpt-4o-mini" : openAiModel.strip();
        this.allowLocalBaseUrl = allowLocalBaseUrl;
    }

    @Autowired(required = false)
    public void setAiRegions(AiFeatureRegionAccess aiRegions) {
        this.aiRegions = aiRegions;
    }

    @Autowired(required = false)
    public void setQuotaGuard(AiQuotaGuard quotaGuard) {
        this.quotaGuard = quotaGuard;
    }

    @Override
    @Transactional(readOnly = true)
    public RecommendationFeed recommendForStudent(
            long studentId, int limit, boolean refreshAi, String queryFilter) {
        ActorAccess.requireRole(actors.requireId(studentId), "STUDENT");
        int boundedLimit = Math.max(1, Math.min(limit, 20));
        CandidateSignals signals = dao.loadSignals(studentId);
        List<CandidateJob> openJobs = dao.loadOpenJobs();
        List<RecommendedJob> ranked =
                JobRecommendationEngine.rank(
                        signals, openJobs, Instant.now(), boundedLimit, queryFilter);
        SignalSummary summary =
                new SignalSummary(
                        signals.profileSkills() == null ? 0 : signals.profileSkills().size(),
                        signals.hasCv(),
                        signals.hasQuiz(),
                        signals.hasMemorySignals(),
                        signals.topRiasec() == null ? List.of() : signals.topRiasec());
        boolean coldStart = signals.isColdStart();
        if (!refreshAi || ranked.isEmpty()) {
            return new RecommendationFeed(coldStart, "DETERMINISTIC", summary, ranked);
        }
        return enrichWithAi(studentId, coldStart, summary, signals, ranked);
    }

    @Override
    @Transactional(readOnly = true)
    public JobFitPreview fitPreview(long studentId, String slug) {
        ActorAccess.requireRole(actors.requireId(studentId), "STUDENT");
        CandidateJob job =
                dao.loadJobBySlug(slug)
                        .orElseThrow(() -> new NotFoundException("Simulation job not found."));
        CandidateSignals signals = dao.loadSignals(studentId);
        return JobRecommendationEngine.scoreSingle(signals, job, Instant.now());
    }

    @Override
    @Transactional(readOnly = true)
    public RecommendationFeed sandboxRecommend(int limit, String queryFilter) {
        int boundedLimit = Math.max(1, Math.min(limit, 6));
        CandidateSignals demo =
                new CandidateSignals(
                        List.of("Java", "Spring Boot", "React", "PostgreSQL", "Docker"),
                        "Final-year Software Engineering Demo Candidate",
                        "SANDBOX_DEMO_STUDENT backend and full-stack engineering showcase.",
                        List.of("Order Processing Microservice", "React Analytics Dashboard"),
                        "Software Engineering",
                        "University Senior",
                        2026,
                        "TP. Hồ Chí Minh",
                        "Looking for Backend or Full-Stack Intern / Fresher roles.",
                        List.of("Backend Engineering", "Cloud SaaS", "Applied AI"),
                        "",
                        true,
                        List.of("I", "R", "C"),
                        true,
                        true,
                        "Grow backend & cloud skills via Job Explore",
                        "Backend Intern",
                        "Ho Chi Minh City",
                        Set.of(),
                        Set.of(),
                        Set.of("BACKEND"),
                        Set.of());
        List<CandidateJob> openJobs = dao.loadOpenJobs();
        List<RecommendedJob> ranked =
                JobRecommendationEngine.rank(
                        demo, openJobs, Instant.now(), boundedLimit, queryFilter);
        SignalSummary summary = new SignalSummary(5, true, true, true, List.of("I", "R", "C"));
        return new RecommendationFeed(false, "DETERMINISTIC", summary, ranked);
    }

    private RecommendationFeed enrichWithAi(
            long studentId,
            boolean coldStart,
            SignalSummary summary,
            CandidateSignals signals,
            List<RecommendedJob> ranked) {
        long startNanos = System.nanoTime();
        Optional<AiRegionRuntimeConfig> regionOpt =
                aiRegions == null
                        ? Optional.empty()
                        : aiRegions.runtimeConfig(AiRegionKey.CAREER_GUIDANCE);
        ResolvedAi resolved = resolveAiRuntime(regionOpt);
        if (!resolved.enabled()
                || resolved.apiKey().isBlank()
                || !dao.hasExternalAiConsent(
                        studentId, resolved.provider().toLowerCase(Locale.ROOT))
                || (quotaGuard != null && !quotaGuard.tryConsume(studentId))) {
            recordUsage(
                    resolved.disabledByConfig() ? "DISABLED" : "FALLBACK",
                    "deterministic-reco-v1",
                    "FALLBACK",
                    elapsedMs(startNanos),
                    studentId,
                    "AI recommendation insight fallback (" + ranked.size() + " items).",
                    null,
                    null,
                    "FALLBACK");
            return new RecommendationFeed(coldStart, "DETERMINISTIC", summary, ranked);
        }

        try {
            // Strict PII-minimized payload: anonymized skills/tracks/riasec only (NO name, email,
            // phone, or CV text).
            List<Map<String, Object>> jobPayloads =
                    ranked.stream()
                            .limit(6)
                            .map(
                                    j ->
                                            Map.<String, Object>of(
                                                    "slug", j.slug(),
                                                    "title", j.title(),
                                                    "company", j.company(),
                                                    "experienceLevel",
                                                            j.experienceLevel() == null
                                                                    ? ""
                                                                    : j.experienceLevel(),
                                                    "workMode",
                                                            j.workMode() == null
                                                                    ? ""
                                                                    : j.workMode(),
                                                    "matchScore", j.matchScore(),
                                                    "matchedSkills", j.matchedSkills(),
                                                    "missingSkills", j.missingSkills()))
                            .toList();
            Map<String, Object> anonCandidate =
                    Map.of(
                            "skills",
                            signals.profileSkills() == null
                                    ? List.of()
                                    : signals.profileSkills().stream().limit(15).toList(),
                            "major",
                            signals.major() == null
                                    ? ""
                                    : JobRecommendationEngine.redactPii(signals.major()),
                            "topRiasec",
                            summary.topRiasec(),
                            "preferredRole",
                            signals.memoryEnabled() && signals.memoryPreferredRole() != null
                                    ? JobRecommendationEngine.redactPii(
                                            signals.memoryPreferredRole())
                                    : "",
                            "hasCv",
                            summary.hasCv(),
                            "coldStart",
                            coldStart);
            String prompt =
                    """
                    You are Jobi Career Exploration Advisor on JobVibe.
                    Using ONLY the anonymized candidate signals and open IT roles below, write concise, encouraging, exploratory guidance (never claim hiring certainty or invent scores).
                    Return ONLY JSON matching: {"items":[{"slug":"...","aiReason":"max 180 chars explaining why it fits","exploreTip":"max 160 chars concrete skill/Job Explore tip"}]}
                    Candidate signals (PII stripped): %s
                    Open ranked roles: %s
                    """
                            .formatted(
                                    CoreValues.write(anonCandidate), CoreValues.write(jobPayloads));

            AiProviderHttpClient.validateSafeBaseUrl(resolved.baseUrl(), allowLocalBaseUrl);
            var result =
                    AiProviderHttpClient.generateCompletion(
                            restClientBuilder,
                            resolved.provider(),
                            resolved.baseUrl(),
                            resolved.apiKey(),
                            resolved.modelName(),
                            prompt,
                            true,
                            0.25,
                            1200,
                            resolved.timeoutMs());
            JsonNode root = json.readTree(AiProviderHttpClient.stripCodeFence(result.content()));
            Map<String, JsonNode> bySlug = new HashMap<>();
            if (root.path("items").isArray()) {
                for (JsonNode entry : root.path("items")) {
                    String slug = entry.path("slug").asText("").strip();
                    if (!slug.isBlank()) bySlug.put(slug, entry);
                }
            }
            if (bySlug.isEmpty()) {
                throw new IllegalStateException("AI returned empty recommendation insights.");
            }
            List<RecommendedJob> enriched =
                    ranked.stream()
                            .map(
                                    job -> {
                                        JsonNode ai = bySlug.get(job.slug());
                                        if (ai == null) return job;
                                        String aiReason =
                                                cleanTip(ai.path("aiReason").asText(""), 240);
                                        String exploreTip =
                                                cleanTip(ai.path("exploreTip").asText(""), 220);
                                        return new RecommendedJob(
                                                job.scenarioId(),
                                                job.scenarioVersionId(),
                                                job.slug(),
                                                job.title(),
                                                job.company(),
                                                job.companyId(),
                                                job.location(),
                                                job.workMode(),
                                                job.experienceLevel(),
                                                job.experienceMode(),
                                                job.salaryMin(),
                                                job.salaryMax(),
                                                job.salaryCurrency(),
                                                job.salaryNegotiable(),
                                                job.estimatedMinutes(),
                                                job.applicationDeadline(),
                                                job.matchScore(),
                                                job.fitTier(),
                                                job.matchedSkills(),
                                                job.missingSkills(),
                                                job.reasons(),
                                                aiReason,
                                                exploreTip,
                                                job.alreadyApplied(),
                                                job.breakdown(),
                                                job.translations());
                                    })
                            .toList();
            recordUsage(
                    resolved.provider(),
                    resolved.modelName(),
                    "SUCCEEDED",
                    elapsedMs(startNanos),
                    studentId,
                    "AI coaching rationale for " + enriched.size() + " recommendations.",
                    result.promptTokens(),
                    result.completionTokens(),
                    "AI");
            return new RecommendationFeed(coldStart, "AI", summary, enriched);
        } catch (Exception ex) {
            log.warn("AI recommendation coaching fallback: {}", ex.getMessage());
            recordUsage(
                    resolved.provider(),
                    resolved.modelName(),
                    "FAILED",
                    elapsedMs(startNanos),
                    studentId,
                    "AI recommendation error; deterministic rationale preserved.",
                    null,
                    null,
                    "FALLBACK");
            return new RecommendationFeed(coldStart, "DETERMINISTIC", summary, ranked);
        }
    }

    private record ResolvedAi(
            boolean enabled,
            boolean disabledByConfig,
            String provider,
            String modelName,
            String baseUrl,
            String apiKey,
            int timeoutMs) {}

    private ResolvedAi resolveAiRuntime(Optional<AiRegionRuntimeConfig> regionOpt) {
        if (regionOpt.isPresent()) {
            AiRegionRuntimeConfig cfg = regionOpt.get();
            if (cfg.isExplicitlyDisabled()) {
                return new ResolvedAi(false, true, "DISABLED", "", "", "", cfg.timeoutMs());
            }
            if (!cfg.isSystemDefault()) {
                String p = cfg.provider().trim().toUpperCase(Locale.ROOT);
                String m =
                        cfg.modelName() == null || cfg.modelName().isBlank()
                                ? AiProviderHttpClient.defaultModel(p)
                                : cfg.modelName().strip();
                String k =
                        cfg.apiKey() != null && !cfg.apiKey().isBlank()
                                ? cfg.apiKey().strip()
                                : ("GEMINI".equals(p)
                                        ? geminiEnvKey
                                        : ("OPENAI".equals(p) ? openAiEnvKey : ""));
                return new ResolvedAi(!k.isBlank(), false, p, m, cfg.baseUrl(), k, cfg.timeoutMs());
            }
        }
        String effProv = defaultProvider.trim().toUpperCase(Locale.ROOT);
        if ("GEMINI".equals(effProv) && !geminiEnvKey.isBlank()) {
            return new ResolvedAi(
                    true,
                    false,
                    "GEMINI",
                    geminiModel,
                    AiProviderHttpClient.DEFAULT_GEMINI_BASE_URL,
                    geminiEnvKey,
                    15000);
        }
        if ("OPENAI".equals(effProv) && !openAiEnvKey.isBlank()) {
            return new ResolvedAi(
                    true,
                    false,
                    "OPENAI",
                    openAiModel,
                    AiProviderHttpClient.DEFAULT_OPENAI_BASE_URL,
                    openAiEnvKey,
                    15000);
        }
        return new ResolvedAi(false, false, "SYSTEM_DEFAULT", geminiModel, "", "", 15000);
    }

    private void recordUsage(
            String provider,
            String model,
            String outcome,
            int latencyMs,
            long studentId,
            String summary,
            Integer promptTokens,
            Integer completionTokens,
            String provenance) {
        if (aiRegions == null) return;
        aiRegions.recordBestEffort(
                new AiRegionUsageRecord(
                        AiRegionKey.CAREER_GUIDANCE,
                        provider,
                        model,
                        outcome,
                        latencyMs,
                        studentId,
                        "reco:" + studentId,
                        summary,
                        null,
                        promptTokens,
                        completionTokens,
                        AiProviderHttpClient.estimateCostUsd(
                                provider, model, promptTokens, completionTokens),
                        provenance));
    }

    private static String cleanTip(String raw, int max) {
        if (raw == null || raw.isBlank()) return null;
        String clean = JobRecommendationEngine.redactPii(raw.replaceAll("[\\r\\n]+", " ").strip());
        if (clean.length() > max) clean = clean.substring(0, max - 1).strip() + "…";
        return clean;
    }

    private static int elapsedMs(long startNanos) {
        return (int) Math.max(0L, (System.nanoTime() - startNanos) / 1_000_000L);
    }
}
