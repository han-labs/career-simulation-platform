package edu.hcmute.careersim.identity.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.*;
import edu.hcmute.careersim.identity.dao.CandidateProfileDao;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.*;
import edu.hcmute.careersim.identity.service.*;
import java.net.URI;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CandidateProfileServiceImpl implements CandidateProfileService {
    private final CandidateProfileDao dao;
    private final ActorAccess actors;
    private final IdentityService identity;
    private final FileAssetService files;
    private final ProfileActivityAccess activity;

    public Owner mine(long student) {
        student(student, false);
        var a = identity.me(student);
        return new Owner(a.displayName(), a.profile(), dao.get(student), dao.cvs(student));
    }

    @Transactional
    public Owner update(long student, long revision, long educationRevision, Edit edit) {
        student(student, true);
        var current = dao.get(student);
        CoreValues.match(revision, current.revision());
        Short year = edit.education().graduationYear();
        if (year != null && (year < 1900 || year > 2200))
            CoreValues.invalid("Enter a valid graduation year.");
        List<ProfileLink> validatedLinks = validateLinks(edit.links());
        List<Credential> validatedCredentials = validateCredentials(edit.credentials());
        List<ProfileLink> effectiveLinks =
                validatedLinks == null ? current.links() : validatedLinks;
        List<Credential> effectiveCredentials =
                validatedCredentials == null ? current.credentials() : validatedCredentials;
        List<Section> effectiveSections =
                edit.extraSections() == null ? current.extraSections() : edit.extraSections();
        int reservedSlots =
                (effectiveLinks.isEmpty() ? 0 : 1) + (effectiveCredentials.isEmpty() ? 0 : 1);
        int maxSections = 6 - reservedSlots;
        if (effectiveSections != null && effectiveSections.size() > maxSections) {
            CoreValues.invalid(
                    "A profile can contain at most "
                            + maxSections
                            + " custom sections when links/credentials are saved.");
        }
        Long avatar = image(student, edit.avatarId());
        Long cover = image(student, edit.coverId());
        identity.profile(student, educationRevision, edit.education());
        UUID key =
                edit.shared()
                        ? (current.publicKey() == null ? UUID.randomUUID() : current.publicKey())
                        : null;
        Edit sanitizedEdit =
                (validatedLinks == null && validatedCredentials == null)
                        ? edit
                        : new Edit(
                                edit.displayName(),
                                edit.headline(),
                                edit.about(),
                                edit.skills(),
                                edit.projects(),
                                edit.education(),
                                edit.avatarId(),
                                edit.coverId(),
                                edit.shared(),
                                edit.showActivity(),
                                edit.showQuizzes(),
                                edit.location(),
                                edit.contactEmail(),
                                edit.showContactEmail(),
                                edit.extraSections(),
                                edit.phone(),
                                validatedLinks,
                                validatedCredentials);
        dao.save(student, sanitizedEdit, avatar, cover, key, current);
        return mine(student);
    }

    public List<Cv> cvs(long student) {
        student(student, false);
        return dao.cvs(student);
    }

    @Transactional
    public Cv addCv(long student, CvEdit edit) {
        student(student, true);
        var current = dao.cvs(student);
        if (current.size() >= 10) CoreValues.invalid("A profile can contain at most ten CVs.");
        long file = pdf(student, edit.fileId());
        boolean defaultCv = current.isEmpty() || edit.defaultCv();
        if (defaultCv) dao.clearDefault(student, 0);
        long id = dao.add(student, file, edit.title().strip(), edit.visible(), defaultCv);
        return dao.cv(student, id).cv();
    }

    @Transactional
    public Cv updateCv(long student, long id, long revision, CvEdit edit) {
        student(student, true);
        var previous = dao.cv(student, id);
        CoreValues.match(revision, previous.cv().revision());
        long file = edit.fileId() == null ? previous.file() : pdf(student, edit.fileId());
        if (edit.defaultCv()) dao.clearDefault(student, id);
        boolean replaced = file != previous.file();
        dao.update(
                student,
                id,
                file,
                edit.title().strip(),
                !replaced && edit.visible(),
                edit.defaultCv() || previous.cv().defaultCv());
        return dao.cv(student, id).cv();
    }

    @Transactional
    public void removeCv(long student, long id, long revision) {
        student(student, true);
        CoreValues.match(revision, dao.cv(student, id).cv().revision());
        dao.remove(student, id);
    }

    public Published shared(UUID key) {
        long student = dao.sharedOwner(key);
        var details = publishedDetails(student, key);
        var account = identity.me(student);
        var ed = account.profile();
        return new Published(
                account.displayName(),
                details.headline(),
                details.about(),
                details.skills(),
                details.projects(),
                value(ed, "schoolName"),
                value(ed, "educationLevel"),
                ed.path("graduationYear").isIntegralNumber()
                        ? ed.path("graduationYear").asInt()
                        : null,
                value(ed, "major"),
                details.avatarId() != null,
                details.coverId() != null,
                dao.cvs(student).stream()
                        .filter(Cv::visible)
                        .map(c -> new CvLink(c.id(), c.title()))
                        .toList(),
                details.showActivity() ? activity.completedExperiences(student) : List.of(),
                details.showActivity() ? activity.practicedSkills(student) : List.of(),
                details.showQuizzes() ? activity.assessmentTypes(student) : List.of(),
                details.location(),
                details.showContactEmail() && !details.contactEmail().isBlank()
                        ? details.contactEmail()
                        : null,
                details.extraSections(),
                details.links(),
                details.showQuizzes() ? activity.quizHighlights(student) : List.of(),
                details.credentials());
    }

    public Download ownAsset(long student, String kind, Long cv) {
        student(student, false);
        return asset(student, dao.get(student), kind, cv, false);
    }

    public Download sharedAsset(UUID key, String kind, Long cv) {
        long student = dao.sharedOwner(key);
        return asset(student, publishedDetails(student, key), kind, cv, true);
    }

    private Details publishedDetails(long student, UUID key) {
        var details = dao.get(student);
        if (!key.equals(details.publicKey())) throw new NotFoundException("Profile unavailable.");
        return details;
    }

    private Download asset(long student, Details d, String kind, Long cv, boolean publicView) {
        if (cv != null && "cv".equals(kind)) {
            var row = dao.cv(student, cv);
            if (publicView && !row.cv().visible()) throw new NotFoundException("CV unavailable.");
            return files.readAssociated(row.file());
        }
        String id =
                switch (kind) {
                    case "avatar" -> d.avatarId();
                    case "cover" -> d.coverId();
                    default -> null;
                };
        if (id == null) throw new NotFoundException("Profile image unavailable.");
        return files.readAssociated(CoreValues.id(id));
    }

    private void student(long id, boolean lock) {
        ActorAccess.requireRole(lock ? actors.lock(id) : actors.requireId(id), "STUDENT");
    }

    private Long image(long student, String id) {
        if (id == null) return null;
        long file = CoreValues.id(id);
        if (!Set.of("image/png", "image/jpeg")
                .contains(files.requireReady(student, file, null).mimeType()))
            CoreValues.invalid("Use a PNG or JPEG image.");
        return file;
    }

    private long pdf(long student, String id) {
        long file = CoreValues.id(id);
        if (!"application/pdf".equals(files.requireReady(student, file, null).mimeType()))
            CoreValues.invalid("Use a PDF for your CV.");
        return file;
    }

    private static List<ProfileLink> validateLinks(List<ProfileLink> rawLinks) {
        if (rawLinks == null) {
            return null;
        }
        if (rawLinks.size() > 8) {
            CoreValues.invalid("A profile can contain at most 8 links.");
        }
        List<ProfileLink> normalized = new ArrayList<>(rawLinks.size());
        for (ProfileLink item : rawLinks) {
            if (item == null) {
                CoreValues.invalid("Profile link entry is required.");
            }
            String label = item.label() == null ? "" : item.label().strip();
            if (label.isEmpty() || label.length() > 40) {
                CoreValues.invalid("Profile link label must be 1 to 40 characters.");
            }
            String url = validateHttpUrl(item.url(), "Enter a valid http:// or https:// link.");
            normalized.add(
                    new ProfileLink(
                            label,
                            url,
                            CandidateProfileContracts.normalizeLinkPlatform(item.platform())));
        }
        return List.copyOf(normalized);
    }

    private static List<Credential> validateCredentials(List<Credential> rawCredentials) {
        if (rawCredentials == null) {
            return null;
        }
        if (rawCredentials.size() > 10) {
            CoreValues.invalid("A profile can contain at most 10 certifications or awards.");
        }
        List<Credential> normalized = new ArrayList<>(rawCredentials.size());
        for (Credential item : rawCredentials) {
            if (item == null) {
                CoreValues.invalid("Certification or award entry is required.");
            }
            String title = item.title() == null ? "" : item.title().strip();
            if (title.isEmpty() || title.length() > 120) {
                CoreValues.invalid("Credential title must be 1 to 120 characters.");
            }
            String issuer = item.issuer() == null ? "" : item.issuer().strip();
            if (issuer.length() > 100) {
                CoreValues.invalid("Issuer name must not exceed 100 characters.");
            }
            String year = item.year() == null ? "" : item.year().strip();
            if (year.length() > 20) {
                CoreValues.invalid("Credential year must not exceed 20 characters.");
            }
            String rawUrl = item.url() == null ? "" : item.url().strip();
            String safeUrl =
                    rawUrl.isEmpty()
                            ? ""
                            : validateHttpUrl(
                                    rawUrl, "Enter a valid http:// or https:// credential URL.");
            normalized.add(
                    new Credential(
                            title,
                            issuer,
                            year,
                            CandidateProfileContracts.normalizeCredentialKind(item.kind()),
                            safeUrl));
        }
        return List.copyOf(normalized);
    }

    private static String validateHttpUrl(String rawUrl, String message) {
        String url = rawUrl == null ? "" : rawUrl.strip();
        if (url.isEmpty() || url.length() > 500 || hasUnsafeUrlChars(url)) {
            CoreValues.invalid(message);
        }
        URI parsed;
        try {
            parsed = URI.create(url);
        } catch (IllegalArgumentException ex) {
            CoreValues.invalid(message);
            return url;
        }
        String scheme = parsed.getScheme();
        String host = parsed.getHost();
        if (scheme == null
                || (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme))
                || host == null
                || host.isBlank()) {
            CoreValues.invalid(message);
        }
        return url;
    }

    private static boolean hasUnsafeUrlChars(String url) {
        for (int i = 0; i < url.length(); i++) {
            char c = url.charAt(i);
            if (Character.isWhitespace(c) || c < 0x20 || c == 0x7F) {
                return true;
            }
        }
        return false;
    }

    private static String value(JsonNode n, String name) {
        return n.path(name).isTextual() ? n.path(name).asText() : null;
    }
}
