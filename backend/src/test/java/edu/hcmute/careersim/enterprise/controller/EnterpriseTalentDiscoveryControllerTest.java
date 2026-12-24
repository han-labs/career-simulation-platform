package edu.hcmute.careersim.enterprise.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.*;
import edu.hcmute.careersim.enterprise.service.EnterpriseTalentDiscoveryService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = EnterpriseTalentDiscoveryController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class EnterpriseTalentDiscoveryControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private EnterpriseTalentDiscoveryService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @BeforeEach
    void setupActor() {
        when(actors.require(any()))
                .thenReturn(new ActorAccess.Actor(7L, "hr@example.test", "HR", "ENTERPRISE", 0, 0));
    }

    @Test
    void endpointsRequireAuthenticationAndEnforceStrictContracts() throws Exception {
        UUID key = UUID.fromString("11111111-1111-1111-1111-111111111111");
        mockMvc.perform(get("/v2/enterprise/talent-discovery"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(
                        post("/v2/enterprise/talent-discovery/" + key + "/invite")
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"scenarioId\":\"5\"}"))
                .andExpect(status().isUnauthorized());

        var card =
                new CandidateCard(
                        key.toString(),
                        "Minh Anh",
                        "Backend Intern",
                        "HCMUTE",
                        "University",
                        "Software Engineering",
                        2027,
                        "Ho Chi Minh",
                        true,
                        List.of("Java", "Spring Boot"),
                        List.of("Spring Boot"),
                        1,
                        List.of("RIASEC"),
                        1,
                        List.of(new SharedCvRef("12", "CV.pdf")),
                        false,
                        new MatchSummary(
                                88,
                                "STRONG_MATCH",
                                List.of("Java", "Spring Boot"),
                                List.of(),
                                List.of("CV verifies 2 of 2 required skills (Java, Spring Boot)."),
                                new ScoreBreakdown(44, 50, 22, 25, 22, 25, 13, 15, 9, 10),
                                true,
                                List.of("Java", "Spring Boot"),
                                List.of(),
                                "CV matches 2/2 JD skills · GPA 3.55 / 4.0",
                                List.of("Redis"),
                                List.of("GPA 3.55 / 4.0", "1 certification/award"),
                                List.of(
                                        new CompareSnippet(
                                                "Build scalable Java & Spring Boot APIs.",
                                                List.of("Java", "Spring Boot"))),
                                List.of(
                                        new CompareSnippet(
                                                "Engineered Java Spring Boot backend APIs with Redis.",
                                                List.of("Java", "Spring Boot", "Redis")))),
                        List.of(new ProfileLink("GitHub", "https://github.com/minhanh", "github")));
        Instant deadline = Instant.parse("2027-01-15T12:00:00Z");
        when(service.discover(
                        7L,
                        "java",
                        "Spring Boot",
                        "University",
                        true,
                        true,
                        "5",
                        "match_desc",
                        0,
                        12))
                .thenReturn(
                        new DiscoveryResponse(
                                "JD_MATCH",
                                new SelectedJob(
                                        "5",
                                        "Backend Java Intern",
                                        "Backend Developer",
                                        "BACKEND",
                                        List.of("Java", "Spring Boot")),
                                List.of(
                                        new OpenJobOption(
                                                "5",
                                                "Backend Java Intern",
                                                "Backend Developer",
                                                "BACKEND",
                                                deadline,
                                                2)),
                                1L,
                                0,
                                12,
                                1,
                                List.of("Java", "Spring Boot"),
                                List.of(card)));

        mockMvc.perform(
                        get("/v2/enterprise/talent-discovery")
                                .param("q", "java")
                                .param("skill", "Spring Boot")
                                .param("educationLevel", "University")
                                .param("hasCv", "true")
                                .param("hasPracticedSkills", "true")
                                .param("scenarioId", "5")
                                .param("sort", "match_desc")
                                .with(user("hr@example.test")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.mode").value("JD_MATCH"))
                .andExpect(jsonPath("$.data.openJobs[0].scenarioId").value("5"))
                .andExpect(jsonPath("$.data.openJobs[0].requiredSkillCount").value(2))
                .andExpect(jsonPath("$.data.items[0].publicKey").value(key.toString()))
                .andExpect(jsonPath("$.data.items[0].match.matchPercent").value(88))
                .andExpect(jsonPath("$.data.items[0].match.cvAnalyzed").value(true))
                .andExpect(jsonPath("$.data.items[0].match.matchedFromCv[0]").value("Java"))
                .andExpect(
                        jsonPath("$.data.items[0].match.summaryLine")
                                .value("CV matches 2/2 JD skills · GPA 3.55 / 4.0"))
                .andExpect(jsonPath("$.data.items[0].match.niceToHaveMatched[0]").value("Redis"))
                .andExpect(
                        jsonPath("$.data.items[0].match.standoutSignals[0]")
                                .value("GPA 3.55 / 4.0"))
                .andExpect(
                        jsonPath("$.data.items[0].match.jdHighlights[0].matchedTerms[0]")
                                .value("Java"))
                .andExpect(
                        jsonPath("$.data.items[0].match.cvHighlights[0].matchedTerms[2]")
                                .value("Redis"))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.skillScore").value(44))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.skillMax").value(50))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.contextMax").value(25))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.readinessMax").value(25))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.qualificationScore").value(13))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.qualificationMax").value(15))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.distinctionsScore").value(9))
                .andExpect(jsonPath("$.data.items[0].match.breakdown.distinctionsMax").value(10))
                .andExpect(jsonPath("$.data.items[0].links[0].label").value("GitHub"))
                .andExpect(jsonPath("$.data.items[0].links[0].platform").value("github"))
                .andExpect(jsonPath("$.data.items[0].email").doesNotExist())
                .andExpect(jsonPath("$.data.items[0].phone").doesNotExist());

        Instant sentAt = Instant.parse("2026-12-21T16:15:00Z");
        when(service.invite(eq(7L), eq(key), eq(new InviteRequest("5", "Welcome!"))))
                .thenReturn(new InviteResponse(true, key.toString(), "5", sentAt));
        mockMvc.perform(
                        post("/v2/enterprise/talent-discovery/" + key + "/invite")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"scenarioId\":\"5\",\"message\":\"Welcome!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.invited").value(true))
                .andExpect(jsonPath("$.data.scenarioId").value("5"));
        verify(service).invite(7L, key, new InviteRequest("5", "Welcome!"));

        // Unknown fields must fail with INVALID_BODY (fail-on-unknown-properties=true)
        mockMvc.perform(
                        post("/v2/enterprise/talent-discovery/" + key + "/invite")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"scenarioId\":\"5\",\"unexpected\":true}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_BODY"));

        // Duplicate invite -> 409 CONFLICT
        when(service.invite(eq(7L), eq(key), eq(new InviteRequest("9", null))))
                .thenThrow(
                        new ApiException(
                                ErrorCode.CONFLICT,
                                "You have already invited this candidate to this job recently."));
        mockMvc.perform(
                        post("/v2/enterprise/talent-discovery/" + key + "/invite")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"scenarioId\":\"9\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONFLICT"));

        // Template message <= 1500 chars succeeds; > 1500 fails validation
        String longTemplate = "A".repeat(1200);
        when(service.invite(eq(7L), eq(key), eq(new InviteRequest("5", longTemplate))))
                .thenReturn(new InviteResponse(true, key.toString(), "5", sentAt));
        mockMvc.perform(
                        post("/v2/enterprise/talent-discovery/" + key + "/invite")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"scenarioId\":\"5\",\"message\":\""
                                                + longTemplate
                                                + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.invited").value(true));

        mockMvc.perform(
                        post("/v2/enterprise/talent-discovery/" + key + "/invite")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"scenarioId\":\"5\",\"message\":\""
                                                + "B".repeat(1501)
                                                + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
