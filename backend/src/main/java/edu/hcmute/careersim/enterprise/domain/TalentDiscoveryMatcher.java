package edu.hcmute.careersim.enterprise.domain;

import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.MatchSummary;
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
                    "Node.js",
                    "Docker",
                    "Kubernetes",
                    "REST API",
                    "Git",
                    "CI/CD",
                    "Playwright",
                    "QA Automation",
                    "LLM",
                    "RAG",
                    "Machine Learning",
                    "AWS",
                    "Linux",
                    "Figma",
                    "Cybersecurity",
                    "System Design");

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
                    Map.entry("fastapi", List.of("python")),
                    Map.entry("llm", List.of("large language model", "genai", "prompt", "ai")),
                    Map.entry(
                            "llm & prompting",
                            List.of("llm", "prompt", "genai", "large language model")),
                    Map.entry("rag", List.of("retrieval", "vector", "embedding", "pgvector")),
                    Map.entry("rag & vector db", List.of("rag", "vector", "pgvector")),
                    Map.entry("docker", List.of("container", "dockerfile")),
                    Map.entry("kubernetes", List.of("k8s", "helm")),
                    Map.entry(
                            "ci/cd", List.of("github actions", "jenkins", "gitlab ci", "pipeline")),
                    Map.entry("rest api", List.of("restful", "openapi", "http api", "api")),
                    Map.entry("qa automation", List.of("qa", "test automation", "e2e", "testing")),
                    Map.entry("playwright", List.of("selenium", "cypress", "e2e", "qa automation")),
                    Map.entry("cybersecurity", List.of("soc", "siem", "security", "owasp")));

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
        for (String practiced : safeList(practicedSkills)) {
            haystack.append(' ').append(foldText(practiced));
        }
        for (String project : safeList(projectTexts)) {
            haystack.append(' ').append(foldText(project));
        }
        String full = haystack.toString();
        if (full.contains(needle)) {
            return true;
        }
        String[] tokens = needle.split("\\s+");
        return tokens.length > 1 && Arrays.stream(tokens).allMatch(full::contains);
    }

    public static boolean matchesSkill(
            String targetSkill, List<String> skills, List<String> practicedSkills) {
        String needle = foldText(targetSkill);
        if (needle.isEmpty()) {
            return true;
        }
        for (String skill : safeList(practicedSkills)) {
            if (skillsMatch(needle, foldText(skill))) {
                return true;
            }
        }
        for (String skill : safeList(skills)) {
            if (skillsMatch(needle, foldText(skill))) {
                return true;
            }
        }
        return false;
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
        if (sharedCvCount > 0) score += 20;
        score += Math.min(35, practicedCount * 7);
        score += Math.min(15, completedExperiences * 5);
        score += Math.min(20, skillCount * 3);
        score += Math.min(6, projectCount * 2);
        if (!safe(headline).isBlank()) score += 4;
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
        List<String> required = safeList(job.requiredSkills());
        List<String> practiced = safeList(practicedSkills);
        List<String> selfReported = safeList(selfReportedSkills);

        List<String> matched = new ArrayList<>();
        List<String> missing = new ArrayList<>();
        int verifiedMatches = 0;

        for (String req : required) {
            String reqFolded = foldText(req);
            boolean hitPracticed =
                    practiced.stream().anyMatch(p -> skillsMatch(reqFolded, foldText(p)));
            boolean hitSelf =
                    selfReported.stream().anyMatch(s -> skillsMatch(reqFolded, foldText(s)));
            if (hitPracticed || hitSelf) {
                matched.add(req);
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

        double rawScore = 0.0;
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
                    (!safeList(sharedCvs).isEmpty() ? 8.0 : 0.0)
                            + ((completedExperienceCount > 0 || !practiced.isEmpty()) ? 7.0 : 0.0);
            rawScore = skillPoints + contextPoints + readinessPoints;
        } else {
            double contextPoints =
                    jobTokens.isEmpty()
                            ? 20.0
                            : Math.min(
                                    55.0,
                                    ((double) roleOverlap / Math.min(3, jobTokens.size())) * 55.0);
            double readinessPoints =
                    (!safeList(sharedCvs).isEmpty() ? 25.0 : 0.0)
                            + Math.min(20.0, practiced.size() * 5.0 + selfReported.size() * 2.0);
            rawScore = contextPoints + readinessPoints;
        }

        int matchPercent = Math.max(0, Math.min(100, (int) Math.round(rawScore)));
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
            if (verifiedMatches > 0) {
                summary += " Includes " + verifiedMatches + " verified Job Explore skill(s).";
            }
            reasons.add(summary);
        } else if (!selfReported.isEmpty() || !practiced.isEmpty()) {
            reasons.add("Public profile lists relevant technical skills.");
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
                reasons.stream().limit(4).toList());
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
