package edu.hcmute.careersim.identity.dto;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Profile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;

public final class CandidateProfileContracts {
    private CandidateProfileContracts() {}

    public record Project(
            @NotBlank @Size(max = 120) String title,
            @NotNull @Size(max = 600) String description) {}

    public record Section(
            @NotBlank @Size(max = 80) String title, @NotBlank @Size(max = 1200) String content) {}

    public record ProfileLink(
            @NotBlank @Size(max = 40) String label,
            @NotBlank @Size(max = 500) String url,
            @Size(max = 30) String platform) {}

    public record QuizHighlight(
            String typeCode, String headline, String summary, Instant calculatedAt) {}

    public static final String PROFILE_LINKS_KIND = "PROFILE_LINKS";

    public static final Set<String> ALLOWED_LINK_PLATFORMS =
            Set.of(
                    "github",
                    "linkedin",
                    "portfolio",
                    "gitlab",
                    "kaggle",
                    "huggingface",
                    "figma",
                    "dribbble",
                    "behance",
                    "leetcode",
                    "stackoverflow",
                    "devto",
                    "medium",
                    "website",
                    "other");

    public record ParsedExtraSections(List<Section> sections, List<ProfileLink> links) {}

    public static String normalizeLinkPlatform(String platform) {
        if (platform == null || platform.isBlank()) {
            return "other";
        }
        String clean = platform.strip().toLowerCase(Locale.ROOT);
        return ALLOWED_LINK_PLATFORMS.contains(clean) ? clean : "other";
    }

    /**
     * Splits stored candidate_profile.extra_sections JSON array into public extraSections and the
     * optional reserved PROFILE_LINKS bucket without exposing the reserved entry in extraSections.
     */
    public static ParsedExtraSections splitExtraSections(ObjectMapper json, String raw) {
        if (raw == null || raw.isBlank() || json == null) {
            return new ParsedExtraSections(List.of(), List.of());
        }
        try {
            JsonNode root = json.readTree(raw);
            if (!root.isArray()) {
                return new ParsedExtraSections(List.of(), List.of());
            }
            List<Section> sections = new ArrayList<>();
            List<ProfileLink> links = List.of();
            for (JsonNode item : root) {
                if (item == null || !item.isObject()) {
                    continue;
                }
                if (PROFILE_LINKS_KIND.equals(item.path("kind").asText(""))) {
                    JsonNode rawItems = item.path("items");
                    if (rawItems.isArray()) {
                        List<ProfileLink> parsed =
                                json.convertValue(
                                        rawItems, new TypeReference<List<ProfileLink>>() {});
                        links =
                                parsed.stream()
                                        .filter(
                                                l -> {
                                                    if (l == null
                                                            || l.label() == null
                                                            || l.label().isBlank()
                                                            || l.url() == null) {
                                                        return false;
                                                    }
                                                    String cleanUrl =
                                                            l.url()
                                                                    .strip()
                                                                    .toLowerCase(Locale.ROOT);
                                                    return cleanUrl.startsWith("http://")
                                                            || cleanUrl.startsWith("https://");
                                                })
                                        .limit(8)
                                        .map(
                                                l ->
                                                        new ProfileLink(
                                                                l.label().strip(),
                                                                l.url().strip(),
                                                                normalizeLinkPlatform(
                                                                        l.platform())))
                                        .toList();
                    }
                    continue;
                }
                String title = item.path("title").asText("").strip();
                String content = item.path("content").asText("").strip();
                if (!title.isEmpty() || !content.isEmpty()) {
                    sections.add(new Section(title, content));
                }
            }
            return new ParsedExtraSections(List.copyOf(sections), List.copyOf(links));
        } catch (Exception ex) {
            throw new IllegalStateException("Stored profile sections are invalid", ex);
        }
    }

    public record Edit(
            @NotBlank @Size(max = 150) String displayName,
            @NotNull @Size(max = 160) String headline,
            @NotNull @Size(max = 2000) String about,
            @NotNull @Size(max = 30) List<@NotBlank @Size(max = 80) String> skills,
            @NotNull @Size(max = 12) List<@NotNull @Valid Project> projects,
            @NotNull @Valid Profile education,
            String avatarId,
            String coverId,
            boolean shared,
            boolean showActivity,
            boolean showQuizzes,
            @Size(max = 160) String location,
            @Email @Size(max = 254) String contactEmail,
            Boolean showContactEmail,
            @Size(max = 6) List<@NotNull @Valid Section> extraSections,
            @Size(max = 40) String phone,
            @Size(max = 8) List<@NotNull @Valid ProfileLink> links) {
        public Edit(
                String displayName,
                String headline,
                String about,
                List<String> skills,
                List<Project> projects,
                Profile education,
                String avatarId,
                String coverId,
                boolean shared,
                boolean showActivity,
                boolean showQuizzes) {
            this(
                    displayName,
                    headline,
                    about,
                    skills,
                    projects,
                    education,
                    avatarId,
                    coverId,
                    shared,
                    showActivity,
                    showQuizzes,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null);
        }

        public Edit(
                String displayName,
                String headline,
                String about,
                List<String> skills,
                List<Project> projects,
                Profile education,
                String avatarId,
                String coverId,
                boolean shared,
                boolean showActivity,
                boolean showQuizzes,
                String location,
                String contactEmail,
                Boolean showContactEmail,
                List<Section> extraSections) {
            this(
                    displayName,
                    headline,
                    about,
                    skills,
                    projects,
                    education,
                    avatarId,
                    coverId,
                    shared,
                    showActivity,
                    showQuizzes,
                    location,
                    contactEmail,
                    showContactEmail,
                    extraSections,
                    null,
                    null);
        }

        public Edit(
                String displayName,
                String headline,
                String about,
                List<String> skills,
                List<Project> projects,
                Profile education,
                String avatarId,
                String coverId,
                boolean shared,
                boolean showActivity,
                boolean showQuizzes,
                String location,
                String contactEmail,
                Boolean showContactEmail,
                List<Section> extraSections,
                String phone) {
            this(
                    displayName,
                    headline,
                    about,
                    skills,
                    projects,
                    education,
                    avatarId,
                    coverId,
                    shared,
                    showActivity,
                    showQuizzes,
                    location,
                    contactEmail,
                    showContactEmail,
                    extraSections,
                    phone,
                    null);
        }
    }

    public record Details(
            String headline,
            String about,
            List<String> skills,
            List<Project> projects,
            String avatarId,
            String coverId,
            UUID publicKey,
            boolean showActivity,
            boolean showQuizzes,
            long revision,
            String location,
            String contactEmail,
            boolean showContactEmail,
            List<Section> extraSections,
            String phone,
            List<ProfileLink> links) {
        public Details(
                String headline,
                String about,
                List<String> skills,
                List<Project> projects,
                String avatarId,
                String coverId,
                UUID publicKey,
                boolean showActivity,
                boolean showQuizzes,
                long revision,
                String location,
                String contactEmail,
                boolean showContactEmail,
                List<Section> extraSections) {
            this(
                    headline,
                    about,
                    skills,
                    projects,
                    avatarId,
                    coverId,
                    publicKey,
                    showActivity,
                    showQuizzes,
                    revision,
                    location,
                    contactEmail,
                    showContactEmail,
                    extraSections,
                    "",
                    List.of());
        }

        public Details(
                String headline,
                String about,
                List<String> skills,
                List<Project> projects,
                String avatarId,
                String coverId,
                UUID publicKey,
                boolean showActivity,
                boolean showQuizzes,
                long revision,
                String location,
                String contactEmail,
                boolean showContactEmail,
                List<Section> extraSections,
                String phone) {
            this(
                    headline,
                    about,
                    skills,
                    projects,
                    avatarId,
                    coverId,
                    publicKey,
                    showActivity,
                    showQuizzes,
                    revision,
                    location,
                    contactEmail,
                    showContactEmail,
                    extraSections,
                    phone,
                    List.of());
        }
    }

    public record Owner(String displayName, JsonNode education, Details details, List<Cv> cvs) {}

    public record Cv(String id, String title, boolean defaultCv, boolean visible, long revision) {}

    public record CvEdit(
            @NotBlank @Size(max = 100) String title,
            String fileId,
            boolean visible,
            boolean defaultCv) {}

    public record Published(
            String displayName,
            String headline,
            String about,
            List<String> skills,
            List<Project> projects,
            String schoolName,
            String educationLevel,
            Integer graduationYear,
            String major,
            boolean avatar,
            boolean cover,
            List<CvLink> cvs,
            List<String> completedExperiences,
            List<String> practicedSkills,
            List<String> completedQuizzes,
            String location,
            String contactEmail,
            List<Section> extraSections,
            List<ProfileLink> links,
            List<QuizHighlight> quizHighlights) {
        public Published(
                String displayName,
                String headline,
                String about,
                List<String> skills,
                List<Project> projects,
                String schoolName,
                String educationLevel,
                Integer graduationYear,
                String major,
                boolean avatar,
                boolean cover,
                List<CvLink> cvs,
                List<String> completedExperiences,
                List<String> practicedSkills,
                List<String> completedQuizzes,
                String location,
                String contactEmail,
                List<Section> extraSections) {
            this(
                    displayName,
                    headline,
                    about,
                    skills,
                    projects,
                    schoolName,
                    educationLevel,
                    graduationYear,
                    major,
                    avatar,
                    cover,
                    cvs,
                    completedExperiences,
                    practicedSkills,
                    completedQuizzes,
                    location,
                    contactEmail,
                    extraSections,
                    List.of(),
                    List.of());
        }
    }

    public record CvLink(String id, String title) {}
}
