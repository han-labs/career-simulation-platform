package edu.hcmute.careersim.guidance.agent.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.guidance.agent.dto.AgentUsageContracts.*;
import edu.hcmute.careersim.guidance.agent.service.AgentUsageService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = AgentUsageController.class,
        properties = "app.agent-platform-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class AgentUsageControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private AgentUsageService usageService;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @Test
    void enforcesAdminAndForwardsSortAndExtendedWindowParameters() throws Exception {
        mockMvc.perform(
                        get(
                                "/v2/admin/agent-usage?view=dashboard&from=2024-01-01T00:00:00Z&to=2026-12-01T00:00:00Z"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(
                        get("/v2/admin/agent-usage?view=dashboard&from=2024-01-01T00:00:00Z&to=2026-12-01T00:00:00Z")
                                .with(user("student").roles("STUDENT")))
                .andExpect(status().isForbidden());

        when(actors.admin(any()))
                .thenReturn(
                        new ActorAccess.Actor(1L, "admin@jobvibe.test", "Admin", "ADMIN", 0, 0));

        Instant from = Instant.parse("2024-01-01T00:00:00Z");
        Instant to = Instant.parse("2026-12-01T00:00:00Z");
        var summary =
                new Summary(
                        2L,
                        2L,
                        0L,
                        0L,
                        0L,
                        0L,
                        new BigDecimal("0.015"),
                        2L,
                        0L,
                        0L,
                        0L,
                        new BigDecimal("180"),
                        2L,
                        0L);
        var exec =
                new Execution(
                        "exec-1",
                        from.plusSeconds(10),
                        from.plusSeconds(12),
                        "STUDENT_CHAT",
                        null,
                        "Jobi",
                        null,
                        1,
                        "hash",
                        "gemini",
                        "gemini/gemini-2.5-flash",
                        "SUCCEEDED",
                        null,
                        320L,
                        120L,
                        80L,
                        new BigDecimal("0.012"),
                        "ESTIMATED",
                        2L,
                        List.of("jobs.recommend", "profile.me"),
                        0L,
                        1L,
                        "gemini/gemini-2.5-flash",
                        List.of());
        var expectedFilter =
                new Filter(from, to, null, null, null, null, null, 20, null, "cost_desc");
        when(usageService.dashboard(1L, expectedFilter))
                .thenReturn(
                        new Dashboard(
                                from,
                                to,
                                "month",
                                summary,
                                List.of(new Bucket(from, 2L, 2L, 0L, 0L, 0L, 0L)),
                                new Options(List.of(), List.of(), false),
                                List.of(exec),
                                null));

        mockMvc.perform(
                        get("/v2/admin/agent-usage?view=dashboard&from=2024-01-01T00:00:00Z&to=2026-12-01T00:00:00Z&sort=cost_desc")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bucketUnit").value("month"))
                .andExpect(jsonPath("$.data.executions[0].tools[0]").value("jobs.recommend"))
                .andExpect(jsonPath("$.data.executions[0].tools[1]").value("profile.me"));
        verify(usageService).dashboard(1L, expectedFilter);

        var badSortFilter =
                new Filter(from, to, null, null, null, null, null, 20, null, "invalid_sort");
        when(usageService.dashboard(eq(1L), eq(badSortFilter)))
                .thenThrow(
                        new ApiException(
                                ErrorCode.DOMAIN_VALIDATION, "Invalid usage sort option."));
        mockMvc.perform(
                        get("/v2/admin/agent-usage?view=dashboard&from=2024-01-01T00:00:00Z&to=2026-12-01T00:00:00Z&sort=invalid_sort")
                                .with(user("admin@jobvibe.test").roles("ADMIN")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("DOMAIN_VALIDATION"));
    }
}
