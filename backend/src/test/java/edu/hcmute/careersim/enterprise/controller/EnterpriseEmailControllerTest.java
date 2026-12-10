package edu.hcmute.careersim.enterprise.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.enterprise.dto.EnterpriseEmailContracts.*;
import edu.hcmute.careersim.enterprise.service.EnterpriseEmailService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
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
        value = EnterpriseEmailController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class EnterpriseEmailControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private EnterpriseEmailService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @BeforeEach
    void setupActor() {
        when(actors.require(any()))
                .thenReturn(new ActorAccess.Actor(7, "hr@example.test", "HR", "ENTERPRISE", 0, 0));
    }

    @Test
    void endpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/v2/enterprise/email-config")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/v2/enterprise/email-templates")).andExpect(status().isUnauthorized());
    }

    @Test
    void configAndTemplatesEndpointsDelegateAndMaskSecrets() throws Exception {
        when(service.getConfig(7L))
                .thenReturn(
                        new EmailConfigResponse(
                                "RESEND",
                                "Talent",
                                "hr@company.test",
                                "",
                                "",
                                587,
                                "",
                                false,
                                true,
                                true,
                                true,
                                Instant.now()));
        when(service.listTemplates(7L))
                .thenReturn(
                        List.of(
                                new EmailTemplateResponse(
                                        "1",
                                        "2",
                                        "INVITE",
                                        "Default Invite",
                                        "Hello {{candidateName}}",
                                        "Body",
                                        true,
                                        Instant.now(),
                                        Instant.now())));
        when(service.testConfig(eq(7L), any()))
                .thenReturn(new EmailTestResult(true, "RESEND", "SENT", "Dispatched"));

        mockMvc.perform(get("/v2/enterprise/email-config").with(user("hr@example.test")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.provider").value("RESEND"))
                .andExpect(jsonPath("$.data.hasResendApiKey").value(true))
                .andExpect(jsonPath("$.data.resendApiKey").doesNotExist());

        mockMvc.perform(
                        post("/v2/enterprise/email-config/test")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"toEmail\":\"invalid-email\"}"))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(
                        post("/v2/enterprise/email-config/test")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"toEmail\":\"candidate@example.test\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sent").value(true));

        mockMvc.perform(get("/v2/enterprise/email-templates").with(user("hr@example.test")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].templateType").value("INVITE"));

        mockMvc.perform(
                        put("/v2/enterprise/email-templates/1")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"templateType\":\"INVITE\",\"name\":\"Updated\",\"subjectTemplate\":\"Sub\",\"bodyTemplate\":\"Body\",\"defaultTemplate\":true}"))
                .andExpect(status().isOk());

        mockMvc.perform(
                        delete("/v2/enterprise/email-templates/1")
                                .with(user("hr@example.test"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.deleted").value(true));
    }
}
