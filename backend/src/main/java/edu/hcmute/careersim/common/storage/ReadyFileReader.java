package edu.hcmute.careersim.common.storage;

import edu.hcmute.careersim.common.exception.*;
import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.common.value.CoreValues;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/** Internal byte reader. Call only after authorizing the exact owning-domain association. */
@Service
@RequiredArgsConstructor
public class ReadyFileReader {
    private final FileAssetDao dao;
    private final PrivateFileStorage storage;

    public Download readAssociated(long id) {
        var r = dao.get(id);
        if (!"READY".equals(r.asset().state())) throw new NotFoundException("Asset unavailable.");
        byte[] bytes = storage.read(r.key());
        if (bytes.length != r.asset().sizeBytes()
                || !CoreValues.bytesHash(bytes).equals(r.asset().checksum()))
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, "File integrity check failed.");
        return new Download(r.asset(), bytes);
    }
}
