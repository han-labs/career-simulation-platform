package edu.hcmute.careersim.enterprise.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.security.SecretCipher;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchCommand;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchResult;
import edu.hcmute.careersim.enterprise.dao.EnterpriseEmailDao;
import edu.hcmute.careersim.enterprise.dto.EnterpriseEmailContracts.EmailTemplateResponse;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class EnterpriseEmailServiceImplTest {
    private EnterpriseEmailDao dao;
    private EnterpriseEmailServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(EnterpriseEmailDao.class);
        service =
                new EnterpriseEmailServiceImpl(
                        mock(ActorAccess.class),
                        mock(EnterpriseAccess.class),
                        dao,
                        mock(SecretCipher.class),
                        mock(EnterpriseEmailSender.class),
                        mock(AuditWriter.class));
        when(dao.findConfig(42L)).thenReturn(Optional.empty());
    }

    @Test
    void blankFeedbackStripsConstructiveAndHrFeedbackHeadersCleanly() {
        EmailTemplateResponse rejectTemplate =
                new EmailTemplateResponse(
                        "1",
                        "42",
                        "REJECT",
                        "Thoughtful Application Update",
                        "Update on your {{jobTitle}} application at {{companyName}}",
                        """
                        Hi {{candidateName}},

                        Thank you for applying for {{jobTitle}} at {{companyName}}.

                        Constructive Feedback:
                        {{feedback}}

                        Wishing you the best!

                        Warm regards,
                        {{companyName}} Talent Team
                        """
                                .strip(),
                        true,
                        Instant.now(),
                        Instant.now());
        when(dao.findDefaultTemplate(42L, "REJECT")).thenReturn(Optional.of(rejectTemplate));

        DispatchResult rejectResult =
                service.dispatchDecisionEmail(
                        new DispatchCommand(
                                42L,
                                "REJECT",
                                "student@jobvibe.test",
                                "Minh",
                                "Junior Backend Developer",
                                "Acme Tech",
                                "   ",
                                null,
                                null,
                                null));

        assertThat(rejectResult.resolvedBody())
                .contains("Hi Minh,")
                .contains("Junior Backend Developer at Acme Tech")
                .contains("Wishing you the best!")
                .doesNotContain("Constructive Feedback:")
                .doesNotContain("Thank you for completing")
                .doesNotContain("\n\n\n");

        EmailTemplateResponse inviteTemplate =
                new EmailTemplateResponse(
                        "2",
                        "42",
                        "INVITE",
                        "Standard Interview Invitation",
                        "Interview Invitation: {{jobTitle}} at {{companyName}}",
                        """
                        Hi {{candidateName}},

                        We would like to invite you to the next interview stage.

                        HR Feedback:
                        {{feedback}}

                        Please reply with your available time slots.
                        """
                                .strip(),
                        true,
                        Instant.now(),
                        Instant.now());
        when(dao.findDefaultTemplate(42L, "INVITE")).thenReturn(Optional.of(inviteTemplate));

        DispatchResult inviteResult =
                service.dispatchDecisionEmail(
                        new DispatchCommand(
                                42L,
                                "INVITE",
                                "student@jobvibe.test",
                                "Minh",
                                "Junior Backend Developer",
                                "Acme Tech",
                                "",
                                null,
                                null,
                                null));

        assertThat(inviteResult.resolvedBody())
                .contains("next interview stage")
                .contains("Please reply with your available time slots.")
                .doesNotContain("HR Feedback:")
                .doesNotContain("\n\n\n");

        DispatchResult inlineAndNeutralResult =
                service.dispatchDecisionEmail(
                        new DispatchCommand(
                                42L,
                                "INVITE",
                                null,
                                "Minh",
                                "Junior Backend Developer",
                                "Acme Tech",
                                null,
                                null,
                                null,
                                "Hi {{candidateName}},\n\nHR Feedback: {{feedback}}\n\n{{feedback}}\n\nBest,\n{{companyName}}"));

        assertThat(inlineAndNeutralResult.resolvedBody()).isEqualTo("Hi Minh,\n\nBest,\nAcme Tech");
    }

    @Test
    void nonBlankFeedbackPreservesFeedbackHeadersAndContent() {
        EmailTemplateResponse rejectTemplate =
                new EmailTemplateResponse(
                        "1",
                        "42",
                        "REJECT",
                        "Thoughtful Application Update",
                        "Update on your {{jobTitle}} application at {{companyName}}",
                        """
                        Hi {{candidateName}},

                        Constructive Feedback:
                        {{feedback}}

                        Warm regards,
                        {{companyName}} Talent Team
                        """
                                .strip(),
                        true,
                        Instant.now(),
                        Instant.now());
        when(dao.findDefaultTemplate(42L, "REJECT")).thenReturn(Optional.of(rejectTemplate));

        DispatchResult result =
                service.dispatchDecisionEmail(
                        new DispatchCommand(
                                42L,
                                "REJECT",
                                "student@jobvibe.test",
                                "Minh",
                                "Junior Backend Developer",
                                "Acme Tech",
                                "  Strengthen PostgreSQL indexing trade-offs.  ",
                                null,
                                null,
                                null));

        assertThat(result.resolvedBody())
                .contains("Constructive Feedback:\nStrengthen PostgreSQL indexing trade-offs.");
    }
}
