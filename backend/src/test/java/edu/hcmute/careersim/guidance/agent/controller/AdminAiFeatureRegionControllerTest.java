package edu.hcmute.careersim.guidance.agent.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.guidance.agent.dto.AdminAiRegionContracts.*;
import edu.hcmute.careersim.guidance.agent.service.AdminAiFeatureRegionService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = AdminAiFeatureRegionController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class AdminAiFeatureRegionControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private AdminAiFeatureRegionService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @Test
    void unauthenticatedAndNonAdminUsersAreRejected() throws Exception {
        mockMvc.perform(get("/v2/admin/ai-regions")).andExpect(status().isUnauthorized());

        mockMvc.perform(get("/v2/admin/ai-regions").with(user("student").roles("STUDENT")))
                .andExpect(status().isForbidden());

        mockMvc.perform(
                        put("/v2/admin/ai-regions/HR_FIT_EVALUATION/config")
                                .with(user("hr").roles("ENTERPRISE"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"provider\":\"DISABLED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminReadsListsLogsUpdatesAndTestsRegionsWithoutSecretLeakage() throws Exception {
        when(actors.admin(any()))
                .thenReturn(
                        new ActorAccess.Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));

        var summary =
                new RegionSummary(
                        "HR_FIT_EVALUATION",
                        "HR Candidate Fit & Feedback Evaluator",
                        "3-pillar CV-JD analysis",
                        "GEMINI",
                        "gemini-2.5-flash",
                        "",
                        true,
                        true,
                        25000,
                        "REGION_CONFIG",
                        4L,
                        3L,
                        1L,
                        0L,
                        145L,
                        Instant.now(),
                        Instant.now(),
                        1240L,
                        new java.math.BigDecimal("0.001250"));
        when(service.listRegions(1L, "7d"))
                .thenReturn(
                        new RegionListResponse(
                                "7d",
                                List.of(summary),
                                List.of(
                                        new EnterpriseRegionUsage(
                                                "42",
                                                "JobVibe Partner",
                                                "HR_FIT_EVALUATION",
                                                5L,
                                                4L,
                                                1L,
                                                1240L,
                                                new java.math.BigDecimal("0.001250"))),
                                new GlobalRegionSummary(
                                        4L,
                                        3L,
                                        1L,
                                        0L,
                                        145L,
                                        1240L,
                                        new java.math.BigDecimal("0.001250"))));
        when(service.regionLogs(1L, "HR_FIT_EVALUATION", 25))
                .thenReturn(
                        new RegionLogsResponse(
                                "HR_FIT_EVALUATION",
                                List.of(
                                        new RegionLogEntry(
                                                "10",
                                                "HR_FIT_EVALUATION",
                                                "GEMINI",
                                                "gemini-2.5-flash",
                                                "SUCCEEDED",
                                                120,
                                                "enrollment:11",
                                                "AI 3-pillar evaluation (CV match 100%)",
                                                Instant.now()))));
        when(service.regionLogs(1L, "HR_FIT_EVALUATION", 25, "FAILED"))
                .thenReturn(
                        new RegionLogsResponse(
                                "HR_FIT_EVALUATION",
                                List.of(
                                        new RegionLogEntry(
                                                "11",
                                                "HR_FIT_EVALUATION",
                                                "GEMINI",
                                                "gemini-2.5-flash",
                                                "FAILED",
                                                210,
                                                "enrollment:12",
                                                "Upstream timeout",
                                                Instant.now()))));
        when(service.updateConfig(eq(1L), eq("HR_FIT_EVALUATION"), any())).thenReturn(summary);
        when(service.testRegion(eq(1L), eq("HR_FIT_EVALUATION"), any()))
                .thenReturn(
                        new RegionTestResult(
                                true,
                                "GEMINI",
                                "gemini-2.5-flash",
                                42,
                                "Successfully reached GEMINI (gemini-2.5-flash)."));

        mockMvc.perform(
                        get("/v2/admin/ai-regions?range=7d")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.range").value("7d"))
                .andExpect(jsonPath("$.data.items[0].regionKey").value("HR_FIT_EVALUATION"))
                .andExpect(jsonPath("$.data.items[0].totalTokens").value(1240))
                .andExpect(jsonPath("$.data.items[0].hasApiKey").value(true))
                .andExpect(jsonPath("$.data.items[0].apiKey").doesNotExist())
                .andExpect(jsonPath("$.data.items[0].apiKeyCiphertext").doesNotExist())
                .andExpect(jsonPath("$.data.summary.totalRequests").value(4))
                .andExpect(jsonPath("$.data.summary.totalTokens").value(1240))
                .andExpect(
                        jsonPath("$.data.enterpriseUsage[0].enterpriseName")
                                .value("JobVibe Partner"))
                .andExpect(jsonPath("$.data.enterpriseUsage[0].totalTokens").value(1240));

        mockMvc.perform(
                        get("/v2/admin/ai-regions/HR_FIT_EVALUATION/logs?limit=25")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.regionKey").value("HR_FIT_EVALUATION"))
                .andExpect(jsonPath("$.data.items[0].outcome").value("SUCCEEDED"));

        mockMvc.perform(
                        get("/v2/admin/ai-regions/HR_FIT_EVALUATION/logs?limit=25&outcome=FAILED")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items[0].outcome").value("FAILED"))
                .andExpect(jsonPath("$.data.items[0].id").value("11"));
        verify(service).regionLogs(1L, "HR_FIT_EVALUATION", 25, "FAILED");

        mockMvc.perform(
                        put("/v2/admin/ai-regions/HR_FIT_EVALUATION/config")
                                .with(user("admin@jobvibe.test").roles("ADMIN"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        """
                                        {
                                          "provider": "GEMINI",
                                          "modelName": "gemini-2.5-flash",
                                          "baseUrl": "",
                                          "apiKey": "AIzaSecret123",
                                          "clearApiKey": false,
                                          "enabled": true,
                                          "timeoutMs": 25000
                                        }
                                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasApiKey").value(true))
                .andExpect(jsonPath("$.data.apiKey").doesNotExist());
        verify(service).updateConfig(eq(1L), eq("HR_FIT_EVALUATION"), any());

        // Unknown JSON properties MUST be rejected (fail-on-unknown-properties=true)
        mockMvc.perform(
                        put("/v2/admin/ai-regions/HR_FIT_EVALUATION/config")
                                .with(user("admin@jobvibe.test").roles("ADMIN"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"provider\":\"GEMINI\",\"unexpectedField\":\"bad\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("INVALID_BODY"));

        mockMvc.perform(
                        post("/v2/admin/ai-regions/HR_FIT_EVALUATION/test")
                                .with(user("admin@jobvibe.test").roles("ADMIN"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"samplePrompt\":\"Ping\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ok").value(true))
                .andExpect(jsonPath("$.data.provider").value("GEMINI"));
    }

    @Test
    void adminReadsAllTimeOneYearAndCustomRangeRegions() throws Exception {
        when(actors.admin(any()))
                .thenReturn(
                        new ActorAccess.Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));

        when(service.listRegions(1L, "all"))
                .thenReturn(new RegionListResponse("all", List.of(), List.of()));
        when(service.listRegions(1L, "1y"))
                .thenReturn(new RegionListResponse("1y", List.of(), List.of()));
        Instant from = Instant.parse("2025-01-01T00:00:00Z");
        Instant to = Instant.parse("2026-06-01T00:00:00Z");
        when(service.listRegions(1L, "7d", from, to))
                .thenReturn(new RegionListResponse("custom", List.of(), List.of()));

        mockMvc.perform(
                        get("/v2/admin/ai-regions?range=all")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.range").value("all"));

        mockMvc.perform(
                        get("/v2/admin/ai-regions?range=1y")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.range").value("1y"));

        mockMvc.perform(
                        get("/v2/admin/ai-regions?from=2025-01-01T00:00:00Z&to=2026-06-01T00:00:00Z")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.range").value("custom"));
        verify(service).listRegions(1L, "7d", from, to);
    }
}
