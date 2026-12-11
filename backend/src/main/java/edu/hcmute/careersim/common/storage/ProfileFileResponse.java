package edu.hcmute.careersim.common.storage;

import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.http.*;

public final class ProfileFileResponse {
    private ProfileFileResponse() {}

    public static ResponseEntity<byte[]> of(Download file) {
        return of(file, false);
    }

    public static ResponseEntity<byte[]> of(Download file, boolean inline) {
        String rawMime = file.asset().mimeType();
        String mimeType =
                rawMime == null ? "" : rawMime.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        boolean image = "image/png".equals(mimeType) || "image/jpeg".equals(mimeType);
        boolean pdfInline = inline && "application/pdf".equals(mimeType);
        boolean renderInline = image || pdfInline;
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        (renderInline
                                        ? ContentDisposition.inline()
                                        : ContentDisposition.attachment())
                                .filename(file.asset().originalName(), StandardCharsets.UTF_8)
                                .build()
                                .toString())
                .contentType(
                        renderInline
                                ? MediaType.parseMediaType(mimeType)
                                : MediaType.APPLICATION_OCTET_STREAM)
                .body(file.bytes());
    }
}
