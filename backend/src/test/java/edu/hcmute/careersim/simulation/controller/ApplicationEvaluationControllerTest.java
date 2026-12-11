package edu.hcmute.careersim.simulation.controller;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import edu.hcmute.careersim.simulation.service.ApplicationEvaluationService;
import java.nio.charset.StandardCharsets;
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
        value = ApplicationEvaluationController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class ApplicationEvaluationControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private ApplicationEvaluationService service;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @BeforeEach
    void setupActor() {
        when(actors.require(any()))
                .thenReturn(new ActorAccess.Actor(7, "hr@example.test", "HR", "ENTERPRISE", 0, 0));
    }

    @Test
    void evaluationRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/v2/enterprise/applications/88/evaluation"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void saveFeedbackRejectsBlankText() throws Exception {
        mockMvc.perform(
                        post("/v2/enterprise/applications/88/feedback")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"feedbackText\":\"\",\"hrDecision\":\"SHORTLISTED\",\"sendEmail\":false}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void patchStageValidatesAndDelegates() throws Exception {
        when(service.updateStage(eq(7L), eq(88L), any()))
                .thenReturn(new StageUpdateResult("88", "INVITED", Instant.now(), Instant.now()));

        mockMvc.perform(
                        patch("/v2/enterprise/applications/88/stage")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"stage\":\"BAD_STAGE\"}"))
                .andExpect(status().isUnprocessableEntity());

        mockMvc.perform(
                        patch("/v2/enterprise/applications/88/stage")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"stage\":\"INVITED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.stage").value("INVITED"));
    }

    @Test
    void decisionAndBulkDecisionDelegateCleanly() throws Exception {
        var eval =
                new ApplicationEvaluation(
                        "88",
                        80,
                        new CvMatchBreakdown(List.of("Java"), List.of()),
                        List.of("Completed tasks"),
                        List.of(),
                        List.of(),
                        "Great work",
                        "SHORTLISTED",
                        Instant.now(),
                        "FALLBACK",
                        Instant.now());
        when(service.decide(eq(7L), eq(88L), any()))
                .thenReturn(
                        new ApplicationDecisionResult(
                                "88", "SHORTLISTED", "INVITED", "SENT", null, "15", eval));
        when(service.bulkDecide(eq(7L), any()))
                .thenReturn(
                        new BulkDecisionResponse(
                                3,
                                2,
                                1,
                                0,
                                List.of(
                                        new BulkDecisionItemResult(
                                                "87",
                                                true,
                                                "SKIPPED_ALREADY_DECIDED",
                                                "SKIPPED",
                                                "Already decided earlier (skipped by safe mode)"),
                                        new BulkDecisionItemResult(
                                                "88", true, "NOT_SUITABLE", "IN_APP_ONLY", "OK"),
                                        new BulkDecisionItemResult(
                                                "89", true, "NOT_SUITABLE", "IN_APP_ONLY", "OK"))));

        mockMvc.perform(
                        post("/v2/enterprise/applications/88/decision")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"decision\":\"SHORTLISTED\",\"feedbackText\":\"Great work\",\"sendEmail\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.emailStatus").value("SENT"));

        mockMvc.perform(
                        post("/v2/enterprise/applications/bulk-decision")
                                .with(user("hr@example.test"))
                                .with(csrf())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"enrollmentIds\":[\"87\",\"88\",\"89\"],\"decision\":\"NOT_SUITABLE\",\"feedbackText\":\"Keep improving\",\"sendEmail\":false,\"skipAlreadyDecided\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.succeededCount").value(2))
                .andExpect(jsonPath("$.data.skippedCount").value(1));
        verify(service).bulkDecide(eq(7L), any());
    }

    @Test
    void downloadApplicationCvSetsSafeHeaders() throws Exception {
        byte[] pdf = "%PDF-1.4\nhello".getBytes(StandardCharsets.UTF_8);
        when(service.readApplicationCv(7L, 88L))
                .thenReturn(
                        new FileAssetService.Download(
                                new FileAssetService.Asset(
                                        "99",
                                        "resume.pdf",
                                        "application/pdf",
                                        pdf.length,
                                        "0".repeat(64),
                                        "READY"),
                                pdf));

        mockMvc.perform(get("/v2/enterprise/applications/88/cv").with(user("hr@example.test")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andExpect(content().contentType(MediaType.APPLICATION_OCTET_STREAM))
                .andExpect(content().bytes(pdf));

        mockMvc.perform(
                        get("/v2/enterprise/applications/88/cv?inline=true")
                                .with(user("hr@example.test")))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Content-Disposition", containsString("inline")))
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(content().bytes(pdf));
    }
}
