package edu.hcmute.careersim.enterprise.domain;

import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.CompareSnippet;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.MatchSummary;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.ScoreBreakdown;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SelectedJob;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SharedCvRef;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Credential;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pure deterministic matching and normalization rules for opt-in Enterprise Talent Discovery.
 * Relies strictly on public opt-in candidate signals; zero AI calls and zero private PII.
 */
public final class TalentDiscoveryMatcher {
    private static final Pattern NON_ASCII_MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern NON_ALNUM = Pattern.compile("[^a-z0-9+.#]+");
    private static final Pattern LEADING_LIST_MARKER =
            Pattern.compile("^(?:\\s*[•\\-*▪▸–—]+\\s*|\\s*\\d{1,2}[.)]\\s+)+");
    private static final Pattern URL_SPAN_PATTERN =
            Pattern.compile(
                    "(?iu)(?:https?://\\S+|www\\.\\S+|\\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.(?:com|org|io|dev|vn|edu|gov|co|cv)(?:/\\S*)?\\b)");
    private static final Pattern EMAIL_PII =
            Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE_INTL_PII = Pattern.compile("\\+\\d[\\d\\s().-]{7,}\\d");
    private static final Pattern PHONE_LOCAL_PII =
            Pattern.compile(
                    "(?:\\(\\d{2,4}\\)[\\s.-]?\\d{3,4}[\\s.-]?\\d{3,4}|\\b0\\d{1,3}[\\s.-]?\\d{3,4}[\\s.-]?\\d{3,4}\\b)");
    private static final Pattern ADDRESS_LABEL_PII =
            Pattern.compile(
                    "(?iu)(?:address|dia chi|địa chỉ|noi o|nơi ở|residence)\\s*[:\\-]\\s*[^\\n;]{4,90}");
    private static final Pattern STREET_SUFFIX_PII =
            Pattern.compile(
                    "(?iu)\\b\\d{1,5}(?:/\\d{1,4})?\\s+[\\p{L}][\\w\\p{L}\\s.-]{1,35}\\s+(?:street|st\\.?|avenue|ave\\.?|boulevard|blvd\\.?|road|rd\\.?|lane|ln\\.?|drive|dr\\.?|way)\\b(?:,\\s*[\\w\\p{L}0-9\\s.-]{2,30})*");
    private static final Pattern VN_ADDRESS_PII =
            Pattern.compile(
                    "(?iu)\\b(?:đường|duong|phường|phuong|quận|quan|huyện|huyen|số nhà|so nha|district|ward)\\s+[\\w\\p{L}0-9\\s.-]{2,35}(?:,\\s*[\\w\\p{L}0-9\\s.-]{2,30})*");
    private static final Pattern PREFERRED_LINE_MARKER =
            Pattern.compile(
                    "(?iu)(?:nice\\s+to\\s+have|nice-to-have|preferred|bonus|plus|advantage|optional|ưu tiên|uu tien|điểm cộng|diem cong|lợi thế|loi the)");
    private static final Pattern METRICS_IMPACT_PATTERN =
            Pattern.compile(
                    "(?i)(?:\\b\\d+(?:\\.\\d+)?\\s*(?:%|ms\\b|rps\\b|qps\\b|x\\b|k\\+?\\b|tb\\b|gb\\b)|<\\s*\\d+\\s*ms|\\b(?:99\\.\\d%|\\d+[k+]?\\s*(?:users?|requests?|req/s|endpoints?|tests?|clients?|students?)))");
    private static final Pattern PRACTICE_EXPERIENCE_CUE =
            Pattern.compile(
                    "(?iu)\\b(?:experience|intern|internship|engineer|developer|deployed|production|ci/cd|docker|kubernetes|testing|unit test|integration test|microservice|microservices|capstone|architected|designed|implemented|built|kinh nghiem|thuc tap|trien khai|du an|he thong)\\b");
    private static final Pattern GPA_EXPLICIT_4 =
            Pattern.compile(
                    "(?i)\\b(?:gpa|cpa|diem tb|grade)\\s*[:=\\-]?\\s*(\\d(?:\\.\\d{1,2})?)\\s*/\\s*4(?:\\.0+)?\\b|\\b(\\d\\.\\d{1,2})\\s*/\\s*4(?:\\.0+)?\\b");
    private static final Pattern GPA_EXPLICIT_10 =
            Pattern.compile(
                    "(?i)\\b(?:gpa|cpa|diem tb|grade)\\s*[:=\\-]?\\s*(\\d{1,2}(?:\\.\\d{1,2})?)\\s*/\\s*10(?:\\.0+)?\\b|\\b(10(?:\\.0+)?|[5-9](?:\\.\\d{1,2})?)\\s*/\\s*10(?:\\.0+)?\\b");
    private static final Pattern GPA_SCALELESS =
            Pattern.compile(
                    "(?i)\\b(?:gpa|cpa)\\s*[:=\\-]?\\s*(\\d{1,2}(?:\\.\\d{1,2})?)(?!\\s*/)");
    private static final Pattern JD_GPA_REQUIREMENT =
            Pattern.compile(
                    "(?i)\\bgpa\\s*(?:>=|>|at least|min(?:imum)?|from|of|tu|tren)?\\s*[:=\\-]?\\s*(\\d{1,2}(?:\\.\\d{1,2})?)(?:\\s*/\\s*(4(?:\\.0+)?|10(?:\\.0+)?))?");
    private static final Pattern HONORS_STANDING_CUE =
            Pattern.compile(
                    "(?i)\\b(?:cum laude|magna cum laude|summa cum laude|dean'?s? list|honors?|excellent|valedictorian|xuat sac|gioi)\\b");
    private static final Pattern IT_MAJOR_CUE =
            Pattern.compile(
                    "(?iu)\\b(?:software|computer|information|technology|engineering|data|ai|analytics|cyber|security|network|system|cntt|ky thuat phan mem|khoa hoc may tinh|he thong thong tin|an toan thong tin)\\b");
    private static final Pattern DISTINCTION_LINE_CUE =
            Pattern.compile(
                    "(?iu)\\b(?:aws|azure|gcp|google cloud|oracle|ckad|cka|ccna|comptia|istqb|pmp|scrum|toeic|ielts|jlpt|icpc|hackathon|olympiad|olympic|dean'?s? list|valedictorian|scholarship|hoc bong|certified|certificate|certification|chung chi|first prize|second prize|third prize|giai nhat|giai nhi|giai ba|champion|winner|finalist|best paper|ieee|acm)\\b");
    private static final Set<String> KNOWN_DISTINCTION_TOKENS =
            Set.of(
                    "aws",
                    "azure",
                    "gcp",
                    "oracle",
                    "ckad",
                    "cka",
                    "ccna",
                    "comptia",
                    "istqb",
                    "pmp",
                    "scrum",
                    "toeic",
                    "ielts",
                    "jlpt",
                    "icpc",
                    "hackathon",
                    "olympiad",
                    "olympic",
                    "valedictorian",
                    "scholarship",
                    "finalist",
                    "winner",
                    "champion",
                    "ieee",
                    "acm");
    private static final List<String> SECONDARY_NICE_TO_HAVE_STACK =
            List.of(
                    "Docker",
                    "Kubernetes",
                    "Redis",
                    "Kafka",
                    "RabbitMQ",
                    "GraphQL",
                    "CI/CD",
                    "Git",
                    "AWS",
                    "GCP",
                    "Azure",
                    "Linux",
                    "Terraform",
                    "Playwright",
                    "Jenkins",
                    "Microservices",
                    "gRPC",
                    "Elasticsearch",
                    "OAuth2",
                    "JWT",
                    "Unit Testing",
                    "Prometheus",
                    "Grafana");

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
                    "tap",
                    "ho",
                    "chi",
                    "minh",
                    "city",
                    "hcm",
                    "hcmc",
                    "vietnam",
                    "viet",
                    "nam",
                    "ha",
                    "noi",
                    "hanoi",
                    "da",
                    "danang",
                    "quan",
                    "phuong",
                    "duong",
                    "district",
                    "ward",
                    "street",
                    "github",
                    "gitlab",
                    "linkedin",
                    "http",
                    "https",
                    "www",
                    "com",
                    "org",
                    "net",
                    "edu",
                    "gmail",
                    "email",
                    "phone",
                    "contact",
                    "address",
                    "redacted",
                    "profile",
                    "cv",
                    "resume",
                    "year",
                    "years",
                    "month",
                    "months",
                    "student",
                    "university",
                    "college",
                    "school",
                    "bachelor",
                    "master",
                    "degree",
                    "major",
                    "gpa",
                    "cpa",
                    "honors",
                    "basic",
                    "ability",
                    "able",
                    "knowledge",
                    "understand",
                    "understanding",
                    "participate",
                    "related",
                    "environment",
                    "opportunity",
                    "looking",
                    "seeking",
                    "required",
                    "preferred",
                    "nice",
                    "have",
                    "plus",
                    "bonus",
                    "responsibilities",
                    "requirements",
                    "qualifications",
                    "benefits",
                    "company",
                    "location",
                    "salary",
                    "full",
                    "time",
                    "part");

    private static final Set<String> HIGHLIGHTABLE_LEXICAL_TERMS = buildHighlightableLexicalTerms();

    private static Set<String> buildHighlightableLexicalTerms() {
        Set<String> out = new LinkedHashSet<>();
        for (String kw : IT_STACK_KEYWORDS) {
            String folded = foldText(kw);
            if (!folded.isEmpty() && !folded.contains(" ")) {
                out.add(folded);
            }
        }
        for (String kw : SECONDARY_NICE_TO_HAVE_STACK) {
            String folded = foldText(kw);
            if (!folded.isEmpty() && !folded.contains(" ")) {
                out.add(folded);
            }
        }
        out.addAll(
                Set.of(
                        "backend",
                        "frontend",
                        "fullstack",
                        "postgres",
                        "mongo",
                        "express",
                        "nestjs",
                        "mysql",
                        "tsql",
                        "django",
                        "flask",
                        "k8s",
                        "helm",
                        "pgvector",
                        "selenium",
                        "cypress",
                        "owasp",
                        "restful",
                        "openapi"));
        return Set.copyOf(out);
    }

    private static Set<String> buildTechTermKeys() {
        Set<String> keys = new LinkedHashSet<>();
        for (String kw : IT_STACK_KEYWORDS) {
            keys.addAll(extractAtsTokensRaw(kw));
        }
        for (String kw : SECONDARY_NICE_TO_HAVE_STACK) {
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
        return evaluateMatch(
                job,
                selfReportedSkills,
                practicedSkills,
                completedExperienceCount,
                sharedCvs,
                headline,
                about,
                major,
                educationLevel,
                projectTexts,
                links,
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
            List<Credential> credentials,
            String defaultSharedCvText) {
        List<String> required = safeList(job.requiredSkills());
        List<String> practiced = safeList(practicedSkills);
        List<String> selfReported = safeList(selfReportedSkills);
        String scrubbedCvRaw = scrubPii(safe(defaultSharedCvText));
        String foldedCv = foldText(scrubbedCvRaw);
        boolean cvAnalyzed = !foldedCv.isEmpty();

        // Dimension 1 (50 max): Core Job Capability & Must-Have Skills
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

        Map<String, Double> jdTermWeights = extractWeightedJdTerms(job);
        Set<String> cvTokenSet = cvAnalyzed ? extractAtsTokens(foldedCv) : Set.of();
        double lexicalRatio = 0.0;
        List<String> lexicalMatchedTerms = new ArrayList<>();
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
                    lexicalMatchedTerms.add(term);
                    for (String syn : SKILL_SYNONYMS.getOrDefault(term, List.of())) {
                        cvCreditedTerms.addAll(extractAtsTokens(syn));
                    }
                }
            }
            if (totalWeight > 0.0) {
                lexicalRatio = Math.min(1.0, (coveredWeight / totalWeight) / 0.65);
            }
        }

        int skillMax = 50;
        int skillScore;
        if (!required.isEmpty()) {
            double weightedSkillCredits =
                    matchedFromCv.size() * 1.0 + matchedFromProfileOnly.size() * 0.65;
            double requiredSkillPoints = (weightedSkillCredits / required.size()) * 32.0;
            double lexicalPoints = cvAnalyzed ? lexicalRatio * 18.0 : 0.0;
            skillScore =
                    Math.max(
                            0,
                            Math.min(
                                    skillMax,
                                    (int) Math.round(requiredSkillPoints + lexicalPoints)));
        } else {
            skillScore =
                    cvAnalyzed
                            ? Math.max(0, Math.min(skillMax, (int) Math.round(lexicalRatio * 50.0)))
                            : 0;
        }

        // Dimension 2 (25 max): Projects, Practical Experience & Nice-to-Have Fit
        List<String> niceToHavePool = extractNiceToHaveSkills(job, required);
        List<String> niceToHaveMatched = new ArrayList<>();
        double niceCredit = 0.0;
        String nonDupProfileProjectsFolded = foldText(String.join(" ", safeList(projectTexts)));
        for (String bonusSkill : niceToHavePool) {
            String bonusFolded = foldText(bonusSkill);
            boolean inCv = cvAnalyzed && cvContainsSkill(foldedCv, bonusFolded);
            boolean inSelf =
                    selfReported.stream().anyMatch(s -> skillsMatch(bonusFolded, foldText(s)));
            boolean inProject =
                    !nonDupProfileProjectsFolded.isEmpty()
                            && cvContainsSkill(nonDupProfileProjectsFolded, bonusFolded);
            if (inCv) {
                niceToHaveMatched.add(bonusSkill);
                niceCredit += 1.0;
                addCreditedSkillTerms(cvCreditedTerms, bonusFolded);
            } else if (inSelf || inProject) {
                niceToHaveMatched.add(bonusSkill);
                niceCredit += 0.7;
            }
        }

        String projectsJoined = String.join(" ", safeList(projectTexts));
        String combinedExperienceText = (cvAnalyzed ? scrubbedCvRaw + " " : "") + projectsJoined;
        boolean hasQuantifiedImpact =
                !combinedExperienceText.isBlank()
                        && METRICS_IMPACT_PATTERN.matcher(combinedExperienceText).find();
        int expCueHits = countPracticeCues(combinedExperienceText);

        Set<String> complementTokens =
                extractAtsTokens(safe(headline) + " " + safe(major) + " " + projectsJoined);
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

        int contextMax = 25;
        double niceWeightMax = niceToHavePool.isEmpty() ? 0.0 : 10.0;
        double nicePts =
                niceToHavePool.isEmpty()
                        ? 0.0
                        : Math.min(
                                niceWeightMax,
                                (niceCredit / Math.min(4.0, niceToHavePool.size()))
                                        * niceWeightMax);
        double depthBudget = contextMax - niceWeightMax;
        double rawDepthPts =
                (hasQuantifiedImpact ? 6.5 : 0.0)
                        + Math.min(8.0, expCueHits * 2.5)
                        + Math.min(4.5, complementHits * 1.5)
                        + Math.min(6.0, safeList(projectTexts).size() * 3.0);
        double normalizedDepthPts =
                Math.min(depthBudget, rawDepthPts * (depthBudget / 25.0) * 1.25);
        int contextScore =
                Math.max(0, Math.min(contextMax, (int) Math.round(nicePts + normalizedDepthPts)));

        // Dimension 3 (15 max): Education, Academic Standing & GPA
        ParsedGpa parsedGpa = parseGpa(scrubbedCvRaw);
        Double requiredGpa4 = parseRequiredGpa4Scale(safe(job.jobDescription()));
        String eduCombinedFolded =
                foldText(safe(educationLevel) + " " + safe(major) + " " + scrubbedCvRaw);
        boolean itMajorRelevant =
                !safe(major).isBlank() && IT_MAJOR_CUE.matcher(foldText(major)).find();
        if (!itMajorRelevant && cvAnalyzed) {
            itMajorRelevant = IT_MAJOR_CUE.matcher(foldedCv).find();
        }
        String levelFolded = foldText(educationLevel);
        double degreePts = 0.0;
        if (itMajorRelevant) {
            degreePts += 5.0;
        } else if (!safe(major).isBlank()
                && (!matched.isEmpty()
                        || complementHits > 0
                        || (cvAnalyzed && lexicalRatio >= 0.2))) {
            degreePts += 2.5;
        }
        if (levelFolded.contains("master")
                || levelFolded.contains("bachelor")
                || levelFolded.contains("university")
                || levelFolded.contains("dai hoc")
                || levelFolded.contains("ky su")
                || levelFolded.contains("cu nhan")) {
            degreePts += 3.0;
        } else if (!levelFolded.isEmpty()) {
            degreePts += 2.0;
        } else if (cvAnalyzed && IT_MAJOR_CUE.matcher(foldedCv).find()) {
            degreePts += 2.0;
        }

        double gpaPts = 0.0;
        if (parsedGpa != null) {
            if (requiredGpa4 != null) {
                if (parsedGpa.scale4() >= requiredGpa4) {
                    gpaPts = 7.0;
                } else if (parsedGpa.scale4() >= requiredGpa4 - 0.3) {
                    gpaPts = 4.0;
                } else {
                    gpaPts = 2.0;
                }
            } else {
                if (parsedGpa.scale4() >= 3.5) {
                    gpaPts = 7.0;
                } else if (parsedGpa.scale4() >= 3.2) {
                    gpaPts = 6.0;
                } else if (parsedGpa.scale4() >= 2.8) {
                    gpaPts = 4.5;
                } else {
                    gpaPts = 3.0;
                }
            }
        } else if (HONORS_STANDING_CUE.matcher(eduCombinedFolded).find()) {
            gpaPts = 5.5;
        } else if (!safe(educationLevel).isBlank() || !safe(major).isBlank()) {
            gpaPts = requiredGpa4 != null ? 2.5 : 3.5;
        }

        int qualificationMax = 15;
        int qualificationScore =
                Math.max(0, Math.min(qualificationMax, (int) Math.round(degreePts + gpaPts)));

        // Dimension 4 (10 max): Certifications, Awards, Scholarships & Badges
        List<String> distinctions = collectDistinctDistinctions(credentials, scrubbedCvRaw);
        double distinctionPts =
                distinctions.size() >= 2 ? 6.0 : (distinctions.size() == 1 ? 4.0 : 0.0);
        int profTraits =
                (!safe(headline).isBlank() ? 1 : 0)
                        + (safe(about).strip().length() >= 40 ? 1 : 0)
                        + (!safeList(projectTexts).isEmpty() ? 1 : 0)
                        + (!safeList(links).isEmpty() ? 1 : 0);
        double profAndCvPts =
                ((!safeList(sharedCvs).isEmpty() && cvAnalyzed) ? 1.0 : 0.0)
                        + (profTraits >= 4 ? 1.0 : (profTraits >= 2 ? 0.5 : 0.0));
        boolean hasJobExploreBadge = completedExperienceCount > 0 || !practiced.isEmpty();
        double explorePts = hasJobExploreBadge ? 2.0 : 0.0;

        int distinctionsMax = 10;
        int distinctionsScore =
                Math.max(
                        0,
                        Math.min(
                                distinctionsMax,
                                (int) Math.round(distinctionPts + profAndCvPts + explorePts)));

        boolean noRequiredOrBonusSkillsMatched =
                !required.isEmpty() && matched.isEmpty() && niceToHaveMatched.isEmpty();
        boolean noRequiredSkillsMatched = !required.isEmpty() && matched.isEmpty();
        if (noRequiredOrBonusSkillsMatched) {
            skillScore = Math.min(skillScore, 8);
            int[] capped =
                    capDimensionsToBudget(
                            new int[] {
                                skillScore, contextScore, qualificationScore, distinctionsScore
                            },
                            28);
            skillScore = capped[0];
            contextScore = capped[1];
            qualificationScore = capped[2];
            distinctionsScore = capped[3];
        } else if (noRequiredSkillsMatched) {
            skillScore = Math.min(skillScore, 12);
            int[] capped =
                    capDimensionsToBudget(
                            new int[] {
                                skillScore, contextScore, qualificationScore, distinctionsScore
                            },
                            45);
            skillScore = capped[0];
            contextScore = capped[1];
            qualificationScore = capped[2];
            distinctionsScore = capped[3];
        }

        int readinessMax = qualificationMax + distinctionsMax;
        int readinessScore = qualificationScore + distinctionsScore;
        int matchPercent = Math.max(0, Math.min(100, skillScore + contextScore + readinessScore));

        ScoreBreakdown breakdown =
                new ScoreBreakdown(
                        skillScore,
                        skillMax,
                        contextScore,
                        contextMax,
                        readinessScore,
                        readinessMax,
                        qualificationScore,
                        qualificationMax,
                        distinctionsScore,
                        distinctionsMax);
        boolean eligibleForPositiveFitTier = required.isEmpty() || !matched.isEmpty();
        String fitTier =
                (eligibleForPositiveFitTier && matchPercent >= 75)
                        ? "STRONG_MATCH"
                        : ((eligibleForPositiveFitTier && matchPercent >= 50)
                                ? "GOOD_FIT"
                                : "EXPLORING");

        String summaryLine =
                buildSummaryLine(
                        cvAnalyzed,
                        required,
                        matched,
                        matchedFromCv,
                        matchedFromProfileOnly,
                        parsedGpa,
                        distinctions);

        List<String> standoutSignals =
                buildStandoutSignals(
                        parsedGpa,
                        hasQuantifiedImpact,
                        distinctions,
                        niceToHaveMatched,
                        hasJobExploreBadge,
                        itMajorRelevant ? major : "");

        List<String> reasons =
                buildReasons(
                        cvAnalyzed,
                        required,
                        matchedFromCv,
                        matchedFromProfileOnly,
                        missing,
                        niceToHaveMatched,
                        parsedGpa,
                        distinctions,
                        lexicalRatio,
                        contextScore,
                        job.targetRole(),
                        hasJobExploreBadge);

        List<String> highlightKeywords =
                collectHighlightKeywords(
                        matched,
                        niceToHaveMatched,
                        required,
                        niceToHavePool,
                        lexicalMatchedTerms,
                        parsedGpa,
                        distinctions);
        List<CompareSnippet> jdHighlights =
                extractCompareSnippets(buildJdComparisonSource(job), highlightKeywords, true, 4);
        List<CompareSnippet> cvHighlights =
                cvAnalyzed
                        ? extractCompareSnippets(scrubbedCvRaw, highlightKeywords, false, 4)
                        : List.of();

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
                summaryLine,
                niceToHaveMatched.stream().limit(6).toList(),
                standoutSignals.stream().limit(6).toList(),
                jdHighlights,
                cvHighlights);
    }

    public static String scrubPii(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String clean = EMAIL_PII.matcher(raw).replaceAll("[email redacted]");
        clean = PHONE_INTL_PII.matcher(clean).replaceAll("[phone redacted]");
        clean = PHONE_LOCAL_PII.matcher(clean).replaceAll("[phone redacted]");
        clean = ADDRESS_LABEL_PII.matcher(clean).replaceAll("[address redacted]");
        clean = STREET_SUFFIX_PII.matcher(clean).replaceAll("[address redacted]");
        clean = VN_ADDRESS_PII.matcher(clean).replaceAll("[address redacted]");
        return clean;
    }

    private record ParsedGpa(double scale4, String display) {}

    private static ParsedGpa parseGpa(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return null;
        }
        Matcher m4 = GPA_EXPLICIT_4.matcher(rawText);
        if (m4.find()) {
            String token = m4.group(1) != null ? m4.group(1) : m4.group(2);
            double v = parsePositiveDouble(token);
            if (v > 0.0 && v <= 4.0) {
                return new ParsedGpa(v, "GPA " + formatDecimal(v) + " / 4.0");
            }
        }
        Matcher m10 = GPA_EXPLICIT_10.matcher(rawText);
        if (m10.find()) {
            String token = m10.group(1) != null ? m10.group(1) : m10.group(2);
            double v = parsePositiveDouble(token);
            if (v > 4.0 && v <= 10.0) {
                return new ParsedGpa((v / 10.0) * 4.0, "GPA " + formatDecimal(v) + " / 10");
            }
        }
        Matcher mPlain = GPA_SCALELESS.matcher(rawText);
        if (mPlain.find()) {
            double v = parsePositiveDouble(mPlain.group(1));
            if (v > 0.0 && v <= 4.0) {
                return new ParsedGpa(v, "GPA " + formatDecimal(v) + " / 4.0");
            }
            if (v > 4.0 && v <= 10.0) {
                return new ParsedGpa((v / 10.0) * 4.0, "GPA " + formatDecimal(v) + " / 10");
            }
        }
        return null;
    }

    private static Double parseRequiredGpa4Scale(String jobDescription) {
        if (jobDescription == null || jobDescription.isBlank()) {
            return null;
        }
        Matcher m = JD_GPA_REQUIREMENT.matcher(jobDescription);
        if (!m.find()) {
            return null;
        }
        double v = parsePositiveDouble(m.group(1));
        if (v <= 0.0) {
            return null;
        }
        String denom = m.group(2);
        if ((denom != null && denom.startsWith("10")) || v > 4.0) {
            return v <= 10.0 ? (v / 10.0) * 4.0 : null;
        }
        return v <= 4.0 ? v : null;
    }

    private static double parsePositiveDouble(String raw) {
        if (raw == null || raw.isBlank()) {
            return -1.0;
        }
        try {
            return Double.parseDouble(raw);
        } catch (NumberFormatException ex) {
            return -1.0;
        }
    }

    private static String formatDecimal(double value) {
        return String.format(Locale.ROOT, "%.2f", value).replaceAll("\\.?0+$", "");
    }

    private static List<String> extractNiceToHaveSkills(SelectedJob job, List<String> required) {
        String jd = safe(job.jobDescription());
        if (jd.isBlank()) {
            return List.of();
        }
        Set<String> requiredFolded = new LinkedHashSet<>();
        for (String req : required) {
            String f = foldText(req);
            if (!f.isEmpty()) {
                requiredFolded.add(f);
            }
        }
        List<String> candidatePool = new ArrayList<>();
        candidatePool.addAll(IT_STACK_KEYWORDS);
        for (String s : SECONDARY_NICE_TO_HAVE_STACK) {
            if (!candidatePool.contains(s)) {
                candidatePool.add(s);
            }
        }

        Map<String, String> found = new LinkedHashMap<>();
        String[] lines = jd.split("\\r?\\n+");
        for (String line : lines) {
            if (!PREFERRED_LINE_MARKER.matcher(line).find()) {
                continue;
            }
            String foldedLine = foldText(line);
            for (String kw : candidatePool) {
                String foldedKw = foldText(kw);
                if (!isExcludedAsRequired(foldedKw, requiredFolded)
                        && cvContainsSkill(foldedLine, foldedKw)) {
                    found.putIfAbsent(foldedKw, kw);
                }
            }
        }

        if (found.isEmpty()) {
            String foldedJd = foldText(jd);
            for (String kw : SECONDARY_NICE_TO_HAVE_STACK) {
                String foldedKw = foldText(kw);
                if (!isExcludedAsRequired(foldedKw, requiredFolded)
                        && containsWholeTerm(foldedJd, foldedKw)) {
                    found.putIfAbsent(foldedKw, kw);
                }
                if (found.size() >= 6) {
                    break;
                }
            }
        }
        return found.values().stream().limit(6).toList();
    }

    private static boolean isExcludedAsRequired(String foldedTerm, Set<String> requiredFolded) {
        for (String req : requiredFolded) {
            if (skillsMatch(foldedTerm, req)) {
                return true;
            }
        }
        return false;
    }

    private static int countPracticeCues(String text) {
        if (text == null || text.isBlank()) {
            return 0;
        }
        Set<String> seen = new LinkedHashSet<>();
        Matcher m = PRACTICE_EXPERIENCE_CUE.matcher(text);
        while (m.find()) {
            seen.add(foldText(m.group()));
        }
        return seen.size();
    }

    private static List<String> collectDistinctDistinctions(
            List<Credential> credentials, String cvText) {
        List<String> labels = new ArrayList<>();
        List<Set<String>> existingTokenSets = new ArrayList<>();

        for (Credential cred : safeList(credentials)) {
            if (cred == null || safe(cred.title()).isBlank()) {
                continue;
            }
            String clean = cred.title().strip();
            Set<String> tokens = extractAtsTokens(clean + " " + safe(cred.issuer()));
            if (!isDuplicateDistinction(tokens, existingTokenSets)) {
                labels.add(clean);
                existingTokenSets.add(tokens);
            }
        }

        if (cvText != null && !cvText.isBlank()) {
            for (String line : splitRawLines(cvText)) {
                for (String clause : line.split("\\s*[;|•]+\\s*")) {
                    String trimmed = clause.strip();
                    if (trimmed.isEmpty() || !DISTINCTION_LINE_CUE.matcher(trimmed).find()) {
                        continue;
                    }
                    Set<String> clauseTokens = extractAtsTokens(trimmed);
                    if (!isDuplicateDistinction(clauseTokens, existingTokenSets)) {
                        labels.add(truncateWordBoundary(trimmed, 64));
                        existingTokenSets.add(clauseTokens);
                        if (labels.size() >= 6) {
                            return labels;
                        }
                    }
                }
            }
        }
        return labels;
    }

    private static boolean isDuplicateDistinction(
            Set<String> candidateTokens, List<Set<String>> existingSets) {
        if (candidateTokens.isEmpty()) {
            return false;
        }
        for (Set<String> existing : existingSets) {
            int overlap = 0;
            boolean sharedDistinctKeyword = false;
            for (String tok : candidateTokens) {
                if (existing.contains(tok)) {
                    overlap++;
                    if (KNOWN_DISTINCTION_TOKENS.contains(tok)) {
                        sharedDistinctKeyword = true;
                    }
                }
            }
            if (overlap >= 2 || sharedDistinctKeyword) {
                return true;
            }
        }
        return false;
    }

    private static List<String> buildStandoutSignals(
            ParsedGpa parsedGpa,
            boolean hasQuantifiedImpact,
            List<String> distinctions,
            List<String> niceToHaveMatched,
            boolean hasJobExploreBadge,
            String alignedMajor) {
        List<String> out = new ArrayList<>(6);
        if (parsedGpa != null) {
            out.add(parsedGpa.display());
        }
        if (hasQuantifiedImpact) {
            out.add("Quantified project impact");
        }
        if (!distinctions.isEmpty()) {
            out.add(
                    distinctions.size() == 1
                            ? "1 certification/award"
                            : distinctions.size() + " certifications/awards");
        }
        if (!niceToHaveMatched.isEmpty()) {
            out.add(
                    "Bonus stack: "
                            + String.join(", ", niceToHaveMatched.stream().limit(2).toList()));
        }
        if (hasJobExploreBadge) {
            out.add("Job Explore badge");
        }
        if (!safe(alignedMajor).isBlank() && out.size() < 6) {
            out.add(alignedMajor.strip());
        }
        return out;
    }

    private static List<String> collectHighlightKeywords(
            List<String> matched,
            List<String> niceToHaveMatched,
            List<String> required,
            List<String> niceToHavePool,
            List<String> lexicalMatchedTerms,
            ParsedGpa parsedGpa,
            List<String> distinctions) {
        LinkedHashMap<String, String> terms = new LinkedHashMap<>();
        addHighlightTerms(terms, matched);
        addHighlightTerms(terms, niceToHaveMatched);
        for (String kw : safeList(matched)) {
            for (String syn : SKILL_SYNONYMS.getOrDefault(foldText(kw), List.of())) {
                if (syn.length() >= 2) {
                    terms.putIfAbsent(foldText(syn), syn);
                }
            }
        }
        addHighlightTerms(terms, required);
        addHighlightTerms(terms, niceToHavePool);
        for (String lex : safeList(lexicalMatchedTerms)) {
            if (lex.length() >= 3 && HIGHLIGHTABLE_LEXICAL_TERMS.contains(lex)) {
                terms.putIfAbsent(lex, lex);
            }
        }
        if (parsedGpa != null) {
            terms.putIfAbsent("gpa", "GPA");
        }
        for (String dist : safeList(distinctions)) {
            for (String tok : extractAtsTokensRaw(dist)) {
                if (KNOWN_DISTINCTION_TOKENS.contains(tok)) {
                    terms.putIfAbsent(tok, tok);
                }
            }
        }
        return List.copyOf(terms.values());
    }

    private static void addHighlightTerms(Map<String, String> target, List<String> incoming) {
        for (String raw : safeList(incoming)) {
            if (raw != null && !raw.isBlank()) {
                String clean = raw.strip();
                target.putIfAbsent(foldText(clean), clean);
            }
        }
    }

    private static String buildJdComparisonSource(SelectedJob job) {
        String jd = scrubPii(safe(job.jobDescription()));
        if (!jd.isBlank()) {
            return jd;
        }
        return String.join(
                " — ",
                Arrays.stream(
                                new String[] {
                                    safe(job.title()),
                                    safe(job.targetRole()),
                                    safeList(job.requiredSkills()).isEmpty()
                                            ? ""
                                            : "Required: " + String.join(", ", job.requiredSkills())
                                })
                        .filter(s -> !s.isBlank())
                        .toList());
    }

    private static List<CompareSnippet> extractCompareSnippets(
            String rawText, List<String> candidateTerms, boolean isJd, int maxItems) {
        if (rawText == null || rawText.isBlank()) {
            return List.of();
        }
        record RankedSnippet(CompareSnippet snippet, int score, int index) {}
        List<String> lines = splitRawLines(rawText);
        List<RankedSnippet> ranked = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            String line = lines.get(i);
            if (line.length() < 8) {
                continue;
            }
            String maskedLine = maskUrlSpansWithSpaces(line);
            String foldedLine = foldText(maskedLine);
            List<String> hitTerms = new ArrayList<>();
            for (String term : safeList(candidateTerms)) {
                String termFolded = foldText(term);
                if (!termFolded.isEmpty()
                        && containsWholeTerm(foldedLine, termFolded)
                        && !containsIgnoreCase(hitTerms, term)) {
                    hitTerms.add(resolveSurfaceMatch(maskedLine, term));
                }
            }
            hitTerms = deduplicateSubTokenTerms(hitTerms);
            int score = hitTerms.size() * 10;
            if (!isJd) {
                if (METRICS_IMPACT_PATTERN.matcher(line).find()) score += 5;
                if (GPA_EXPLICIT_4.matcher(line).find() || GPA_EXPLICIT_10.matcher(line).find()) {
                    score += 4;
                }
                if (DISTINCTION_LINE_CUE.matcher(line).find()) score += 4;
            }
            if (score > 0 || (lines.size() <= maxItems && !hitTerms.isEmpty())) {
                String snippetText = extractSnippetCleanly(line, hitTerms, 220);
                String maskedFoldedSnippet = foldText(maskUrlSpansWithSpaces(snippetText));
                List<String> exactLineTerms =
                        hitTerms.stream()
                                .filter(
                                        t -> {
                                            String tf = foldText(t);
                                            return !tf.isEmpty()
                                                    && containsWholeTerm(maskedFoldedSnippet, tf);
                                        })
                                .limit(8)
                                .toList();
                ranked.add(
                        new RankedSnippet(
                                new CompareSnippet(snippetText, exactLineTerms), score, i));
            }
        }
        ranked.sort(
                Comparator.<RankedSnippet>comparingInt(RankedSnippet::score)
                        .reversed()
                        .thenComparingInt(RankedSnippet::index));
        List<CompareSnippet> out = new ArrayList<>(Math.min(maxItems, ranked.size()));
        Set<String> seen = new HashSet<>();
        for (RankedSnippet r : ranked) {
            if (seen.add(r.snippet().text())) {
                out.add(r.snippet());
                if (out.size() >= maxItems) {
                    break;
                }
            }
        }
        return List.copyOf(out);
    }

    private static List<String> splitRawLines(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return List.of();
        }
        List<String> lines = new ArrayList<>();
        for (String rawLine : rawText.split("\\r?\\n+")) {
            String cleaned = LEADING_LIST_MARKER.matcher(rawLine).replaceFirst("").strip();
            if (cleaned.isBlank()) {
                continue;
            }
            if (cleaned.length() > 220) {
                for (String sent : cleaned.split("(?<=[.!?])\\s+")) {
                    String s = sent.strip();
                    if (!s.isBlank()) {
                        lines.add(s);
                    }
                }
            } else {
                lines.add(cleaned);
            }
        }
        return lines;
    }

    private static List<String> deduplicateSubTokenTerms(List<String> rawTerms) {
        if (rawTerms == null || rawTerms.size() <= 1) {
            return rawTerms == null ? List.of() : rawTerms;
        }
        List<String> bySpecificityDesc =
                rawTerms.stream()
                        .sorted(
                                Comparator.<String>comparingInt(t -> foldText(t).length())
                                        .reversed())
                        .toList();
        List<String> keptSpecific = new ArrayList<>(bySpecificityDesc.size());
        Set<String> droppedFolded = new HashSet<>();
        for (String candidate : bySpecificityDesc) {
            String candFold = foldText(candidate);
            if (candFold.isEmpty()) {
                continue;
            }
            boolean covered = false;
            for (String sup : keptSpecific) {
                String supFold = foldText(sup);
                if (supFold.equals(candFold)
                        || (supFold.length() > candFold.length()
                                && containsWholeTerm(supFold, candFold))) {
                    covered = true;
                    break;
                }
            }
            if (covered) {
                droppedFolded.add(candFold);
            } else {
                keptSpecific.add(candidate);
            }
        }
        List<String> ordered = new ArrayList<>(keptSpecific.size());
        Set<String> emitted = new HashSet<>();
        for (String original : rawTerms) {
            String key = foldText(original);
            if (!droppedFolded.contains(key) && emitted.add(key)) {
                ordered.add(original);
            }
        }
        return ordered;
    }

    private static String extractSnippetCleanly(
            String line, List<String> matchedTerms, int maxLen) {
        if (line == null || line.length() <= maxLen) {
            return line == null ? "" : line;
        }
        int anchor = firstWholeMatchIndex(line, matchedTerms);
        if (anchor < 0 || anchor + 30 <= maxLen) {
            return truncateWordBoundary(line, maxLen);
        }
        int rawStart = Math.max(0, anchor - 55);
        int start = snapToStartBoundary(line, rawStart);
        if (start == 0) {
            return truncateWordBoundary(line, maxLen);
        }
        return "…" + truncateWordBoundary(line.substring(start).stripLeading(), maxLen - 1);
    }

    private static int firstWholeMatchIndex(String line, List<String> terms) {
        if (line == null || line.isEmpty() || terms == null || terms.isEmpty()) {
            return -1;
        }
        String masked = maskUrlSpansWithSpaces(line);
        String lower = masked.toLowerCase(Locale.ROOT);
        int best = Integer.MAX_VALUE;
        for (String term : terms) {
            if (term == null || term.isBlank()) {
                continue;
            }
            int idx = findWholeMatchIndex(lower, term.toLowerCase(Locale.ROOT));
            if (idx >= 0 && idx < best) {
                best = idx;
            }
        }
        return best == Integer.MAX_VALUE ? -1 : best;
    }

    private static int snapToStartBoundary(String line, int rawStart) {
        if (rawStart <= 0) {
            return 0;
        }
        for (int i = rawStart; i >= Math.max(1, rawStart - 35); i--) {
            char prev = line.charAt(i - 1);
            if ((prev == '.' || prev == '!' || prev == '?' || prev == ';')
                    && Character.isWhitespace(line.charAt(i))) {
                int next = i + 1;
                while (next < line.length() && Character.isWhitespace(line.charAt(next))) {
                    next++;
                }
                return next;
            }
        }
        int pos = rawStart;
        while (pos > 0 && !Character.isWhitespace(line.charAt(pos - 1))) {
            pos--;
        }
        while (pos < line.length() && Character.isWhitespace(line.charAt(pos))) {
            pos++;
        }
        return pos;
    }

    private static String truncateWordBoundary(String text, int maxLen) {
        if (text == null || text.length() <= maxLen) {
            return text == null ? "" : text;
        }
        int cut = text.lastIndexOf(' ', maxLen - 1);
        if (cut < maxLen / 2) {
            cut = maxLen - 1;
        }
        return text.substring(0, cut).strip() + "…";
    }

    private static String resolveSurfaceMatch(String maskedLine, String term) {
        if (maskedLine == null || maskedLine.isEmpty() || term == null || term.isBlank()) {
            return term;
        }
        int idx =
                findWholeMatchIndex(
                        maskedLine.toLowerCase(Locale.ROOT), term.toLowerCase(Locale.ROOT));
        if (idx >= 0 && idx + term.length() <= maskedLine.length()) {
            return maskedLine.substring(idx, idx + term.length());
        }
        return term;
    }

    private static int findWholeMatchIndex(String haystack, String term) {
        if (haystack.isEmpty() || term.isEmpty()) {
            return -1;
        }
        boolean allowAdjacentDot = term.indexOf('.') >= 0;
        int idx = haystack.indexOf(term);
        while (idx >= 0) {
            int end = idx + term.length();
            if (isWordBoundaryOk(haystack, idx, end, allowAdjacentDot)) {
                return idx;
            }
            idx = haystack.indexOf(term, idx + 1);
        }
        return -1;
    }

    private static int[] capDimensionsToBudget(int[] dims, int budget) {
        int total = 0;
        for (int d : dims) {
            total += Math.max(0, d);
        }
        if (total <= budget || total == 0) {
            return dims;
        }
        int[] scaled = new int[dims.length];
        double[] remainders = new double[dims.length];
        int used = 0;
        for (int i = 0; i < dims.length; i++) {
            double exact = (double) Math.max(0, dims[i]) * budget / total;
            scaled[i] = (int) Math.floor(exact);
            remainders[i] = exact - scaled[i];
            used += scaled[i];
        }
        while (used < budget) {
            int bestIdx = -1;
            double bestRem = -1.0;
            for (int i = 0; i < dims.length; i++) {
                if (scaled[i] < dims[i] && remainders[i] > bestRem) {
                    bestRem = remainders[i];
                    bestIdx = i;
                }
            }
            if (bestIdx < 0) {
                break;
            }
            scaled[bestIdx]++;
            remainders[bestIdx] = -1.0;
            used++;
        }
        return scaled;
    }

    private static String maskUrlSpansWithSpaces(String text) {
        if (text == null || text.isEmpty()) {
            return "";
        }
        if (text.indexOf('.') < 0 && !text.contains("http")) {
            return text;
        }
        Matcher m = URL_SPAN_PATTERN.matcher(text);
        if (!m.find()) {
            return text;
        }
        StringBuilder sb = new StringBuilder(text);
        do {
            for (int i = m.start(); i < m.end(); i++) {
                sb.setCharAt(i, ' ');
            }
        } while (m.find());
        return sb.toString();
    }

    private static boolean containsIgnoreCase(List<String> list, String candidate) {
        for (String existing : list) {
            if (existing.equalsIgnoreCase(candidate)) {
                return true;
            }
        }
        return false;
    }

    private static String buildSummaryLine(
            boolean cvAnalyzed,
            List<String> required,
            List<String> matched,
            List<String> matchedFromCv,
            List<String> matchedFromProfileOnly,
            ParsedGpa parsedGpa,
            List<String> distinctions) {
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
        StringBuilder sb =
                new StringBuilder("CV matches ")
                        .append(matchedFromCv.size())
                        .append("/")
                        .append(required.size())
                        .append(" JD skills");
        if (!matchedFromProfileOnly.isEmpty()) {
            sb.append(" (+").append(matchedFromProfileOnly.size()).append(" on profile)");
        } else if (parsedGpa != null) {
            sb.append(" · ").append(parsedGpa.display());
        } else if (!distinctions.isEmpty()) {
            sb.append(" · ")
                    .append(distinctions.size())
                    .append(distinctions.size() == 1 ? " distinction" : " distinctions");
        }
        return sb.toString();
    }

    private static List<String> buildReasons(
            boolean cvAnalyzed,
            List<String> required,
            List<String> matchedFromCv,
            List<String> matchedFromProfileOnly,
            List<String> missing,
            List<String> niceToHaveMatched,
            ParsedGpa parsedGpa,
            List<String> distinctions,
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
        if (!niceToHaveMatched.isEmpty() && reasons.size() < 4) {
            reasons.add(
                    "Matches bonus JD preferences: "
                            + String.join(", ", niceToHaveMatched.stream().limit(3).toList())
                            + ".");
        }
        if (parsedGpa != null && reasons.size() < 4) {
            reasons.add("Strong academic profile (" + parsedGpa.display() + ").");
        } else if (cvAnalyzed && lexicalRatio >= 0.45 && reasons.size() < 4) {
            reasons.add("Shared CV content aligns closely with full job description terminology.");
        }
        if (!distinctions.isEmpty() && reasons.size() < 4) {
            reasons.add(
                    "Verified distinction(s): "
                            + String.join(", ", distinctions.stream().limit(2).toList())
                            + ".");
        }
        if (contextScore >= 10 && reasons.size() < 4 && !safe(targetRole).isBlank()) {
            reasons.add("Projects & practical background complement " + targetRole + ".");
        }
        if (hasJobExploreBadge && reasons.size() < 4) {
            reasons.add("Includes verified Job Explore badge.");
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
        String[] parts = NON_ALNUM.split(maskUrlSpansWithSpaces(foldText(text)));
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
        String searchable =
                (foldedTerm.indexOf('.') >= 0 || foldedTerm.indexOf('/') >= 0)
                        ? haystack
                        : maskUrlSpansWithSpaces(haystack);
        boolean allowAdjacentDot = foldedTerm.indexOf('.') >= 0;
        int idx = searchable.indexOf(foldedTerm);
        while (idx >= 0) {
            int end = idx + foldedTerm.length();
            if (isWordBoundaryOk(searchable, idx, end, allowAdjacentDot)) {
                return true;
            }
            idx = searchable.indexOf(foldedTerm, idx + 1);
        }
        return false;
    }

    private static boolean isWordBoundaryOk(
            String text, int start, int end, boolean allowAdjacentDot) {
        if (start > 0) {
            char prev = text.charAt(start - 1);
            if (Character.isLetterOrDigit(prev)) {
                return false;
            }
            if (!allowAdjacentDot
                    && prev == '.'
                    && start >= 2
                    && Character.isLetterOrDigit(text.charAt(start - 2))) {
                return false;
            }
        }
        if (end < text.length()) {
            char next = text.charAt(end);
            if (Character.isLetterOrDigit(next)) {
                return false;
            }
            if (!allowAdjacentDot
                    && next == '.'
                    && end + 1 < text.length()
                    && Character.isLetterOrDigit(text.charAt(end + 1))) {
                return false;
            }
        }
        return true;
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
