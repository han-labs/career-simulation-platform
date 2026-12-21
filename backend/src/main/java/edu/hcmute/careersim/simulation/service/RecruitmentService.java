package edu.hcmute.careersim.simulation.service;

import static edu.hcmute.careersim.simulation.domain.RecruitmentPolicy.*;

import edu.hcmute.careersim.common.exception.*;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.identity.access.*;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Grant;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.simulation.dao.*;
import edu.hcmute.careersim.simulation.domain.AnalyticsFilter;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.*;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
public class RecruitmentService {
    private static final Logger LOG = LoggerFactory.getLogger(RecruitmentService.class);
    private static final int INBOX_PAGE = 20;
    private final EnterpriseAccess enterprises;
    private final ActorAccess actors;
    private final ConsentAccess consent;
    private final ConsentService grants;
    private final ScenarioAnalyticsDao analytics;
    private final RecruitmentDao dao;
    private final InvitationInboxDelivery delivery;
    private final PlatformTransactionManager transactions;

    @Transactional
    public Preview preview(long actor, AnalyticsFilter filter, List<Long> refs, int limit) {
        long enterprise = enterprise(actor, false);
        if (limit < 1 || limit > LIMIT) CoreValues.invalid("Select between 1 and 20 recipients.");
        if (filter.scenario() != null
                && analytics.programs(enterprise).stream()
                        .noneMatch(p -> p.scenarioId().equals(filter.scenario().toString())))
            throw new ApiException(ErrorCode.FORBIDDEN, NO_CONTACT);
        var selected = analytics.invitationCandidates(enterprise, filter, refs, limit);
        if (selected.isEmpty()) throw new ApiException(ErrorCode.FORBIDDEN, NO_CONTACT);
        UUID id = UUID.randomUUID();
        dao.preview(
                id,
                enterprise,
                actor,
                selected.stream()
                        .map(ScenarioAnalyticsDao.InvitationCandidate::completion)
                        .toList());
        long total = refs.isEmpty() ? selected.get(0).eligibleTotal() : refs.size();
        return new Preview(
                id,
                selected.stream()
                        .map(
                                row ->
                                        new Reference(
                                                Long.toString(row.completion()),
                                                row.title(),
                                                row.version()))
                        .toList(),
                total - selected.size());
    }

    private record Saved(long enterprise, List<Long> ids, int skipped) {}

    public SendResult send(long actor, UUID preview, Draft draft) {
        var tx = new TransactionTemplate(transactions);
        Saved saved;
        try {
            saved = tx.execute(ignored -> save(actor, preview, draft));
        } catch (DataAccessException | TransactionException error) {
            LOG.warn("Recruitment save failed ({})", error.getClass().getSimpleName());
            throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, SAVE_FAILED);
        }
        var outcomes = new ArrayList<Status>();
        int skipped = saved.skipped();
        boolean failed = false;
        for (long id : saved.ids()) {
            try {
                var status = attemptDelivery(actor, saved.enterprise(), id, false);
                outcomes.add(status);
                failed |= "FAILED".equals(status.deliveryStatus());
            } catch (ApiException error) {
                if (!NO_CONTACT.equals(error.getMessage())) throw error;
                skipped++;
            }
        }
        return new SendResult(outcomes, skipped, failed);
    }

    private Saved save(long actor, UUID preview, Draft draft) {
        long enterprise = enterprise(actor, true);
        var frozen =
                dao.lockPreview(preview, enterprise, actor)
                        .orElseThrow(() -> new NotFoundException("Invitation preview not found."));
        if (frozen.invitations() != null)
            return new Saved(enterprise, frozen.invitations(), frozen.skipped());
        if (frozen.expired())
            throw new ApiException(
                    ErrorCode.CONFLICT,
                    "This invitation preview expired. Review the recipients again.");
        var recipients = new LinkedHashMap<Long, Long>();
        for (long reference : frozen.completions()) {
            dao.completion(reference)
                    .filter(owner -> owner.enterprise() == enterprise)
                    .ifPresent(owner -> recipients.put(reference, owner.student()));
        }
        var eligible = new HashSet<Long>();
        // Consents take the same Student row lock. Lock Students in ID order across batches.
        for (long owner : new TreeSet<>(recipients.values())) {
            if (dao.lockActiveStudent(owner) && authorized(owner, enterprise)) eligible.add(owner);
        }
        var ids = new ArrayList<Long>();
        for (var recipient : recipients.entrySet()) {
            if (eligible.contains(recipient.getValue()))
                ids.add(dao.save(enterprise, recipient.getValue(), recipient.getKey(), draft));
        }
        int skipped = frozen.completions().size() - ids.size();
        dao.finishPreview(preview, ids, skipped);
        return new Saved(enterprise, List.copyOf(ids), skipped);
    }

    public Status retry(long actor, long id) {
        return attemptDelivery(actor, enterprise(actor, false), id, true);
    }

    private Status attemptDelivery(long actor, long enterprise, long id, boolean retry) {
        var tx = new TransactionTemplate(transactions);
        try {
            return tx.execute(
                    ignored -> {
                        if (enterprise(actor, true) != enterprise)
                            throw new ApiException(ErrorCode.FORBIDDEN);
                        var row =
                                dao.delivery(enterprise, id, false)
                                        .orElseThrow(
                                                () ->
                                                        new NotFoundException(
                                                                "Invitation not found."));
                        if (!dao.lockActiveStudent(row.student())
                                || !authorized(row.student(), enterprise)
                                || dao.completion(row.completion())
                                        .filter(
                                                owner ->
                                                        owner.enterprise() == enterprise
                                                                && owner.student() == row.student())
                                        .isEmpty())
                            throw new ApiException(ErrorCode.FORBIDDEN, NO_CONTACT);
                        var current = dao.delivery(enterprise, id, true).orElseThrow();
                        if ("PENDING".equals(current.delivery())
                                || (retry && "FAILED".equals(current.delivery())))
                            delivery.deliver(id);
                        return dao.status(enterprise, id);
                    });
        } catch (DataAccessException | TransactionException | DeliveryFailure failure) {
            LOG.warn("Recruitment inbox delivery failed ({})", failure.getClass().getSimpleName());
            try {
                return tx.execute(
                        ignored -> {
                            if (enterprise(actor, true) != enterprise)
                                throw new ApiException(ErrorCode.FORBIDDEN);
                            dao.failed(enterprise, id);
                            return dao.status(enterprise, id);
                        });
            } catch (DataAccessException | TransactionException unavailable) {
                throw new ApiException(ErrorCode.SERVICE_UNAVAILABLE, DELIVERY_FAILED);
            }
        }
    }

    private long enterprise(long actor, boolean lock) {
        long id = CoreValues.id(enterprises.mine(actor).enterpriseId());
        enterprises.requireMember(actor, id);
        if (lock && !dao.lockActiveMember(actor, id)) throw new ApiException(ErrorCode.FORBIDDEN);
        return id;
    }

    private boolean authorized(long student, long enterprise) {
        String recipient = "enterprise:" + enterprise;
        return consent.effective(student, COMPLETION, recipient)
                && consent.effective(student, CONTACT, recipient);
    }

    @Transactional(readOnly = true)
    public Inbox inbox(long student, long before) {
        return inbox(student, before <= 0 ? null : Long.toString(before));
    }

    @Transactional(readOnly = true)
    public Inbox inbox(long student, String rawBefore) {
        ActorAccess.requireRole(actors.requireId(student), "STUDENT");
        List<RecruitmentDao.UnifiedInviteItem> legacy = dao.legacyInboxItems(student);
        List<RecruitmentDao.UnifiedInviteItem> appNotifs = dao.applicationInviteInbox(student);
        List<RecruitmentDao.UnifiedInviteItem> evalFeedbacks = dao.evaluationFeedbackInbox(student);

        Set<String> seenEnrollments = new HashSet<>();
        Set<String> seenCompanyJobs = new HashSet<>();
        List<RecruitmentDao.UnifiedInviteItem> merged = new ArrayList<>();
        appendInboxEntries(legacy, seenEnrollments, seenCompanyJobs, merged);
        appendInboxEntries(appNotifs, seenEnrollments, seenCompanyJobs, merged);
        appendInboxEntries(evalFeedbacks, seenEnrollments, seenCompanyJobs, merged);

        merged.sort(
                Comparator.comparing(
                                (RecruitmentDao.UnifiedInviteItem e) -> e.item().sentAt(),
                                Comparator.nullsLast(Comparator.reverseOrder()))
                        .thenComparing(
                                e -> e.legacyId() == null ? 0L : e.legacyId(),
                                Comparator.reverseOrder()));

        int offset = 0;
        List<RecruitmentDao.UnifiedInviteItem> filtered = merged;
        if (rawBefore != null && !rawBefore.isBlank()) {
            String trimmed = rawBefore.strip();
            if (trimmed.startsWith("off:")) {
                try {
                    offset = Integer.parseInt(trimmed.substring(4));
                    if (offset < 0) CoreValues.invalid("Invalid cursor.");
                } catch (NumberFormatException ex) {
                    CoreValues.invalid("Invalid cursor.");
                }
            } else {
                long legacyBefore = CoreValues.id(trimmed);
                filtered =
                        merged.stream()
                                .filter(e -> e.legacyId() != null && e.legacyId() < legacyBefore)
                                .toList();
            }
        }

        if (offset >= filtered.size()) {
            return new Inbox(List.of(), null);
        }
        int end = Math.min(filtered.size(), offset + INBOX_PAGE);
        List<Received> page =
                filtered.subList(offset, end).stream()
                        .map(RecruitmentDao.UnifiedInviteItem::item)
                        .toList();
        String nextCursor = end < filtered.size() ? "off:" + end : null;
        return new Inbox(List.copyOf(page), nextCursor);
    }

    private static void appendInboxEntries(
            List<RecruitmentDao.UnifiedInviteItem> entries,
            Set<String> seenEnrollments,
            Set<String> seenCompanyJobs,
            List<RecruitmentDao.UnifiedInviteItem> merged) {
        if (entries == null || entries.isEmpty()) {
            return;
        }
        for (var entry : entries) {
            String bucket = responseBucket(entry.item().responseStatus());
            if (entry.enrollmentId() != null) {
                if (!seenEnrollments.add(entry.enrollmentId() + ":" + bucket)) {
                    continue;
                }
            } else {
                String fallbackKey =
                        inviteKey(entry.item().enterprise(), entry.item().programTitle())
                                + ":"
                                + bucket;
                if (!seenCompanyJobs.add(fallbackKey)) {
                    continue;
                }
            }
            merged.add(entry);
        }
    }

    private static String responseBucket(String responseStatus) {
        String normalized =
                responseStatus == null ? "" : responseStatus.strip().toUpperCase(Locale.ROOT);
        return switch (normalized) {
            case "PENDING", "ACCEPTED", "DECLINED", "INVITED" -> "INVITATION";
            default -> normalized;
        };
    }

    private static String inviteKey(String enterprise, String jobTitle) {
        String e = enterprise == null ? "" : enterprise.strip().toLowerCase(Locale.ROOT);
        String j = jobTitle == null ? "" : jobTitle.strip().toLowerCase(Locale.ROOT);
        return e + "::" + j;
    }

    @Transactional
    public Received respond(long student, String rawId, String response) {
        if (rawId != null) {
            String trimmed = rawId.strip();
            if (trimmed.startsWith("app-invite-")) {
                ActorAccess.requireRole(actors.lock(student), "STUDENT");
                CoreValues.invalid(
                        "This interview invitation must be answered directly via email or company contact.");
            }
            if (trimmed.startsWith("app-reject-")
                    || trimmed.startsWith("app-feedback-")
                    || trimmed.startsWith("eval-feedback-")) {
                ActorAccess.requireRole(actors.lock(student), "STUDENT");
                CoreValues.invalid(
                        "This employer response is read-only and cannot be accepted or declined.");
            }
        }
        return respond(student, CoreValues.id(rawId), response);
    }

    @Transactional
    public Received respond(long student, long id, String response) {
        ActorAccess.requireRole(actors.lock(student), "STUDENT");
        if (!"ACCEPTED".equals(response) && !"DECLINED".equals(response))
            CoreValues.invalid("Choose accept or decline.");
        dao.respond(student, id, response);
        var result =
                dao.received(student, id)
                        .orElseThrow(() -> new NotFoundException("Invitation not found."));
        if (!result.responseStatus().equals(response))
            throw new ApiException(ErrorCode.CONFLICT, "This invitation already has a response.");
        return result;
    }

    public ConsentSettings consentSettings(long student, long completion) {
        var owner = owned(student, completion);
        String recipient = "enterprise:" + owner.enterprise();
        return new ConsentSettings(
                owner.enterpriseName(),
                consent.effective(student, COMPLETION, recipient),
                consent.effective(student, CONTACT, recipient),
                consent.effective(student, "PROFILE_SHARE", recipient),
                consent.effective(student, "SUBMISSION_SHARE", recipient));
    }

    public ConsentSettings setConsent(
            long student, long completion, String purpose, boolean enabled) {
        var owner = owned(student, completion);
        String recipient = "enterprise:" + owner.enterprise();
        if (purpose == null
                || !Set.of(COMPLETION, CONTACT, "PROFILE_SHARE", "SUBMISSION_SHARE")
                        .contains(purpose)) CoreValues.invalid("Invalid sharing purpose.");
        if (!enabled) grants.revokePurpose(student, purpose, recipient);
        else if (CONTACT.equals(purpose))
            grants.grantRecruitmentContact(student, owner.enterprise());
        else
            grants.grant(
                    student,
                    new Grant(
                            purpose,
                            Long.toString(owner.enterprise()),
                            recipient,
                            "careersim-purpose-v1",
                            true));
        return consentSettings(student, completion);
    }

    private RecruitmentDao.CompletionOwner owned(long student, long completion) {
        ActorAccess.requireRole(actors.requireId(student), "STUDENT");
        return dao.completion(completion)
                .filter(owner -> owner.student() == student)
                .orElseThrow(() -> new NotFoundException("Completion not found."));
    }

    /** Typed failure boundary for the in-platform inbox handoff. */
    public static class DeliveryFailure extends RuntimeException {}
}
