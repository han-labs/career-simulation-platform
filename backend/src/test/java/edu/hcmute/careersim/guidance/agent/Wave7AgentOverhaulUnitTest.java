package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.agent.domain.*;
import edu.hcmute.careersim.guidance.agent.dto.AgentContracts.ConfigurationInput;
import edu.hcmute.careersim.guidance.agent.dto.AgentModelContracts.ModelInput;
import edu.hcmute.careersim.guidance.agent.service.*;
import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.*;
import edu.hcmute.careersim.guidance.recommendation.service.JobRecommendationService;
import edu.hcmute.careersim.guidance.service.SynGuidanceProvider.ProviderException;
import java.util.*;
import org.junit.jupiter.api.Test;

class Wave7AgentOverhaulUnitTest {

    @Test
    void agentConfigurationAllowsSixToolsAndValidatesArguments() {
        var policy = new AgentConfigurationPolicy();
        var input =
                new ConfigurationInput(
                        "openai/gpt-4o-mini",
                        "Guide candidates naturally.",
                        null,
                        CoreValues.tree(
                                Map.of(
                                        "enabled",
                                        List.of(
                                                "kb.search",
                                                "assessment.lookup",
                                                "simulation.explore",
                                                "simulation.myEvidence",
                                                "profile.me",
                                                "jobs.recommend"),
                                        "maxRounds",
                                        4,
                                        "maxToolCalls",
                                        6,
                                        "topK",
                                        5,
                                        "timeoutSeconds",
                                        60)),
                        CoreValues.tree(Map.of("enabled", true)),
                        CoreValues.tree(
                                Map.of(
                                        "schemaVersion",
                                        1,
                                        "grounding",
                                        "GENERAL_ALLOWED",
                                        "maxCharacters",
                                        4000)),
                        List.of());
        policy.validate(input, Set.of("openai/gpt-4o-mini"));

        var args =
                StudentEvidenceTools.arguments(
                        "jobs.recommend", CoreValues.tree(Map.of("query", "backend", "limit", 99)));
        assertThat(args.path("limit").asInt()).isEqualTo(6);

        var exploreArgs =
                StudentEvidenceTools.arguments(
                        "simulation.explore",
                        CoreValues.tree(
                                Map.of(
                                        "workMode",
                                        "HYBRID",
                                        "experienceMode",
                                        "RECRUITMENT",
                                        "location",
                                        "Ho Chi Minh",
                                        "experienceLevel",
                                        "Intern")));
        assertThat(exploreArgs.path("workMode").asText()).isEqualTo("HYBRID");
        assertThatThrownBy(
                        () ->
                                StudentEvidenceTools.arguments(
                                        "simulation.explore",
                                        CoreValues.tree(Map.of("workMode", "PLANET_MARS"))))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    void previewRejectsStudentToolsUnlessSandboxEnabled() {
        var reco = mock(JobRecommendationService.class);
        when(reco.sandboxRecommend(5, ""))
                .thenReturn(
                        new RecommendationFeed(
                                false,
                                "DETERMINISTIC",
                                new SignalSummary(5, true, true, true, List.of("I", "R")),
                                List.of()));
        var tools = new StudentEvidenceTools(null, null, null, null, null, null, null);
        tools.setRecommendations(reco);

        assertThatThrownBy(() -> tools.preview("profile.me", CoreValues.tree(Map.of())))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("No Student context exists in Admin preview.");
        assertThatThrownBy(() -> tools.preview("jobs.recommend", CoreValues.tree(Map.of())))
                .isInstanceOf(ApiException.class);

        var sandboxProfile = tools.previewSandbox("profile.me", CoreValues.tree(Map.of()));
        assertThat(sandboxProfile).hasSize(1);
        assertThat(sandboxProfile.get(0).access()).isEqualTo("SANDBOX_DEMO_STUDENT");
        assertThat(sandboxProfile.get(0).data().path("sandboxDemo").asBoolean()).isTrue();
    }

    @Test
    void validatorAllowsValidMemorySuggestionsAndRejectsMalformedOrSensitiveOnes() {
        var policy = CoreValues.tree(Map.of("grounding", "GENERAL_ALLOWED", "maxCharacters", 4000));
        var d =
                new DomainEvidence(
                        "PM:profile",
                        "OWN_CANDIDATE_PROFILE",
                        "OWNER",
                        "CURRENT",
                        "{\"major\":\"Software Engineering\"}",
                        CoreValues.tree(Map.of()));
        var valid =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "outcome",
                                "ANSWER",
                                "text",
                                "I noticed you are aiming for Backend Intern roles [PM:profile].",
                                "citations",
                                List.of(
                                        Map.of(
                                                "referenceId",
                                                "PM:profile",
                                                "quote",
                                                "{\"major\":\"Software Engineering\"}")),
                                "suggestions",
                                List.of("See matching backend jobs"),
                                "requestedAction",
                                "NONE",
                                "memorySuggestions",
                                List.of(
                                        Map.of(
                                                "field",
                                                "preferredRole",
                                                "value",
                                                "Backend Intern",
                                                "reason",
                                                "Focuses future job recommendations."))));
        var res = StudentOutputValidator.validate(valid, "CHAT", List.of(), List.of(d), policy);
        assertThat(res.path("memorySuggestions")).hasSize(1);

        var invalidField = valid.deepCopy();
        ((com.fasterxml.jackson.databind.node.ObjectNode) invalidField)
                .set(
                        "memorySuggestions",
                        CoreValues.tree(
                                List.of(
                                        Map.of(
                                                "field",
                                                "phone",
                                                "value",
                                                "0912345678",
                                                "reason",
                                                "Invalid"))));
        assertThatThrownBy(
                        () ->
                                StudentOutputValidator.validate(
                                        invalidField, "CHAT", List.of(), List.of(d), policy))
                .isInstanceOf(ProviderException.class);
    }

    @Test
    void applicantMemoryMatchesNaturalJobAndSkillQueriesAndValidatesSharedKeys() {
        assertThat(ApplicantMemory.relevant("Which IT jobs on JobVibe match my skills?")).isTrue();
        assertThat(ApplicantMemory.relevant("Gợi ý việc làm thực tập backend tại TP.HCM")).isTrue();
        assertThat(ApplicantMemory.relevant("Hello")).isFalse();

        UUID src = UUID.randomUUID();
        ManagedAgentModels.validateNew(
                new ModelInput(
                        null, "groq", "llama-3.3-70b-versatile", "fixture-groq-secret", null));
        ManagedAgentModels.validateNew(
                new ModelInput(null, "openai", "gpt-4.1-mini", "", "openai/managed-" + src));
        assertThatThrownBy(
                        () ->
                                ManagedAgentModels.validateNew(
                                        new ModelInput(
                                                null,
                                                "gemini",
                                                "gemini-2.5-flash",
                                                "",
                                                "openai/managed-" + src)))
                .isInstanceOf(ApiException.class);
    }
}
