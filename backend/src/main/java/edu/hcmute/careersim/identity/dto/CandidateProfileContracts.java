package edu.hcmute.careersim.identity.dto;

import com.fasterxml.jackson.databind.JsonNode;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Profile;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;

public final class CandidateProfileContracts {
    private CandidateProfileContracts() {}

    public record Project(
            @NotBlank @Size(max = 120) String title,
            @NotNull @Size(max = 600) String description) {}

    public record Section(
            @NotBlank @Size(max = 80) String title, @NotBlank @Size(max = 1200) String content) {}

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
            @Size(max = 40) String phone) {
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
            String phone) {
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
                    "");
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
            List<Section> extraSections) {}

    public record CvLink(String id, String title) {}
}
