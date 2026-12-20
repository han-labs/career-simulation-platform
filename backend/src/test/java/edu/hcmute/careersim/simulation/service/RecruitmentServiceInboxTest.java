package edu.hcmute.careersim.simulation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.identity.access.ConsentAccess;
import edu.hcmute.careersim.identity.service.ConsentService;
import edu.hcmute.careersim.simulation.dao.RecruitmentDao;
import edu.hcmute.careersim.simulation.dao.RecruitmentDao.UnifiedInviteItem;
import edu.hcmute.careersim.simulation.dao.ScenarioAnalyticsDao;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.Inbox;
import edu.hcmute.careersim.simulation.dto.RecruitmentContracts.Received;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;

class RecruitmentServiceInboxTest {
    private ActorAccess actors;
    private RecruitmentDao dao;
    private RecruitmentService service;

    @BeforeEach
    void setUp() {
        actors = mock(ActorAccess.class);
        dao = mock(RecruitmentDao.class);
        service =
                new RecruitmentService(
                        mock(EnterpriseAccess.class),
                        actors,
                        mock(ConsentAccess.class),
                        mock(ConsentService.class),
                        mock(ScenarioAnalyticsDao.class),
                        dao,
                        mock(InvitationInboxDelivery.class),
                        mock(PlatformTransactionManager.class));

        var student = new Actor(11L, "student@jobvibe.test", "Student", "STUDENT", 0, 0);
        when(actors.requireId(11L)).thenReturn(student);
        when(actors.lock(11L)).thenReturn(student);
    }

    @Test
    void inboxUnifiesLegacyAndApplicationInvitesDeduplicatesAndSortsNewestFirst() {
        Instant older = Instant.parse("2026-12-10T08:00:00Z");
        Instant middle = Instant.parse("2026-12-12T08:00:00Z");
        Instant newest = Instant.parse("2026-12-14T08:00:00Z");

        var legacyMiddle =
                new UnifiedInviteItem(
                        new Received(
                                "101",
                                "VietCloud",
                                "Backend Intern",
                                1,
                                "Legacy interview invite",
                                "Please pick a slot.",
                                null,
                                "PENDING",
                                middle,
                                "RECRUITMENT_INVITATION",
                                "vietcloud-backend-intern"),
                        501L,
                        101L);

        // Duplicate notification for the same enrollmentId=501 must be dropped in favor of legacy
        // row
        var duplicateNotif =
                new UnifiedInviteItem(
                        new Received(
                                "app-invite-88",
                                "VietCloud",
                                "Backend Intern",
                                1,
                                "Invited to interview",
                                "Duplicate notif",
                                null,
                                "INVITED",
                                newest,
                                "APPLICATION_INVITE",
                                "vietcloud-backend-intern"),
                        501L,
                        null);

        // Distinct CV-only notification (no completion row, hence absent from legacy
        // recruitment_invitation)
        var cvOnlyNotif =
                new UnifiedInviteItem(
                        new Received(
                                "app-invite-99",
                                "NovaAI",
                                "AI Engineer Intern",
                                1,
                                "Interview Invitation",
                                "Welcome to technical round",
                                null,
                                "INVITED",
                                newest,
                                "APPLICATION_INVITE",
                                "novaai-ai-intern"),
                        502L,
                        null);

        var olderNotifNoEnrollment =
                new UnifiedInviteItem(
                        new Received(
                                "app-invite-70",
                                "DataCorp",
                                "Data Intern",
                                1,
                                "Older Invite",
                                "Body",
                                null,
                                "INVITED",
                                older,
                                "APPLICATION_INVITE",
                                null),
                        null,
                        null);

        when(dao.legacyInboxItems(11L)).thenReturn(List.of(legacyMiddle));
        when(dao.applicationInviteInbox(11L))
                .thenReturn(List.of(duplicateNotif, cvOnlyNotif, olderNotifNoEnrollment));

        Inbox inbox = service.inbox(11L, null);

        assertThat(inbox.invitations())
                .extracting(Received::id)
                .containsExactly("app-invite-99", "101", "app-invite-70");
        assertThat(inbox.invitations().get(0).source()).isEqualTo("APPLICATION_INVITE");
        assertThat(inbox.invitations().get(0).scenarioSlug()).isEqualTo("novaai-ai-intern");
        assertThat(inbox.invitations().get(1).source()).isEqualTo("RECRUITMENT_INVITATION");
        assertThat(inbox.nextBefore()).isNull();
    }

    @Test
    void inboxPaginatesUnifiedListWithOffsetCursorAndRejectsRespondOnNotificationInvites() {
        List<UnifiedInviteItem> manyNotifs = new ArrayList<>();
        for (int i = 0; i < 23; i++) {
            manyNotifs.add(
                    new UnifiedInviteItem(
                            new Received(
                                    "app-invite-" + (100 + i),
                                    "Corp " + i,
                                    "Role " + i,
                                    1,
                                    "Invite " + i,
                                    "Body",
                                    null,
                                    "INVITED",
                                    Instant.parse("2026-12-01T00:00:00Z").plusSeconds(i * 60L),
                                    "APPLICATION_INVITE",
                                    "role-" + i),
                            5000L + i,
                            null));
        }
        when(dao.legacyInboxItems(11L)).thenReturn(List.of());
        when(dao.applicationInviteInbox(11L)).thenReturn(manyNotifs);

        Inbox page1 = service.inbox(11L, null);
        assertThat(page1.invitations()).hasSize(20);
        assertThat(page1.nextBefore()).isEqualTo("off:20");

        Inbox page2 = service.inbox(11L, page1.nextBefore());
        assertThat(page2.invitations()).hasSize(3);
        assertThat(page2.nextBefore()).isNull();

        assertThatThrownBy(() -> service.respond(11L, "app-invite-100", "ACCEPTED"))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));
    }
}
