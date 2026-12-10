package edu.hcmute.careersim.enterprise.service.impl;

import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.CompanyExperiencesAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.dao.CompanyProfileDao;
import edu.hcmute.careersim.enterprise.dto.CompanyProfileContracts.*;
import edu.hcmute.careersim.enterprise.service.CompanyProfileService;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.net.URI;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CompanyProfileServiceImpl implements CompanyProfileService {
    private final CompanyProfileDao dao;
    private final EnterpriseAccess access;
    private final ActorAccess actors;
    private final FileAssetService files;
    private final CompanyExperiencesAccess catalogue;

    private long enterprise(long actor) {
        long id = CoreValues.id(access.mine(actor).enterpriseId());
        access.requireMember(actor, id);
        return id;
    }

    public Owner mine(long actor) {
        return dao.get(enterprise(actor));
    }

    @Transactional
    public Owner update(long actor, long revision, Edit edit) {
        actors.lock(actor);
        long id = enterprise(actor);
        dao.lock(id);
        access.requireMember(actor, id);
        CoreValues.match(revision, dao.get(id).revision());
        dao.save(
                id,
                edit,
                website(edit.website()),
                image(actor, id, edit.logoId()),
                image(actor, id, edit.coverId()));
        return dao.get(id);
    }

    private static String website(String value) {
        String site = value.strip();
        if (site.isEmpty()) return site;
        try {
            URI url = URI.create(site);
            if (url.getHost() != null
                    && url.getUserInfo() == null
                    && ("https".equalsIgnoreCase(url.getScheme())
                            || "http".equalsIgnoreCase(url.getScheme())))
                return url.toASCIIString();
        } catch (IllegalArgumentException ignored) {
            // A malformed URI is untrusted text, not a usable site link.
        }
        CoreValues.invalid("Enter a valid HTTP or HTTPS website.");
        return "";
    }

    private Long image(long actor, long enterprise, String id) {
        if (id == null) return null;
        long asset = CoreValues.id(id);
        if (!Set.of("image/jpeg", "image/png")
                .contains(files.requireReady(actor, asset, enterprise).mimeType()))
            CoreValues.invalid("Use a PNG or JPEG image.");
        return asset;
    }

    private Owner publicProfile(long enterprise) {
        var profile = dao.get(enterprise);
        if (!profile.published()) throw new NotFoundException("Company profile unavailable.");
        return profile;
    }

    public Published published(long enterprise) {
        var p = publicProfile(enterprise);
        return new Published(
                p.name(),
                p.about(),
                p.industry(),
                p.location(),
                p.website(),
                p.logoId() != null,
                p.coverId() != null,
                catalogue.list(enterprise),
                p.companySize(),
                p.followerCount(),
                p.enterpriseId());
    }

    public List<Experience> ownExperiences(long actor) {
        return catalogue.list(enterprise(actor));
    }

    public Download ownImage(long actor, String kind) {
        return readImage(mine(actor), kind);
    }

    public Download publicImage(long enterprise, String kind) {
        return readImage(publicProfile(enterprise), kind);
    }

    private Download readImage(Owner profile, String kind) {
        String id =
                switch (kind) {
                    case "logo" -> profile.logoId();
                    case "cover" -> profile.coverId();
                    default -> null;
                };
        if (id == null) throw new NotFoundException("Company image unavailable.");
        return files.readAssociated(CoreValues.id(id));
    }
}
