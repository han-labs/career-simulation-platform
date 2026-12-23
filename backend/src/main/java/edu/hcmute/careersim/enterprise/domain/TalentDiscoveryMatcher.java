package edu.hcmute.careersim.enterprise.domain;

import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.MatchSummary;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.ScoreBreakdown;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SelectedJob;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SharedCvRef;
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
        List<String> required = safeList(job.requiredSkills());
        List<String> practiced = safeList(practicedSkills);
        List<String> selfReported = safeList(selfReportedSkills);
        String foldedCv = foldText(defaultSharedCvText);

        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        int verifiedMatches = 0;
        int cvExtractedMatches = 0;

        for (String req : required) {
            String reqFolded = foldText(req);
            boolean hitSelf =
                    selfReported.stream().anyMatch(s -> skillsMatch(reqFolded, foldText(s)));
            boolean hitCv = !foldedCv.isEmpty() && cvContainsSkill(foldedCv, reqFolded);
            boolean hitPracticed =
                    practiced.stream().anyMatch(p -> skillsMatch(reqFolded, foldText(p)));
            if (hitSelf || hitCv || hitPracticed) {
                matched.add(req);
                if (!hitSelf && hitCv) {
                    cvExtractedMatches++;
                }
                if (hitPracticed) {
                    verifiedMatches++;
                }
            } else {
                missing.add(req);
            }
        }

        Set<String> jobTokens =
                significantTokens(job.title() + " " + job.targetRole() + " " + job.careerTrack());
        Set<String> candidateContextTokens =
                significantTokens(
                        safe(headline)
                                + " "
                                + safe(major)
                                + " "
                                + safe(educationLevel)
                                + " "
                                + String.join(" ", safeList(projectTexts)));
        long roleOverlap = jobTokens.stream().filter(candidateContextTokens::contains).count();

        int skillScore;
        int skillMax;
        int contextScore;
        int contextMax;
        int readinessScore;
        int readinessMax;
        if (!required.isEmpty()) {
            double skillRatio = (double) matched.size() / required.size();
            double skillPoints = skillRatio * 60.0 + Math.min(5.0, verifiedMatches * 2.5);
            double contextPoints =
                    jobTokens.isEmpty()
                            ? (candidateContextTokens.isEmpty() ? 0.0 : 10.0)
                            : Math.min(
                                    20.0,
                                    ((double) roleOverlap / Math.min(3, jobTokens.size())) * 20.0);
            double readinessPoints =
                    (!safeList(sharedCvs).isEmpty() ? 10.0 : 0.0)
                            + ((completedExperienceCount > 0 || !practiced.isEmpty()) ? 5.0 : 0.0);
            skillMax = 65;
            contextMax = 20;
            readinessMax = 15;
            skillScore = Math.max(0, Math.min(skillMax, (int) Math.round(skillPoints)));
            contextScore = Math.max(0, Math.min(contextMax, (int) Math.round(contextPoints)));
            readinessScore = Math.max(0, Math.min(readinessMax, (int) Math.round(readinessPoints)));
        } else {
            double contextPoints =
                    jobTokens.isEmpty()
                            ? 20.0
                            : Math.min(
                                    55.0,
                                    ((double) roleOverlap / Math.min(3, jobTokens.size())) * 55.0);
            double readinessPoints =
                    (!safeList(sharedCvs).isEmpty() ? 25.0 : 0.0)
                            + Math.min(15.0, selfReported.size() * 3.0)
                            + Math.min(
                                    5.0, practiced.size() * 2.5 + completedExperienceCount * 2.5);
            skillMax = 0;
            contextMax = 55;
            readinessMax = 45;
            skillScore = 0;
            contextScore = Math.max(0, Math.min(contextMax, (int) Math.round(contextPoints)));
            readinessScore = Math.max(0, Math.min(readinessMax, (int) Math.round(readinessPoints)));
        }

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

        List<String> reasons = new ArrayList<>(4);
        if (!required.isEmpty()) {
            String summary =
                    matched.isEmpty()
                            ? "No direct required skill matches yet out of "
                                    + required.size()
                                    + " listed skills."
                            : "Matches "
                                    + matched.size()
                                    + " of "
                                    + required.size()
                                    + " job skills ("
                                    + String.join(", ", matched.stream().limit(4).toList())
                                    + (matched.size() > 4 ? ", …" : "")
                                    + ").";
            if (cvExtractedMatches > 0) {
                summary += " Includes " + cvExtractedMatches + " skill(s) found in shared CV.";
            }
            if (verifiedMatches > 0) {
                summary +=
                        " Plus " + verifiedMatches + " supplementary Job Explore badge skill(s).";
            }
            reasons.add(summary);
        } else if (!selfReported.isEmpty() || !foldedCv.isEmpty() || !practiced.isEmpty()) {
            reasons.add("Public profile and shared CV show relevant technical readiness.");
        }
        if (roleOverlap > 0) {
            reasons.add("Profile headline/major/projects align with " + job.targetRole() + ".");
        }
        if (!safeList(sharedCvs).isEmpty()) {
            reasons.add(sharedCvs.size() + " shared CV document(s) ready for inline preview.");
        }
        if (!missing.isEmpty() && reasons.size() < 4) {
            reasons.add(
                    "Skills to probe in screening: "
                            + String.join(", ", missing.stream().limit(3).toList())
                            + (missing.size() > 3 ? ", …" : "")
                            + ".");
        }

        return new MatchSummary(
                matchPercent,
                fitTier,
                matched.stream().limit(10).toList(),
                missing.stream().limit(10).toList(),
                reasons.stream().limit(4).toList(),
                breakdown);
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
