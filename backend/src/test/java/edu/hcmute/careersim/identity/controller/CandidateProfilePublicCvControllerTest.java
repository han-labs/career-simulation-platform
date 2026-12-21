package edu.hcmute.careersim.identity.controller;

import static org.hamcrest.Matchers.startsWith;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import edu.hcmute.careersim.common.config.BrowserCredentialCookies;
import edu.hcmute.careersim.common.config.SecurityConfig;
import edu.hcmute.careersim.common.storage.FileAssetService.Asset;
import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.service.BrowserAuthentication;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(
        value = CandidateProfileController.class,
        properties = "app.core-v2-enabled=true",
        excludeAutoConfiguration = UserDetailsServiceAutoConfiguration.class)
@Import(SecurityConfig.class)
class CandidateProfilePublicCvControllerTest {
    @Autowired private MockMvc mockMvc;
    @MockitoBean private CandidateProfileService profiles;
    @MockitoBean private ActorAccess actors;
    @MockitoBean private BrowserAuthentication browserAuthentication;
    @MockitoBean private BrowserCredentialCookies browserCredentialCookies;

    @Test
    void publicSharedCvSupportsInlineTrueAndPreservesDefaultAttachmentDownload() throws Exception {
        UUID key = UUID.fromString("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee");
        byte[] pdfBytes = "%PDF-1.4\nsynthetic".getBytes(StandardCharsets.US_ASCII);
        Download download =
                new Download(
                        new Asset(
                                "12",
                                "Backend_CV.pdf",
                                "application/pdf",
                                pdfBytes.length,
                                "c".repeat(64),
                                "READY"),
                        pdfBytes);
        when(profiles.sharedAsset(key, "cv", 12L)).thenReturn(download);

        // Default (?inline omitted): attachment + octet-stream + strict DENY framing
        mockMvc.perform(get("/v2/public/candidate-profiles/" + key + "/cvs/12"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(HttpHeaders.CONTENT_DISPOSITION, startsWith("attachment;")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        "default-src 'none'; frame-ancestors 'none'"))
                .andExpect(content().contentType(MediaType.APPLICATION_OCTET_STREAM));

        // Explicit ?inline=false: attachment + strict DENY framing
        mockMvc.perform(get("/v2/public/candidate-profiles/" + key + "/cvs/12?inline=false"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(HttpHeaders.CONTENT_DISPOSITION, startsWith("attachment;")))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        "default-src 'none'; frame-ancestors 'none'"))
                .andExpect(content().contentType(MediaType.APPLICATION_OCTET_STREAM));

        // ?inline=true on PDF: inline + application/pdf + SAMEORIGIN framing for iframe preview
        mockMvc.perform(get("/v2/public/candidate-profiles/" + key + "/cvs/12?inline=true"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, startsWith("inline;")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "SAMEORIGIN"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        "default-src 'self'; object-src 'self'; frame-ancestors 'self'"))
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(content().bytes(pdfBytes));

        // Non-CV endpoints MUST still keep DENY / 'none' even when ?inline=true is passed
        mockMvc.perform(get("/v2/public/candidate-profiles/" + key + "?inline=true"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(
                        header().string(
                                        "Content-Security-Policy",
                                        "default-src 'none'; frame-ancestors 'none'"));
    }
}
