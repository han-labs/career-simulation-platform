package edu.hcmute.careersim.simulation.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.Inbox;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.Received;
import edu.hcmute.careersim.simulation.service.RecruitmentService;
import java.time.Instant;
import java.util.List;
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
        value = RecruitmentController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class RecruitmentControllerWebTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private RecruitmentService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @BeforeEach
    void setUp() {
        when(actors.student(any()))
                .thenReturn(new Actor(7L, "student@jobvibe.test", "Student", "STUDENT", 0, 0));
    }

    @Test
    void bothLegacyAndStudentInvitationPathsReturnUnifiedMetadata() throws Exception {
        var invite =
                new Received(
                        "app-invite-42",
                        "VietCloud",
                        "Backend Intern",
                        1,
                        "Interview Invite",
                        "Join us for an interview",
                        null,
                        "INVITED",
                        Instant.parse("2026-12-15T10:00:00Z"),
                        "APPLICATION_INVITE",
                        "vietcloud-backend-intern");
        when(service.inbox(eq(7L), isNull())).thenReturn(new Inbox(List.of(invite), null));

        for (String endpoint :
                List.of("/v2/me/recruitment/invitations", "/v2/student/invitations")) {
            mockMvc.perform(get(endpoint).with(user("student@jobvibe.test").roles("STUDENT")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.invitations[0].id").value("app-invite-42"))
                    .andExpect(jsonPath("$.data.invitations[0].source").value("APPLICATION_INVITE"))
                    .andExpect(
                            jsonPath("$.data.invitations[0].scenarioSlug")
                                    .value("vietcloud-backend-intern"))
                    .andExpect(jsonPath("$.data.invitations[0].sentAt").exists());
        }

        when(service.respond(7L, "101", "ACCEPTED"))
                .thenReturn(
                        new Received(
                                "101",
                                "VietCloud",
                                "Backend Intern",
                                1,
                                "Legacy Invite",
                                "Body",
                                "Reply with time",
                                "ACCEPTED",
                                Instant.parse("2026-12-14T10:00:00Z"),
                                "RECRUITMENT_INVITATION",
                                "vietcloud-backend-intern"));

        mockMvc.perform(
                        put("/v2/me/recruitment/invitations/101/response")
                                .with(user("student@jobvibe.test").roles("STUDENT"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"response\":\"ACCEPTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.responseStatus").value("ACCEPTED"));
        verify(service).respond(7L, "101", "ACCEPTED");
    }
}
