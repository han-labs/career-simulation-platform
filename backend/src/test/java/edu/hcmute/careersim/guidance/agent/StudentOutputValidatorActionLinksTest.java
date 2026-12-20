package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.domain.DomainEvidence;
import edu.hcmute.careersim.guidance.agent.domain.StudentOutputValidator;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class StudentOutputValidatorActionLinksTest {

    @Test
    void validatesAllowlistedActionLinksAndStripsUnsafeOrExternalUrlsGracefully() {
        var policy = CoreValues.tree(Map.of("grounding", "GENERAL_ALLOWED", "maxCharacters", 4000));
        var d =
                new DomainEvidence(
                        "PM:profile",
                        "OWN_CANDIDATE_PROFILE",
                        "OWNER",
                        "CURRENT",
                        "{\"major\":\"Software Engineering\"}",
                        CoreValues.tree(Map.of()));

        var output =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "ANSWER",
                                "text",
                                "Here is your profile summary [PM:profile].",
                                "citations",
                                List.of(
                                        Map.of(
                                                "referenceId",
                                                "PM:profile",
                                                "quote",
                                                "{\"major\":\"Software Engineering\"}")),
                                "suggestions",
                                List.of("Next step"),
                                "requestedAction",
                                "NONE",
                                "actionLinks",
                                List.of(
                                        Map.of("label", "Open My Profile", "route", "/dashboard"),
                                        Map.of(
                                                "label",
                                                "Legacy Nonexistent Profile",
                                                "route",
                                                "/profile?tab=applications"),
                                        Map.of(
                                                "label",
                                                "Legacy Plural Assessments",
                                                "route",
                                                "/assessments/riasec"),
                                        Map.of(
                                                "label",
                                                "External Phish",
                                                "route",
                                                "https://evil.example/login"),
                                        Map.of("label", "XSS Link", "route", "javascript:alert(1)"),
                                        Map.of("label", "Admin Secret", "route", "/admin/usage"),
                                        Map.of(
                                                "label",
                                                "View Backend Job",
                                                "route",
                                                "/simulations/vietcloud-backend-intern"),
                                        Map.of(
                                                "label",
                                                "Quiz Details",
                                                "route",
                                                "/assessment/riasec"),
                                        Map.of(
                                                "label",
                                                "Extra Fourth Link",
                                                "route",
                                                "/dashboard?tab=activity"))));

        JsonNode validated =
                StudentOutputValidator.validate(output, "CHAT", List.of(), List.of(d), policy);

        assertThat(validated.path("actionLinks")).hasSize(3);
        assertThat(validated.path("actionLinks").get(0).path("route").asText())
                .isEqualTo("/dashboard");
        assertThat(validated.path("actionLinks").get(1).path("route").asText())
                .isEqualTo("/simulations/vietcloud-backend-intern");
        assertThat(validated.path("actionLinks").get(2).path("route").asText())
                .isEqualTo("/assessment/riasec");
    }

    @Test
    void nonAnswerOutcomeDropsActionLinksAndDeterministicEnrichmentCoversAllSources() {
        var policy = CoreValues.tree(Map.of("grounding", "GENERAL_ALLOWED", "maxCharacters", 4000));
        var refusal =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "REFUSED",
                                "text",
                                "Cannot comply.",
                                "citations",
                                List.of(),
                                "suggestions",
                                List.of(),
                                "actionLinks",
                                List.of(Map.of("label", "Open Profile", "route", "/dashboard"))));

        JsonNode validatedRefusal =
                StudentOutputValidator.validate(refusal, "CHAT", List.of(), List.of(), policy);
        assertThat(validatedRefusal.has("actionLinks")).isFalse();

        List<DomainEvidence> delivered =
                List.of(
                        new DomainEvidence(
                                "AP:recent",
                                "OWN_APPLICATION_HISTORY",
                                "OWNER",
                                "CURRENT",
                                "{}",
                                CoreValues.tree(Map.of("recent", List.of()))),
                        new DomainEvidence(
                                "JE:10",
                                "PUBLISHED_JOB_EXPERIENCE",
                                "PUBLIC",
                                "10",
                                "{}",
                                CoreValues.tree(
                                        Map.of(
                                                "slug",
                                                "ai-engineer-intern",
                                                "title",
                                                "AI Engineer Intern"))),
                        new DomainEvidence(
                                "JE:11",
                                "PUBLISHED_JOB_EXPERIENCE",
                                "PUBLIC",
                                "11",
                                "{}",
                                CoreValues.tree(
                                        Map.of(
                                                "slug",
                                                "../bad-slug",
                                                "title",
                                                "Unsafe Path Slug"))),
                        new DomainEvidence(
                                "AR:5",
                                "ASSESSMENT_RESULT",
                                "OWNER",
                                "1",
                                "{}",
                                CoreValues.tree(Map.of())));

        var enriched = StudentOutputValidator.deriveActionLinks(delivered);
        assertThat(enriched).hasSize(3);
        assertThat(enriched)
                .extracting(m -> m.get("route"))
                .containsExactly(
                        "/dashboard?tab=applications",
                        "/assessment",
                        "/simulations/ai-engineer-intern");
    }
}
