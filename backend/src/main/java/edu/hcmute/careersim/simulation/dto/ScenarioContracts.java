package edu.hcmute.careersim.simulation.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.*;

public final class ScenarioContracts {
    private ScenarioContracts() {}

    public record AnalyticsProgram(
            String scenarioId,
            String title,
            String targetRole,
            String careerTrack,
            int versionNumber,
            int estimatedMinutes,
            String availability,
            long applicantsCount,
            Instant applicationDeadline,
            String companyName,
            String status,
            Instant createdAt) {
        public AnalyticsProgram(String scenarioId, String title) {
            this(scenarioId, title, null, null, 0, 0, null, 0L, null, null, null, null);
        }

        public AnalyticsProgram(
                String scenarioId,
                String title,
                String targetRole,
                String careerTrack,
                int versionNumber,
                int estimatedMinutes,
                String availability) {
            this(
                    scenarioId,
                    title,
                    targetRole,
                    careerTrack,
                    versionNumber,
                    estimatedMinutes,
                    availability,
                    0L,
                    null,
                    null,
                    availability,
                    null);
        }
    }

    public record AnalyticsParticipant(
            String reference,
            String displayName,
            int versionNumber,
            String status,
            Instant enrolledAt,
            Instant completedAt,
            Long finalizedTasks,
            Long requiredTasks,
            String cvSubmissionId,
            String completionReference,
            boolean canInvite,
            RecruitmentContracts.Status invitation,
            boolean researchAllowed,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String applicantNote,
            int attemptNumber,
            boolean resubmittedAfterReview,
            String reviewStage,
            Integer cvMatchPercent,
            String fitSignal,
            String hrDecision,
            boolean hasExploreWork,
            String emailDeliveryStatus,
            boolean hasCv,
            String cvFileName,
            Instant appliedAt,
            Instant decisionAt) {
        public AnalyticsParticipant(
                String reference,
                String displayName,
                int versionNumber,
                String status,
                Instant enrolledAt,
                Instant completedAt,
                Long finalizedTasks,
                Long requiredTasks,
                String cvSubmissionId,
                String completionReference,
                boolean canInvite,
                RecruitmentContracts.Status invitation,
                boolean researchAllowed) {
            this(
                    reference,
                    displayName,
                    versionNumber,
                    status,
                    enrolledAt,
                    completedAt,
                    finalizedTasks,
                    requiredTasks,
                    cvSubmissionId,
                    completionReference,
                    canInvite,
                    invitation,
                    researchAllowed,
                    null,
                    null,
                    null,
                    null,
                    1,
                    false,
                    null,
                    null,
                    null,
                    null,
                    false,
                    null,
                    false,
                    null,
                    enrolledAt,
                    null);
        }

        public AnalyticsParticipant(
                String reference,
                String displayName,
                int versionNumber,
                String status,
                Instant enrolledAt,
                Instant completedAt,
                Long finalizedTasks,
                Long requiredTasks,
                String cvSubmissionId,
                String completionReference,
                boolean canInvite,
                RecruitmentContracts.Status invitation,
                boolean researchAllowed,
                String applicantName,
                String applicantEmail,
                String applicantPhone,
                String applicantNote,
                int attemptNumber,
                boolean resubmittedAfterReview,
                String reviewStage,
                Integer cvMatchPercent,
                String fitSignal,
                String hrDecision,
                boolean hasExploreWork,
                String emailDeliveryStatus,
                boolean hasCv,
                String cvFileName,
                Instant appliedAt) {
            this(
                    reference,
                    displayName,
                    versionNumber,
                    status,
                    enrolledAt,
                    completedAt,
                    finalizedTasks,
                    requiredTasks,
                    cvSubmissionId,
                    completionReference,
                    canInvite,
                    invitation,
                    researchAllowed,
                    applicantName,
                    applicantEmail,
                    applicantPhone,
                    applicantNote,
                    attemptNumber,
                    resubmittedAfterReview,
                    reviewStage,
                    cvMatchPercent,
                    fitSignal,
                    hrDecision,
                    hasExploreWork,
                    emailDeliveryStatus,
                    hasCv,
                    cvFileName,
                    appliedAt,
                    null);
        }
    }

    public enum IntegrityEventKind {
        TAB_HIDDEN,
        FULLSCREEN_EXIT
    }

    public record IntegrityEventInput(
            @NotBlank String taskId, @NotNull UUID requestId, @NotNull IntegrityEventKind kind) {}

    public record IntegrityEvent(IntegrityEventKind kind, int taskPosition, Instant recordedAt) {}

    public record AnalyticsParticipantsPage(
            List<AnalyticsParticipant> items, boolean hasNext, long totalCount) {
        public AnalyticsParticipantsPage(List<AnalyticsParticipant> items, boolean hasNext) {
            this(items, hasNext, items == null ? 0L : items.size());
        }
    }

    public record AnalyticsCounts(
            long enrollments, long started, long completed, long participants) {}

    public record AnalyticsTask(
            String scenarioVersionId,
            String programTitle,
            int versionNumber,
            String taskId,
            int position,
            String taskTitle,
            long notSubmitted,
            long drafts,
            long submitted) {}

    public enum AnalyticsDetail {
        EMPTY,
        INSUFFICIENT,
        AVAILABLE
    }

    public record Analytics(
            List<AnalyticsProgram> programs,
            AnalyticsCounts counts,
            AnalyticsDetail detailStatus,
            List<AnalyticsTask> tasks) {}

    public record AnalyticsEvidence(
            String reference,
            String programTitle,
            int versionNumber,
            Instant completedAt,
            RecruitmentContracts.Status invitation) {
        public AnalyticsEvidence(
                String reference, String programTitle, int versionNumber, Instant completedAt) {
            this(reference, programTitle, versionNumber, completedAt, null);
        }
    }

    public record AnalyticsEvidencePage(List<AnalyticsEvidence> items, String nextBefore) {}

    public record OwnActivity(
            long totalEnrollments,
            long distinctSimulations,
            long notStarted,
            long inProgress,
            long completed) {}

    public record ExperienceRubricCriterion(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 600) String description,
            @Min(0) @Max(100) int weightPercent) {}

    public record JdMappingItem(
            @Size(max = 240) String jdRequirement, @Size(max = 240) String taskOrDeliverable) {}

    public record ExperienceRubric(
            @Valid @NotNull List<ExperienceRubricCriterion> criteria,
            @Valid List<JdMappingItem> jdMapping,
            List<String> assumptions,
            @Pattern(regexp = "AI|MANUAL") String source,
            @Size(max = 120) String modelName,
            Instant generatedAt) {}

    public record ClosedBookPolicy(
            @Min(5) @Max(240) Integer timeLimitMinutes,
            @Min(1) @Max(20) Integer maxInterruptions,
            @Min(1) @Max(5) Integer maxAttempts) {
        public static ClosedBookPolicy resolve(
                ClosedBookPolicy policy, Boolean researchAllowed, int estimatedMinutes) {
            if (!Boolean.FALSE.equals(researchAllowed)) {
                return null;
            }
            int defaultTime =
                    estimatedMinutes > 0 ? Math.max(5, Math.min(240, estimatedMinutes)) : 45;
            int tl =
                    policy != null && policy.timeLimitMinutes() != null
                            ? Math.max(5, Math.min(240, policy.timeLimitMinutes()))
                            : defaultTime;
            int mi =
                    policy != null && policy.maxInterruptions() != null
                            ? Math.max(1, Math.min(20, policy.maxInterruptions()))
                            : 3;
            int ma =
                    policy != null && policy.maxAttempts() != null
                            ? Math.max(1, Math.min(5, policy.maxAttempts()))
                            : 1;
            return new ClosedBookPolicy(tl, mi, ma);
        }

        public static ClosedBookPolicy fromProvenance(
                JsonNode provenance, Boolean researchAllowed, int estimatedMinutes) {
            if (!Boolean.FALSE.equals(researchAllowed)) {
                return null;
            }
            if (provenance != null
                    && provenance.isObject()
                    && provenance.path("closedBookPolicy").isObject()) {
                JsonNode p = provenance.path("closedBookPolicy");
                Integer tl =
                        p.hasNonNull("timeLimitMinutes") && p.path("timeLimitMinutes").isNumber()
                                ? p.path("timeLimitMinutes").asInt()
                                : null;
                Integer mi =
                        p.hasNonNull("maxInterruptions") && p.path("maxInterruptions").isNumber()
                                ? p.path("maxInterruptions").asInt()
                                : null;
                Integer ma =
                        p.hasNonNull("maxAttempts") && p.path("maxAttempts").isNumber()
                                ? p.path("maxAttempts").asInt()
                                : null;
                return resolve(new ClosedBookPolicy(tl, mi, ma), researchAllowed, estimatedMinutes);
            }
            return resolve(null, researchAllowed, estimatedMinutes);
        }
    }

    public record Metadata(
            @NotBlank @Size(max = 180) String title,
            @NotBlank @Size(max = 120) String targetRole,
            @NotBlank @Size(max = 60) String careerTrack,
            @NotBlank @Size(max = 600) String summary,
            @NotBlank String introduction,
            @NotBlank String learningObjectives,
            @Pattern(regexp = "INTRODUCTORY|INTERMEDIATE|ADVANCED") String difficulty,
            @Positive int estimatedMinutes,
            JsonNode translations,
            JsonNode provenance,
            Boolean researchAllowed,
            @Size(max = 60) String experienceLevel,
            @Pattern(regexp = "ONSITE|HYBRID|REMOTE") String workMode,
            @Size(max = 160) String location,
            @Min(0) Long salaryMin,
            @Min(0) Long salaryMax,
            @Size(max = 12) String salaryCurrency,
            Boolean salaryNegotiable,
            Instant applicationDeadline,
            String jobDescription,
            @Pattern(regexp = "EXPLORATION|RECRUITMENT|CV_ONLY") String experienceMode,
            @Size(max = 30) List<@NotBlank @Size(max = 60) String> skills,
            @Valid ClosedBookPolicy closedBookPolicy) {
        public Metadata {
            skills = skills == null ? List.of() : List.copyOf(skills);
        }

        public Metadata(
                String title,
                String targetRole,
                String careerTrack,
                String summary,
                String introduction,
                String learningObjectives,
                String difficulty,
                int estimatedMinutes,
                JsonNode translations,
                JsonNode provenance,
                Boolean researchAllowed,
                String experienceLevel,
                String workMode,
                String location,
                Long salaryMin,
                Long salaryMax,
                String salaryCurrency,
                Boolean salaryNegotiable,
                Instant applicationDeadline,
                String jobDescription,
                String experienceMode,
                List<String> skills) {
            this(
                    title,
                    targetRole,
                    careerTrack,
                    summary,
                    introduction,
                    learningObjectives,
                    difficulty,
                    estimatedMinutes,
                    translations,
                    provenance,
                    researchAllowed,
                    experienceLevel,
                    workMode,
                    location,
                    salaryMin,
                    salaryMax,
                    salaryCurrency,
                    salaryNegotiable,
                    applicationDeadline,
                    jobDescription,
                    experienceMode,
                    skills,
                    null);
        }

        public Metadata(
                String title,
                String targetRole,
                String careerTrack,
                String summary,
                String introduction,
                String learningObjectives,
                String difficulty,
                int estimatedMinutes,
                JsonNode translations,
                JsonNode provenance) {
            this(
                    title,
                    targetRole,
                    careerTrack,
                    summary,
                    introduction,
                    learningObjectives,
                    difficulty,
                    estimatedMinutes,
                    translations,
                    provenance,
                    true,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    List.of());
        }

        public Metadata(
                String title,
                String targetRole,
                String careerTrack,
                String summary,
                String introduction,
                String learningObjectives,
                String difficulty,
                int estimatedMinutes,
                JsonNode translations,
                JsonNode provenance,
                Boolean researchAllowed) {
            this(
                    title,
                    targetRole,
                    careerTrack,
                    summary,
                    introduction,
                    learningObjectives,
                    difficulty,
                    estimatedMinutes,
                    translations,
                    provenance,
                    researchAllowed,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    List.of());
        }

        public Metadata(
                String title,
                String targetRole,
                String careerTrack,
                String summary,
                String introduction,
                String learningObjectives,
                String difficulty,
                int estimatedMinutes,
                JsonNode translations,
                JsonNode provenance,
                Boolean researchAllowed,
                String experienceLevel,
                String workMode,
                String location,
                Long salaryMin,
                Long salaryMax,
                String salaryCurrency,
                Boolean salaryNegotiable,
                Instant applicationDeadline,
                String jobDescription,
                String experienceMode) {
            this(
                    title,
                    targetRole,
                    careerTrack,
                    summary,
                    introduction,
                    learningObjectives,
                    difficulty,
                    estimatedMinutes,
                    translations,
                    provenance,
                    researchAllowed,
                    experienceLevel,
                    workMode,
                    location,
                    salaryMin,
                    salaryMax,
                    salaryCurrency,
                    salaryNegotiable,
                    applicationDeadline,
                    jobDescription,
                    experienceMode,
                    List.of());
        }
    }

    public record Definition(
            String id,
            int position,
            String name,
            String format,
            boolean required,
            JsonNode validationConfig) {}

    public record Resource(
            String id,
            int position,
            String title,
            String fileAssetId,
            String externalUrl,
            String releasePolicy) {}

    public record Answer(String content, JsonNode translations) {}

    public record Rubric(int version, String evaluatorKey, JsonNode quizScoringConfig) {}

    public record TaskProgress(
            String taskId, boolean accessible, boolean finalized, boolean reviewed) {}

    public record Task(
            String id,
            int position,
            String title,
            String workplaceContext,
            String instructions,
            boolean required,
            JsonNode translations,
            List<Definition> definitions,
            List<Resource> resources,
            List<String> skillIds,
            Answer modelAnswer,
            String taskType,
            Rubric rubric) {
        public Task(
                String id,
                int position,
                String title,
                String workplaceContext,
                String instructions,
                boolean required,
                JsonNode translations,
                List<Definition> definitions,
                List<Resource> resources,
                List<String> skillIds,
                Answer modelAnswer) {
            this(
                    id,
                    position,
                    title,
                    workplaceContext,
                    instructions,
                    required,
                    translations,
                    definitions,
                    resources,
                    skillIds,
                    modelAnswer,
                    "PRACTICAL",
                    null);
        }
    }

    public record Draft(
            @Valid @NotNull Metadata metadata,
            @NotNull @Size(max = 100) List<Task> tasks,
            @Valid ExperienceRubric experienceRubric) {
        public Draft(Metadata metadata, List<Task> tasks) {
            this(metadata, tasks, null);
        }
    }

    public record Create(@NotBlank String slug, @Valid @NotNull Draft draft) {}

    public record Clone(String sourceVersionId) {}

    public record Availability(@NotBlank String status) {}

    public record ClassificationRequest(@Pattern(regexp = "IT") String industryCode) {}

    public record Classification(String scenarioId, String industryCode, long revision) {}

    public record Version(
            String id,
            String scenarioId,
            String enterpriseId,
            int versionNumber,
            String status,
            String availabilityStatus,
            long revision,
            long scenarioRevision,
            String contentHash,
            Metadata metadata,
            List<Task> tasks,
            ExperienceRubric experienceRubric,
            String slug) {
        public Version(
                String id,
                String scenarioId,
                String enterpriseId,
                int versionNumber,
                String status,
                String availabilityStatus,
                long revision,
                long scenarioRevision,
                String contentHash,
                Metadata metadata,
                List<Task> tasks) {
            this(
                    id,
                    scenarioId,
                    enterpriseId,
                    versionNumber,
                    status,
                    availabilityStatus,
                    revision,
                    scenarioRevision,
                    contentHash,
                    metadata,
                    tasks,
                    null,
                    null);
        }

        public Version(
                String id,
                String scenarioId,
                String enterpriseId,
                int versionNumber,
                String status,
                String availabilityStatus,
                long revision,
                long scenarioRevision,
                String contentHash,
                Metadata metadata,
                List<Task> tasks,
                ExperienceRubric experienceRubric) {
            this(
                    id,
                    scenarioId,
                    enterpriseId,
                    versionNumber,
                    status,
                    availabilityStatus,
                    revision,
                    scenarioRevision,
                    contentHash,
                    metadata,
                    tasks,
                    experienceRubric,
                    null);
        }
    }

    public record CatalogQuery(
            String q,
            String careerTrack,
            String difficulty,
            String sort,
            String cursor,
            int limit,
            String industry,
            String experienceLevel,
            String workMode,
            String experienceMode,
            String location,
            Boolean hasExplore,
            Integer maxMinutes) {
        public CatalogQuery(
                String q,
                String careerTrack,
                String difficulty,
                String sort,
                String cursor,
                int limit) {
            this(
                    q,
                    careerTrack,
                    difficulty,
                    sort,
                    cursor,
                    limit,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null);
        }

        public CatalogQuery(
                String q,
                String careerTrack,
                String difficulty,
                String sort,
                String cursor,
                int limit,
                String industry) {
            this(
                    q,
                    careerTrack,
                    difficulty,
                    sort,
                    cursor,
                    limit,
                    industry,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null);
        }

        public CatalogQuery(
                String q,
                String careerTrack,
                String difficulty,
                String sort,
                String cursor,
                int limit,
                String industry,
                String experienceLevel,
                String workMode,
                String experienceMode) {
            this(
                    q,
                    careerTrack,
                    difficulty,
                    sort,
                    cursor,
                    limit,
                    industry,
                    experienceLevel,
                    workMode,
                    experienceMode,
                    null,
                    null,
                    null);
        }
    }

    public record CatalogPage(List<Summary> items, String nextCursor, long totalCount) {
        public CatalogPage(List<Summary> items, String nextCursor) {
            this(items, nextCursor, items == null ? 0L : items.size());
        }
    }

    public record PublicMedia(
            String cardImageUrl,
            String heroImageUrl,
            String companyLogoUrl,
            String overviewVideoUrl) {}

    public record TaskOutline(
            String id,
            int position,
            String title,
            String description,
            boolean required,
            String taskType,
            JsonNode translations) {
        public TaskOutline(
                String id,
                int position,
                String title,
                String description,
                boolean required,
                String taskType) {
            this(id, position, title, description, required, taskType, null);
        }
    }

    public record ParticipationSummary(
            String scenarioVersionId,
            String scenarioId,
            String title,
            int versionNumber,
            long enrollments,
            long participants,
            long completions) {}

    public record Summary(
            String id,
            String slug,
            String scenarioVersionId,
            String enterpriseId,
            String enterpriseName,
            String industryCode,
            Metadata metadata,
            PublicMedia media,
            List<TaskOutline> taskOutline,
            List<String> skills) {
        public Summary(
                String id,
                String slug,
                String scenarioVersionId,
                String enterpriseId,
                String enterpriseName,
                Metadata metadata) {
            this(
                    id,
                    slug,
                    scenarioVersionId,
                    enterpriseId,
                    enterpriseName,
                    null,
                    metadata,
                    null,
                    List.of(),
                    List.of());
        }

        public Summary(
                String id,
                String slug,
                String scenarioVersionId,
                String enterpriseId,
                String enterpriseName,
                String industryCode,
                Metadata metadata) {
            this(
                    id,
                    slug,
                    scenarioVersionId,
                    enterpriseId,
                    enterpriseName,
                    industryCode,
                    metadata,
                    null,
                    List.of(),
                    List.of());
        }

        public Summary(
                String id,
                String slug,
                String scenarioVersionId,
                String enterpriseId,
                String enterpriseName,
                String industryCode,
                Metadata metadata,
                PublicMedia media) {
            this(
                    id,
                    slug,
                    scenarioVersionId,
                    enterpriseId,
                    enterpriseName,
                    industryCode,
                    metadata,
                    media,
                    List.of(),
                    List.of());
        }
    }

    public record SkillRequest(@NotBlank String code, @NotBlank String name) {}

    public record Skill(String id, String code, String name, String status, long revision) {}

    public record Item(
            String definitionId,
            String contentText,
            String contentUrl,
            String fileAssetId,
            JsonNode contentJson) {
        public Item {
            if (contentJson != null && contentJson.isNull()) contentJson = null;
        }
    }

    public record Items(@NotNull @Size(max = 100) List<Item> items) {}

    public record Finalize(@NotNull UUID requestId, @NotNull @Size(max = 100) List<Item> items) {}

    public record Submission(
            String submissionId,
            String enrollmentId,
            String taskId,
            String scenarioVersionId,
            String status,
            long revision,
            Instant submittedAt,
            String completionId,
            List<Item> items,
            JsonNode quizResult,
            Instant reviewedAt,
            String submittedByUserId) {
        public Submission(
                String submissionId,
                String enrollmentId,
                String taskId,
                String scenarioVersionId,
                String status,
                long revision,
                Instant submittedAt,
                String completionId,
                List<Item> items) {
            this(
                    submissionId,
                    enrollmentId,
                    taskId,
                    scenarioVersionId,
                    status,
                    revision,
                    submittedAt,
                    completionId,
                    items,
                    null,
                    null,
                    null);
        }
    }

    public record EnrollRequest(
            String scenarioVersionId,
            String cvId,
            String cvSubmissionId,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String applicantNote,
            Boolean resubmit,
            Boolean recruitmentConsentAccepted) {
        public EnrollRequest(String cvId) {
            this(null, cvId, null, null, null, null, null, null, null);
        }

        public EnrollRequest(
                String scenarioVersionId,
                String cvId,
                String cvSubmissionId,
                String applicantName,
                String applicantEmail,
                String applicantPhone,
                String applicantNote,
                Boolean resubmit) {
            this(
                    scenarioVersionId,
                    cvId,
                    cvSubmissionId,
                    applicantName,
                    applicantEmail,
                    applicantPhone,
                    applicantNote,
                    resubmit,
                    null);
        }
    }

    public record Enrollment(
            String id,
            String scenarioVersionId,
            String status,
            long revision,
            Instant enrolledAt,
            Instant startedAt,
            Instant completedAt,
            String completionId,
            Metadata metadata,
            List<Task> tasks,
            int requiredTasks,
            int finalRequiredTasks,
            String progressionMode,
            List<TaskProgress> progression,
            int attemptNumber,
            boolean resubmittedAfterReview,
            String applicantName,
            String applicantEmail,
            String applicantPhone,
            String enterpriseName,
            String enterpriseLogoUrl,
            String scenarioSlug,
            Instant deadlineAt,
            ClosedBookPolicy closedBookPolicy,
            int interruptionCount) {
        public Enrollment(
                String id,
                String scenarioVersionId,
                String status,
                long revision,
                Instant enrolledAt,
                Instant startedAt,
                Instant completedAt,
                String completionId,
                Metadata metadata,
                List<Task> tasks,
                int requiredTasks,
                int finalRequiredTasks,
                String progressionMode,
                List<TaskProgress> progression,
                int attemptNumber,
                boolean resubmittedAfterReview,
                String applicantName,
                String applicantEmail,
                String applicantPhone,
                String enterpriseName,
                String enterpriseLogoUrl,
                String scenarioSlug) {
            this(
                    id,
                    scenarioVersionId,
                    status,
                    revision,
                    enrolledAt,
                    startedAt,
                    completedAt,
                    completionId,
                    metadata,
                    tasks,
                    requiredTasks,
                    finalRequiredTasks,
                    progressionMode,
                    progression,
                    attemptNumber,
                    resubmittedAfterReview,
                    applicantName,
                    applicantEmail,
                    applicantPhone,
                    enterpriseName,
                    enterpriseLogoUrl,
                    scenarioSlug,
                    null,
                    null,
                    0);
        }

        public Enrollment(
                String id,
                String scenarioVersionId,
                String status,
                long revision,
                Instant enrolledAt,
                Instant startedAt,
                Instant completedAt,
                String completionId,
                Metadata metadata,
                List<Task> tasks,
                int requiredTasks,
                int finalRequiredTasks,
                String progressionMode,
                List<TaskProgress> progression) {
            this(
                    id,
                    scenarioVersionId,
                    status,
                    revision,
                    enrolledAt,
                    startedAt,
                    completedAt,
                    completionId,
                    metadata,
                    tasks,
                    requiredTasks,
                    finalRequiredTasks,
                    progressionMode,
                    progression,
                    1,
                    false,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null);
        }

        public Enrollment(
                String id,
                String scenarioVersionId,
                String status,
                long revision,
                Instant enrolledAt,
                Instant startedAt,
                Instant completedAt,
                String completionId,
                Metadata metadata,
                List<Task> tasks,
                int requiredTasks,
                int finalRequiredTasks,
                String progressionMode,
                List<TaskProgress> progression,
                int attemptNumber,
                boolean resubmittedAfterReview,
                String applicantName,
                String applicantEmail,
                String applicantPhone) {
            this(
                    id,
                    scenarioVersionId,
                    status,
                    revision,
                    enrolledAt,
                    startedAt,
                    completedAt,
                    completionId,
                    metadata,
                    tasks,
                    requiredTasks,
                    finalRequiredTasks,
                    progressionMode,
                    progression,
                    attemptNumber,
                    resubmittedAfterReview,
                    applicantName,
                    applicantEmail,
                    applicantPhone,
                    null,
                    null,
                    null);
        }
    }

    public record Completion(
            String id,
            String enrollmentId,
            Instant completedAt,
            String resumeSnippetText,
            String snippetTemplateVersion,
            String certificateCode,
            JsonNode certificateSnapshot,
            Instant certificateIssuedAt) {}

    public record TaskResult(
            String taskId,
            String status,
            Instant submittedAt,
            JsonNode quizResult,
            Instant reviewedAt) {}

    public record Results(
            String enrollmentId,
            List<TaskResult> tasks,
            List<String> practicedSkills,
            Completion completion) {}

    public record Participation(
            String submissionId,
            String taskId,
            String scenarioVersionId,
            String skillCode,
            String skillNameSnapshot,
            Instant submittedAt) {}

    public record SubmissionSummaryDeliverable(
            String name, String format, String contentText, String contentUrl, String fileName) {}

    public record SubmissionSummaryQuizAnswer(String question, String answer) {}

    public record SubmissionSummaryTask(
            int position,
            String taskTitle,
            String taskType,
            List<SubmissionSummaryDeliverable> deliverables,
            List<SubmissionSummaryQuizAnswer> quizAnswers) {}

    public record SubmissionSummary(
            String enrollmentId,
            String jobTitle,
            String jobSlug,
            String companyName,
            String status,
            int attemptNumber,
            Instant submittedAt,
            String cvFileName,
            List<SubmissionSummaryTask> tasks) {}

    public record StudentActivityEntry(
            String enrollmentId,
            String slug,
            String title,
            String company,
            String status,
            String experienceMode,
            int attemptNumber,
            Instant enrolledAt,
            Instant completedAt,
            String completionId,
            String cvFileName) {}

    public record StudentActivityResponse(OwnActivity summary, List<StudentActivityEntry> items) {}
}
