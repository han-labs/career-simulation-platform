package edu.hcmute.careersim.enterprise.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.enterprise.dto.CompanyFollowContracts.FollowedCompany;
import edu.hcmute.careersim.enterprise.service.CompanyFollowService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import java.time.Instant;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = CompanyFollowController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class CompanyFollowControllerWebTest {
    @Autowired private MockMvc mvc;
    @MockitoBean private CompanyFollowService followed;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication authentication;
    @MockitoBean private BrowserCredentialCookies cookies;

    @BeforeEach
    void setupStudentActor() {
        when(actors.require(any()))
                .thenReturn(
                        new ActorAccess.Actor(
                                11L, "student@example.test", "Student", "STUDENT", 0, 0));
        when(actors.student(any())).thenCallRealMethod();
    }

    @Test
    void guestCannotReadOrMutateFollowedCompanies() throws Exception {
        mvc.perform(get("/v2/me/followed-companies")).andExpect(status().isUnauthorized());
        mvc.perform(put("/v2/me/followed-companies/3").with(csrf()))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete("/v2/me/followed-companies/3").with(csrf()))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(followed);
    }

    @Test
    void nonStudentRoleReturnsForbidden() throws Exception {
        when(actors.require(any()))
                .thenReturn(
                        new ActorAccess.Actor(
                                12L, "hr@example.test", "HR Rep", "ENTERPRISE", 0, 0));

        mvc.perform(get("/v2/me/followed-companies").with(user("hr@example.test")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(put("/v2/me/followed-companies/3").with(user("hr@example.test")).with(csrf()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        verifyNoInteractions(followed);
    }

    @Test
    void studentListFollowAndUnfollowEnforceCsrfAndContract() throws Exception {
        var entry =
                new FollowedCompany(
                        "3",
                        "VietCloud Systems",
                        "Cloud Infrastructure & SaaS",
                        "180–250 employees",
                        "District 7, Ho Chi Minh City, Vietnam",
                        "https://vietcloud.example.vn",
                        false,
                        null,
                        2L,
                        Instant.parse("2026-12-10T11:30:00Z"));
        when(followed.list(11L)).thenReturn(List.of(entry));

        mvc.perform(get("/v2/me/followed-companies").with(user("student@example.test")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", Matchers.containsString("no-store")))
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data[0].enterpriseId").value("3"))
                .andExpect(jsonPath("$.data[0].name").value("VietCloud Systems"))
                .andExpect(jsonPath("$.data[0].openJobCount").value(2));

        // Missing CSRF token fails closed with 403
        mvc.perform(put("/v2/me/followed-companies/3").with(user("student@example.test")))
                .andExpect(status().isForbidden());

        mvc.perform(
                        put("/v2/me/followed-companies/3")
                                .with(user("student@example.test"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(true));
        verify(followed).set(11L, 3L, true);

        mvc.perform(
                        delete("/v2/me/followed-companies/3")
                                .with(user("student@example.test"))
                                .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data").value(true));
        verify(followed).set(11L, 3L, false);
    }

    @Test
    void invalidEnterpriseIdOrMissingCompanyMapToExpectedStatuses() throws Exception {
        mvc.perform(
                        put("/v2/me/followed-companies/not-an-id")
                                .with(user("student@example.test"))
                                .with(csrf()))
                .andExpect(status().isUnprocessableEntity());

        doThrow(new NotFoundException("Company profile unavailable."))
                .when(followed)
                .set(11L, 999L, true);
        mvc.perform(
                        put("/v2/me/followed-companies/999")
                                .with(user("student@example.test"))
                                .with(csrf()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
}
