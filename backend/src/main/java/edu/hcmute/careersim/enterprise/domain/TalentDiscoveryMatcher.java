package edu.hcmute.careersim.enterprise.domain;

import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.MatchSummary;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.ScoreBreakdown;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SelectedJob;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SharedCvRef;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Pure deterministic matching and normalization rules for opt-in Enterprise Talent Discovery.
 * Relies strictly on public opt-in candidate signals; zero AI calls and zero private PII.
 */
public final class TalentDiscoveryMatcher {
    private static final Pattern NON_ASCII_MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9+.#]+");

    private static final List<String> IT_STACK_KEYWORDS =
            List.of(
                    "Java",
                    "Spring Boot",
                    "PostgreSQL",
                    "SQL",
                    "Python",
                    "FastAPI",
                    "TypeScript",
                    "JavaScript",
                    "React",
                    "Next.js",
                    "Vue",
                    "Node.js",
                    ".NET",
                    "C#",
                    "Docker",
                    "Kubernetes",
                    "REST API",
                    "GraphQL",
                    "MongoDB",
                    "Redis",
                    "Git",
                    "CI/CD",
                    "DevOps",
                    "Playwright",
                    "QA Automation",
                    "LLM",
                    "RAG",
                    "Machine Learning",
                    "NLP",
                    "AWS",
                    "GCP",
                    "Azure",
                    "Flutter",
                    "Android",
                    "Kotlin",
                    "Swift",
                    "iOS",
                    "Linux",
                    "Figma",
                    "Cybersecurity",
                    "System Design");

    private static final Map<String, List<String>> SKILL_SYNONYMS = buildSynonyms();
    private static final Set<String> TECH_TERM_KEYS = buildTechTermKeys();
    private static final Set<String> SHORT_TECH_SYMBOLS =
            Set.of("ai", "ml", "qa", "ui", "ux", "ci", "cd", "js", "ts", "db", "go", "io", "c#");
    private static final Set<String> ATS_STOPWORDS =
            Set.of(
                    "the",
                    "and",
                    "for",
                    "with",
                    "you",
                    "your",
                    "our",
                    "will",
                    "work",
                    "working",
                    "team",
                    "teams",
                    "role",
                    "job",
                    "join",
                    "build",
                    "building",
                    "using",
                    "used",
                    "strong",
                    "good",
                    "experience",
                    "skill",
                    "skills",
                    "intern",
                    "fresher",
                    "junior",
                    "candidate",
                    "summary",
                    "description",
                    "cua",
                    "cho",
                    "voi",
                    "lam",
                    "viec",
                    "cong",
                    "ty",
                    "ung",
                    "vien",
                    "kinh",
                    "nghiem",
                    "nang",
                    "phat",
                    "trien",
                    "thong",
                    "can",
                    "yeu",
                    "cau",
                    "biet",
                    "mot",
                    "cac",
                    "nhung",
                    "trong",
                    "tren",
                    "duoi",
                    "tai",
                    "theo",
                    "khi",
                    "den",
                    "hay",
                    "hoac",
                    "duoc",
                    "dang",
                    "nhat",
                    "tot",
                    "thanh",
                    "thao",
                    "thuc",
                    "tap");

    private static Set<String> buildTechTermKeys() {
        Set<String> keys = new LinkedHashSet<>();
        for (String kw : IT_STACK_KEYWORDS) {
            keys.addAll(extractAtsTokensRaw(kw));
        }
        SKILL_SYNONYMS.keySet().forEach(k -> keys.addAll(extractAtsTokensRaw(k)));
        return Set.copyOf(keys);
    }

    private static Map<String, List<String>> buildSynonyms() {
        Map<String, Set<String>> graph = new LinkedHashMap<>();

        // Bidirectional synonym groups for true IT domain aliases/abbreviations.
        List<List<String>> bidirectionalGroups =
                List.of(
                        List.of("be", "backend", "back-end", "back end"),
                        List.of("fe", "frontend", "front-end", "front end"),
                        List.of("fullstack", "full-stack", "full stack"),
                        List.of("react", "reactjs", "react.js", "react 18", "react 19"),
                        List.of("nextjs", "next.js", "next js"),
                        List.of("vue", "vuejs", "vue.js", "nuxt"),
                        List.of("node.js", "nodejs", "node js", "express", "nestjs"),
                        List.of("typescript", "ts"),
                        List.of("javascript", "js", "es6"),
                        List.of("postgresql", "postgres", "pg", "pgsql"),
                        List.of("mongodb", "mongo"),
                        List.of("redis", "in-memory cache"),
                        List.of("graphql", "gql"),
                        List.of("dotnet", ".net", "c#", "asp.net"),
                        List.of("spring boot", "spring", "java spring"),
                        List.of("java", "jvm", "jdk"),
                        List.of("python", "py"),
                        List.of("ml", "machine learning"),
                        List.of("nlp", "natural language processing"),
                        List.of("llm", "large language model", "genai", "prompt", "ai"),
                        List.of(
                                "llm & prompting",
                                "llm",
                                "prompt",
                                "genai",
                                "large language model"),
                        List.of("rag", "retrieval", "vector", "embedding", "pgvector"),
                        List.of("rag & vector db", "rag", "vector", "pgvector"),
                        List.of("docker", "container", "dockerfile"),
                        List.of("kubernetes", "k8s", "helm"),
                        List.of(
                                "ci/cd",
                                "github actions",
                                "jenkins",
                                "gitlab ci",
                                "pipeline",
                                "devops"),
                        List.of("rest api", "restful", "openapi", "http api", "api"),
                        List.of("qa automation", "qa", "test automation", "e2e", "testing"),
                        List.of("playwright", "selenium", "cypress", "e2e", "qa automation"),
                        List.of("aws", "amazon web services"),
                        List.of("gcp", "google cloud"),
                        List.of("azure", "microsoft azure"),
                        List.of("flutter", "dart"),
                        List.of("android", "kotlin"),
                        List.of("swift", "ios"),
                        List.of("cybersecurity", "soc", "siem", "security", "owasp"),
                        List.of("figma", "ui/ux", "ui design", "ux design"));

        for (List<String> group : bidirectionalGroups) {
            for (String term : group) {
                String key = term.toLowerCase(Locale.ROOT);
                Set<String> related = graph.computeIfAbsent(key, ignored -> new LinkedHashSet<>());
                for (String peer : group) {
                    String peerKey = peer.toLowerCase(Locale.ROOT);
                    if (!peerKey.equals(key)) {
                        related.add(peerKey);
                    }
                }
            }
        }

        // Unidirectional broader-term links (preserved from Round 1 for stack hierarchy matching).
        addOneWay(graph, "sql", List.of("postgresql", "postgres", "mysql", "tsql", "database"));
        addOneWay(graph, "postgresql", List.of("sql"));
        addOneWay(graph, "java", List.of("spring boot"));
        addOneWay(graph, "python", List.of("fastapi", "django", "flask"));
        addOneWay(graph, "fastapi", List.of("python"));

        Map<String, List<String>> frozen = new LinkedHashMap<>();
        graph.forEach((k, v) -> frozen.put(k, List.copyOf(v)));
        return Map.copyOf(frozen);
    }

    private static void addOneWay(
            Map<String, Set<String>> graph, String source, List<String> targets) {
        Set<String> set =
                graph.computeIfAbsent(
                        source.toLowerCase(Locale.ROOT), ignored -> new LinkedHashSet<>());
        for (String target : targets) {
            String peer = target.toLowerCase(Locale.ROOT);
            if (!peer.equals(source)) {
                set.add(peer);
            }
        }
    }

    private TalentDiscoveryMatcher() {}

    public static List<String> extractRequiredSkills(
            List<String> scenarioSkillsJson,
            List<String> taskSkills,
            String title,
            String targetRole,
            String careerTrack,
            String jobDescription) {
        Map<String, String> collected = new LinkedHashMap<>();
        addDistinctSkills(collected, scenarioSkillsJson);
        addDistinctSkills(collected, taskSkills);

        if (collected.size() < 3) {
            String jobText =
                    foldText(
                            String.join(
                                    " ",
                                    safe(title),
                                    safe(targetRole),
                                    safe(careerTrack),
                                    safe(jobDescription)));
            for (String keyword : IT_STACK_KEYWORDS) {
                String foldedKeyword = foldText(keyword);
                if (containsWholeTerm(jobText, foldedKeyword)) {
                    collected.putIfAbsent(foldedKeyword, keyword);
                }
                if (collected.size() >= 12) {
                    break;
                }
            }
        }
        return collected.values().stream().limit(15).toList();
    }

    public static boolean matchesQuery(
            String rawQuery,
            String displayName,
            String headline,
            String schoolName,
            String major,
            String about,
            List<String> skills,
            List<String> practicedSkills,
            List<String> projectTexts) {
        return matchesQuery(
                rawQuery,
                displayName,
                headline,
                schoolName,
                major,
                about,
                skills,
                practicedSkills,
                projectTexts,
                "");
    }

    public static boolean matchesQuery(
            String rawQuery,
            String displayName,
            String headline,
            String schoolName,
            String major,
            String about,
            List<String> skills,
            List<String> practicedSkills,
            List<String> projectTexts,
            String defaultSharedCvText) {
        String needle = foldText(rawQuery);
        if (needle.isEmpty()) {
            return true;
        }
        StringBuilder haystack = new StringBuilder();
        haystack.append(foldText(displayName))
                .append(' ')
                .append(foldText(headline))
                .append(' ')
                .append(foldText(schoolName))
                .append(' ')
                .append(foldText(major))
                .append(' ')
                .append(foldText(about));
        for (String skill : safeList(skills)) {
            haystack.append(' ').append(foldText(skill));
        }
        for (String project : safeList(projectTexts)) {
            haystack.append(' ').append(foldText(project));
        }
        String foldedCv = foldText(defaultSharedCvText);
        if (!foldedCv.isEmpty()) {
            haystack.append(' ').append(foldedCv);
        }
        for (String practiced : safeList(practicedSkills)) {
            haystack.append(' ').append(foldText(practiced));
        }
        String full = haystack.toString();
        if (matchesQueryTermOrSynonym(full, needle)) {
            return true;
        }
        String[] tokens = needle.split("\\s+");
        return tokens.length > 1
                && Arrays.stream(tokens).allMatch(token -> matchesQueryTermOrSynonym(full, token));
    }

    private static boolean matchesQueryTermOrSynonym(String haystack, String term) {
        if (containsWholeTerm(haystack, term)) {
            return true;
        }
        for (String synonym : SKILL_SYNONYMS.getOrDefault(term, List.of())) {
            if (containsWholeTerm(haystack, synonym)) {
                return true;
            }
        }
        return false;
    }

    public static boolean matchesSkill(
            String targetSkill, List<String> skills, List<String> practicedSkills) {
        return matchesSkill(targetSkill, skills, practicedSkills, "");
    }

    public static boolean matchesSkill(
            String targetSkill,
            List<String> skills,
            List<String> practicedSkills,
            String defaultSharedCvText) {
        String needle = foldText(targetSkill);
        if (needle.isEmpty()) {
            return true;
        }
        for (String skill : safeList(skills)) {
            if (skillsMatch(needle, foldText(skill))) {
                return true;
            }
        }
        String foldedCv = foldText(defaultSharedCvText);
        if (!foldedCv.isEmpty() && cvContainsSkill(foldedCv, needle)) {
            return true;
        }
        for (String skill : safeList(practicedSkills)) {
            if (skillsMatch(needle, foldText(skill))) {
                return true;
            }
        }
        return false;
    }

    private static boolean cvContainsSkill(String foldedCv, String foldedSkill) {
        return matchesQueryTermOrSynonym(foldedCv, foldedSkill);
    }

    public static boolean matchesEducationLevel(String filterLevel, String candidateLevel) {
        String filter = foldText(filterLevel);
        if (filter.isEmpty()) {
            return true;
        }
        String actual = foldText(candidateLevel);
        if (actual.isEmpty()) {
            return false;
        }
        return actual.equals(filter) || actual.contains(filter) || filter.contains(actual);
    }

    public static int baseRelevanceScore(
            int sharedCvCount,
            int practicedCount,
            int completedExperiences,
            int skillCount,
            int projectCount,
            String headline) {
        int score = 0;
        if (sharedCvCount > 0) score += 25;
        score += Math.min(28, skillCount * 4);
        score += Math.min(9, projectCount * 3);
        score += Math.min(20, practicedCount * 4);
        score += Math.min(12, completedExperiences * 4);
        if (!safe(headline).isBlank()) score += 6;
        return Math.min(100, score);
    }

    public static MatchSummary evaluateMatch(
            SelectedJob job,
            List<String> selfReportedSkills,
            List<String> practicedSkills,
            int completedExperienceCount,
            List<SharedCvRef> sharedCvs,
            String headline,
            String major,
            String educationLevel,
            List<String> projectTexts) {
        return evaluateMatch(
                job,
                selfReportedSkills,
                practicedSkills,
                completedExperienceCount,
                sharedCvs,
                headline,
                major,
                educationLevel,
                projectTexts,
                "");
    }

    public static MatchSummary evaluateMatch(
            SelectedJob job,
            List<String> selfReportedSkills,
            List<String> practicedSkills,
            int completedExperienceCount,
            List<SharedCvRef> sharedCvs,
            String headline,
            String major,
            String educationLevel,
            List<String> projectTexts,
            String defaultSharedCvText) {
        return evaluateMatch(
                job,
                selfReportedSkills,
                practicedSkills,
                completedExperienceCount,
                sharedCvs,
                headline,
                "",
                major,
                educationLevel,
                projectTexts,
                List.of(),
                defaultSharedCvText);
    }

    public static MatchSummary evaluateMatch(
            SelectedJob job,
            List<String> selfReportedSkills,
            List<String> practicedSkills,
            int completedExperienceCount,
            List<SharedCvRef> sharedCvs,
            String headline,
            String about,
            String major,
            String educationLevel,
            List<String> projectTexts,
            List<ProfileLink> links,
            String defaultSharedCvText) {
        List<String> required = safeList(job.requiredSkills());
        List<String> practiced = safeList(practicedSkills);
        List<String> selfReported = safeList(selfReportedSkills);
        String foldedCv = foldText(defaultSharedCvText);
        boolean cvAnalyzed = !foldedCv.isEmpty();

        // Pillar 1A: Required JD Skills verified directly in CV (1.0) vs deduplicated Profile-only
        // (0.65)
        List<String> matched = new ArrayList<>();
        List<String> matchedFromCv = new ArrayList<>();
        List<String> matchedFromProfileOnly = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        Set<String> cvCreditedTerms = new LinkedHashSet<>();

        for (String req : required) {
            String reqFolded = foldText(req);
            boolean hitCv = cvAnalyzed && cvContainsSkill(foldedCv, reqFolded);
            if (hitCv) {
                matched.add(req);
                matchedFromCv.add(req);
                addCreditedSkillTerms(cvCreditedTerms, reqFolded);
                continue;
            }
            boolean hitSelf =
                    selfReported.stream().anyMatch(s -> skillsMatch(reqFolded, foldText(s)));
            if (hitSelf) {
                matched.add(req);
                matchedFromProfileOnly.add(req);
            } else {
                missing.add(req);
            }
        }

        // Pillar 1B: Full JD <-> CV Lexical/TF-IDF Content Similarity (0 when no readable CV)
        Map<String, Double> jdTermWeights = extractWeightedJdTerms(job);
        Set<String> cvTokenSet = cvAnalyzed ? extractAtsTokens(foldedCv) : Set.of();
        double lexicalRatio = 0.0;
        if (cvAnalyzed && !jdTermWeights.isEmpty()) {
            double totalWeight = 0.0;
            double coveredWeight = 0.0;
            for (Map.Entry<String, Double> entry : jdTermWeights.entrySet()) {
                String term = entry.getKey();
                double weight = entry.getValue();
                totalWeight += weight;
                if (cvTokenMatchesTerm(foldedCv, cvTokenSet, term)) {
                    coveredWeight += weight;
                    cvCreditedTerms.add(term);
                    for (String syn : SKILL_SYNONYMS.getOrDefault(term, List.of())) {
                        cvCreditedTerms.addAll(extractAtsTokens(syn));
                    }
                }
            }
            if (totalWeight > 0.0) {
                lexicalRatio = Math.min(1.0, (coveredWeight / totalWeight) / 0.65);
            }
        }

        int skillMax = 70;
        int skillScore;
        if (!required.isEmpty()) {
            double weightedSkillCredits =
                    matchedFromCv.size() * 1.0 + matchedFromProfileOnly.size() * 0.65;
            double requiredSkillPoints = (weightedSkillCredits / required.size()) * 45.0;
            double lexicalPoints = cvAnalyzed ? lexicalRatio * 25.0 : 0.0;
            skillScore =
                    Math.max(
                            0,
                            Math.min(
                                    skillMax,
                                    (int) Math.round(requiredSkillPoints + lexicalPoints)));
        } else {
            skillScore =
                    cvAnalyzed
                            ? Math.max(0, Math.min(skillMax, (int) Math.round(lexicalRatio * 70.0)))
                            : 0;
        }

        // Pillar 2 (15 max): Non-duplicated Profile & Projects Complement (strip CV-credited terms)
        Set<String> complementTokens =
                extractAtsTokens(
                        safe(headline)
                                + " "
                                + safe(major)
                                + " "
                                + safe(educationLevel)
                                + " "
                                + String.join(" ", safeList(projectTexts)));
        complementTokens.removeAll(cvCreditedTerms);

        Set<String> nonDupJobTokens =
                new LinkedHashSet<>(
                        extractAtsTokens(
                                safe(job.title())
                                        + " "
                                        + safe(job.targetRole())
                                        + " "
                                        + safe(job.careerTrack())
                                        + " "
                                        + safe(job.jobDescription())));
        nonDupJobTokens.removeAll(cvCreditedTerms);

        long complementHits = countMatchingTokens(complementTokens, nonDupJobTokens);
        double alignPts;
        if (!nonDupJobTokens.isEmpty()) {
            alignPts =
                    Math.min(
                            10.0,
                            ((double) complementHits / Math.min(3, nonDupJobTokens.size())) * 10.0);
        } else {
            alignPts = Math.min(10.0, complementTokens.size() * 2.5);
        }

        Set<String> nonCvProjectTokens = extractAtsTokens(String.join(" ", safeList(projectTexts)));
        nonCvProjectTokens.removeAll(cvCreditedTerms);
        double projectBreadthPts =
                (!safeList(projectTexts).isEmpty() && !nonCvProjectTokens.isEmpty()) ? 3.0 : 0.0;
        boolean hasRelevanceAnchor =
                complementHits > 0 || !matched.isEmpty() || (cvAnalyzed && lexicalRatio >= 0.2);
        double eduPts =
                (hasRelevanceAnchor && (!safe(major).isBlank() || !safe(educationLevel).isBlank()))
                        ? 2.0
                        : 0.0;

        int contextMax = 15;
        int contextScore =
                Math.max(
                        0,
                        Math.min(
                                contextMax,
                                (int) Math.round(alignPts + projectBreadthPts + eduPts)));

        // Pillar 3 (15 max): Profile Professionalism (5) + CV Readiness (5) + Job Explore Badge (5)
        double profPts =
                (!safe(headline).isBlank() ? 1.0 : 0.0)
                        + (safe(about).strip().length() >= 40 ? 1.5 : 0.0)
                        + (!safeList(projectTexts).isEmpty() ? 1.5 : 0.0)
                        + (!safeList(links).isEmpty() ? 1.0 : 0.0);
        int cvReadyPts = (!safeList(sharedCvs).isEmpty() && cvAnalyzed) ? 5 : 0;
        int jobExplorePts = (completedExperienceCount > 0 || !practiced.isEmpty()) ? 5 : 0;
        int readinessMax = 15;
        int readinessScore =
                Math.max(
                        0,
                        Math.min(
                                readinessMax,
                                (int) Math.round(profPts) + cvReadyPts + jobExplorePts));

        int matchPercent = Math.max(0, Math.min(100, skillScore + contextScore + readinessScore));
        ScoreBreakdown breakdown =
                new ScoreBreakdown(
                        skillScore,
                        skillMax,
                        contextScore,
                        contextMax,
                        readinessScore,
                        readinessMax);
        String fitTier =
                matchPercent >= 75
                        ? "STRONG_MATCH"
                        : (matchPercent >= 50 ? "GOOD_FIT" : "EXPLORING");

        String summaryLine =
                buildSummaryLine(
                        cvAnalyzed, required, matched, matchedFromCv, matchedFromProfileOnly);
        List<String> reasons =
                buildReasons(
                        cvAnalyzed,
                        required,
                        matchedFromCv,
                        matchedFromProfileOnly,
                        missing,
                        lexicalRatio,
                        contextScore,
                        job.targetRole(),
                        jobExplorePts > 0);

        return new MatchSummary(
                matchPercent,
                fitTier,
                matched.stream().limit(10).toList(),
                missing.stream().limit(10).toList(),
                reasons.stream().limit(4).toList(),
                breakdown,
                cvAnalyzed,
                matchedFromCv.stream().limit(10).toList(),
                matchedFromProfileOnly.stream().limit(10).toList(),
                summaryLine);
    }

    private static String buildSummaryLine(
            boolean cvAnalyzed,
            List<String> required,
            List<String> matched,
            List<String> matchedFromCv,
            List<String> matchedFromProfileOnly) {
        if (!cvAnalyzed) {
            return required.isEmpty()
                    ? "No shared CV — preliminary profile match"
                    : "No shared CV — preliminary profile match ("
                            + matched.size()
                            + "/"
                            + required.size()
                            + " skills)";
        }
        if (required.isEmpty()) {
            return "CV analyzed against job description";
        }
        String base = "CV matches " + matchedFromCv.size() + "/" + required.size() + " JD skills";
        if (!matchedFromProfileOnly.isEmpty()) {
            return base + " (+" + matchedFromProfileOnly.size() + " on profile)";
        }
        return base;
    }

    private static List<String> buildReasons(
            boolean cvAnalyzed,
            List<String> required,
            List<String> matchedFromCv,
            List<String> matchedFromProfileOnly,
            List<String> missing,
            double lexicalRatio,
            int contextScore,
            String targetRole,
            boolean hasJobExploreBadge) {
        List<String> reasons = new ArrayList<>(4);
        if (!cvAnalyzed) {
            reasons.add(
                    "No readable shared CV uploaded — preliminary score based on public profile only");
        }
        if (!required.isEmpty()) {
            if (!matchedFromCv.isEmpty()) {
                reasons.add(
                        "CV verifies "
                                + matchedFromCv.size()
                                + " of "
                                + required.size()
                                + " required skills ("
                                + String.join(", ", matchedFromCv.stream().limit(4).toList())
                                + (matchedFromCv.size() > 4 ? ", …" : "")
                                + ").");
            }
            if (!matchedFromProfileOnly.isEmpty()) {
                reasons.add(
                        "Profile skills add "
                                + matchedFromProfileOnly.size()
                                + " extra skill(s) not listed in CV ("
                                + String.join(
                                        ", ", matchedFromProfileOnly.stream().limit(3).toList())
                                + (matchedFromProfileOnly.size() > 3 ? ", …" : "")
                                + ").");
            }
            if (matchedFromCv.isEmpty() && matchedFromProfileOnly.isEmpty()) {
                reasons.add(
                        "No required JD skills matched yet out of "
                                + required.size()
                                + " listed skills.");
            }
        }
        if (cvAnalyzed && lexicalRatio >= 0.45 && reasons.size() < 4) {
            reasons.add("Shared CV content aligns closely with full job description terminology.");
        }
        if (contextScore >= 6 && reasons.size() < 4 && !safe(targetRole).isBlank()) {
            reasons.add("Profile headline, major & projects complement " + targetRole + ".");
        }
        if (hasJobExploreBadge && reasons.size() < 4) {
            reasons.add("Includes verified Job Explore badge (+5 readiness bonus).");
        }
        if (!missing.isEmpty() && reasons.size() < 4) {
            reasons.add(
                    "Skills to probe in screening: "
                            + String.join(", ", missing.stream().limit(3).toList())
                            + (missing.size() > 3 ? ", …" : "")
                            + ".");
        }
        return reasons;
    }

    private static void addCreditedSkillTerms(Set<String> target, String foldedSkill) {
        target.addAll(extractAtsTokens(foldedSkill));
        for (String syn : SKILL_SYNONYMS.getOrDefault(foldedSkill, List.of())) {
            target.addAll(extractAtsTokens(syn));
        }
    }

    private static Map<String, Double> extractWeightedJdTerms(SelectedJob job) {
        String combined =
                String.join(
                        " ",
                        safe(job.title()),
                        safe(job.targetRole()),
                        safe(job.careerTrack()),
                        safe(job.jobDescription()));
        Map<String, Integer> freq = new LinkedHashMap<>();
        for (String tok : extractAtsTokensRaw(combined)) {
            if (isSignificantAtsToken(tok)) {
                freq.merge(canonicalToken(tok), 1, Integer::sum);
            }
        }
        Map<String, Double> weights = new LinkedHashMap<>();
        freq.forEach(
                (term, count) -> {
                    double tfBoost = 1.0 + Math.min(0.6, (count - 1) * 0.25);
                    double idfProxy =
                            TECH_TERM_KEYS.contains(term) ? 1.4 : (term.length() >= 5 ? 1.1 : 0.85);
                    weights.put(term, tfBoost * idfProxy);
                });
        return weights;
    }

    private static boolean cvTokenMatchesTerm(
            String foldedCv, Set<String> cvTokens, String canonicalJdTerm) {
        if (cvTokens.contains(canonicalJdTerm) || containsWholeTerm(foldedCv, canonicalJdTerm)) {
            return true;
        }
        for (String syn : SKILL_SYNONYMS.getOrDefault(canonicalJdTerm, List.of())) {
            String canonSyn = canonicalToken(foldText(syn));
            if ((!canonSyn.isEmpty() && cvTokens.contains(canonSyn))
                    || containsWholeTerm(foldedCv, syn)) {
                return true;
            }
        }
        return false;
    }

    private static long countMatchingTokens(Set<String> candidateTokens, Set<String> jobTokens) {
        long hits = 0L;
        for (String jt : jobTokens) {
            if (candidateTokens.contains(jt)) {
                hits++;
                continue;
            }
            for (String syn : SKILL_SYNONYMS.getOrDefault(jt, List.of())) {
                String canonSyn = canonicalToken(foldText(syn));
                if (!canonSyn.isEmpty() && candidateTokens.contains(canonSyn)) {
                    hits++;
                    break;
                }
            }
        }
        return hits;
    }

    private static Set<String> extractAtsTokens(String text) {
        if (text == null || text.isBlank()) {
            return new LinkedHashSet<>();
        }
        Set<String> out = new LinkedHashSet<>();
        for (String raw : extractAtsTokensRaw(text)) {
            if (isSignificantAtsToken(raw)) {
                out.add(canonicalToken(raw));
            }
        }
        return out;
    }

    private static List<String> extractAtsTokensRaw(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        String[] parts = NON_ALNUM.split(foldText(text));
        List<String> out = new ArrayList<>(parts.length);
        for (String p : parts) {
            if (!p.isEmpty()) {
                out.add(p);
            }
        }
        return out;
    }

    private static boolean isSignificantAtsToken(String tok) {
        if (tok == null || tok.isEmpty() || ATS_STOPWORDS.contains(tok)) {
            return false;
        }
        return tok.length() >= 3 || SHORT_TECH_SYMBOLS.contains(tok);
    }

    private static String canonicalToken(String tok) {
        if (tok.length() > 4 && tok.endsWith("ies")) {
            return tok.substring(0, tok.length() - 3) + "y";
        }
        if (tok.length() > 4 && tok.endsWith("s") && !tok.endsWith("ss") && !tok.endsWith("us")) {
            return tok.substring(0, tok.length() - 1);
        }
        return tok;
    }

    public static String foldText(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String clean = raw.replace('đ', 'd').replace('Đ', 'D').strip();
        String decomposed = Normalizer.normalize(clean, Normalizer.Form.NFD);
        return NON_ASCII_MARKS
                .matcher(decomposed)
                .replaceAll("")
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static boolean skillsMatch(String left, String right) {
        if (left.isEmpty() || right.isEmpty()) {
            return false;
        }
        if (left.equals(right)) {
            return true;
        }
        if (left.length() >= 3
                && right.length() >= 3
                && (containsWholeTerm(left, right) || containsWholeTerm(right, left))) {
            return true;
        }
        List<String> leftSynonyms = SKILL_SYNONYMS.getOrDefault(left, List.of());
        if (leftSynonyms.contains(right)) {
            return true;
        }
        List<String> rightSynonyms = SKILL_SYNONYMS.getOrDefault(right, List.of());
        return rightSynonyms.contains(left);
    }

    private static boolean containsWholeTerm(String haystack, String foldedTerm) {
        if (haystack.isEmpty() || foldedTerm.isEmpty()) {
            return false;
        }
        int idx = haystack.indexOf(foldedTerm);
        while (idx >= 0) {
            boolean startOk = idx == 0 || !Character.isLetterOrDigit(haystack.charAt(idx - 1));
            int end = idx + foldedTerm.length();
            boolean endOk =
                    end >= haystack.length() || !Character.isLetterOrDigit(haystack.charAt(end));
            if (startOk && endOk) {
                return true;
            }
            idx = haystack.indexOf(foldedTerm, idx + 1);
        }
        return false;
    }

    private static Set<String> significantTokens(String text) {
        if (text == null || text.isBlank()) {
            return Set.of();
        }
        String[] parts = NON_ALNUM.split(foldText(text));
        Set<String> tokens = new LinkedHashSet<>();
        for (String p : parts) {
            if (p.length() >= 3
                    && !Set.of("the", "and", "for", "with", "intern", "thuc", "tap").contains(p)) {
                tokens.add(p);
            }
        }
        return tokens;
    }

    private static void addDistinctSkills(Map<String, String> target, List<String> incoming) {
        for (String raw : safeList(incoming)) {
            if (raw == null || raw.isBlank()) continue;
            String clean = raw.strip();
            String key = foldText(clean);
            if (!key.isEmpty()) {
                target.putIfAbsent(key, clean);
            }
        }
    }

    private static String safe(String s) {
        return s == null ? "" : s;
    }

    private static <T> List<T> safeList(List<T> list) {
        return list == null ? List.of() : list;
    }
}
