package edu.hcmute.careersim.simulation.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import edu.hcmute.careersim.simulation.dto.CandidateNotificationContracts.*;
import edu.hcmute.careersim.simulation.service.CandidateNotificationService;
import java.time.Instant;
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
        value = CandidateNotificationController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class CandidateNotificationControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private CandidateNotificationService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @BeforeEach
    void setupActor() {
        when(actors.student(any()))
                .thenReturn(
                        new ActorAccess.Actor(
                                12, "student@example.test", "Student", "STUDENT", 0, 0));
    }

    @Test
    void requiresAuthentication() throws Exception {
        mockMvc.perform(get("/v2/me/notifications")).andExpect(status().isUnauthorized());
    }

    @Test
    void listAndMarkReadEndpointsReturnNoStoreAndUnreadCount() throws Exception {
        var item =
                new NotificationItem(
                        "5",
                        "APPLICATION_INVITE",
                        "Interview Invite",
                        "Welcome",
                        "JobVibe Demo Company",
                        "Backend Intern",
                        "42",
                        "2",
                        "IN_APP_ONLY",
                        null,
                        Instant.now());
        when(service.list(12L, 40)).thenReturn(new NotificationPage(List.of(item), 1L));
        when(service.markRead(12L, 5L)).thenReturn(new NotificationReadResult(item, 0L));
        when(service.markAllRead(12L)).thenReturn(new NotificationReadAllResult(1, 0L));

        mockMvc.perform(get("/v2/me/notifications").with(user("student@example.test")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.unreadCount").value(1))
                .andExpect(jsonPath("$.data.items[0].kind").value("APPLICATION_INVITE"));

        mockMvc.perform(
                        post("/v2/me/notifications/5/read")
                                .with(user("student@example.test"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount").value(0));

        mockMvc.perform(
                        post("/v2/me/notifications/read-all")
                                .with(user("student@example.test"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.updatedCount").value(1));
    }
}
