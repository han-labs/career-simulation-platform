package edu.hcmute.careersim.simulation.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import edu.hcmute.careersim.common.audit.AuditWriter;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.enterprise.access.EnterpriseAccess;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.simulation.dao.LearningPolicyDao;
import edu.hcmute.careersim.simulation.dao.ScenarioDao;
import edu.hcmute.careersim.simulation.dao.ScenarioReadDao;
import edu.hcmute.careersim.simulation.domain.DeliverableValidator;
import edu.hcmute.careersim.simulation.domain.QuizTaskEvaluator;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class ScenarioClosedBookPolicyTest {

    @Test
    void closedBookPolicyResolvesDefaultsAndPublicMetadataStripsProvenance() {
        var fromEmptyProv = ClosedBookPolicy.fromProvenance(CoreValues.tree(Map.of()), false, 35);
        assertThat(fromEmptyProv).isEqualTo(new ClosedBookPolicy(35, 3, 1));

        var withZeroEst = ClosedBookPolicy.fromProvenance(CoreValues.tree(Map.of()), false, 0);
        assertThat(withZeroEst).isEqualTo(new ClosedBookPolicy(45, 3, 1));

        var openBook = ClosedBookPolicy.fromProvenance(CoreValues.tree(Map.of()), true, 35);
        assertThat(openBook).isNull();

        var prov =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "origin",
                                "ORIGINAL",
                                "notes",
                                "Internal HR rubric note",
                                "closedBookPolicy",
                                Map.of(
                                        "timeLimitMinutes",
                                        60,
                                        "maxInterruptions",
                                        2,
                                        "maxAttempts",
                                        2)));
        var resolved = ClosedBookPolicy.fromProvenance(prov, false, 45);
        assertThat(resolved).isEqualTo(new ClosedBookPolicy(60, 2, 2));

        var dao = new ScenarioDao(mock(JdbcTemplate.class), mock(LearningPolicyDao.class));
        var meta =
                new Metadata(
                        "Closed-Book Security Lab",
                        "Security Engineer",
                        "SECURITY",
                        "Summary",
                        "Intro",
                        "Objectives",
                        "INTERMEDIATE",
                        45,
                        CoreValues.tree(Map.of()),
                        prov,
                        false,
                        "INTERN",
                        "ONSITE",
                        "HCMC",
                        null,
                        null,
                        "VND",
                        false,
                        null,
                        "JD",
                        "RECRUITMENT",
                        List.of("AppSec"),
                        resolved);
        var pub = dao.publicMetadata(meta);
        assertThat(pub.provenance().isEmpty()).isTrue();
        assertThat(pub.closedBookPolicy()).isEqualTo(new ClosedBookPolicy(60, 2, 2));
    }

    @Test
    void authoringAllowsClosedBookPolicyInsideProvenanceAndRejectsOutOfRangeValues() {
        ScenarioDao dao = mock(ScenarioDao.class);
        ScenarioReadDao readDao = mock(ScenarioReadDao.class);
        QuizTaskEvaluator quiz = mock(QuizTaskEvaluator.class);
        ActorAccess actors = mock(ActorAccess.class);
        EnterpriseAccess enterprise = mock(EnterpriseAccess.class);
        DeliverableValidator validator = mock(DeliverableValidator.class);
        FileAssetService files = mock(FileAssetService.class);
        AuditWriter audit = mock(AuditWriter.class);

        var service =
                new ScenarioAuthoringServiceImpl(
                        dao, readDao, quiz, actors, enterprise, validator, files, audit);

        var hrActor = new Actor(9L, "hr@jobvibe.test", "HR", "ENTERPRISE", 0, 0);
        when(actors.lock(9L)).thenReturn(hrActor);
        when(actors.requireId(9L)).thenReturn(hrActor);
        when(enterprise.mine(9L))
                .thenReturn(
                        new EnterpriseAccess.Membership(
                                "12", "SecCorp", "VERIFIED", "ACTIVE", "ACTIVE", true, 1, 1));

        var prov =
                CoreValues.tree(
                        Map.of(
                                "schemaVersion",
                                1,
                                "origin",
                                "ORIGINAL",
                                "license",
                                "Proprietary",
                                "reviewedByUserId",
                                "9",
                                "reviewedAt",
                                Instant.now().minusSeconds(60).toString(),
                                "closedBookPolicy",
                                Map.of(
                                        "timeLimitMinutes",
                                        50,
                                        "maxInterruptions",
                                        4,
                                        "maxAttempts",
                                        1)));
        var badMeta =
                new Metadata(
                        "Security Quiz",
                        "Security Engineer",
                        "SECURITY",
                        "Summary",
                        "Intro",
                        "Objectives",
                        "INTERMEDIATE",
                        45,
                        CoreValues.tree(Map.of()),
                        prov,
                        false,
                        "INTERN",
                        "ONSITE",
                        "HCMC",
                        null,
                        null,
                        "VND",
                        false,
                        null,
                        "JD",
                        "RECRUITMENT",
                        List.of(),
                        new ClosedBookPolicy(2, 4, 1));
        var existingVersion =
                new Version(
                        "400",
                        "80",
                        "12",
                        1,
                        "DRAFT",
                        "AVAILABLE",
                        1L,
                        1L,
                        "h",
                        badMeta,
                        List.of(
                                new Task(
                                        "501",
                                        1,
                                        "Task 1",
                                        "Context",
                                        "Instructions",
                                        true,
                                        CoreValues.tree(Map.of()),
                                        List.of(
                                                new Definition(
                                                        "601",
                                                        1,
                                                        "Solution",
                                                        "TEXT",
                                                        true,
                                                        CoreValues.tree(Map.of()))),
                                        List.of(),
                                        List.of(),
                                        null)),
                        null,
                        "sec-quiz");
        when(dao.ownedVersion(400L, 12L, false)).thenReturn(existingVersion);
        when(dao.version(400L, true)).thenReturn(existingVersion);
        when(dao.version(400L, false)).thenReturn(existingVersion);
        when(dao.skills()).thenReturn(List.of());

        assertThatThrownBy(
                        () ->
                                service.update(
                                        9L,
                                        400L,
                                        1L,
                                        new Draft(badMeta, existingVersion.tasks(), null)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("5 and 240");

        var goodMeta =
                new Metadata(
                        "Security Quiz",
                        "Security Engineer",
                        "SECURITY",
                        "Summary",
                        "Intro",
                        "Objectives",
                        "INTERMEDIATE",
                        45,
                        CoreValues.tree(Map.of()),
                        prov,
                        false,
                        "INTERN",
                        "ONSITE",
                        "HCMC",
                        null,
                        null,
                        "VND",
                        false,
                        null,
                        "JD",
                        "RECRUITMENT",
                        List.of(),
                        new ClosedBookPolicy(50, 4, 1));
        service.update(9L, 400L, 1L, new Draft(goodMeta, existingVersion.tasks(), null));
        verify(dao).metadata(400L, goodMeta);
    }
}
