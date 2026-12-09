package edu.hcmute.careersim.catalog.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.catalog.service.VersionedCatalogService;
import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.CatalogPage;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.CatalogQuery;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Metadata;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Summary;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.TaskOutline;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = VersionedCatalogController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class VersionedCatalogControllerWebTest {
    @Autowired private MockMvc mvc;
    @MockitoBean private VersionedCatalogService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication authentication;
    @MockitoBean private BrowserCredentialCookies cookies;

    @Test
    void pagedSearchBindsRecruitmentFiltersAndSerializesTotalCountWithoutAuth() throws Exception {
        var om = new ObjectMapper();
        var item =
                new Summary(
                        "10",
                        "vietcloud-frontend-react-engineer",
                        "17",
                        "3",
                        "VietCloud Systems",
                        "IT",
                        new Metadata(
                                "Frontend Engineer (React / TypeScript)",
                                "Frontend Engineer",
                                "Frontend Engineering",
                                "Build React UI",
                                "Intro",
                                "Objectives",
                                "INTERMEDIATE",
                                90,
                                om.createObjectNode(),
                                om.createObjectNode(),
                                true,
                                "Junior",
                                "HYBRID",
                                "TP. Hồ Chí Minh",
                                18_000_000L,
                                28_000_000L,
                                "VND",
                                false,
                                Instant.parse("2027-03-20T16:59:59Z"),
                                "## About the Role",
                                "RECRUITMENT",
                                List.of("React", "TypeScript")),
                        null,
                        List.of(
                                new TaskOutline(
                                        "50",
                                        1,
                                        "Audit Accessibility",
                                        "Public context",
                                        true,
                                        "PRACTICAL")),
                        List.of("React", "TypeScript"));
        when(service.search(any())).thenReturn(new CatalogPage(List.of(item), "cursor-next", 15L));

        mvc.perform(
                        get("/v2/scenarios")
                                .param("paged", "true")
                                .param("q", "React")
                                .param("location", "Ho Chi Minh")
                                .param("hasExplore", "true")
                                .param("maxMinutes", "90")
                                .param("sort", "SALARY_DESC")
                                .param("limit", "12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalCount").value(15))
                .andExpect(jsonPath("$.data.nextCursor").value("cursor-next"))
                .andExpect(
                        jsonPath("$.data.items[0].slug").value("vietcloud-frontend-react-engineer"))
                .andExpect(
                        jsonPath("$.data.items[0].taskOutline[0].title")
                                .value("Audit Accessibility"))
                .andExpect(jsonPath("$.data.items[0].skills[0]").value("React"));

        var captor = ArgumentCaptor.forClass(CatalogQuery.class);
        verify(service).search(captor.capture());
        CatalogQuery captured = captor.getValue();
        org.assertj.core.api.Assertions.assertThat(captured.location()).isEqualTo("Ho Chi Minh");
        org.assertj.core.api.Assertions.assertThat(captured.hasExplore()).isTrue();
        org.assertj.core.api.Assertions.assertThat(captured.maxMinutes()).isEqualTo(90);
        org.assertj.core.api.Assertions.assertThat(captured.sort()).isEqualTo("SALARY_DESC");
    }

    @Test
    void invalidQueryThrowsBadRequestAsHttp400() throws Exception {
        when(service.search(any()))
                .thenThrow(new ApiException(ErrorCode.BAD_REQUEST, "Invalid catalogue query."));

        mvc.perform(get("/v2/scenarios").param("paged", "true").param("maxMinutes", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
    }
}
