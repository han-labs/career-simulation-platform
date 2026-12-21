package edu.hcmute.careersim.simulation.domain;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.value.CoreValues;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Shared pure domain policy verifying substantive submissions, non-answer detection, quiz answer
 * keys, and evaluation/Closed-Book integrity eligibility for rubric grading and practiced skills.
 */
public final class SubstantiveSubmissionPolicy {
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
    private static final Pattern PHONE_PATTERN =
            Pattern.compile("(?:\\+?84|0)(?:[\\s.-]?\\d){8,10}");

    private static final Set<String> NON_ANSWER_PHRASES =
            Set.of(
                    "i dont know",
                    "i do not know",
                    "dont know",
                    "do not know",
                    "idk",
                    "no idea",
                    "not sure",
                    "na",
                    "n a",
                    "none",
                    "nothing",
                    "null",
                    "empty",
                    "skip",
                    "skipped",
                    "pass",
                    "tbd",
                    "todo",
                    "test",
                    "testing",
                    "asdf",
                    "qwerty",
                    "khong biet",
                    "khong biet gi",
                    "chua biet",
                    "chua biet gi",
                    "em khong biet",
                    "em khong biet gi",
                    "minh khong biet",
                    "toi khong biet",
                    "ko biet",
                    "k biet",
                    "k bit",
                    "bo qua",
                    "bo trong",
                    "khong ro",
                    "chua lam",
                    "chua ro");

    private SubstantiveSubmissionPolicy() {}

    public record DeliverableEvidenceItem(
            String format,
            String contentText,
            String contentUrl,
            String fileAssetId,
            String contentJson) {}

    public static boolean isNonAnswerOrLowEffort(String rawBody, String taskTitleOrPrompt) {
        return isNonAnswerOrLowEffort(rawBody, taskTitleOrPrompt, 20);
    }

    public static boolean isNonAnswerOrLowEffort(
            String rawBody, String taskTitleOrPrompt, int minAlphaNumericChars) {
        if (rawBody == null || rawBody.isBlank()) {
            return true;
        }
        String clean = stripBasicPii(rawBody).strip();
        if (clean.isBlank()) {
            return true;
        }
        String folded = foldLower(clean).replaceAll("\\s+", " ").strip();
        String strippedEdges =
                folded.replaceAll("^[^\\p{Alnum}]+|[^\\p{Alnum}]+$", "")
                        .replaceAll("[^\\p{Alnum}'\\s-]+", " ")
                        .replaceAll("\\s+", " ")
                        .strip();
        if (strippedEdges.isEmpty()) {
            return true;
        }
        String collapsedQuotes = strippedEdges.replace("'", "");
        if (NON_ANSWER_PHRASES.contains(collapsedQuotes)
                || NON_ANSWER_PHRASES.contains(strippedEdges)) {
            return true;
        }
        String alphaNumericOnly = collapsedQuotes.replaceAll("[^\\p{Alnum}]", "");
        if (alphaNumericOnly.length() < minAlphaNumericChars) {
            return true;
        }
        List<String> words =
                Arrays.stream(collapsedQuotes.split("\\s+")).filter(w -> w.length() >= 2).toList();
        if (words.size() >= 2 && new HashSet<>(words).size() == 1) {
            return true;
        }
        if (taskTitleOrPrompt != null && !taskTitleOrPrompt.isBlank()) {
            Set<String> promptTokens =
                    Arrays.stream(foldLower(taskTitleOrPrompt).split("[^\\p{Alnum}]+"))
                            .filter(w -> w.length() >= 3)
                            .collect(Collectors.toSet());
            List<String> bodyTokens =
                    Arrays.stream(collapsedQuotes.split("[^\\p{Alnum}]+"))
                            .filter(w -> w.length() >= 3)
                            .toList();
            if (!promptTokens.isEmpty()
                    && !bodyTokens.isEmpty()
                    && bodyTokens.size() <= promptTokens.size() + 4) {
                long overlap = bodyTokens.stream().filter(promptTokens::contains).count();
                if ((double) overlap / bodyTokens.size() >= 0.70) {
                    return true;
                }
            }
        }
        return false;
    }

    public static boolean isSubstantivePracticedText(String rawText, String taskTitle) {
        if (rawText == null) {
            return false;
        }
        String trimmed = rawText.strip();
        if (trimmed.length() < 12) {
            return false;
        }
        return !isNonAnswerOrLowEffort(trimmed, taskTitle, 8);
    }

    public static boolean isTaskSubmissionSubstantive(
            String taskType,
            String taskTitle,
            String instructions,
            List<DeliverableEvidenceItem> deliverables) {
        if (deliverables == null || deliverables.isEmpty()) {
            return false;
        }
        for (DeliverableEvidenceItem item : deliverables) {
            if (item == null) {
                continue;
            }
            if (item.fileAssetId() != null && !item.fileAssetId().isBlank()) {
                return true;
            }
            if (item.contentUrl() != null && item.contentUrl().strip().length() >= 8) {
                return true;
            }
            if ("SCREENING_QUIZ".equals(taskType)) {
                if (item.contentJson() != null
                        && !item.contentJson().isBlank()
                        && isSubstantiveScreeningQuiz(instructions, item.contentJson())) {
                    return true;
                }
                if (item.contentText() != null
                        && isSubstantivePracticedText(item.contentText(), taskTitle)) {
                    return true;
                }
                continue;
            }
            if ("QUIZ".equals(taskType)) {
                if (item.contentJson() != null && hasNonEmptyQuizAnswerJson(item.contentJson())) {
                    return true;
                }
                continue;
            }
            if (item.contentText() != null
                    && isSubstantivePracticedText(item.contentText(), taskTitle)) {
                return true;
            }
            if ("JSON".equalsIgnoreCase(item.format())
                    && item.contentJson() != null
                    && hasNonEmptyStructuredJson(item.contentJson())) {
                return true;
            }
        }
        return false;
    }

    public static boolean isSubstantiveScreeningQuiz(String instructions, String contentJson) {
        if (contentJson == null || contentJson.isBlank()) {
            return false;
        }
        JsonNode answers;
        try {
            answers = CoreValues.json(contentJson);
        } catch (RuntimeException invalid) {
            return false;
        }
        if (answers == null || !answers.isObject() || answers.isEmpty()) {
            return false;
        }
        try {
            if (instructions != null && !instructions.isBlank()) {
                JsonNode instr = CoreValues.json(instructions);
                if (instr != null && instr.isArray()) {
                    int keyedCount = 0;
                    int keyedCorrect = 0;
                    for (JsonNode q : instr) {
                        String correct =
                                q.path("correctOption").isTextual()
                                                && !q.path("correctOption").asText("").isBlank()
                                        ? q.path("correctOption").asText().strip()
                                        : (q.path("answerKey").isTextual()
                                                        && !q.path("answerKey").asText("").isBlank()
                                                ? q.path("answerKey").asText().strip()
                                                : "");
                        if (!correct.isBlank()) {
                            keyedCount++;
                            String qId = q.path("id").asText("");
                            String selected =
                                    !qId.isBlank() && answers.has(qId)
                                            ? answers.path(qId).asText("")
                                            : "";
                            if (!selected.isBlank() && matchesQuizAnswerKey(selected, correct)) {
                                keyedCorrect++;
                            }
                        }
                    }
                    if (keyedCount > 0) {
                        return keyedCorrect > 0;
                    }
                }
            }
        } catch (RuntimeException ignored) {
            // Instructions was plain text; fall through to non-empty quiz response verification.
        }
        var fields = answers.fields();
        while (fields.hasNext()) {
            var entry = fields.next();
            String val = entry.getValue().asText("").strip();
            if (!val.isEmpty() && !isFillerPhraseOnly(val)) {
                return true;
            }
        }
        return false;
    }

    public static boolean matchesQuizAnswerKey(String selectedAnswer, String correctOption) {
        if (selectedAnswer == null || correctOption == null) {
            return false;
        }
        String sel = foldLower(selectedAnswer).replaceAll("\\s+", " ").strip();
        String key = foldLower(correctOption).replaceAll("\\s+", " ").strip();
        if (!key.isEmpty() && sel.equals(key)) {
            return true;
        }
        String selNorm = normalizeForMatch(selectedAnswer);
        String keyNorm = normalizeForMatch(correctOption);
        return !keyNorm.isBlank() && selNorm.equals(keyNorm);
    }

    public static boolean passesEvaluationAndIntegrityGate(
            boolean closedBook,
            int interruptionCount,
            int maxInterruptions,
            String hrDecision,
            Integer rubricWeightedScore) {
        if ("NOT_SUITABLE".equalsIgnoreCase(hrDecision)) {
            return false;
        }
        if (rubricWeightedScore != null && rubricWeightedScore < 50) {
            return false;
        }
        return !closedBook || interruptionCount <= maxInterruptions;
    }

    public static String normalizeForMatch(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String folded = foldLower(input);
        return folded.replaceAll("[^\\p{Alnum}+#-]+", " ").replaceAll("\\s+", " ").strip();
    }

    public static String foldLower(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }
        String decomposed = Normalizer.normalize(input, Normalizer.Form.NFD);
        return decomposed
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'd')
                .toLowerCase(Locale.ROOT);
    }

    private static boolean isFillerPhraseOnly(String raw) {
        String folded =
                foldLower(raw)
                        .replaceAll("^[^\\p{Alnum}]+|[^\\p{Alnum}]+$", "")
                        .replaceAll("[^\\p{Alnum}'\\s-]+", " ")
                        .replaceAll("\\s+", " ")
                        .strip();
        if (folded.isEmpty()) {
            return true;
        }
        String collapsed = folded.replace("'", "");
        return NON_ANSWER_PHRASES.contains(collapsed) || NON_ANSWER_PHRASES.contains(folded);
    }

    private static boolean hasNonEmptyQuizAnswerJson(String rawJson) {
        try {
            JsonNode node = CoreValues.json(rawJson);
            if (node == null || !node.isObject() || node.isEmpty()) {
                return false;
            }
            var it = node.elements();
            while (it.hasNext()) {
                if (!it.next().asText("").isBlank()) {
                    return true;
                }
            }
            return false;
        } catch (RuntimeException invalid) {
            return false;
        }
    }

    private static boolean hasNonEmptyStructuredJson(String rawJson) {
        try {
            JsonNode node = CoreValues.json(rawJson);
            if (node == null || node.isNull()) {
                return false;
            }
            if (node.isObject() || node.isArray()) {
                return !node.isEmpty();
            }
            return !node.asText("").isBlank();
        } catch (RuntimeException invalid) {
            return false;
        }
    }

    private static String stripBasicPii(String raw) {
        String noEmail = EMAIL_PATTERN.matcher(raw).replaceAll("[EMAIL_REDACTED]");
        return PHONE_PATTERN.matcher(noEmail).replaceAll("[PHONE_REDACTED]");
    }
}
