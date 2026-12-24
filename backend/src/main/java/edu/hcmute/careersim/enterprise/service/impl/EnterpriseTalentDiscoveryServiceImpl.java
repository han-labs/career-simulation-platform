package edu.hcmute.careersim.enterprise.service.impl;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.exception.NotFoundException;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess.Membership;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao.OptInCandidateRow;
import edu.hcmute.careersim.enterprise.dao.EnterpriseTalentDiscoveryDao.ScenarioSummaryRow;
import edu.hcmute.careersim.enterprise.domain.TalentDiscoveryMatcher;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.CandidateCard;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.DiscoveryResponse;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteRequest;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.InviteResponse;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.MatchSummary;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.OpenJobOption;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SelectedJob;
import edu.hcmute.careersim.enterprise.service.EnterpriseTalentDiscoveryService;
import edu.hcmute.careersim.identity.access.ProfileActivityAccess;
import java.time.Instant;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class EnterpriseTalentDiscoveryServiceImpl implements EnterpriseTalentDiscoveryService {
    private static final Set<String> VALID_SORTS =
            Set.of("relevance", "match_desc", "practiced_desc", "recent", "name_asc");
    private static final int MAX_PAGE_SIZE = 30;
    private static final int MAX_AVAILABLE_SKILLS = 20;

    private final EnterpriseAccess enterprises;
    private final EnterpriseTalentDiscoveryDao dao;
    private final ProfileActivityAccess activity;
    private final AuditWriter audit;

    private record ScoredCandidate(CandidateCard card, int baseRelevance, Instant updatedAt) {}

    @Override
    @Transactional(readOnly = true)
    public DiscoveryResponse discover(
            long actor,
            String q,
            String skill,
            String educationLevel,
            Boolean hasCv,
            Boolean hasPracticedSkills,
            String scenarioId,
            String sort,
            int page,
            int size) {
        Membership membership = requireActiveEnterprise(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());

        String normalizedQ = cleanFilter(q, 120, "Search keyword");
        String normalizedSkill = cleanFilter(skill, 80, "Skill filter");
        String normalizedEducation = cleanFilter(educationLevel, 80, "Education level");
        String normalizedSort = normalizeSort(sort);
        if (page < 0) {
            CoreValues.invalid("Page index must be at least 0.");
        }
        int boundedSize = Math.max(1, Math.min(size, MAX_PAGE_SIZE));

        List<OpenJobOption> rawOpenJobs = dao.findOpenPublishedScenarios(enterpriseId);
        List<OpenJobOption> openJobs = rawOpenJobs == null ? List.of() : rawOpenJobs;

        SelectedJob selectedJob = null;
        if (scenarioId != null && !scenarioId.isBlank()) {
            long parsedScenarioId = CoreValues.id(scenarioId.strip());
            ScenarioSummaryRow scenario =
                    dao.findOwnedScenario(parsedScenarioId)
                            .orElseThrow(() -> new NotFoundException("Job post not found."));
            if (scenario.enterpriseId() != enterpriseId) {
                throw new ApiException(ErrorCode.FORBIDDEN, "You do not own this job post.");
            }
            if (!scenario.isOpenAndUnexpired(Instant.now())) {
                throw new ApiException(
                        ErrorCode.CONFLICT,
                        "This job post is closed or past its application deadline.");
            }
            List<String> requiredSkills =
                    TalentDiscoveryMatcher.extractRequiredSkills(
                            scenario.skillsJson(),
                            scenario.taskSkills(),
                            scenario.title(),
                            scenario.targetRole(),
                            scenario.careerTrack(),
                            scenario.jobDescription());
            selectedJob =
                    new SelectedJob(
                            Long.toString(scenario.scenarioId()),
                            scenario.title(),
                            scenario.targetRole(),
                            scenario.careerTrack(),
                            requiredSkills,
                            scenario.jobDescription());
        }

        Set<Long> invitedStudentIds =
                selectedJob == null
                        ? Set.of()
                        : dao.findRecentlyInvitedStudentIds(enterpriseId, selectedJob.title());

        List<OptInCandidateRow> pool = dao.findOptInCandidates();
        Map<String, String> skillLabels = new LinkedHashMap<>();
        Map<String, Integer> skillFrequency = new HashMap<>();

        List<ScoredCandidate> matched = new ArrayList<>();
        for (OptInCandidateRow row : pool) {
            List<String> practicedSkills =
                    row.showActivity() ? activity.practicedSkills(row.studentId()) : List.of();
            int completedExperienceCount =
                    row.showActivity() ? activity.completedExperiences(row.studentId()).size() : 0;
            List<String> quizTypes =
                    row.showQuizzes() ? activity.assessmentTypes(row.studentId()) : List.of();

            recordSkillFrequencies(skillLabels, skillFrequency, row.skills());
            recordSkillFrequencies(skillLabels, skillFrequency, practicedSkills);

            if (!TalentDiscoveryMatcher.matchesQuery(
                    normalizedQ,
                    row.displayName(),
                    row.headline(),
                    row.schoolName(),
                    row.major(),
                    row.about(),
                    row.skills(),
                    practicedSkills,
                    row.projectTexts(),
                    row.defaultSharedCvText())) {
                continue;
            }
            if (!TalentDiscoveryMatcher.matchesSkill(
                    normalizedSkill, row.skills(), practicedSkills, row.defaultSharedCvText())) {
                continue;
            }
            if (!TalentDiscoveryMatcher.matchesEducationLevel(
                    normalizedEducation, row.educationLevel())) {
                continue;
            }
            if (Boolean.TRUE.equals(hasCv) && row.sharedCvs().isEmpty()) {
                continue;
            }
            if (Boolean.TRUE.equals(hasPracticedSkills)
                    && (!row.showActivity() || practicedSkills.isEmpty())) {
                continue;
            }

            MatchSummary match =
                    selectedJob == null
                            ? null
                            : TalentDiscoveryMatcher.evaluateMatch(
                                    selectedJob,
                                    row.skills(),
                                    practicedSkills,
                                    completedExperienceCount,
                                    row.sharedCvs(),
                                    row.headline(),
                                    row.about(),
                                    row.major(),
                                    row.educationLevel(),
                                    row.projectTexts(),
                                    row.links(),
                                    row.credentials(),
                                    row.defaultSharedCvText());

            int baseRelevance =
                    TalentDiscoveryMatcher.baseRelevanceScore(
                            row.sharedCvs().size(),
                            practicedSkills.size(),
                            completedExperienceCount,
                            row.skills().size(),
                            row.projectCount(),
                            row.headline());

            CandidateCard card =
                    new CandidateCard(
                            row.publicKey().toString(),
                            row.displayName(),
                            row.headline(),
                            row.schoolName(),
                            row.educationLevel(),
                            row.major(),
                            row.graduationYear(),
                            row.location(),
                            row.hasAvatar(),
                            row.skills().stream().limit(12).toList(),
                            practicedSkills,
                            completedExperienceCount,
                            quizTypes,
                            row.projectCount(),
                            row.sharedCvs(),
                            selectedJob != null && invitedStudentIds.contains(row.studentId()),
                            match,
                            row.links() == null ? List.of() : row.links());
            matched.add(new ScoredCandidate(card, baseRelevance, row.updatedAt()));
        }

        boolean jdMatchMode = selectedJob != null;
        Comparator<ScoredCandidate> comparator = buildComparator(normalizedSort, jdMatchMode);
        matched.sort(comparator);

        long total = matched.size();
        int totalPages = total == 0L ? 0 : (int) Math.ceil((double) total / boundedSize);
        int fromIdx = Math.min(page * boundedSize, matched.size());
        int toIdx = Math.min(fromIdx + boundedSize, matched.size());
        List<CandidateCard> pageItems =
                matched.subList(fromIdx, toIdx).stream().map(ScoredCandidate::card).toList();

        List<String> availableSkills =
                skillFrequency.entrySet().stream()
                        .sorted(
                                Comparator.<Map.Entry<String, Integer>>comparingInt(
                                                Map.Entry::getValue)
                                        .reversed()
                                        .thenComparing(e -> skillLabels.get(e.getKey())))
                        .limit(MAX_AVAILABLE_SKILLS)
                        .map(e -> skillLabels.get(e.getKey()))
                        .toList();

        return new DiscoveryResponse(
                jdMatchMode ? "JD_MATCH" : "FREE_BROWSE",
                selectedJob,
                openJobs,
                total,
                page,
                boundedSize,
                totalPages,
                availableSkills,
                pageItems);
    }

    @Override
    @Transactional
    public InviteResponse invite(long actor, UUID publicKey, InviteRequest request) {
        Membership membership = requireActiveEnterprise(actor);
        long enterpriseId = CoreValues.id(membership.enterpriseId());
        if (request == null || request.scenarioId() == null || request.scenarioId().isBlank()) {
            CoreValues.invalid("Select a job post to invite this candidate to.");
        }
        long scenarioId = CoreValues.id(request.scenarioId().strip());
        String cleanNote = request.message() == null ? "" : request.message().strip();
        if (cleanNote.length() > 1500) {
            CoreValues.invalid("Invitation message must not exceed 1500 characters.");
        }

        ScenarioSummaryRow scenario =
                dao.findOwnedScenario(scenarioId)
                        .orElseThrow(() -> new NotFoundException("Job post not found."));
        if (scenario.enterpriseId() != enterpriseId) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You do not own this job post.");
        }
        if (!scenario.isOpenAndUnexpired(Instant.now())) {
            throw new ApiException(
                    ErrorCode.CONFLICT,
                    "This job post is closed or past its application deadline.");
        }

        var target =
                dao.findOptInCandidateByKey(publicKey)
                        .orElseThrow(() -> new NotFoundException("Candidate profile unavailable."));

        if (dao.hasRecentInvite(target.studentId(), enterpriseId, scenario.title())) {
            throw new ApiException(
                    ErrorCode.CONFLICT,
                    "You have already invited this candidate to this job recently.");
        }

        String companyName = membership.name() == null ? "" : membership.name().strip();
        String title =
                companyName.isBlank()
                        ? "Invitation to apply: " + scenario.title()
                        : companyName + " invited you to apply: " + scenario.title();
        String body =
                cleanNote.isEmpty()
                        ? (companyName.isBlank() ? "An employer" : companyName)
                                + " reviewed your public profile and invited you to apply for "
                                + scenario.title()
                                + "."
                        : cleanNote;

        Instant sentAt =
                dao.insertInviteNotification(
                        target.studentId(),
                        enterpriseId,
                        companyName,
                        scenario.title(),
                        title,
                        body);
        audit.record(
                actor,
                "TALENT_DISCOVERY_INVITE_SENT",
                "candidate_profile",
                target.studentId(),
                Map.of(
                        "status",
                        "INVITED",
                        "purpose",
                        "TALENT_DISCOVERY",
                        "reason",
                        "scenario:" + scenarioId));

        return new InviteResponse(true, publicKey.toString(), Long.toString(scenarioId), sentAt);
    }

    private Membership requireActiveEnterprise(long actor) {
        Membership membership = enterprises.mine(actor);
        enterprises.requireMember(actor, CoreValues.id(membership.enterpriseId()));
        return membership;
    }

    private static String cleanFilter(String raw, int maxLen, String label) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String clean = raw.strip();
        if (clean.length() > maxLen) {
            CoreValues.invalid(label + " exceeds " + maxLen + " characters.");
        }
        return clean;
    }

    private static String normalizeSort(String rawSort) {
        if (rawSort == null || rawSort.isBlank()) {
            return "relevance";
        }
        String clean = rawSort.strip().toLowerCase(Locale.ROOT);
        if (!VALID_SORTS.contains(clean)) {
            CoreValues.invalid("Invalid talent discovery sort option.");
        }
        return clean;
    }

    private static void recordSkillFrequencies(
            Map<String, String> labels, Map<String, Integer> freq, List<String> skills) {
        Set<String> seenOnCandidate = new HashSet<>();
        for (String skill : skills) {
            if (skill == null || skill.isBlank()) continue;
            String clean = skill.strip();
            String folded = TalentDiscoveryMatcher.foldText(clean);
            if (!folded.isEmpty() && seenOnCandidate.add(folded)) {
                labels.putIfAbsent(folded, clean);
                freq.merge(folded, 1, Integer::sum);
            }
        }
    }

    private static Comparator<ScoredCandidate> buildComparator(String sort, boolean jdMatchMode) {
        String effectiveSort = (jdMatchMode && "relevance".equals(sort)) ? "match_desc" : sort;
        Comparator<ScoredCandidate> byName =
                Comparator.comparing(
                        sc -> sc.card().displayName() == null ? "" : sc.card().displayName(),
                        String.CASE_INSENSITIVE_ORDER);
        Comparator<ScoredCandidate> byPracticedDesc =
                Comparator.<ScoredCandidate>comparingInt(sc -> sc.card().practicedSkills().size())
                        .reversed();
        Comparator<ScoredCandidate> byRecentDesc =
                Comparator.comparing(ScoredCandidate::updatedAt, Comparator.reverseOrder());

        return switch (effectiveSort) {
            case "match_desc" ->
                    Comparator.<ScoredCandidate>comparingInt(
                                    sc ->
                                            sc.card().match() == null
                                                    ? sc.baseRelevance()
                                                    : sc.card().match().matchPercent())
                            .reversed()
                            .thenComparing(
                                    sc ->
                                            sc.card().match() != null
                                                    && sc.card().match().cvAnalyzed(),
                                    Comparator.reverseOrder())
                            .thenComparing(
                                    ScoredCandidate::baseRelevance, Comparator.reverseOrder())
                            .thenComparing(byPracticedDesc)
                            .thenComparing(byName);
            case "practiced_desc" ->
                    byPracticedDesc
                            .thenComparing(
                                    Comparator.<ScoredCandidate>comparingInt(
                                                    sc -> sc.card().completedExperienceCount())
                                            .reversed())
                            .thenComparing(byRecentDesc)
                            .thenComparing(byName);
            case "recent" -> byRecentDesc.thenComparing(byName);
            case "name_asc" -> byName;
            default ->
                    Comparator.<ScoredCandidate>comparingInt(ScoredCandidate::baseRelevance)
                            .reversed()
                            .thenComparing(byPracticedDesc)
                            .thenComparing(byRecentDesc)
                            .thenComparing(byName);
        };
    }
}
