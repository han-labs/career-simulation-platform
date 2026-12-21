package edu.hcmute.careersim.simulation.dto;

import edu.hcmute.careersim.simulation.dto.ScenarioContracts.ExperienceRubric;
import jakarta.validation.constraints.*;
import java.util.List;

public final class ExperienceGeneratorContracts {
    private ExperienceGeneratorContracts() {}

    public record GenerateExperienceDraftRequest(
            @NotBlank @Size(max = 50000) String jobDescription,
            @Size(max = 120) String targetRole,
            @Size(max = 60) String careerTrack,
            @Size(max = 60) String experienceLevel,
            @Pattern(regexp = "INTRODUCTORY|INTERMEDIATE|ADVANCED") String difficulty,
            @Min(10) @Max(480) Integer estimatedMinutes,
            @Min(1) @Max(5) Integer taskCount,
            @Size(max = 10000) String sampleContext) {}

    public record GeneratedResource(
            int position, String title, String externalUrl, String releasePolicy) {}

    public record GeneratedTask(
            int position,
            String title,
            String workplaceContext,
            String instructions,
            String deliverableName,
            String deliverableFormat,
            List<GeneratedResource> resources) {
        public GeneratedTask {
            resources = resources == null ? List.of() : List.copyOf(resources);
        }

        public GeneratedTask(
                int position,
                String title,
                String workplaceContext,
                String instructions,
                String deliverableName,
                String deliverableFormat) {
            this(
                    position,
                    title,
                    workplaceContext,
                    instructions,
                    deliverableName,
                    deliverableFormat,
                    List.of());
        }
    }

    public record ScreeningQuestion(
            String id,
            String question,
            String type,
            List<String> options,
            boolean required,
            String correctOption) {
        public ScreeningQuestion(
                String id, String question, String type, List<String> options, boolean required) {
            this(id, question, type, options, required, null);
        }
    }

    public record GeneratedExperienceDraft(
            String status,
            String modelName,
            String fallbackReason,
            String title,
            String summary,
            String introduction,
            String learningObjectives,
            List<GeneratedTask> tasks,
            List<ScreeningQuestion> screeningQuestions,
            ExperienceRubric experienceRubric,
            List<String> suggestedSkills) {
        public GeneratedExperienceDraft {
            suggestedSkills = suggestedSkills == null ? List.of() : List.copyOf(suggestedSkills);
        }

        public GeneratedExperienceDraft(
                String status,
                String modelName,
                String fallbackReason,
                String title,
                String summary,
                String introduction,
                String learningObjectives,
                List<GeneratedTask> tasks,
                List<ScreeningQuestion> screeningQuestions,
                ExperienceRubric experienceRubric) {
            this(
                    status,
                    modelName,
                    fallbackReason,
                    title,
                    summary,
                    introduction,
                    learningObjectives,
                    tasks,
                    screeningQuestions,
                    experienceRubric,
                    List.of());
        }
    }

    public record ExtractedJdResponse(String text, String fileName) {}
}
