package edu.hcmute.careersim.system.migration;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Credential;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.CvEdit;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Edit;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Project;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Section;
import edu.hcmute.careersim.identity.dto.IdentityContracts;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Profile;
import edu.hcmute.careersim.identity.service.CandidateProfileService;
import edu.hcmute.careersim.identity.service.IdentityService;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Finalize;
import edu.hcmute.careersim.simulation.dto.ScenarioContracts.Item;
import edu.hcmute.careersim.simulation.service.EnrollmentService;
import edu.hcmute.careersim.simulation.service.TaskSubmissionService;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "app.core-v2-enabled=true",
            "app.legacy-write-enabled=false",
            "app.ai.provider=disabled",
            "app.syn.cleanup-enabled=false",
            "server.servlet.session.cookie.secure=false"
        })
@Testcontainers
class Wave8PackBTalentDiscoveryIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> PG =
            new PostgreSQLContainer<>(
                    DockerImageName.parse("pgvector/pgvector:0.8.2-pg17")
                            .asCompatibleSubstituteFor("postgres"));

    @TempDir static Path storage;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", PG::getUsername);
        r.add("spring.datasource.password", PG::getPassword);
        r.add("spring.flyway.user", PG::getUsername);
        r.add("spring.flyway.password", PG::getPassword);
        r.add("app.storage.root", () -> storage.toString());
    }

    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired CandidateProfileService profiles;
    @Autowired IdentityService identity;
    @Autowired EnrollmentService enrollments;
    @Autowired TaskSubmissionService submissions;

    @Test
    void optInTalentDiscoveryRespectsPrivacyFlagsJdMatchInviteAntiSpamAndPublicInlineCv()
            throws Exception {
        String pass = "JobVibePackB!2026";
        var entAccA =
                identity.register(
                        new IdentityContracts.Registration(
                                "hr-a-packb@jobvibe.test",
                                pass,
                                "HR Company A",
                                "ENTERPRISE",
                                "PackB Tech Corp"));
        var entAccB =
                identity.register(
                        new IdentityContracts.Registration(
                                "hr-b-packb@jobvibe.test",
                                pass,
                                "HR Company B",
                                "ENTERPRISE",
                                "Foreign Corp"));
        long entUserA = Long.parseLong(entAccA.id());
        long entUserB = Long.parseLong(entAccB.id());
        long entIdA = approveEnterprise(entUserA);
        long entIdB = approveEnterprise(entUserB);

        var privAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "private-packb@jobvibe.test",
                                pass,
                                "Private Secret Student",
                                "STUDENT",
                                null));
        var pubAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "public-packb@jobvibe.test",
                                pass,
                                "Public Talent Star",
                                "STUDENT",
                                null));
        var maskedAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "masked-packb@jobvibe.test",
                                pass,
                                "Public Masked Student",
                                "STUDENT",
                                null));
        long privateStudent = Long.parseLong(privAcc.id());
        long publicStudent = Long.parseLong(pubAcc.id());
        long maskedStudent = Long.parseLong(maskedAcc.id());

        long openScenarioA =
                createScenario(
                        entIdA,
                        "packb-java-intern",
                        "Java Backend Intern",
                        "AVAILABLE",
                        "PUBLISHED",
                        "[\"Java\",\"Spring Boot\",\"PostgreSQL\"]",
                        Instant.now().plusSeconds(7 * 86_400L));
        long expiredScenarioA =
                createScenario(
                        entIdA,
                        "packb-expired-role",
                        "Expired Java Role",
                        "AVAILABLE",
                        "PUBLISHED",
                        "[\"Java\"]",
                        Instant.now().minusSeconds(2 * 86_400L));
        long archivedScenarioA =
                createScenario(
                        entIdA,
                        "packb-archived-role",
                        "Archived Role",
                        "ARCHIVED",
                        "PUBLISHED",
                        "[\"Java\"]",
                        null);
        long foreignScenarioB =
                createScenario(
                        entIdB,
                        "packb-foreign-role",
                        "Foreign Java Role",
                        "AVAILABLE",
                        "PUBLISHED",
                        "[\"Java\"]",
                        Instant.now().plusSeconds(7 * 86_400L));

        HttpClient guest = client();
        HttpClient privStudentHttp = login("private-packb@jobvibe.test", pass);
        HttpClient pubStudentHttp = login("public-packb@jobvibe.test", pass);
        HttpClient hrAHttp = login("hr-a-packb@jobvibe.test", pass);
        HttpClient hrBHttp = login("hr-b-packb@jobvibe.test", pass);

        // Private student keeps public_key = NULL + private phone + private CV -> MUST NEVER appear
        String privateFileId =
                uploadPdf(privStudentHttp, "private_only_cv.pdf", buildPdf("Private CV"));
        var privOwner = profiles.mine(privateStudent);
        profiles.update(
                privateStudent,
                privOwner.details().revision(),
                privOwner.education().path("revision").asLong(0L),
                new Edit(
                        "Private Secret Student",
                        "Hidden Engineer",
                        "Private about",
                        List.of("Java"),
                        List.of(),
                        new Profile(
                                "HCMUTE",
                                "University",
                                (short) 2027,
                                "CS",
                                null,
                                CoreValues.tree(List.of())),
                        null,
                        null,
                        false,
                        true,
                        true,
                        "Ho Chi Minh",
                        "private-secret@jobvibe.test",
                        true,
                        List.of(),
                        "0999888777"));
        profiles.addCv(privateStudent, new CvEdit("PRIVATE_SECRET_CV", privateFileId, true, true));

        // Public opt-in student 1: show_activity=true, show_quizzes=true, 1 shared CV + 1 hidden CV
        // + practiced skill
        String pubVisibleFileId =
                uploadPdf(pubStudentHttp, "public_talent_cv.pdf", buildPdf("Minh Backend CV"));
        String pubPrivateFileId =
                uploadPdf(pubStudentHttp, "unshared_draft_cv.pdf", buildPdf("Secret Draft CV"));
        var pubOwner0 = profiles.mine(publicStudent);
        var pubUpdated =
                profiles.update(
                        publicStudent,
                        pubOwner0.details().revision(),
                        pubOwner0.education().path("revision").asLong(0L),
                        new Edit(
                                "Public Talent Star",
                                "Java & Spring Boot Backend Intern",
                                "Passionate about backend APIs",
                                List.of("Java", "PostgreSQL"),
                                List.of(
                                        new Project(
                                                "Order Service",
                                                "Built REST APIs with Spring Boot")),
                                new Profile(
                                        "HCMUTE",
                                        "University",
                                        (short) 2027,
                                        "Software Engineering",
                                        null,
                                        CoreValues.tree(List.of("Backend"))),
                                null,
                                null,
                                true,
                                true,
                                true,
                                "Ho Chi Minh City",
                                "public-private-email@jobvibe.test",
                                false,
                                List.of(),
                                "0901112233"));
        var visibleCv =
                profiles.addCv(
                        publicStudent,
                        new CvEdit("SHARED_BACKEND_CV", pubVisibleFileId, true, true));
        profiles.addCv(
                publicStudent, new CvEdit("UNSHARED_DRAFT_CV", pubPrivateFileId, false, false));

        // Give publicStudent AND maskedStudent verified practiced skills
        seedSubstantivePracticedSkill(entIdA, publicStudent, "Spring Boot");
        seedSubstantivePracticedSkill(entIdB, maskedStudent, "HiddenSkillX");

        // Opt-in maskedStudent keeps show_activity=false, show_quizzes=false
        var masked0 = profiles.mine(maskedStudent);
        var maskedUpdated =
                profiles.update(
                        maskedStudent,
                        masked0.details().revision(),
                        masked0.education().path("revision").asLong(0L),
                        new Edit(
                                "Public Masked Student",
                                "Frontend Learner",
                                "React and CSS",
                                List.of("React"),
                                List.of(),
                                new Profile(
                                        "UIT",
                                        "Bachelor",
                                        (short) 2026,
                                        "IT",
                                        null,
                                        CoreValues.tree(List.of("Frontend"))),
                                null,
                                null,
                                true,
                                false,
                                false,
                                "Ha Noi",
                                "masked-private@jobvibe.test",
                                false,
                                List.of(),
                                "0904445566"));

        UUID publicKey1 = pubUpdated.details().publicKey();
        UUID maskedKey = maskedUpdated.details().publicKey();
        assertThat(publicKey1).isNotNull();
        assertThat(maskedKey).isNotNull();

        // 1) Auth checks: guest 401, student 403
        assertThat(send(guest, "GET", "/v2/enterprise/talent-discovery", null).statusCode())
                .isEqualTo(401);
        assertThat(
                        send(pubStudentHttp, "GET", "/v2/enterprise/talent-discovery", null)
                                .statusCode())
                .isEqualTo(403);

        // 2) Mode 1 Free Discovery: excludes private student + private fields, enforces
        // show_activity & is_visible
        var freeResp = send(hrAHttp, "GET", "/v2/enterprise/talent-discovery", null);
        assertThat(freeResp.statusCode()).as(freeResp.body()).isEqualTo(200);
        String freeBody = freeResp.body();
        assertThat(freeBody)
                .doesNotContain(
                        "Private Secret Student",
                        "PRIVATE_SECRET_CV",
                        "UNSHARED_DRAFT_CV",
                        "HiddenSkillX",
                        "private-secret@jobvibe.test",
                        "public-private-email@jobvibe.test",
                        "0999888777",
                        "0901112233",
                        "0904445566");

        JsonNode freeData = json.readTree(freeBody).path("data");
        assertThat(freeData.path("mode").asText()).isEqualTo("FREE_BROWSE");
        assertThat(freeData.path("openJobs").size()).isEqualTo(2);
        JsonNode openJobEntry = null;
        for (JsonNode jobNode : freeData.path("openJobs")) {
            if (Long.toString(openScenarioA).equals(jobNode.path("scenarioId").asText())) {
                openJobEntry = jobNode;
            }
        }
        assertThat(openJobEntry).isNotNull();
        assertThat(openJobEntry.path("requiredSkillCount").asInt()).isEqualTo(3);
        assertThat(openJobEntry.path("applicationDeadline").asText()).isNotBlank();
        assertThat(freeData.path("openJobs").toString())
                .doesNotContain("Expired Java Role", "Archived Role", "Foreign Java Role");
        assertThat(freeData.path("items").toString())
                .contains(publicKey1.toString(), maskedKey.toString());

        // Synonym-aware free search: "postgres" matches PostgreSQL on publicStudent; "java" omits
        // React-only maskedStudent
        var postgresSearch =
                send(hrAHttp, "GET", "/v2/enterprise/talent-discovery?q=postgres", null);
        assertThat(postgresSearch.statusCode()).isEqualTo(200);
        assertThat(json.readTree(postgresSearch.body()).path("data").path("items").size())
                .isEqualTo(1);
        assertThat(
                        json.readTree(postgresSearch.body())
                                .path("data")
                                .path("items")
                                .get(0)
                                .path("publicKey")
                                .asText())
                .isEqualTo(publicKey1.toString());

        JsonNode starCard = findCard(freeData.path("items"), publicKey1.toString());
        assertThat(starCard.path("practicedSkills").toString()).contains("Spring Boot");
        assertThat(starCard.path("sharedCvs").size()).isEqualTo(1);
        assertThat(starCard.path("sharedCvs").get(0).path("title").asText())
                .isEqualTo("SHARED_BACKEND_CV");

        JsonNode maskedCard = findCard(freeData.path("items"), maskedKey.toString());
        assertThat(maskedCard.path("practicedSkills").size()).isZero();
        assertThat(maskedCard.path("completedExperienceCount").asInt()).isZero();
        assertThat(maskedCard.path("completedQuizTypes").size()).isZero();

        // 3) Mode 2 JD Match with owned scenario + foreign enterprise scenario block (403)
        var matchResp =
                send(
                        hrAHttp,
                        "GET",
                        "/v2/enterprise/talent-discovery?scenarioId="
                                + openScenarioA
                                + "&sort=match_desc",
                        null);
        assertThat(matchResp.statusCode()).isEqualTo(200);
        JsonNode matchData = json.readTree(matchResp.body()).path("data");
        assertThat(matchData.path("mode").asText()).isEqualTo("JD_MATCH");
        assertThat(matchData.path("items").get(0).path("publicKey").asText())
                .isEqualTo(publicKey1.toString());
        JsonNode topMatch = matchData.path("items").get(0).path("match");
        assertThat(topMatch.path("matchPercent").asInt())
                .isGreaterThan(
                        matchData.path("items").get(1).path("match").path("matchPercent").asInt());
        JsonNode breakdown = topMatch.path("breakdown");
        assertThat(
                        breakdown.path("skillScore").asInt()
                                + breakdown.path("contextScore").asInt()
                                + breakdown.path("readinessScore").asInt())
                .isEqualTo(topMatch.path("matchPercent").asInt());
        assertThat(breakdown.path("skillMax").asInt()).isEqualTo(50);
        assertThat(breakdown.path("contextMax").asInt()).isEqualTo(25);
        assertThat(breakdown.path("readinessMax").asInt()).isEqualTo(25);
        assertThat(breakdown.path("qualificationMax").asInt()).isEqualTo(15);
        assertThat(breakdown.path("distinctionsMax").asInt()).isEqualTo(10);
        assertThat(
                        breakdown.path("qualificationScore").asInt()
                                + breakdown.path("distinctionsScore").asInt())
                .isEqualTo(breakdown.path("readinessScore").asInt());

        // Closed or expired scenario -> 409 CONFLICT on JD Match AND Invite
        assertThat(
                        send(
                                        hrAHttp,
                                        "GET",
                                        "/v2/enterprise/talent-discovery?scenarioId="
                                                + archivedScenarioA,
                                        null)
                                .statusCode())
                .isEqualTo(409);
        assertThat(
                        send(
                                        hrAHttp,
                                        "GET",
                                        "/v2/enterprise/talent-discovery?scenarioId="
                                                + expiredScenarioA,
                                        null)
                                .statusCode())
                .isEqualTo(409);
        assertThat(
                        send(
                                        hrAHttp,
                                        "POST",
                                        "/v2/enterprise/talent-discovery/" + publicKey1 + "/invite",
                                        Map.of("scenarioId", Long.toString(expiredScenarioA)))
                                .statusCode())
                .isEqualTo(409);

        // Enterprise B cannot match against Enterprise A's scenario (403)
        assertThat(
                        send(
                                        hrBHttp,
                                        "GET",
                                        "/v2/enterprise/talent-discovery?scenarioId="
                                                + openScenarioA,
                                        null)
                                .statusCode())
                .isEqualTo(403);

        // 4) Invite flow with 900-char HR template + student in-app notification + inbox +
        // duplicate 409 + archived 409 + private 404
        String richTemplateMessage =
                "Dear Public Talent Star, we are excited to invite you to interview for Java Backend Intern at PackB Tech Corp. "
                        + "A".repeat(780);
        var inviteResp =
                send(
                        hrAHttp,
                        "POST",
                        "/v2/enterprise/talent-discovery/" + publicKey1 + "/invite",
                        Map.of(
                                "scenarioId",
                                Long.toString(openScenarioA),
                                "message",
                                richTemplateMessage));
        assertThat(inviteResp.statusCode()).as(inviteResp.body()).isEqualTo(200);
        assertThat(json.readTree(inviteResp.body()).path("data").path("invited").asBoolean())
                .isTrue();

        // Student sees invite in Notification Bell AND Employer Responses Inbox (including
        // scenarioSlug)
        var notifResp = send(pubStudentHttp, "GET", "/v2/me/notifications", null);
        assertThat(notifResp.statusCode()).isEqualTo(200);
        assertThat(notifResp.body()).contains("APPLICATION_INVITE", "PackB Tech Corp");

        var inboxResp = send(pubStudentHttp, "GET", "/v2/me/recruitment/invitations", null);
        assertThat(inboxResp.statusCode()).isEqualTo(200);
        assertThat(inboxResp.body()).contains("INVITED", "PackB Tech Corp", "packb-java-intern");

        // Duplicate invite within 7 days -> 409 CONFLICT
        assertThat(
                        send(
                                        hrAHttp,
                                        "POST",
                                        "/v2/enterprise/talent-discovery/" + publicKey1 + "/invite",
                                        Map.of("scenarioId", Long.toString(openScenarioA)))
                                .statusCode())
                .isEqualTo(409);

        // Enterprise A sees invitedForSelectedJob=true while Enterprise B sees false
        var matchAfterInviteA =
                send(
                        hrAHttp,
                        "GET",
                        "/v2/enterprise/talent-discovery?scenarioId=" + openScenarioA,
                        null);
        assertThat(
                        findCard(
                                        json.readTree(matchAfterInviteA.body())
                                                .path("data")
                                                .path("items"),
                                        publicKey1.toString())
                                .path("invitedForSelectedJob")
                                .asBoolean())
                .isTrue();
        var foreignDiscoveryB =
                send(
                        hrBHttp,
                        "GET",
                        "/v2/enterprise/talent-discovery?scenarioId=" + foreignScenarioB,
                        null);
        assertThat(
                        findCard(
                                        json.readTree(foreignDiscoveryB.body())
                                                .path("data")
                                                .path("items"),
                                        publicKey1.toString())
                                .path("invitedForSelectedJob")
                                .asBoolean())
                .isFalse();

        // Archived scenario -> 409 CONFLICT; random UUID -> 404 NOT_FOUND
        assertThat(
                        send(
                                        hrAHttp,
                                        "POST",
                                        "/v2/enterprise/talent-discovery/" + publicKey1 + "/invite",
                                        Map.of("scenarioId", Long.toString(archivedScenarioA)))
                                .statusCode())
                .isEqualTo(409);
        assertThat(
                        send(
                                        hrAHttp,
                                        "POST",
                                        "/v2/enterprise/talent-discovery/"
                                                + UUID.randomUUID()
                                                + "/invite",
                                        Map.of("scenarioId", Long.toString(openScenarioA)))
                                .statusCode())
                .isEqualTo(404);

        // 5) Public CV inline preview vs attachment download (including iframe security headers)
        var inlineResp =
                send(
                        guest,
                        "GET",
                        "/v2/public/candidate-profiles/"
                                + publicKey1
                                + "/cvs/"
                                + visibleCv.id()
                                + "?inline=true",
                        null);
        assertThat(inlineResp.statusCode()).isEqualTo(200);
        assertThat(inlineResp.headers().firstValue("Content-Disposition").orElse(""))
                .startsWith("inline;");
        assertThat(inlineResp.headers().firstValue("Content-Type").orElse(""))
                .contains("application/pdf");
        assertThat(inlineResp.headers().firstValue("X-Frame-Options").orElse(""))
                .isEqualTo("SAMEORIGIN");
        assertThat(inlineResp.headers().firstValue("Content-Security-Policy").orElse(""))
                .isEqualTo("default-src 'self'; object-src 'self'; frame-ancestors 'self'");

        var attachResp =
                send(
                        guest,
                        "GET",
                        "/v2/public/candidate-profiles/" + publicKey1 + "/cvs/" + visibleCv.id(),
                        null);
        assertThat(attachResp.statusCode()).isEqualTo(200);
        assertThat(attachResp.headers().firstValue("Content-Disposition").orElse(""))
                .startsWith("attachment;");
        assertThat(attachResp.headers().firstValue("X-Frame-Options").orElse("")).isEqualTo("DENY");
        assertThat(attachResp.headers().firstValue("Content-Security-Policy").orElse(""))
                .isEqualTo("default-src 'none'; frame-ancestors 'none'");

        var explicitFalseResp =
                send(
                        guest,
                        "GET",
                        "/v2/public/candidate-profiles/"
                                + publicKey1
                                + "/cvs/"
                                + visibleCv.id()
                                + "?inline=false",
                        null);
        assertThat(explicitFalseResp.statusCode()).isEqualTo(200);
        assertThat(explicitFalseResp.headers().firstValue("Content-Disposition").orElse(""))
                .startsWith("attachment;");
        assertThat(explicitFalseResp.headers().firstValue("X-Frame-Options").orElse(""))
                .isEqualTo("DENY");

        // 6) ProfileLinks HTTP validation (422 on javascript:) + extra_sections isolation + null
        // preservation + QuizHighlights privacy toggle on PG17
        seedCompletedRiasecAttempt(publicStudent, "[\"I\",\"R\",\"A\"]");
        var ownerBefore =
                json.readTree(send(pubStudentHttp, "GET", "/v2/me/candidate-profile", null).body())
                        .path("data");
        long profRev = ownerBefore.path("details").path("revision").asLong();
        long eduRev = ownerBefore.path("education").path("revision").asLong();
        Map<String, String> revHeaders =
                Map.of(
                        "If-Match",
                        Long.toString(profRev),
                        "X-Education-Revision",
                        Long.toString(eduRev));

        var badLinkEdit =
                new Edit(
                        "Public Talent Star",
                        "Java & Spring Boot Backend Intern",
                        "Passionate about backend APIs",
                        List.of("Java", "PostgreSQL"),
                        List.of(new Project("Order Service", "Built REST APIs with Spring Boot")),
                        new Profile(
                                "HCMUTE",
                                "University",
                                (short) 2027,
                                "Software Engineering",
                                null,
                                CoreValues.tree(List.of("Backend"))),
                        null,
                        null,
                        true,
                        true,
                        true,
                        "Ho Chi Minh City",
                        "public-private-email@jobvibe.test",
                        false,
                        List.of(new Section("Achievements", "Dean List 2026")),
                        "0901112233",
                        List.of(new ProfileLink("Bad", "javascript:alert(1)", "website")));
        assertThat(
                        send(
                                        pubStudentHttp,
                                        "PUT",
                                        "/v2/me/candidate-profile",
                                        badLinkEdit,
                                        revHeaders)
                                .statusCode())
                .isEqualTo(422);

        var badCredentialEdit =
                new Edit(
                        "Public Talent Star",
                        "Java & Spring Boot Backend Intern",
                        "Passionate about backend APIs",
                        List.of("Java", "PostgreSQL"),
                        List.of(new Project("Order Service", "Built REST APIs with Spring Boot")),
                        new Profile(
                                "HCMUTE",
                                "University",
                                (short) 2027,
                                "Software Engineering",
                                null,
                                CoreValues.tree(List.of("Backend"))),
                        null,
                        null,
                        true,
                        true,
                        true,
                        "Ho Chi Minh City",
                        "public-private-email@jobvibe.test",
                        false,
                        List.of(new Section("Achievements", "Dean List 2026")),
                        "0901112233",
                        null,
                        List.of(
                                new Credential(
                                        "Unsafe Award",
                                        "Org",
                                        "2026",
                                        "AWARD",
                                        "javascript:alert(9)")));
        assertThat(
                        send(
                                        pubStudentHttp,
                                        "PUT",
                                        "/v2/me/candidate-profile",
                                        badCredentialEdit,
                                        revHeaders)
                                .statusCode())
                .isEqualTo(422);

        var goodLinkEdit =
                new Edit(
                        "Public Talent Star",
                        "Java & Spring Boot Backend Intern",
                        "Passionate about backend APIs",
                        List.of("Java", "PostgreSQL"),
                        List.of(new Project("Order Service", "Built REST APIs with Spring Boot")),
                        new Profile(
                                "HCMUTE",
                                "University",
                                (short) 2027,
                                "Software Engineering",
                                null,
                                CoreValues.tree(List.of("Backend"))),
                        null,
                        null,
                        true,
                        true,
                        true,
                        "Ho Chi Minh City",
                        "public-private-email@jobvibe.test",
                        false,
                        List.of(new Section("Achievements", "Dean List 2026")),
                        "0901112233",
                        List.of(
                                new ProfileLink(
                                        "GitHub", "https://github.com/talentstar", "GitHub"),
                                new ProfileLink(
                                        "Portfolio", "https://talentstar.dev", "portfolio")),
                        List.of(
                                new Credential(
                                        "AWS Certified Developer",
                                        "Amazon Web Services",
                                        "2026",
                                        "CERTIFICATION",
                                        "https://aws.amazon.com/verify"),
                                new Credential(
                                        "Valedictorian Scholarship",
                                        "HCMUTE",
                                        "2026",
                                        "SCHOLARSHIP",
                                        "")));
        var updatedProfileResp =
                send(pubStudentHttp, "PUT", "/v2/me/candidate-profile", goodLinkEdit, revHeaders);
        assertThat(updatedProfileResp.statusCode()).as(updatedProfileResp.body()).isEqualTo(200);
        JsonNode updatedDetails =
                json.readTree(updatedProfileResp.body()).path("data").path("details");
        assertThat(updatedDetails.path("links")).hasSize(2);
        assertThat(updatedDetails.path("links").get(0).path("platform").asText())
                .isEqualTo("github");
        assertThat(updatedDetails.path("credentials")).hasSize(2);
        assertThat(updatedDetails.path("credentials").get(1).path("kind").asText())
                .isEqualTo("SCHOLARSHIP");
        assertThat(updatedDetails.path("extraSections")).hasSize(1);
        assertThat(updatedDetails.path("extraSections").toString())
                .doesNotContain("PROFILE_LINKS", "PROFILE_CREDENTIALS");

        // Legacy Edit with links=null & credentials=null preserves BOTH stored buckets!
        long revAfterLinks = updatedDetails.path("revision").asLong();
        long eduRevAfterLinks =
                json.readTree(updatedProfileResp.body())
                        .path("data")
                        .path("education")
                        .path("revision")
                        .asLong();
        var preserveEdit =
                new Edit(
                        "Public Talent Star",
                        "Java & Spring Boot Backend Intern",
                        "Passionate about backend APIs",
                        List.of("Java", "PostgreSQL"),
                        List.of(new Project("Order Service", "Built REST APIs with Spring Boot")),
                        new Profile(
                                "HCMUTE",
                                "University",
                                (short) 2027,
                                "Software Engineering",
                                null,
                                CoreValues.tree(List.of("Backend"))),
                        null,
                        null,
                        true,
                        true,
                        true,
                        "Ho Chi Minh City",
                        "public-private-email@jobvibe.test",
                        false,
                        null,
                        "0901112233");
        var preservedResp =
                send(
                        pubStudentHttp,
                        "PUT",
                        "/v2/me/candidate-profile",
                        preserveEdit,
                        Map.of(
                                "If-Match",
                                Long.toString(revAfterLinks),
                                "X-Education-Revision",
                                Long.toString(eduRevAfterLinks)));
        assertThat(preservedResp.statusCode()).isEqualTo(200);
        assertThat(json.readTree(preservedResp.body()).path("data").path("details").path("links"))
                .hasSize(2);
        assertThat(
                        json.readTree(preservedResp.body())
                                .path("data")
                                .path("details")
                                .path("credentials"))
                .hasSize(2);

        // Public profile returns links & credentials (without internal buckets in extraSections)
        // AND real quizHighlights
        var publicShown =
                json.readTree(
                                send(
                                                guest,
                                                "GET",
                                                "/v2/public/candidate-profiles/" + publicKey1,
                                                null)
                                        .body())
                        .path("data");
        assertThat(publicShown.path("links")).hasSize(2);
        assertThat(publicShown.path("credentials")).hasSize(2);
        assertThat(publicShown.path("extraSections")).hasSize(1);
        assertThat(publicShown.path("extraSections").toString())
                .doesNotContain("PROFILE_LINKS", "PROFILE_CREDENTIALS");
        assertThat(publicShown.path("quizHighlights")).hasSize(1);
        assertThat(publicShown.path("quizHighlights").get(0).path("typeCode").asText())
                .isEqualTo("RIASEC");
        assertThat(publicShown.path("quizHighlights").get(0).path("headline").asText())
                .isEqualTo("I · R · A");
        assertThat(publicShown.path("quizHighlights").get(0).path("summary").asText())
                .contains("Investigative");

        // Turning showQuizzes=false hides quizHighlights on public profile
        long revHideQuiz =
                json.readTree(preservedResp.body())
                        .path("data")
                        .path("details")
                        .path("revision")
                        .asLong();
        long eduRevHideQuiz =
                json.readTree(preservedResp.body())
                        .path("data")
                        .path("education")
                        .path("revision")
                        .asLong();
        var hideQuizEdit =
                new Edit(
                        "Public Talent Star",
                        "Java & Spring Boot Backend Intern",
                        "Passionate about backend APIs",
                        List.of("Java", "PostgreSQL"),
                        List.of(new Project("Order Service", "Built REST APIs with Spring Boot")),
                        new Profile(
                                "HCMUTE",
                                "University",
                                (short) 2027,
                                "Software Engineering",
                                null,
                                CoreValues.tree(List.of("Backend"))),
                        null,
                        null,
                        true,
                        true,
                        false,
                        "Ho Chi Minh City",
                        "public-private-email@jobvibe.test",
                        false,
                        null,
                        "0901112233");
        assertThat(
                        send(
                                        pubStudentHttp,
                                        "PUT",
                                        "/v2/me/candidate-profile",
                                        hideQuizEdit,
                                        Map.of(
                                                "If-Match",
                                                Long.toString(revHideQuiz),
                                                "X-Education-Revision",
                                                Long.toString(eduRevHideQuiz)))
                                .statusCode())
                .isEqualTo(200);
        var publicHiddenQuiz =
                json.readTree(
                                send(
                                                guest,
                                                "GET",
                                                "/v2/public/candidate-profiles/" + publicKey1,
                                                null)
                                        .body())
                        .path("data");
        assertThat(publicHiddenQuiz.path("quizHighlights").size()).isZero();

        // 7) Profile + Default/Visible Shared CV PDF text as primary matching basis (0 Job Explore)
        var cvOnlyAcc =
                identity.register(
                        new IdentityContracts.Registration(
                                "cvonly-packb@jobvibe.test",
                                pass,
                                "Khoa CV Primary",
                                "STUDENT",
                                null));
        long cvOnlyStudent = Long.parseLong(cvOnlyAcc.id());
        HttpClient cvOnlyHttp = login("cvonly-packb@jobvibe.test", pass);
        String cvOnlyFileId =
                uploadPdf(
                        cvOnlyHttp,
                        "khoa_backend_cv.pdf",
                        buildPdf(
                                "Built Spring Boot Kubernetes and Docker microservices in Java cutting latency by 35%. GPA 3.55/4.0. Email khoa-secret@student.edu +84 912 345 678."));
        var cv0 = profiles.mine(cvOnlyStudent);
        var cvUpdated =
                profiles.update(
                        cvOnlyStudent,
                        cv0.details().revision(),
                        cv0.education().path("revision").asLong(0L),
                        new Edit(
                                "Khoa CV Primary",
                                "Backend Java Developer",
                                "Java APIs",
                                List.of("Java"),
                                List.of(),
                                new Profile(
                                        "HCMUTE",
                                        "Bachelor",
                                        (short) 2026,
                                        "Software Engineering",
                                        null,
                                        CoreValues.tree(List.of())),
                                null,
                                null,
                                true,
                                false,
                                false));
        UUID cvOnlyKey = cvUpdated.details().publicKey();
        profiles.addCv(
                cvOnlyStudent, new CvEdit("Khoa_Backend_2026.pdf", cvOnlyFileId, true, true));

        // Skill filter & synonym search find cvOnlyStudent from PDF CV bytes even with 0
        // practicedSkills!
        var k8sFilterResp =
                send(hrAHttp, "GET", "/v2/enterprise/talent-discovery?skill=Kubernetes", null);
        assertThat(k8sFilterResp.statusCode()).isEqualTo(200);
        JsonNode k8sItems = json.readTree(k8sFilterResp.body()).path("data").path("items");
        assertThat(k8sItems).hasSize(1);
        assertThat(k8sItems.get(0).path("publicKey").asText()).isEqualTo(cvOnlyKey.toString());

        var jdWithCvResp =
                send(
                        hrAHttp,
                        "GET",
                        "/v2/enterprise/talent-discovery?scenarioId=" + openScenarioA,
                        null);
        assertThat(jdWithCvResp.statusCode()).isEqualTo(200);
        JsonNode jdItems = json.readTree(jdWithCvResp.body()).path("data").path("items");
        JsonNode khoaCard = findCard(jdItems, cvOnlyKey.toString());
        assertThat(khoaCard.path("match").path("cvAnalyzed").asBoolean()).isTrue();
        assertThat(khoaCard.path("match").path("matchedSkills").toString())
                .contains("Java", "Spring Boot");
        assertThat(khoaCard.path("match").path("matchedFromCv").toString())
                .contains("Java", "Spring Boot");
        assertThat(khoaCard.path("match").path("matchedFromProfileOnly").size()).isZero();
        assertThat(khoaCard.path("match").path("summaryLine").asText())
                .contains("CV matches 2/3 JD skills");
        JsonNode khoaBreakdown = khoaCard.path("match").path("breakdown");
        assertThat(khoaBreakdown.path("skillMax").asInt()).isEqualTo(50);
        assertThat(khoaBreakdown.path("contextMax").asInt()).isEqualTo(25);
        assertThat(khoaBreakdown.path("readinessMax").asInt()).isEqualTo(25);
        assertThat(khoaBreakdown.path("qualificationMax").asInt()).isEqualTo(15);
        assertThat(khoaBreakdown.path("distinctionsMax").asInt()).isEqualTo(10);
        assertThat(khoaCard.path("match").path("standoutSignals").toString())
                .contains("GPA 3.55 / 4.0", "Quantified project impact");
        assertThat(khoaCard.path("match").path("cvHighlights")).isNotEmpty();
        assertThat(khoaCard.path("match").path("cvHighlights").toString())
                .contains("Spring Boot")
                .doesNotContain("khoa-secret@student.edu", "912 345 678");
        assertThat(khoaCard.path("match").path("jdHighlights")).isNotEmpty();
        assertThat(
                        khoaBreakdown.path("skillScore").asInt()
                                + khoaBreakdown.path("contextScore").asInt()
                                + khoaBreakdown.path("qualificationScore").asInt()
                                + khoaBreakdown.path("distinctionsScore").asInt())
                .isEqualTo(khoaCard.path("match").path("matchPercent").asInt());

        // Repeat search leverages in-memory CV cache cleanly and yields identical ATS score
        var cachedRepeatResp =
                send(
                        hrAHttp,
                        "GET",
                        "/v2/enterprise/talent-discovery?scenarioId=" + openScenarioA,
                        null);
        assertThat(cachedRepeatResp.statusCode()).isEqualTo(200);
        assertThat(
                        findCard(
                                        json.readTree(cachedRepeatResp.body())
                                                .path("data")
                                                .path("items"),
                                        cvOnlyKey.toString())
                                .path("match")
                                .path("matchPercent")
                                .asInt())
                .isEqualTo(khoaCard.path("match").path("matchPercent").asInt());

        JsonNode starJdCard = findCard(jdItems, publicKey1.toString());
        assertThat(starJdCard.path("links")).hasSize(2);
        assertThat(starJdCard.path("links").get(0).path("url").asText())
                .isEqualTo("https://github.com/talentstar");
    }

    private void seedCompletedRiasecAttempt(long studentId, String topDimensionsJson) {
        Long versionId =
                jdbc
                        .query(
                                """
                                SELECT v.id
                                FROM public.assessment_type t
                                JOIN public.assessment_version v ON v.id = t.active_version_id
                                WHERE t.code = 'RIASEC'
                                LIMIT 1
                                """,
                                (r, n) -> r.getLong(1))
                        .stream()
                        .findFirst()
                        .orElseGet(
                                () -> {
                                    Long typeId =
                                            jdbc
                                                    .query(
                                                            "SELECT id FROM public.assessment_type WHERE code = 'RIASEC'",
                                                            (r, n) -> r.getLong(1))
                                                    .stream()
                                                    .findFirst()
                                                    .orElseGet(
                                                            () ->
                                                                    jdbc.queryForObject(
                                                                            "INSERT INTO public.assessment_type(code, name, status) VALUES ('RIASEC', 'RIASEC', 'ACTIVE') RETURNING id",
                                                                            Long.class));
                                    long vid =
                                            jdbc.queryForObject(
                                                    """
                                                    INSERT INTO public.assessment_version(
                                                        assessment_type_id, version_number, status, evaluator_key,
                                                        evaluator_version, scoring_config, content_hash, published_at
                                                    ) VALUES (?, 1, 'DRAFT', 'riasec-sum', '1', '{}'::jsonb, ?, NULL)
                                                    RETURNING id
                                                    """,
                                                    Long.class,
                                                    typeId,
                                                    "c".repeat(64));
                                    jdbc.update(
                                            "UPDATE public.assessment_version SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP WHERE id = ?",
                                            vid);
                                    jdbc.update(
                                            "UPDATE public.assessment_type SET active_version_id = ? WHERE id = ?",
                                            vid,
                                            typeId);
                                    return vid;
                                });
        long attemptId =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.assessment_attempt(
                            student_id, assessment_version_id, status, start_request_id, submitted_at, final_payload_hash
                        ) VALUES (?, ?, 'SUBMITTED', ?, CURRENT_TIMESTAMP, ?)
                        RETURNING id
                        """,
                        Long.class,
                        studentId,
                        versionId,
                        UUID.randomUUID(),
                        "d".repeat(64));
        jdbc.update(
                """
                INSERT INTO public.assessment_result(
                    attempt_id, result_data, evaluator_key, evaluator_version, input_hash
                ) VALUES (?, (?::jsonb), 'riasec-sum', '1', ?)
                """,
                attemptId,
                "{\"topDimensions\":" + topDimensionsJson + "}",
                "e".repeat(64));
    }

    private String baseUrl() {
        return "http://127.0.0.1:" + port + "/api";
    }

    private static JsonNode findCard(JsonNode items, String publicKey) {
        for (JsonNode n : items) {
            if (publicKey.equals(n.path("publicKey").asText())) {
                return n;
            }
        }
        throw new AssertionError("Missing card for publicKey " + publicKey);
    }

    private long approveEnterprise(long repUserId) {
        long entId =
                jdbc.queryForObject(
                        "SELECT enterprise_id FROM public.enterprise_representative WHERE user_id = ?",
                        Long.class,
                        repUserId);
        jdbc.update(
                "UPDATE public.enterprise SET verification_status = 'VERIFIED', publishing_status = 'ENABLED' WHERE id = ?",
                entId);
        jdbc.update(
                "UPDATE public.enterprise_representative SET membership_status = 'ACTIVE', publishing_permission = true WHERE user_id = ?",
                repUserId);
        return entId;
    }

    private long createScenario(
            long entId,
            String slug,
            String title,
            String availability,
            String versionStatus,
            String skillsJson,
            Instant applicationDeadline) {
        long scenarioId =
                jdbc.queryForObject(
                        "INSERT INTO public.scenario(enterprise_id,slug,availability_status) VALUES (?,?,'ARCHIVED') RETURNING id",
                        Long.class,
                        entId,
                        slug);
        long versionId =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.scenario_version(
                            scenario_id,version_number,status,title,target_role,career_track,
                            summary,introduction,learning_objectives,difficulty,estimated_minutes,
                            provenance,experience_mode,skills_json,application_deadline
                        ) VALUES (?,1,'DRAFT',?,?,'BACKEND','Summary','Intro','Objectives','INTERMEDIATE',45,'{}','RECRUITMENT',?::jsonb,?)
                        RETURNING id
                        """,
                        Long.class,
                        scenarioId,
                        title,
                        title,
                        skillsJson,
                        applicationDeadline == null
                                ? null
                                : java.sql.Timestamp.from(applicationDeadline));
        jdbc.update(
                "INSERT INTO public.scenario_learning_policy(scenario_version_id,policy_version,progression_mode,scoring_schema_version) VALUES (?,'ordered-review/1','ORDERED_SELF_REVIEW','1')",
                versionId);
        long taskId =
                jdbc.queryForObject(
                        "INSERT INTO public.simulation_task(scenario_version_id,position,title,workplace_context,instructions,required) VALUES (?,1,'Backend Challenge','Context','Deliver backend module',true) RETURNING id",
                        Long.class,
                        versionId);
        jdbc.update(
                "INSERT INTO public.task_learning_policy(task_id,task_type) VALUES (?,'TEXT')",
                taskId);
        if ("PUBLISHED".equals(versionStatus)) {
            jdbc.update(
                    "UPDATE public.scenario_version SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, content_hash = ? WHERE id = ?",
                    "a".repeat(64),
                    versionId);
        }
        jdbc.update(
                "UPDATE public.scenario SET current_version_id = ?, availability_status = ? WHERE id = ?",
                versionId,
                availability,
                scenarioId);
        return scenarioId;
    }

    private void seedSubstantivePracticedSkill(long entId, long studentId, String skillName) {
        long scenarioId =
                jdbc.queryForObject(
                        "INSERT INTO public.scenario(enterprise_id,slug,availability_status) VALUES (?,?,'ARCHIVED') RETURNING id",
                        Long.class,
                        entId,
                        "skill-sim-"
                                + studentId
                                + "-"
                                + UUID.randomUUID().toString().substring(0, 6));
        long versionId =
                jdbc.queryForObject(
                        """
                        INSERT INTO public.scenario_version(
                            scenario_id,version_number,status,title,target_role,career_track,
                            summary,introduction,learning_objectives,difficulty,estimated_minutes,
                            provenance,experience_mode
                        ) VALUES (?,1,'DRAFT','Skill Simulation','Backend Developer','BACKEND','Summary','Intro','Obj','INTERMEDIATE',45,'{}','EXPLORATION')
                        RETURNING id
                        """,
                        Long.class,
                        scenarioId);
        jdbc.update(
                "INSERT INTO public.scenario_learning_policy(scenario_version_id,policy_version,progression_mode,scoring_schema_version) VALUES (?,'ordered-review/1','ORDERED_SELF_REVIEW','1')",
                versionId);
        long taskId =
                jdbc.queryForObject(
                        "INSERT INTO public.simulation_task(scenario_version_id,position,title,workplace_context,instructions,required) VALUES (?,1,'Build API','Context','Write REST API handler',true) RETURNING id",
                        Long.class,
                        versionId);
        jdbc.update(
                "INSERT INTO public.task_learning_policy(task_id,task_type) VALUES (?,'TEXT')",
                taskId);
        long defId =
                jdbc.queryForObject(
                        "INSERT INTO public.task_deliverable_definition(task_id,position,name,format,required,validation_config) VALUES (?,1,'Implementation','TEXT',true,'{\"minLength\":5}'::jsonb) RETURNING id",
                        Long.class,
                        taskId);
        String skillCode =
                "skill-" + skillName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-");
        jdbc.update(
                "INSERT INTO public.career_skill(code,name,status) VALUES (?,?,'ACTIVE') ON CONFLICT (code) DO NOTHING",
                skillCode,
                skillName);
        long skillId =
                jdbc.queryForObject(
                        "SELECT id FROM public.career_skill WHERE code = ?", Long.class, skillCode);
        jdbc.update(
                "INSERT INTO public.task_skill(task_id,skill_id,skill_name_snapshot) VALUES (?,?,?)",
                taskId,
                skillId,
                skillName);

        jdbc.update(
                "UPDATE public.scenario_version SET status = 'PUBLISHED', published_at = CURRENT_TIMESTAMP, content_hash = ? WHERE id = ?",
                "b".repeat(64),
                versionId);
        jdbc.update(
                "UPDATE public.scenario SET current_version_id = ?, availability_status = 'AVAILABLE' WHERE id = ?",
                versionId,
                scenarioId);

        var enr = enrollments.enroll(studentId, versionId);
        long eid = Long.parseLong(enr.id());
        submissions.finalizeTask(
                studentId,
                eid,
                taskId,
                0L,
                new Finalize(
                        UUID.randomUUID(),
                        List.of(
                                new Item(
                                        Long.toString(defId),
                                        "Implemented Spring Boot controller with PostgreSQL repository and integration tests.",
                                        null,
                                        null,
                                        null))));
    }

    private String uploadPdf(HttpClient http, String filename, byte[] bytes) throws Exception {
        String[] csrf = fetchCsrf(http);
        String boundary = "----JobVibePackB" + UUID.randomUUID();
        var baos = new ByteArrayOutputStream();
        baos.write(
                ("--"
                                + boundary
                                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\""
                                + filename
                                + "\"\r\nContent-Type: application/pdf\r\n\r\n")
                        .getBytes(StandardCharsets.UTF_8));
        baos.write(bytes);
        baos.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        var req =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + "/v2/files"))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(15))
                        .header(csrf[0], csrf[1])
                        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                        .POST(HttpRequest.BodyPublishers.ofByteArray(baos.toByteArray()))
                        .build();
        var resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        assertThat(resp.statusCode()).as(resp.body()).isEqualTo(200);
        return json.readTree(resp.body()).path("data").path("id").asText();
    }

    private static byte[] buildPdf(String line) throws IOException {
        try (PDDocument doc = new PDDocument();
                var out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (var stream = new PDPageContentStream(doc, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(60, 720);
                stream.showText(line);
                stream.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }

    private HttpClient client() {
        return HttpClient.newBuilder()
                .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    private HttpClient login(String email, String password) throws Exception {
        HttpClient http = client();
        var resp =
                send(http, "POST", "/v2/auth/login", new IdentityContracts.Login(email, password));
        assertThat(resp.statusCode()).as(resp.body()).isEqualTo(200);
        return http;
    }

    private String[] fetchCsrf(HttpClient http) throws Exception {
        var req =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + "/v2/auth/csrf"))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(10))
                        .GET()
                        .build();
        var resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        JsonNode data = json.readTree(resp.body()).path("data");
        return new String[] {
            data.path("headerName").asText("X-CSRF-TOKEN"), data.path("token").asText("")
        };
    }

    private HttpResponse<String> send(HttpClient http, String method, String path, Object body)
            throws Exception {
        return send(http, method, path, body, Map.of());
    }

    private HttpResponse<String> send(
            HttpClient http,
            String method,
            String path,
            Object body,
            Map<String, String> extraHeaders)
            throws Exception {
        String payload = body == null ? null : json.writeValueAsString(body);
        var builder =
                HttpRequest.newBuilder()
                        .uri(URI.create(baseUrl() + path))
                        .header("Origin", "http://127.0.0.1:" + port)
                        .timeout(Duration.ofSeconds(15));
        if (!"GET".equalsIgnoreCase(method)) {
            String[] csrf = fetchCsrf(http);
            builder.header(csrf[0], csrf[1]);
        }
        if (extraHeaders != null) {
            extraHeaders.forEach(builder::header);
        }
        if (payload != null) {
            builder.header("Content-Type", "application/json");
        }
        builder.method(
                method,
                payload == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8));
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
}
