package edu.hcmute.careersim.enterprise.dao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.storage.FileAssetService.Asset;
import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

class EnterpriseTalentDiscoveryDaoCacheTest {

    @Test
    @SuppressWarnings("unchecked")
    void cvTextCacheAvoidsRepeatPdfReadsInvalidatesOnChecksumChangeCapsAt6000AndBoundsAt256()
            throws Exception {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        ObjectMapper json = new ObjectMapper().findAndRegisterModules();
        FileAssetService fileAssets = mock(FileAssetService.class);
        EnterpriseTalentDiscoveryDao dao = new EnterpriseTalentDiscoveryDao(jdbc, json, fileAssets);

        byte[] pdfV1 = buildPdf("Java Spring Boot Kubernetes PostgreSQL CV");
        byte[] pdfV2 = buildPdf("Python FastAPI Machine Learning RAG CV");
        when(fileAssets.readAssociated(10L))
                .thenReturn(
                        new Download(
                                new Asset(
                                        "10",
                                        "cv_v1.pdf",
                                        "application/pdf",
                                        pdfV1.length,
                                        "sha-v1",
                                        "READY"),
                                pdfV1))
                .thenReturn(
                        new Download(
                                new Asset(
                                        "10",
                                        "cv_v2.pdf",
                                        "application/pdf",
                                        pdfV2.length,
                                        "sha-v2",
                                        "READY"),
                                pdfV2));

        String first = dao.extractCvText(10L, "sha-v1");
        String repeat = dao.extractCvText(10L, "sha-v1");
        assertThat(first).contains("Java", "Spring Boot", "Kubernetes");
        assertThat(repeat).isEqualTo(first);
        verify(fileAssets, times(1)).readAssociated(10L);
        assertThat(dao.cvTextCacheSize()).isEqualTo(1);

        // New checksum for the same fileAssetId invalidates stale entry cleanly
        String updated = dao.extractCvText(10L, "sha-v2");
        assertThat(updated).contains("Python", "FastAPI", "RAG");
        verify(fileAssets, times(2)).readAssociated(10L);
        assertThat(dao.cvTextCacheSize()).isEqualTo(2);

        // Long plain-text CV is capped strictly at 6000 chars
        String huge = "Java Spring Boot ".repeat(600);
        when(fileAssets.readAssociated(20L))
                .thenReturn(
                        new Download(
                                new Asset(
                                        "20",
                                        "resume.txt",
                                        "text/plain",
                                        huge.length(),
                                        "sha-huge",
                                        "READY"),
                                huge.getBytes(StandardCharsets.UTF_8)));
        String capped = dao.extractCvText(20L, "sha-huge");
        assertThat(capped.length()).isEqualTo(6000);

        // Adding > 256 unique (fileId, checksum) entries respects bounded LRU ceiling (max 256)
        dao.clearCvTextCache();
        for (long id = 100L; id < 380L; id++) {
            long cur = id;
            when(fileAssets.readAssociated(cur))
                    .thenReturn(
                            new Download(
                                    new Asset(
                                            Long.toString(cur),
                                            "cv.txt",
                                            "text/plain",
                                            10,
                                            "sum-" + cur,
                                            "READY"),
                                    ("Skill " + cur).getBytes(StandardCharsets.UTF_8)));
            assertThat(dao.extractCvText(cur, "sum-" + cur)).isEqualTo("Skill " + cur);
        }
        assertThat(dao.cvTextCacheSize()).isEqualTo(256);

        // Sanity: empty DB pool skips all CV reads cleanly
        when(jdbc.query(anyString(), any(RowMapper.class))).thenReturn(java.util.List.of());
        assertThat(dao.findOptInCandidates()).isEmpty();
    }

    private static byte[] buildPdf(String line) throws IOException {
        try (PDDocument doc = new PDDocument();
                var out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (var stream = new PDPageContentStream(doc, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(60, 720);
                stream.showText(line);
                stream.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
