package edu.hcmute.careersim.guidance.agent.domain;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.knowledge.dto.KnowledgeContracts.Passage;
import edu.hcmute.careersim.guidance.service.SynGuidanceProvider;
import java.util.*;
import java.util.regex.Pattern;

/** Closed schemas. Only actual delivered evidence may support generated structured artefacts. */
public final class StudentOutputValidator {
    private static final Pattern ALLOWED_ACTION_ROUTE =
            Pattern.compile(
                    "^/(?:simulations(?:/[a-z0-9-]+)?|dashboard(?:\\?tab=(?:overview|cv|activity|saved|applications))?|assessment(?:/[A-Za-z0-9_-]+)?)$|^/$");
    private static final Pattern SLUG_PATTERN = Pattern.compile("^[a-z0-9-]+$");

    private StudentOutputValidator() {}

    public static JsonNode validate(
            JsonNode raw,
            String task,
            List<Passage> kb,
            Collection<DomainEvidence> domain,
            JsonNode policy) {
        if (raw == null || !raw.isObject()) invalid();
        var output = (ObjectNode) raw.deepCopy();
        String requestedAction = null;
        if ("CHAT".equals(task) && output.has("requestedAction")) {
            var action = output.remove("requestedAction");
            if (!action.isTextual()
                    || !Set.of("NONE", "INSIGHT_REPORT", "PLAN_SUGGESTION")
                            .contains(action.asText())) invalid();
            requestedAction = action.asText();
            if (!"NONE".equals(requestedAction)) task = requestedAction;
        }
        JsonNode rawMemorySuggestions =
                output.has("memorySuggestions") ? output.remove("memorySuggestions") : null;
        JsonNode rawActionLinks = output.has("actionLinks") ? output.remove("actionLinks") : null;
        String extra =
                switch (task) {
                    case "INSIGHT_REPORT" -> "report";
                    case "PLAN_SUGGESTION" -> "planSuggestion";
                    default -> null;
                };
        JsonNode artifact = extra == null ? null : output.remove(extra);
        var passages = new ArrayList<>(kb);
        for (var d : domain)
            passages.add(
                    new Passage(
                            d.referenceId(),
                            "0",
                            d.versionId(),
                            "domain",
                            d.kind(),
                            "Core",
                            d.text(),
                            "Core projection",
                            CoreValues.tree(Map.of()),
                            null,
                            null,
                            1,
                            "CORE_TOOL"));
        if ("KB_ONLY".equals(policy.path("grounding").asText()))
            for (var cite : output.path("citations"))
                if (kb.stream()
                        .noneMatch(p -> p.referenceId().equals(cite.path("referenceId").asText())))
                    invalid();
        // Domain evidence is authoritative only when delivered by the current authorized tool run.
        var validated = AgentOutputValidator.validate(output, passages, policy, scores(domain));
        if (!"ANSWER".equals(validated.path("outcome").asText())) {
            if (artifact != null) invalid();
            if (rawMemorySuggestions != null
                    && !(rawMemorySuggestions.isArray() && rawMemorySuggestions.isEmpty()))
                invalid();
            if (requestedAction != null)
                ((ObjectNode) validated).put("requestedAction", requestedAction);
            return validated;
        }
        List<Integer> domainScores = scores(domain);
        if (rawMemorySuggestions != null && !rawMemorySuggestions.isNull()) {
            validateMemorySuggestions(rawMemorySuggestions, domainScores);
        }
        List<Map<String, String>> sanitizedActionLinks =
                sanitizeActionLinks(rawActionLinks, domainScores);
        Set<String> inlineRefs = new HashSet<>();
        passages.forEach(p -> inlineRefs.add(p.referenceId()));
        var inline =
                java.util.regex.Pattern.compile(
                                "\\[(K[0-9]+|(?:AR|AT|SC|EN|SE|CO|QR|OV|JE|WF|AP|PM|JR):[a-zA-Z0-9:-]+)\\]")
                        .matcher(validated.path("text").asText());
        while (inline.find()) if (!inlineRefs.contains(inline.group(1))) invalid();
        if (extra == null) {
            if (requestedAction != null)
                ((ObjectNode) validated).put("requestedAction", requestedAction);
            if (rawMemorySuggestions != null && !rawMemorySuggestions.isNull())
                ((ObjectNode) validated).set("memorySuggestions", rawMemorySuggestions);
            if (!sanitizedActionLinks.isEmpty())
                ((ObjectNode) validated).set("actionLinks", CoreValues.tree(sanitizedActionLinks));
            return validated;
        }
        if (artifact == null || !artifact.isObject()) invalid();
        Set<String> references = new HashSet<>();
        kb.forEach(p -> references.add(p.referenceId()));
        domain.forEach(d -> references.add(d.referenceId()));
        if (task.equals("INSIGHT_REPORT")) {
            fields(
                    artifact,
                    Set.of(
                            "schemaVersion",
                            "summary",
                            "hypotheses",
                            "strengthsPracticed",
                            "difficulties",
                            "limitations",
                            "nextSteps",
                            "disclaimer",
                            "evidenceRefs"));
            if (!"careersim-insight-v1".equals(artifact.path("schemaVersion").asText())) invalid();
            text(artifact.path("summary"), 1600);
            text(artifact.path("disclaimer"), 600);
            if (!artifact.path("disclaimer")
                    .asText()
                    .equals(
                            "Exploration support only; this report does not certify professional competence or determine a career."))
                invalid();
            for (String key :
                    List.of("strengthsPracticed", "difficulties", "limitations", "nextSteps"))
                texts(artifact.path(key), 8, 400);
            var practiced = new HashSet<String>();
            for (var d : domain)
                if ("PRACTICED_SKILL".equals(d.kind())) {
                    practiced.add(d.data().path("skillCode").asText());
                    practiced.add(d.data().path("skillNameSnapshot").asText());
                }
            for (var skill : artifact.path("strengthsPracticed"))
                if (!practiced.contains(skill.asText())) invalid();
            if (artifact.path("limitations").isEmpty() || artifact.path("nextSteps").isEmpty())
                invalid();
            var hypotheses = artifact.path("hypotheses");
            if (!hypotheses.isArray() || hypotheses.size() > 5) invalid();
            for (var h : hypotheses) {
                fields(h, Set.of("direction", "reason", "evidenceRefs"));
                text(h.path("direction"), 160);
                text(h.path("reason"), 600);
                refs(h.path("evidenceRefs"), references);
                if (h.path("evidenceRefs").isEmpty()) invalid();
                for (var ref : h.path("evidenceRefs")) {
                    boolean included = false;
                    for (var global : artifact.path("evidenceRefs"))
                        if (ref.equals(global)) included = true;
                    if (!included) invalid();
                }
            }
            refs(artifact.path("evidenceRefs"), references);
            if (artifact.path("evidenceRefs").isEmpty()) invalid();
        } else {
            fields(
                    artifact,
                    Set.of("schemaVersion", "title", "steps", "limitations", "evidenceRefs"));
            if (!"careersim-plan-v1".equals(artifact.path("schemaVersion").asText())) invalid();
            text(artifact.path("title"), 120);
            texts(artifact.path("steps"), 5, 240);
            if (artifact.path("steps").isEmpty()) invalid();
            texts(artifact.path("limitations"), 5, 400);
            refs(artifact.path("evidenceRefs"), references);
        }
        // Reuse existing narrative safety checks for every nested text, never trust additional
        // report fields.
        safety(artifact, scores(domain));
        var result = (ObjectNode) validated;
        result.set(extra, artifact);
        if (requestedAction != null) result.put("requestedAction", requestedAction);
        if (rawMemorySuggestions != null && !rawMemorySuggestions.isNull())
            result.set("memorySuggestions", rawMemorySuggestions);
        if (!sanitizedActionLinks.isEmpty())
            result.set("actionLinks", CoreValues.tree(sanitizedActionLinks));
        if (task.equals("PLAN_SUGGESTION"))
            result.put("planContentHash", CoreValues.hash(artifact));
        return result;
    }

    public static boolean isAllowedActionRoute(String route) {
        return route != null && ALLOWED_ACTION_ROUTE.matcher(route).matches();
    }

    public static List<Map<String, String>> deriveActionLinks(Collection<DomainEvidence> domain) {
        if (domain == null || domain.isEmpty()) {
            return List.of();
        }
        var links = new LinkedHashMap<String, String>();
        int directJobCount = 0;

        for (var d : domain) {
            if (links.size() >= 3) break;
            if ("AP:recent".equals(d.referenceId()) || "OWN_APPLICATION_HISTORY".equals(d.kind())) {
                addActionLink(links, "/dashboard?tab=applications", "View My Applications");
            } else if ("PM:profile".equals(d.referenceId())
                    || "OWN_CANDIDATE_PROFILE".equals(d.kind())) {
                addActionLink(links, "/dashboard", "Open My Profile");
            } else if (d.referenceId().startsWith("AR:")
                    || d.referenceId().startsWith("OV:assessment:")
                    || "ASSESSMENT_RESULT".equals(d.kind())
                    || "OWN_ASSESSMENT_ACTIVITY".equals(d.kind())) {
                addActionLink(links, "/assessment", "View Career Quizzes");
            }
        }

        for (var d : domain) {
            if (links.size() >= 3 || directJobCount >= 2) break;
            if ("PUBLISHED_JOB_EXPERIENCE".equals(d.kind()) || d.referenceId().startsWith("JE:")) {
                String slug = d.data().path("slug").asText("");
                String title = d.data().path("title").asText("");
                if (addJobActionLink(links, slug, title)) {
                    directJobCount++;
                }
            } else if ("JOB_RECOMMENDATIONS".equals(d.kind())
                    || "JR:feed".equals(d.referenceId())) {
                for (var item : d.data().path("items")) {
                    if (links.size() >= 3 || directJobCount >= 2) break;
                    if (addJobActionLink(
                            links, item.path("slug").asText(""), item.path("title").asText(""))) {
                        directJobCount++;
                    }
                }
            } else if ("PUBLISHED_SCENARIO".equals(d.kind()) || d.referenceId().startsWith("SC:")) {
                if (addJobActionLink(
                        links,
                        d.data().path("slug").asText(""),
                        d.data().path("title").asText(""))) {
                    directJobCount++;
                }
            }
        }

        for (var d : domain) {
            if (links.size() >= 3) break;
            if ("OV:simulations".equals(d.referenceId())
                    || "OWN_SIMULATION_ACTIVITY".equals(d.kind())
                    || d.referenceId().startsWith("EN:")
                    || "OWN_ENROLLMENT_PROGRESS".equals(d.kind())) {
                addActionLink(links, "/dashboard?tab=activity", "Open My Activity");
            }
        }

        if (links.isEmpty()) {
            return List.of();
        }
        return links.entrySet().stream()
                .map(entry -> Map.of("label", entry.getValue(), "route", entry.getKey()))
                .toList();
    }

    private static boolean addJobActionLink(Map<String, String> links, String slug, String title) {
        if (!SLUG_PATTERN.matcher(slug).matches()) {
            return false;
        }
        String route = "/simulations/" + slug;
        if (!isAllowedActionRoute(route) || links.containsKey(route)) {
            return false;
        }
        String shortTitle = shortenTitle(title, 52);
        String label = shortTitle.isBlank() ? "View Job Details" : "View " + shortTitle;
        return addActionLink(links, route, label);
    }

    private static boolean addActionLink(Map<String, String> links, String route, String label) {
        if (links.size() >= 3 || !isAllowedActionRoute(route) || links.containsKey(route)) {
            return false;
        }
        String cleanLabel = shortenTitle(label, 60);
        if (cleanLabel.isBlank()) {
            return false;
        }
        links.put(route, cleanLabel);
        return true;
    }

    private static String shortenTitle(String raw, int max) {
        if (raw == null || raw.isBlank()) return "";
        String clean = raw.replaceAll("[\\p{Cc}\\s]+", " ").strip();
        if (clean.length() <= max) return clean;
        return clean.substring(0, max - 3).stripTrailing() + "...";
    }

    private static List<Map<String, String>> sanitizeActionLinks(
            JsonNode rawActionLinks, List<Integer> scores) {
        if (rawActionLinks == null || !rawActionLinks.isArray() || rawActionLinks.isEmpty()) {
            return List.of();
        }
        var seenRoutes = new HashSet<String>();
        var sanitized = new ArrayList<Map<String, String>>();
        for (var item : rawActionLinks) {
            if (sanitized.size() >= 3) break;
            if (!item.isObject()) continue;
            String label = item.path("label").asText("").strip();
            String route = item.path("route").asText("").strip();
            if (label.isEmpty() || label.length() > 60 || hasUnsafeControlChars(label)) continue;
            if (route.isEmpty() || route.length() > 160 || !isAllowedActionRoute(route)) continue;
            if (!seenRoutes.add(route)) continue;
            try {
                edu.hcmute.careersim.guidance.domain.SynReplyValidator.checkEvidence(
                        new SynGuidanceProvider.AiReply(label, List.of()), scores);
            } catch (SynGuidanceProvider.ProviderException ignored) {
                continue;
            }
            sanitized.add(Map.of("label", label, "route", route));
        }
        return List.copyOf(sanitized);
    }

    private static boolean hasUnsafeControlChars(String value) {
        return value.codePoints()
                .anyMatch(
                        c ->
                                Character.isISOControl(c)
                                        || c >= 0x202a && c <= 0x202e
                                        || c >= 0x2066 && c <= 0x2069);
    }

    private static void validateMemorySuggestions(JsonNode suggestions, List<Integer> scores) {
        if (!suggestions.isArray() || suggestions.size() > 3) invalid();
        var seenFields = new HashSet<String>();
        for (var item : suggestions) {
            fields(item, Set.of("field", "value", "reason"));
            String field = item.path("field").asText("");
            if (!Set.of("goal", "preferredRole", "preferredLocation").contains(field)
                    || !seenFields.add(field)) {
                invalid();
            }
            text(item.path("value"), 160);
            text(item.path("reason"), 240);
            edu.hcmute.careersim.guidance.domain.SynReplyValidator.checkEvidence(
                    new SynGuidanceProvider.AiReply(item.path("value").asText(), List.of()),
                    scores);
            edu.hcmute.careersim.guidance.domain.SynReplyValidator.checkEvidence(
                    new SynGuidanceProvider.AiReply(item.path("reason").asText(), List.of()),
                    scores);
        }
    }

    public static List<Integer> scores(Collection<DomainEvidence> evidence) {
        var scores = new LinkedHashSet<Integer>();
        for (var d : evidence) {
            if ("ASSESSMENT_RESULT".equals(d.kind()))
                for (String group : List.of("dimensions", "categories"))
                    for (var dimension : d.data().path("resultData").path(group))
                        if (dimension.path("raw").isIntegralNumber())
                            scores.add(dimension.path("raw").asInt());
            if ("FINAL_QUIZ_RESULT".equals(d.kind())
                    && d.data().path("quizResult").path("percentage").isIntegralNumber())
                scores.add(d.data().path("quizResult").path("percentage").asInt());
        }
        return List.copyOf(scores);
    }

    private static void safety(JsonNode n, List<Integer> scores) {
        if (n.isTextual())
            edu.hcmute.careersim.guidance.domain.SynReplyValidator.checkEvidence(
                    new SynGuidanceProvider.AiReply(n.asText(), List.of()), scores);
        else if (n.isContainerNode()) n.forEach(child -> safety(child, scores));
    }

    private static void fields(JsonNode n, Set<String> keys) {
        if (!n.isObject() || n.size() != keys.size()) invalid();
        n.fieldNames()
                .forEachRemaining(
                        k -> {
                            if (!keys.contains(k)) invalid();
                        });
    }

    private static void refs(JsonNode n, Set<String> known) {
        if (!n.isArray() || n.size() > 30) invalid();
        var seen = new HashSet<String>();
        for (var x : n)
            if (!x.isTextual() || !known.contains(x.asText()) || !seen.add(x.asText())) invalid();
    }

    private static void texts(JsonNode n, int count, int length) {
        if (!n.isArray() || n.size() > count) invalid();
        for (var x : n) text(x, length);
    }

    private static void text(JsonNode n, int max) {
        if (!n.isTextual()
                || n.asText().isBlank()
                || n.asText().length() > max
                || n.asText()
                        .codePoints()
                        .anyMatch(
                                c ->
                                        Character.isISOControl(c) && c != '\n' && c != '\t'
                                                || c >= 0x202a && c <= 0x202e
                                                || c >= 0x2066 && c <= 0x2069)) invalid();
    }

    private static void invalid() {
        throw new SynGuidanceProvider.ProviderException(
                SynGuidanceProvider.FailureKind.MALFORMED_OUTPUT,
                Map.of("validationCheck", "STUDENT_ARTIFACT_SCHEMA_OR_EVIDENCE"));
    }
}
