package edu.hcmute.careersim.guidance.recommendation.controller;

import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.guidance.recommendation.dto.RecommendationContracts.*;
import edu.hcmute.careersim.guidance.recommendation.service.JobRecommendationService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = JobRecommendationController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class JobRecommendationControllerTest {
    @Autowired private MockMvc mvc;
    @MockitoBean private JobRecommendationService recommendations;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication authentication;
    @MockitoBean private BrowserCredentialCookies cookies;

    @BeforeEach
    void setupActors() {
        when(actors.require(any()))
                .thenAnswer(
                        inv -> {
                            var p = inv.getArgument(0, java.security.Principal.class);
                            return new ActorAccess.Actor(
                                    11L, "user@example.test", "User", p.getName(), 0, 0);
                        });
    }

    @Test
    void anonymousIsRejectedAndStudentGetsRecommendationsAndFitPreview() throws Exception {
        mvc.perform(get("/v2/me/recommendations")).andExpect(status().isUnauthorized());
        mvc.perform(get("/v2/scenarios/java-backend/fit-preview"))
                .andExpect(status().isUnauthorized());

        var feed =
                new RecommendationFeed(
                        false,
                        "DETERMINISTIC",
                        new SignalSummary(4, true, false, false, List.of()),
                        List.of());
        when(recommendations.recommendForStudent(11L, 4, true, null)).thenReturn(feed);
        mvc.perform(
                        get("/v2/me/recommendations?limit=4&refreshAi=true")
                                .with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.provenance").value("DETERMINISTIC"))
                .andExpect(jsonPath("$.data.signalSummary.profileSkillsCount").value(4));

        var preview =
                new JobFitPreview(
                        "java-backend",
                        82,
                        "STRONG_FIT",
                        List.of("Java"),
                        List.of("Docker"),
                        List.of("Strong Java match"),
                        new ScoreBreakdown(85, 80, 90, 70, 80),
                        false,
                        false);
        when(recommendations.fitPreview(11L, "java-backend")).thenReturn(preview);
        mvc.perform(
                        get("/v2/scenarios/java-backend/fit-preview")
                                .with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.matchScore").value(82))
                .andExpect(jsonPath("$.data.fitTier").value("STRONG_FIT"));

        when(recommendations.fitPreview(11L, "missing"))
                .thenThrow(new NotFoundException("Simulation job not found."));
        mvc.perform(get("/v2/scenarios/missing/fit-preview").with(user("STUDENT").roles("STUDENT")))
                .andExpect(status().isNotFound());

        when(recommendations.recommendForStudent(11L, 6, false, null))
                .thenThrow(new ApiException(ErrorCode.FORBIDDEN));
        mvc.perform(get("/v2/me/recommendations").with(user("ENTERPRISE").roles("ENTERPRISE")))
                .andExpect(status().isForbidden());
    }
}
