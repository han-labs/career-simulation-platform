package edu.hcmute.careersim.guidance.recommendation.domain;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.*;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Pure deterministic 5-factor job suitability & exploration engine for JobVibe. Computes weighted
 * suitability scores across Skills/CV (40%), Role/Level (20%), Location/WorkMode (15%),
 * Behavioral/RIASEC Affinity (15%), and Freshness/Explore Bonus (10%), auto-reweighting cleanly
 * when optional signals (e.g., location or quiz) are absent.
 */
public final class JobRecommendationEngine {
    private static final Pattern NON_ASCII_MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern EMAIL_PII = Pattern.compile("[\\w.+-]+@[\\w.-]+");
    private static final Pattern PHONE_PII = Pattern.compile("(?:\\+?\\d[\\d\\s().-]{7,}\\d)");

    private static final List<String> COMMON_IT_SKILLS =
            List.of(
                    "Java",
                    "Spring Boot",
                    "Python",
                    "TypeScript",
                    "JavaScript",
                    "React",
                    "Node.js",
                    "PostgreSQL",
                    "SQL",
                    "Docker",
                    "Kubernetes",
                    "REST API",
                    "Playwright",
                    "RAG",
                    "LLM",
                    "Machine Learning",
                    "FastAPI",
                    "CI/CD",
                    "Git",
                    "AWS",
                    "Linux",
                    "QA Automation",
                    "Figma",
                    "Product Analytics",
                    "Cybersecurity");

    private static final Map<String, List<String>> SKILL_SYNONYMS =
            Map.ofEntries(
                    Map.entry("react", List.of("reactjs", "react.js", "react 18", "react 19")),
                    Map.entry("reactjs", List.of("react", "react.js")),
                    Map.entry("node.js", List.of("nodejs", "node js", "express", "nestjs")),
                    Map.entry("nodejs", List.of("node.js", "node js")),
                    Map.entry("typescript", List.of("ts")),
                    Map.entry("javascript", List.of("js", "es6")),
                    Map.entry("postgresql", List.of("postgres", "pg", "pgsql", "sql")),
                    Map.entry("sql", List.of("postgresql", "mysql", "tsql", "database")),
                    Map.entry("spring boot", List.of("spring", "java spring")),
                    Map.entry("java", List.of("jvm", "jdk", "spring boot")),
                    Map.entry("python", List.of("py", "fastapi", "django", "flask")),
                    Map.entry("llm", List.of("large language model", "genai", "prompt", "ai")),
                    Map.entry("rag", List.of("retrieval", "vector", "embedding", "pgvector")),
                    Map.entry("docker", List.of("container", "dockerfile")),
                    Map.entry("kubernetes", List.of("k8s", "helm")),
                    Map.entry(
                            "ci/cd", List.of("github actions", "jenkins", "gitlab ci", "pipeline")),
                    Map.entry("rest api", List.of("restful", "openapi", "http api", "api")),
                    Map.entry("qa automation", List.of("qa", "test automation", "e2e", "testing")),
                    Map.entry("playwright", List.of("selenium", "cypress", "e2e")),
                    Map.entry("cybersecurity", List.of("soc", "siem", "security", "owasp")));

    private static final Map<String, Set<String>> RIASEC_TO_TRACKS =
            Map.of(
                    "I",
                            Set.of(
                                    "ai",
                                    "ml",
                                    "data",
                                    "backend",
                                    "security",
                                    "research",
                                    "analytics",
                                    "engineering",
                                    "cloud"),
                    "R",
                            Set.of(
                                    "devops",
                                    "cloud",
                                    "infrastructure",
                                    "backend",
                                    "embedded",
                                    "systems",
                                    "support",
                                    "security"),
                    "A",
                            Set.of(
                                    "frontend",
                                    "ui",
                                    "ux",
                                    "design",
                                    "product",
                                    "mobile",
                                    "fullstack",
                                    "web"),
                    "C",
                            Set.of(
                                    "qa",
                                    "testing",
                                    "quality",
                                    "data",
                                    "fintech",
                                    "audit",
                                    "analytics",
                                    "backend"),
                    "E",
                            Set.of(
                                    "product",
                                    "pm",
                                    "ba",
                                    "business",
                                    "presales",
                                    "consulting",
                                    "management"),
                    "S",
                            Set.of(
                                    "support",
                                    "consulting",
                                    "product",
                                    "ba",
                                    "mentor",
                                    "customer",
                                    "presales"));

    private JobRecommendationEngine() {}

    public record CandidateSignals(
            List<String> profileSkills,
            String headline,
            String about,
            List<String> projects,
            String major,
            String educationLevel,
            Integer graduationYear,
            String location,
            String careerGoal,
            List<String> declaredInterests,
            String cvText,
            boolean hasCv,
            List<String> topRiasec,
            boolean hasQuiz,
            boolean memoryEnabled,
            String memoryGoal,
            String memoryPreferredRole,
            String memoryPreferredLocation,
            Set<Long> followedCompanyIds,
            Set<Long> savedScenarioIds,
            Set<String> completedTracks,
            Set<Long> appliedScenarioIds) {
        public boolean hasLocationPreference() {
            return (memoryEnabled
                            && memoryPreferredLocation != null
                            && !memoryPreferredLocation.isBlank())
                    || (location != null && !location.isBlank());
        }

        public boolean hasMemorySignals() {
            return memoryEnabled
                    && ((memoryGoal != null && !memoryGoal.isBlank())
                            || (memoryPreferredRole != null && !memoryPreferredRole.isBlank())
                            || (memoryPreferredLocation != null
                                    && !memoryPreferredLocation.isBlank()));
        }

        public boolean isColdStart() {
            return (profileSkills == null || profileSkills.isEmpty())
                    && (cvText == null || cvText.isBlank())
                    && !hasQuiz
                    && !hasMemorySignals()
                    && (careerGoal == null || careerGoal.isBlank())
                    && (declaredInterests == null || declaredInterests.isEmpty())
                    && (followedCompanyIds == null || followedCompanyIds.isEmpty())
                    && (savedScenarioIds == null || savedScenarioIds.isEmpty());
        }
    }

    public record CandidateJob(
            long scenarioId,
            long scenarioVersionId,
            String slug,
            String title,
            String company,
            long companyId,
            String location,
            String workMode,
            String experienceLevel,
            String experienceMode,
            String targetRole,
            String careerTrack,
            String difficulty,
            String summary,
            String jobDescription,
            List<String> skills,
            Long salaryMin,
            Long salaryMax,
            String salaryCurrency,
            boolean salaryNegotiable,
            int estimatedMinutes,
            Instant applicationDeadline,
            Instant publishedAt,
            boolean hasExploreTasks,
            JsonNode translations) {}

    public static List<RecommendedJob> rank(
            CandidateSignals signals,
            List<CandidateJob> openJobs,
            Instant now,
            int limit,
            String queryFilter) {
        if (openJobs == null || openJobs.isEmpty()) {
            return List.of();
        }
        String normalizedFilter = normalizeText(queryFilter);
        List<ScoredItem> scored = new ArrayList<>();
        for (CandidateJob job : openJobs) {
            if (job.applicationDeadline() != null && job.applicationDeadline().isBefore(now)) {
                continue; // Exclude expired job openings from recommendations
            }
            ScoredItem item = evaluate(signals, job, now, normalizedFilter);
            scored.add(item);
        }
        scored.sort(
                Comparator.comparing((ScoredItem s) -> s.job.alreadyApplied())
                        .thenComparingInt((ScoredItem s) -> -s.queryBoost)
                        .thenComparingInt((ScoredItem s) -> -s.job.matchScore())
                        .thenComparingInt((ScoredItem s) -> -s.job.breakdown().freshness())
                        .thenComparing(
                                (ScoredItem s) ->
                                        s.publishedAt == null ? Instant.EPOCH : s.publishedAt,
                                Comparator.reverseOrder())
                        .thenComparing(s -> s.job.scenarioId()));
        int cap = Math.max(1, Math.min(limit, 20));
        return scored.stream().limit(cap).map(s -> s.job).toList();
    }

    public static JobFitPreview scoreSingle(
            CandidateSignals signals, CandidateJob job, Instant now) {
        RecommendedJob rec = evaluate(signals, job, now, "").job;
        return new JobFitPreview(
                rec.slug(),
                rec.matchScore(),
                rec.fitTier(),
                rec.matchedSkills(),
                rec.missingSkills(),
                rec.reasons(),
                rec.breakdown(),
                signals.isColdStart(),
                rec.alreadyApplied());
    }

    public static String redactPii(String input) {
        if (input == null || input.isBlank()) return "";
        String clean = EMAIL_PII.matcher(input).replaceAll("[redacted]");
        return PHONE_PII.matcher(clean).replaceAll("[redacted]");
    }

    private record ScoredItem(RecommendedJob job, int queryBoost, Instant publishedAt) {}

    private static ScoredItem evaluate(
            CandidateSignals signals, CandidateJob job, Instant now, String normalizedFilter) {
        boolean coldStart = signals.isColdStart();
        boolean alreadyApplied =
                signals.appliedScenarioIds() != null
                        && signals.appliedScenarioIds().contains(job.scenarioId());

        // 1. Skill & CV Match (40% base) — CV-first ATS symmetry
        List<String> targetSkills = resolveTargetSkills(job);
        boolean hasReadableCv =
                signals.hasCv() && signals.cvText() != null && !signals.cvText().isBlank();
        String cvEvidence = hasReadableCv ? normalizeText(signals.cvText()) : "";
        String profileEvidence = buildProfileSkillHaystack(signals);
        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        double earnedSkills = 0.0;
        for (String skill : targetSkills) {
            boolean inCv = hasReadableCv && matchesSkill(cvEvidence, skill);
            boolean inProfile = matchesSkill(profileEvidence, skill);
            if (inCv) {
                matched.add(skill);
                earnedSkills += 1.0;
            } else if (inProfile) {
                matched.add(skill);
                earnedSkills += 0.8;
            } else {
                missing.add(skill);
            }
        }
        double cvJdLexical =
                (hasReadableCv && job.jobDescription() != null && !job.jobDescription().isBlank())
                        ? computeJdCvLexicalRatio(cvEvidence, job)
                        : 0.0;
        int skillScore;
        boolean hasSkillEvidence =
                (signals.profileSkills() != null && !signals.profileSkills().isEmpty())
                        || hasReadableCv;
        if (targetSkills.isEmpty()) {
            skillScore = hasSkillEvidence ? clamp((int) Math.round(65.0 + cvJdLexical * 30.0)) : 35;
        } else if (!hasSkillEvidence && coldStart) {
            skillScore = 25;
        } else {
            double skillRatio = earnedSkills / targetSkills.size();
            skillScore = clamp((int) Math.round(skillRatio * 88.0 + cvJdLexical * 12.0));
        }

        // 2. Role, Track & Experience Level Alignment (20% base)
        int roleLevelScore = computeRoleLevelScore(signals, job);

        // 3. Location & Work Mode Fit (15% base)
        int locationScore = computeLocationScore(signals, job);

        // 4. Behavioral & RIASEC Affinity (15% base)
        int affinityScore = computeAffinityScore(signals, job);

        // 5. Freshness & Job Explore Bonus (10% base)
        int freshnessScore = computeFreshnessScore(job, now);

        // Auto-reweight cleanly when optional preferences or quiz signals are absent
        double wSkill = hasSkillEvidence ? 40.0 : 25.0;
        double wRole = 20.0;
        double wLoc = signals.hasLocationPreference() ? 15.0 : 0.0;
        double wAff =
                (signals.hasQuiz()
                                || (signals.followedCompanyIds() != null
                                        && !signals.followedCompanyIds().isEmpty())
                                || (signals.savedScenarioIds() != null
                                        && !signals.savedScenarioIds().isEmpty())
                                || (signals.completedTracks() != null
                                        && !signals.completedTracks().isEmpty())
                                || (signals.declaredInterests() != null
                                        && !signals.declaredInterests().isEmpty()))
                        ? 15.0
                        : 5.0;
        double wFresh = 10.0;
        double totalWeight = wSkill + wRole + wLoc + wAff + wFresh;
        int matchScore =
                clamp(
                        (int)
                                Math.round(
                                        (skillScore * wSkill
                                                        + roleLevelScore * wRole
                                                        + locationScore * wLoc
                                                        + affinityScore * wAff
                                                        + freshnessScore * wFresh)
                                                / totalWeight));

        String fitTier =
                matchScore >= 72 ? "STRONG_FIT" : matchScore >= 48 ? "GOOD_FIT" : "EXPLORE";

        List<String> reasons =
                buildReasons(
                        signals,
                        job,
                        matched,
                        missing,
                        roleLevelScore,
                        locationScore,
                        affinityScore,
                        coldStart);

        int queryBoost = computeQueryBoost(job, normalizedFilter);

        RecommendedJob item =
                new RecommendedJob(
                        Long.toString(job.scenarioId()),
                        Long.toString(job.scenarioVersionId()),
                        job.slug(),
                        job.title(),
                        job.company(),
                        Long.toString(job.companyId()),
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
                        matchScore,
                        fitTier,
                        List.copyOf(matched),
                        List.copyOf(missing),
                        reasons,
                        null,
                        null,
                        alreadyApplied,
                        new ScoreBreakdown(
                                skillScore,
                                roleLevelScore,
                                locationScore,
                                affinityScore,
                                freshnessScore),
                        job.translations());
        return new ScoredItem(item, queryBoost, job.publishedAt());
    }

    private static List<String> resolveTargetSkills(CandidateJob job) {
        if (job.skills() != null && !job.skills().isEmpty()) {
            return job.skills().stream().filter(s -> s != null && !s.isBlank()).limit(12).toList();
        }
        String text =
                normalizeText(
                        nonNull(job.title())
                                + " "
                                + nonNull(job.targetRole())
                                + " "
                                + nonNull(job.careerTrack())
                                + " "
                                + nonNull(job.jobDescription())
                                + " "
                                + nonNull(job.summary()));
        List<String> inferred = new ArrayList<>();
        for (String skill : COMMON_IT_SKILLS) {
            if (matchesSkill(text, skill)) {
                inferred.add(skill);
            }
            if (inferred.size() >= 8) break;
        }
        return inferred;
    }

    private static String buildProfileSkillHaystack(CandidateSignals signals) {
        var sb = new StringBuilder();
        if (signals.profileSkills() != null) {
            signals.profileSkills().forEach(s -> sb.append(' ').append(s));
        }
        if (signals.projects() != null) {
            signals.projects().forEach(p -> sb.append(' ').append(p));
        }
        sb.append(' ').append(nonNull(signals.headline()));
        sb.append(' ').append(nonNull(signals.about()));
        sb.append(' ').append(nonNull(signals.major()));
        sb.append(' ').append(nonNull(signals.careerGoal()));
        if (signals.memoryEnabled()) {
            sb.append(' ').append(nonNull(signals.memoryPreferredRole()));
            sb.append(' ').append(nonNull(signals.memoryGoal()));
        }
        return normalizeText(sb.toString());
    }

    private static double computeJdCvLexicalRatio(String cvNorm, CandidateJob job) {
        if (cvNorm.isBlank()) {
            return 0.0;
        }
        String jdCombined =
                normalizeText(
                        nonNull(job.title())
                                + " "
                                + nonNull(job.targetRole())
                                + " "
                                + nonNull(job.careerTrack())
                                + " "
                                + nonNull(job.jobDescription()));
        Set<String> jdTokens = new LinkedHashSet<>();
        for (String tok : jdCombined.split("[^a-z0-9+#.]+")) {
            if ((tok.length() >= 3
                            || Set.of("ai", "ml", "qa", "ci", "cd", "js", "ts").contains(tok))
                    && !Set.of(
                                    "and",
                                    "the",
                                    "for",
                                    "with",
                                    "you",
                                    "our",
                                    "work",
                                    "team",
                                    "role",
                                    "build",
                                    "using",
                                    "strong",
                                    "experience",
                                    "intern",
                                    "fresher")
                            .contains(tok)) {
                jdTokens.add(tok);
            }
        }
        if (jdTokens.isEmpty()) {
            return 0.0;
        }
        int hits = 0;
        for (String tok : jdTokens) {
            if (matchesSkill(cvNorm, tok)) {
                hits++;
            }
        }
        return Math.min(1.0, ((double) hits / jdTokens.size()) / 0.6);
    }

    static boolean matchesSkill(String haystackNorm, String skill) {
        if (haystackNorm.isBlank() || skill == null || skill.isBlank()) {
            return false;
        }
        String cleanSkill = normalizeText(skill);
        String spacedHaystack =
                haystackNorm.replaceAll("[^a-z0-9+#.]", " ").replaceAll("\\s+", " ").strip();
        if (matchesPhrase(haystackNorm, spacedHaystack, cleanSkill)) {
            return true;
        }
        for (String segment : cleanSkill.split("[&,|()/]")) {
            String trimmed = segment.strip();
            if (trimmed.isEmpty()) continue;
            if (matchesPhrase(haystackNorm, spacedHaystack, trimmed)) {
                return true;
            }
            List<String> synonyms = SKILL_SYNONYMS.get(trimmed);
            if (synonyms != null) {
                for (String alias : synonyms) {
                    if (matchesPhrase(haystackNorm, spacedHaystack, alias)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    private static boolean matchesPhrase(String rawNorm, String spacedNorm, String phrase) {
        if (phrase == null || phrase.isBlank()) return false;
        if (phrase.length() >= 3 && !phrase.matches("[a-z]{1,2}")) {
            if (rawNorm.contains(phrase) || spacedNorm.contains(phrase)) {
                return true;
            }
        }
        Pattern bounded =
                Pattern.compile("(?<![a-z0-9+#])" + Pattern.quote(phrase) + "(?![a-z0-9+#])");
        return bounded.matcher(rawNorm).find() || bounded.matcher(spacedNorm).find();
    }

    private static int computeRoleLevelScore(CandidateSignals signals, CandidateJob job) {
        String jobRoleText =
                normalizeText(
                        nonNull(job.title())
                                + " "
                                + nonNull(job.targetRole())
                                + " "
                                + nonNull(job.careerTrack()));
        String candidateRoleText =
                normalizeText(
                        (signals.memoryEnabled() ? nonNull(signals.memoryPreferredRole()) : "")
                                + " "
                                + (signals.memoryEnabled() ? nonNull(signals.memoryGoal()) : "")
                                + " "
                                + nonNull(signals.headline())
                                + " "
                                + nonNull(signals.careerGoal())
                                + " "
                                + nonNull(signals.major())
                                + " "
                                + (signals.declaredInterests() == null
                                        ? ""
                                        : String.join(" ", signals.declaredInterests())));
        int score = 45;
        if (!candidateRoleText.isBlank()) {
            Set<String> jobTokens = significantTokens(jobRoleText);
            long overlap = jobTokens.stream().filter(candidateRoleText::contains).count();
            if (overlap >= 3) score += 35;
            else if (overlap == 2) score += 26;
            else if (overlap == 1) score += 16;
        }
        String level = normalizeText(job.experienceLevel());
        boolean earlyCareer =
                level.contains("intern") || level.contains("fresher") || level.contains("junior");
        boolean hasStudentSignals =
                signals.graduationYear() != null
                        || (signals.educationLevel() != null && !signals.educationLevel().isBlank())
                        || candidateRoleText.contains("intern")
                        || candidateRoleText.contains("fresher")
                        || candidateRoleText.contains("student")
                        || candidateRoleText.contains("junior");
        if (earlyCareer && hasStudentSignals) {
            score += 20;
        } else if (!level.isBlank() && candidateRoleText.contains(level)) {
            score += 20;
        } else if (!earlyCareer && candidateRoleText.isBlank()) {
            score -= 10;
        }
        return clamp(score);
    }

    private static int computeLocationScore(CandidateSignals signals, CandidateJob job) {
        String workMode = nonNull(job.workMode()).toUpperCase(Locale.ROOT);
        if (!signals.hasLocationPreference()) {
            return "REMOTE".equals(workMode) ? 80 : "HYBRID".equals(workMode) ? 70 : 60;
        }
        String prefLoc =
                signals.memoryEnabled()
                                && signals.memoryPreferredLocation() != null
                                && !signals.memoryPreferredLocation().isBlank()
                        ? signals.memoryPreferredLocation()
                        : signals.location();
        String candCity = normalizeCity(prefLoc);
        String jobCity = normalizeCity(job.location());
        if (candCity.equals("remote") && "REMOTE".equals(workMode)) {
            return 100;
        }
        if ("REMOTE".equals(workMode)) {
            return 90;
        }
        if (!candCity.isEmpty() && !jobCity.isEmpty() && jobCity.contains(candCity)) {
            return "HYBRID".equals(workMode) ? 100 : 95;
        }
        if (!candCity.isEmpty() && !jobCity.isEmpty() && candCity.contains(jobCity)) {
            return "HYBRID".equals(workMode) ? 100 : 95;
        }
        return "HYBRID".equals(workMode) ? 55 : 30;
    }

    private static int computeAffinityScore(CandidateSignals signals, CandidateJob job) {
        int score = 35;
        if (signals.followedCompanyIds() != null
                && signals.followedCompanyIds().contains(job.companyId())) {
            score += 30;
        }
        if (signals.savedScenarioIds() != null
                && signals.savedScenarioIds().contains(job.scenarioId())) {
            score += 15;
        }
        String jobTrack =
                normalizeText(
                        nonNull(job.careerTrack())
                                + " "
                                + nonNull(job.targetRole())
                                + " "
                                + nonNull(job.title()));
        if (signals.completedTracks() != null) {
            for (String completed : signals.completedTracks()) {
                String c = normalizeText(completed);
                if (!c.isEmpty()
                        && (jobTrack.contains(c) || c.contains(normalizeText(job.careerTrack())))) {
                    score += 15;
                    break;
                }
            }
        }
        if (signals.declaredInterests() != null) {
            for (String interest : signals.declaredInterests()) {
                for (String tok : significantTokens(interest)) {
                    if (jobTrack.contains(tok)) {
                        score += 12;
                        break;
                    }
                }
            }
        }
        if (signals.hasQuiz() && signals.topRiasec() != null) {
            for (int i = 0; i < Math.min(2, signals.topRiasec().size()); i++) {
                String code = signals.topRiasec().get(i).toUpperCase(Locale.ROOT);
                Set<String> trackKeywords = RIASEC_TO_TRACKS.getOrDefault(code, Set.of());
                if (trackKeywords.stream().anyMatch(jobTrack::contains)) {
                    score += (i == 0 ? 25 : 15);
                    break;
                }
            }
        }
        return clamp(score);
    }

    private static int computeFreshnessScore(CandidateJob job, Instant now) {
        int score = 50;
        if (job.publishedAt() != null) {
            long ageDays = Math.max(0, Duration.between(job.publishedAt(), now).toDays());
            if (ageDays <= 14) score = 85;
            else if (ageDays <= 45) score = 72;
            else if (ageDays <= 90) score = 60;
            else score = 48;
        }
        if (job.hasExploreTasks() || "RECRUITMENT".equalsIgnoreCase(job.experienceMode())) {
            score += 15;
        }
        return clamp(score);
    }

    private static List<String> buildReasons(
            CandidateSignals signals,
            CandidateJob job,
            List<String> matched,
            List<String> missing,
            int roleLevelScore,
            int locationScore,
            int affinityScore,
            boolean coldStart) {
        var reasons = new ArrayList<String>();
        if (coldStart) {
            reasons.add(
                    "Recommended starter opening with practical "
                            + (job.hasExploreTasks() ? "Job Explore preview" : "role overview")
                            + ". Add skills or take a Career Quiz for tighter ranking.");
            return reasons;
        }
        if (!matched.isEmpty()) {
            reasons.add(
                    "Matches your skills: "
                            + String.join(", ", matched.stream().limit(4).toList())
                            + (missing.isEmpty() ? "." : " (grow: " + missing.get(0) + ")."));
        } else if (roleLevelScore >= 70) {
            reasons.add(
                    "Aligns with your target role & level (" + nonNull(job.targetRole()) + ").");
        }
        if (locationScore >= 90 && signals.hasLocationPreference()) {
            reasons.add(
                    "Work location & mode fit ("
                            + nonNull(job.location())
                            + " · "
                            + nonNull(job.workMode())
                            + ").");
        } else if (affinityScore >= 65) {
            if (signals.followedCompanyIds() != null
                    && signals.followedCompanyIds().contains(job.companyId())) {
                reasons.add("From a company you follow (" + job.company() + ").");
            } else if (signals.hasQuiz()
                    && signals.topRiasec() != null
                    && !signals.topRiasec().isEmpty()) {
                reasons.add(
                        "Aligns with your top RIASEC profile ("
                                + String.join("", signals.topRiasec().stream().limit(3).toList())
                                + ").");
            }
        }
        if (reasons.isEmpty()) {
            reasons.add(
                    "Open "
                            + (job.experienceLevel() == null ? "IT" : job.experienceLevel())
                            + " opportunity at "
                            + job.company()
                            + ".");
        }
        return reasons.stream().limit(3).toList();
    }

    private static int computeQueryBoost(CandidateJob job, String normalizedFilter) {
        if (normalizedFilter.isBlank()) return 0;
        String haystack =
                normalizeText(
                        nonNull(job.title())
                                + " "
                                + nonNull(job.targetRole())
                                + " "
                                + nonNull(job.careerTrack())
                                + " "
                                + nonNull(job.company())
                                + " "
                                + nonNull(job.location())
                                + " "
                                + nonNull(job.workMode())
                                + " "
                                + nonNull(job.experienceLevel())
                                + " "
                                + (job.skills() == null ? "" : String.join(" ", job.skills())));
        int hits = 0;
        for (String tok : significantTokens(normalizedFilter)) {
            if (haystack.contains(tok)) hits += 20;
        }
        if (haystack.contains(normalizedFilter)) hits += 40;
        return hits;
    }

    private static String normalizeCity(String raw) {
        String norm = normalizeText(raw);
        if (norm.isEmpty()) return "";
        if (norm.contains("ho chi minh")
                || norm.contains("hcmc")
                || norm.contains("tp hcm")
                || norm.equals("hcm")
                || norm.contains("saigon")) {
            return "ho chi minh";
        }
        if (norm.contains("ha noi") || norm.contains("hanoi")) {
            return "ha noi";
        }
        if (norm.contains("da nang") || norm.contains("danang")) {
            return "da nang";
        }
        return norm;
    }

    private static Set<String> significantTokens(String input) {
        var set = new LinkedHashSet<String>();
        for (String tok : normalizeText(input).split("[^a-z0-9+#]+")) {
            if (tok.length() >= 2
                    && !Set.of("and", "the", "for", "with", "intern", "engineer", "developer")
                            .contains(tok)) {
                set.add(tok);
            } else if (Set.of(
                            "intern", "fresher", "junior", "mid", "senior", "ai", "qa", "ba", "pm")
                    .contains(tok)) {
                set.add(tok);
            }
        }
        return set;
    }

    public static String normalizeText(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String decomposed = Normalizer.normalize(raw, Normalizer.Form.NFD);
        String withoutMarks = NON_ASCII_MARKS.matcher(decomposed).replaceAll("");
        return withoutMarks
                .replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ")
                .strip();
    }

    private static int clamp(int value) {
        return Math.max(0, Math.min(100, value));
    }

    private static String nonNull(String value) {
        return value == null ? "" : value;
    }
}
