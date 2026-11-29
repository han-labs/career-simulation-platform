package edu.hcmute.careersim.common.storage;

import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import java.nio.charset.StandardCharsets;
import org.springframework.http.*;

public final class ProfileFileResponse {
    private ProfileFileResponse() {}

    public static ResponseEntity<byte[]> of(Download file) {
        boolean image =
                "image/png".equals(file.asset().mimeType())
                        || "image/jpeg".equals(file.asset().mimeType());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        (image ? ContentDisposition.inline() : ContentDisposition.attachment())
                                .filename(file.asset().originalName(), StandardCharsets.UTF_8)
                                .build()
                                .toString())
                .contentType(
                        image
                                ? MediaType.parseMediaType(file.asset().mimeType())
                                : MediaType.APPLICATION_OCTET_STREAM)
                .body(file.bytes());
    }
}
