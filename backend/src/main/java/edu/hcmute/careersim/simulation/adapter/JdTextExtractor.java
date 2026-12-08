package edu.hcmute.careersim.simulation.adapter;

import edu.hcmute.careersim.common.value.CoreValues;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.extractor.XWPFWordExtractor;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/** Extracts plain text (no OCR) from uploaded PDF, DOCX, or TXT job descriptions. */
@Component
public class JdTextExtractor {
    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final int MAX_CHARS = 50000;

    public String extract(MultipartFile file) {
        if (file == null || file.isEmpty()) CoreValues.invalid("Select a JD file to extract.");
        if (file.getSize() > MAX_BYTES) CoreValues.invalid("JD file exceeds the 10 MiB limit.");
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename();
        String lower = name.toLowerCase(Locale.ROOT);
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            CoreValues.invalid("Could not read the uploaded JD file.");
            return "";
        }
        String text;
        if (lower.endsWith(".pdf")) {
            text = extractPdf(bytes);
        } else if (lower.endsWith(".docx")) {
            text = extractDocx(bytes);
        } else if (lower.endsWith(".txt") || lower.endsWith(".md")) {
            text = new String(bytes, StandardCharsets.UTF_8);
        } else {
            CoreValues.invalid("Unsupported JD file format. Use PDF, DOCX, or TXT.");
            return "";
        }
        String normalized = text.replace("\r\n", "\n").replace('\r', '\n').trim();
        if (normalized.isEmpty())
            CoreValues.invalid("No readable text found in the uploaded JD file.");
        return normalized.length() > MAX_CHARS ? normalized.substring(0, MAX_CHARS) : normalized;
    }

    private String extractPdf(byte[] bytes) {
        if (bytes.length < 5
                || !new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")) {
            CoreValues.invalid("Invalid PDF file.");
        }
        try (var doc = Loader.loadPDF(bytes)) {
            if (doc.isEncrypted()) CoreValues.invalid("Encrypted PDF files are not supported.");
            var stripper = new PDFTextStripper();
            return stripper.getText(doc);
        } catch (IOException e) {
            CoreValues.invalid("Could not parse the PDF file.");
            return "";
        }
    }

    private String extractDocx(byte[] bytes) {
        try (var doc = new XWPFDocument(new ByteArrayInputStream(bytes));
                var extractor = new XWPFWordExtractor(doc)) {
            return extractor.getText();
        } catch (IOException e) {
            CoreValues.invalid("Could not parse the DOCX file.");
            return "";
        }
    }
}
