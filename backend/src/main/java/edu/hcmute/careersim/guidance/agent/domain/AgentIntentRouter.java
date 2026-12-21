package edu.hcmute.careersim.guidance.agent.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Pure domain intent router classifying user queries (EN/VI) into mutable live-data intents so Jobi
 * fetches fresh database evidence instead of parroting stale narrative conversation history.
 */
public final class AgentIntentRouter {
    public enum Intent {
        PERSONAL_APPLICATIONS,
        PERSONAL_PROFILE,
        PERSONAL_ASSESSMENTS,
        JOB_RECOMMENDATIONS,
        SIMULATION_EVIDENCE,
        PUBLIC_JOB_LOOKUP,
        GENERAL
    }

    private record Rule(Intent intent, String toolName, Pattern pattern) {}

    private static final List<Rule> RULES =
            List.of(
                    new Rule(
                            Intent.PERSONAL_APPLICATIONS,
                            "simulation.myEvidence",
                            Pattern.compile(
                                    "(?:(?<!cách )(?<!cach )(?<!quy trình )(?<!quy trinh )(?:ứng tuyển|ung tuyen)|đơn ứng tuyển|don ung tuyen|đã nộp|da nop|trạng thái|trang thai|phản hồi hr|phan hoi hr|mời phỏng vấn|moi phong van|(?:phản hồi|phan hoi|nhận xét|nhan xet|\\bfeedback\\b)(?!.*(?:riasec|trắc nghiệm|trac nghiem|\\bquiz\\b))|bị từ chối|bi tu choi|từ chối|tu choi|\\breject(?:ed|ion)?\\b|\\bapplied\\b|\\bmy applications?\\b|\\bapplication status\\b|\\bapplications\\b|\\bshortlisted\\b|\\binvited\\b|\\bnot suitable\\b)")),
                    new Rule(
                            Intent.JOB_RECOMMENDATIONS,
                            "jobs.recommend",
                            Pattern.compile(
                                    "(?:gợi ý|goi y|đề xuất việc|de xuat viec|việc làm phù hợp|viec lam phu hop|\\bphù hợp với (?:tôi|em|mình|hồ sơ)|\\bphu hop voi (?:toi|em|minh|ho so)|khó khăn tìm việc|kho khan tim viec|tìm thực tập|tim thuc tap|tìm việc mới|tim viec moi|muốn tìm job|muon tim job|tìm việc|tim viec|tìm job|tim job|\\brecommend(?:ations?|ed)?\\b|\\bmatching jobs?\\b|\\bjobs? (?:for|fit) me\\b|\\bfit my profile\\b|\\blooking for (?:a |an )?(?:job|internship)\\b|\\bstruggling to find (?:a )?job\\b|\\bfind (?:a |an )?(?:job|internship)\\b|\\bneed (?:a )?job\\b)")),
                    new Rule(
                            Intent.PERSONAL_PROFILE,
                            "profile.me",
                            Pattern.compile(
                                    "(?:hồ sơ của (?:tôi|em|mình)|ho so cua (?:toi|em|minh)|\\bmy profile\\b|\\banalyze my profile\\b|\\bcv của tôi\\b|\\bcv cua toi\\b|\\bmy cv\\b|\\bkỹ năng của tôi\\b|\\bky nang cua toi\\b|\\bmy skills\\b|\\bsaved jobs?\\b|\\bfollowed companies\\b)")),
                    new Rule(
                            Intent.PERSONAL_ASSESSMENTS,
                            "assessment.lookup",
                            Pattern.compile(
                                    "(?:\\briasec\\b|trắc nghiệm|trac nghiem|bài test|bai test|\\bmy (?:quiz|quizzes|assessments?)\\b|\\bcareer quiz\\b|\\bassessment results?\\b)")),
                    new Rule(
                            Intent.SIMULATION_EVIDENCE,
                            "simulation.myEvidence",
                            Pattern.compile(
                                    "(?:bài trải nghiệm|bai trai nghiem|tiến độ|tien do|\\bmy (?:simulations?|tasks?|progress|completions?)\\b|\\bcompleted tasks?\\b)")),
                    new Rule(
                            Intent.PUBLIC_JOB_LOOKUP,
                            "simulation.explore",
                            Pattern.compile(
                                    "(?:/simulations/[a-z0-9-]+|cách ứng tuyển|cach ung tuyen|quy trình ứng tuyển|quy trinh ung tuyen|việc làm đang mở|viec lam dang mo|danh sách job|danh sach job|mức lương|muc luong|lương bao nhiêu|luong bao nhieu|trả bao nhiêu|tra bao nhieu|yêu cầu những gì|yeu cau nhung gi|yêu cầu gì|yeu cau gi|đòi hỏi gì|doi hoi gi|công việc này|cong viec nay|vị trí này|vi tri nay|\\bjob này\\b|\\bjob nay\\b|tất cả vị trí|tat ca vi tri|đang tuyển|dang tuyen|công ty|cong ty|\\bopen jobs?\\b|\\bavailable (?:jobs?|roles?|simulations?)\\b|\\bhow to apply\\b|\\bsalary\\b|\\bhow much does it pay\\b|\\brequirements?\\b|\\bwhat does it require\\b|\\bthis job\\b|\\bthis role\\b|\\bthat company\\b|\\bother positions\\b|\\bexplore jobs?\\b)")));

    private static final Pattern DIACRITICS = Pattern.compile("\\p{M}+");

    private AgentIntentRouter() {}

    public static Intent classify(String query) {
        if (query == null || query.isBlank()) {
            return Intent.GENERAL;
        }
        String normalized = normalize(query);
        String folded = foldVietnamese(normalized);
        for (Rule rule : RULES) {
            if (rule.pattern().matcher(normalized).find()
                    || rule.pattern().matcher(folded).find()) {
                return rule.intent();
            }
        }
        return Intent.GENERAL;
    }

    public static Optional<String> requiresLiveTool(String query, Set<String> enabledTools) {
        if (query == null || query.isBlank() || enabledTools == null || enabledTools.isEmpty()) {
            return Optional.empty();
        }
        String normalized = normalize(query);
        String folded = foldVietnamese(normalized);
        for (Rule rule : RULES) {
            if (rule.pattern().matcher(normalized).find()
                    || rule.pattern().matcher(folded).find()) {
                if (enabledTools.contains(rule.toolName())) {
                    return Optional.of(rule.toolName());
                }
                if (rule.intent() == Intent.PERSONAL_PROFILE
                        && enabledTools.contains("simulation.myEvidence")) {
                    return Optional.of("simulation.myEvidence");
                }
                if (rule.intent() == Intent.JOB_RECOMMENDATIONS
                        && enabledTools.contains("simulation.explore")) {
                    return Optional.of("simulation.explore");
                }
                return Optional.empty();
            }
        }
        return Optional.empty();
    }

    private static String normalize(String input) {
        return Normalizer.normalize(input, Normalizer.Form.NFKC)
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static String foldVietnamese(String input) {
        String decomposed = Normalizer.normalize(input, Normalizer.Form.NFD);
        return DIACRITICS.matcher(decomposed).replaceAll("").replace('đ', 'd');
    }
}
