package edu.hcmute.careersim.simulation.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.storage.FileAssetService.Asset;
import edu.hcmute.careersim.common.storage.FileAssetService.Download;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess.Membership;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchCommand;
import edu.hcmute.careersim.enterprise.access.EnterpriseEmailDispatchAccess.DispatchResult;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.simulation.adapter.ApplicationEvaluationAiAdapter;
import edu.hcmute.careersim.simulation.dao.ApplicationEvaluationDao;
import edu.hcmute.careersim.simulation.dao.ApplicationEvaluationDao.EnrollmentContext;
import edu.hcmute.careersim.simulation.dao.CandidateNotificationDao;
import edu.hcmute.careersim.simulation.dao.RecruitmentDao;
import edu.hcmute.careersim.simulation.domain.ApplicationReviewStage;
import edu.hcmute.careersim.simulation.dto.ApplicationEvaluationContracts.*;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.PlatformTransactionManager;

class ApplicationEvaluationServiceImplTest {
    private ActorAccess actors;
    private EnterpriseAccess enterprise;
    private ApplicationEvaluationDao dao;
    private ApplicationEvaluationAiAdapter ai;
    private FileAssetService fileAssets;
    private EnterpriseEmailDispatchAccess emailDispatch;
    private ApplicationEvaluationServiceImpl service;

    @BeforeEach
    void setUp() {
        actors = mock(ActorAccess.class);
        enterprise = mock(EnterpriseAccess.class);
        dao = mock(ApplicationEvaluationDao.class);
        ai = mock(ApplicationEvaluationAiAdapter.class);
        fileAssets = mock(FileAssetService.class);
        emailDispatch = mock(EnterpriseEmailDispatchAccess.class);
        CandidateNotificationDao notifications = mock(CandidateNotificationDao.class);
        RecruitmentDao recruitment = mock(RecruitmentDao.class);
        AuditWriter audit = mock(AuditWriter.class);
        PlatformTransactionManager tx = mock(PlatformTransactionManager.class);

        service =
                new ApplicationEvaluationServiceImpl(
                        actors,
                        enterprise,
                        dao,
                        ai,
                        fileAssets,
                        emailDispatch,
                        notifications,
                        recruitment,
                        audit,
                        tx);

        var hrActor = new Actor(7L, "hr@jobvibe.test", "HR Lead", "ENTERPRISE", 0, 0);
        when(actors.requireId(7L)).thenReturn(hrActor);
        when(actors.lock(7L)).thenReturn(hrActor);
        when(enterprise.mine(7L))
                .thenReturn(
                        new Membership(
                                "42", "Acme Tech", "VERIFIED", "ACTIVE", "ACTIVE", true, 1, 1));
    }

    @Test
    void saveFeedbackWithSendEmailDispatchesRealEmailAndRecordsDeliveryStatus() {
        EnrollmentContext ctx = baseContext(List.of(), "Built webhook retry worker");
        when(dao.loadOwnedContext(88L, 42L)).thenReturn(ctx);
        when(dao.findByEnrollment(eq(88L), any()))
                .thenReturn(Optional.of(sampleEvaluation("88", ctx.originalWorkSample())));
        when(emailDispatch.dispatchDecisionEmail(any()))
                .thenReturn(new DispatchResult("SENT", null, "Interview invite", "Feedback body"));
        when(dao.updateDecisionAndEmail(
                        eq(88L),
                        eq("Great architecture."),
                        eq("SHORTLISTED"),
                        any(Instant.class),
                        eq("SENT"),
                        isNull(),
                        any()))
                .thenAnswer(
                        inv ->
                                new ApplicationEvaluation(
                                        "88",
                                        80,
                                        new CvMatchBreakdown(List.of("Java"), List.of()),
                                        List.of(),
                                        List.of(),
                                        List.of(),
                                        "Great architecture.",
                                        "SHORTLISTED",
                                        inv.getArgument(3),
                                        "AI",
                                        Instant.now(),
                                        "HIGH_FIT",
                                        "Strong fit",
                                        "Takeaway",
                                        null,
                                        List.of(),
                                        List.of(),
                                        false,
                                        null,
                                        "SENT",
                                        null));

        ApplicationEvaluation result =
                service.saveFeedback(
                        7L,
                        88L,
                        new SaveFeedbackRequest("Great architecture.", "SHORTLISTED", true));

        assertThat(result.emailDeliveryStatus()).isEqualTo("SENT");
        assertThat(result.feedbackSentAt()).isNotNull();

        ArgumentCaptor<DispatchCommand> cmdCaptor = ArgumentCaptor.forClass(DispatchCommand.class);
        verify(emailDispatch).dispatchDecisionEmail(cmdCaptor.capture());
        assertThat(cmdCaptor.getValue().enterpriseId()).isEqualTo(42L);
        assertThat(cmdCaptor.getValue().templateType()).isEqualTo("INVITE");
        assertThat(cmdCaptor.getValue().toEmail()).isEqualTo("candidate@jobvibe.test");
        assertThat(cmdCaptor.getValue().customSubject()).isNull();
    }

    @Test
    void saveFeedbackWithSendEmailFailureLeavesFeedbackSentAtNullAndRecordsNeutralCustomSubject() {
        EnrollmentContext ctx = baseContext(List.of(), "Work sample");
        when(dao.loadOwnedContext(89L, 42L)).thenReturn(ctx);
        when(dao.findByEnrollment(eq(89L), any()))
                .thenReturn(Optional.of(sampleEvaluation("89", ctx.originalWorkSample())));
        when(emailDispatch.dispatchDecisionEmail(any()))
                .thenReturn(
                        new DispatchResult(
                                "FAILED",
                                "SMTP auth failed (check Gmail App Password)",
                                "Subject",
                                "Body"));
        when(dao.updateDecisionAndEmail(
                        eq(89L),
                        eq("Please add tests."),
                        eq("PENDING"),
                        isNull(),
                        eq("FAILED"),
                        contains("SMTP auth failed"),
                        any()))
                .thenReturn(
                        new ApplicationEvaluation(
                                "89",
                                70,
                                new CvMatchBreakdown(List.of(), List.of()),
                                List.of(),
                                List.of(),
                                List.of(),
                                "Please add tests.",
                                "PENDING",
                                null,
                                "AI",
                                Instant.now(),
                                "MEDIUM_FIT",
                                "Summary",
                                "Takeaway",
                                null,
                                List.of(),
                                List.of(),
                                false,
                                null,
                                "FAILED",
                                "SMTP auth failed (check Gmail App Password)"));

        ApplicationEvaluation result =
                service.saveFeedback(
                        7L, 89L, new SaveFeedbackRequest("Please add tests.", "PENDING", true));

        assertThat(result.feedbackSentAt()).isNull();
        assertThat(result.emailDeliveryStatus()).isEqualTo("FAILED");
        assertThat(result.emailDeliveryError()).contains("SMTP auth failed");

        ArgumentCaptor<DispatchCommand> cmdCaptor = ArgumentCaptor.forClass(DispatchCommand.class);
        verify(emailDispatch).dispatchDecisionEmail(cmdCaptor.capture());
        assertThat(cmdCaptor.getValue().customSubject())
                .contains("Feedback on your {{jobTitle}} application");
    }

    @Test
    void getOrEvaluateExtractsPythonPdfAndTextDeliverablesAndMarksBinaryManualReview()
            throws Exception {
        byte[] pyBytes =
                "def idempotent_handle(key):\n    return {'status': 'ok', 'key': key}\n"
                        .getBytes(StandardCharsets.UTF_8);
        byte[] pdfBytes =
                createPdfWithText("Architecture diagram explanation using Postgres and Kafka");
        byte[] pngBytes =
                new byte[] {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0x00, 0x01};

        when(fileAssets.readAssociated(101L))
                .thenReturn(
                        new Download(
                                new Asset(
                                        "101",
                                        "solution.py",
                                        "text/x-python",
                                        pyBytes.length,
                                        "c1",
                                        "READY"),
                                pyBytes));
        when(fileAssets.readAssociated(102L))
                .thenReturn(
                        new Download(
                                new Asset(
                                        "102",
                                        "design.pdf",
                                        "application/pdf",
                                        pdfBytes.length,
                                        "c2",
                                        "READY"),
                                pdfBytes));
        when(fileAssets.readAssociated(103L))
                .thenReturn(
                        new Download(
                                new Asset(
                                        "103",
                                        "diagram.png",
                                        "image/png",
                                        pngBytes.length,
                                        "c3",
                                        "READY"),
                                pngBytes));

        var tasks =
                List.of(
                        new SubmittedTaskEvidence(
                                "501",
                                1,
                                "Task 1: Build Service",
                                "WORK_TASK",
                                List.of(
                                        new DeliverableEvidence(
                                                "Source Code",
                                                "FILE",
                                                null,
                                                null,
                                                "101",
                                                "solution.py",
                                                "text/x-python"),
                                        new DeliverableEvidence(
                                                "Design Doc",
                                                "FILE",
                                                null,
                                                null,
                                                "102",
                                                "design.pdf",
                                                "application/pdf"),
                                        new DeliverableEvidence(
                                                "Screenshot",
                                                "FILE",
                                                null,
                                                null,
                                                "103",
                                                "diagram.png",
                                                "image/png"),
                                        new DeliverableEvidence(
                                                "GitHub Repo",
                                                "URL",
                                                null,
                                                "https://github.com/example/repo",
                                                null,
                                                null,
                                                null),
                                        new DeliverableEvidence(
                                                "Trade-off Notes",
                                                "TEXT",
                                                "Chose outbox pattern.",
                                                null,
                                                null,
                                                null,
                                                null))));

        EnrollmentContext rawCtx = baseContext(tasks, "Task 1: solution.py");
        when(dao.loadOwnedContext(90L, 42L)).thenReturn(rawCtx);
        when(dao.findByEnrollment(eq(90L), any())).thenReturn(Optional.empty());
        when(ai.evaluateRich(
                        eq("90"),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        anyString(),
                        any(),
                        any(),
                        anyList(),
                        eq(false),
                        isNull(),
                        eq(42L)))
                .thenAnswer(inv -> sampleEvaluation("90", inv.getArgument(9)));
        when(dao.upsert(any(), any())).thenAnswer(inv -> inv.getArgument(0));

        ApplicationEvaluation result = service.getOrEvaluate(7L, 90L);

        ArgumentCaptor<String> workTextCaptor = ArgumentCaptor.forClass(String.class);
        verify(ai)
                .evaluateRich(
                        eq("90"),
                        any(),
                        any(),
                        any(),
                        any(),
                        any(),
                        workTextCaptor.capture(),
                        any(),
                        any(),
                        anyList(),
                        eq(false),
                        isNull(),
                        eq(42L));

        assertThat(workTextCaptor.getValue())
                .contains("def idempotent_handle")
                .contains("Architecture diagram explanation using Postgres and Kafka")
                .contains("requires manual HR inspection");

        List<DeliverableEvidence> enriched = result.originalWorkSample().get(0).deliverables();
        assertThat(enriched.get(0).inspectionStatus()).isEqualTo("EXTRACTED_TEXT");
        assertThat(enriched.get(0).contentText()).contains("def idempotent_handle");
        assertThat(enriched.get(1).inspectionStatus()).isEqualTo("EXTRACTED_TEXT");
        assertThat(enriched.get(1).contentText()).contains("Architecture diagram explanation");
        assertThat(enriched.get(2).inspectionStatus()).isEqualTo("BINARY_MANUAL_REVIEW");
        assertThat(enriched.get(2).contentText()).contains("requires manual HR inspection");
        assertThat(enriched.get(3).inspectionStatus()).isEqualTo("URL_REFERENCE");
        assertThat(enriched.get(4).inspectionStatus()).isEqualTo("TEXT_INLINE");
        verify(dao).recordStageIfAbsent(90L, ApplicationReviewStage.REVIEWING, 7L);
    }

    @Test
    void draftFeedbackPassesPersistedEvaluationToAiAdapter() {
        EnrollmentContext ctx = baseContext(List.of(), "Work sample");
        ApplicationEvaluation existing = sampleEvaluation("91", List.of());
        when(dao.loadOwnedContext(91L, 42L)).thenReturn(ctx);
        when(dao.findByEnrollment(eq(91L), any())).thenReturn(Optional.of(existing));
        when(ai.draftFeedback("Backend Engineer", "SHORTLISTED", existing))
                .thenReturn("Personalized shortlisted draft.");
        when(dao.updateDecisionAndEmail(
                        eq(91L),
                        eq("Personalized shortlisted draft."),
                        eq("SHORTLISTED"),
                        isNull(),
                        isNull(),
                        isNull(),
                        any()))
                .thenReturn(existing);

        service.draftFeedback(7L, 91L, new FeedbackDraftRequest("SHORTLISTED"));

        verify(ai).draftFeedback("Backend Engineer", "SHORTLISTED", existing);
    }

    private static EnrollmentContext baseContext(
            List<SubmittedTaskEvidence> tasks, String workSampleText) {
        return new EnrollmentContext(
                90L,
                42L,
                55L,
                10L,
                "Backend Simulation",
                "Acme Tech",
                "Backend Engineer",
                "RECRUITMENT",
                List.of("Java", "PostgreSQL"),
                "Build reliable backend APIs",
                "[]",
                null,
                null,
                "Nguyen Van A",
                "candidate@jobvibe.test",
                301L,
                "Java developer",
                tasks,
                List.of(),
                workSampleText,
                null);
    }

    @Test
    void attachesIntegrityAlertSummaryForFlaggedClosedBookEvaluation() {
        var alert = new IntegrityAlertSummary(true, 5, 3, 2, 3, 1, 24, true);
        EnrollmentContext ctx =
                new EnrollmentContext(
                        92L,
                        42L,
                        55L,
                        10L,
                        "Closed-Book Backend",
                        "Acme Tech",
                        "Backend Engineer",
                        "RECRUITMENT",
                        List.of("Java"),
                        "Build REST APIs",
                        "[]",
                        null,
                        null,
                        "Nguyen Van A",
                        "candidate@jobvibe.test",
                        301L,
                        "Java developer",
                        List.of(),
                        List.of(),
                        "Work sample",
                        alert);
        ApplicationEvaluation evalNoAlert =
                new ApplicationEvaluation(
                        "92",
                        82,
                        new CvMatchBreakdown(List.of("Java"), List.of()),
                        List.of("Work summary"),
                        List.of(),
                        List.of("Probe 1"),
                        null,
                        "PENDING",
                        null,
                        "AI",
                        Instant.now(),
                        "HIGH_FIT",
                        "Strong fit",
                        "Work takeaway",
                        null,
                        List.of(),
                        List.of(),
                        false,
                        null,
                        null,
                        null,
                        new CvMatchDetails(
                                82,
                                80,
                                80,
                                85,
                                80,
                                List.of("Java"),
                                List.of(),
                                List.of(),
                                List.of(),
                                List.of(),
                                "Cached"),
                        null,
                        null,
                        null,
                        null);
        when(dao.loadOwnedContext(92L, 42L)).thenReturn(ctx);
        when(dao.findByEnrollment(eq(92L), any())).thenReturn(Optional.of(evalNoAlert));

        ApplicationEvaluation returned = service.getOrEvaluate(7L, 92L);

        assertThat(returned.integrityAlert()).isNotNull();
        assertThat(returned.integrityAlert().closedBook()).isTrue();
        assertThat(returned.integrityAlert().totalInterruptions()).isEqualTo(5);
        assertThat(returned.integrityAlert().maxInterruptions()).isEqualTo(3);
        assertThat(returned.integrityAlert().durationMinutes()).isEqualTo(24);
        assertThat(returned.integrityAlert().flaggedHighRisk()).isTrue();
    }

    private static ApplicationEvaluation sampleEvaluation(
            String id, List<SubmittedTaskEvidence> tasks) {
        return new ApplicationEvaluation(
                id,
                82,
                new CvMatchBreakdown(List.of("Java"), List.of()),
                List.of("Work summary"),
                List.of(),
                List.of("Probe 1"),
                null,
                "PENDING",
                null,
                "AI",
                Instant.now(),
                "HIGH_FIT",
                "Strong fit",
                "Work takeaway",
                null,
                List.of(),
                tasks,
                false,
                null,
                null,
                null);
    }

    private static byte[] createPdfWithText(String text) throws Exception {
        try (PDDocument doc = new PDDocument();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(doc, page)) {
                content.beginText();
                content.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                content.newLineAtOffset(50, 700);
                content.showText(text);
                content.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
