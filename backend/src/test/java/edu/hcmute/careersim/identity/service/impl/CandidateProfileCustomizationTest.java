package edu.hcmute.careersim.identity.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.hcmute.careersim.common.exception.ApiException;
import edu.hcmute.careersim.common.exception.ErrorCode;
import edu.hcmute.careersim.common.storage.FileAssetService;
import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.identity.access.ActorAccess;
import edu.hcmute.careersim.identity.access.ActorAccess.Actor;
import edu.hcmute.careersim.identity.access.ProfileActivityAccess;
import edu.hcmute.careersim.identity.dao.CandidateProfileDao;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.*;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Account;
import edu.hcmute.careersim.identity.dto.IdentityContracts.Profile;
import edu.hcmute.careersim.identity.service.IdentityService;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class CandidateProfileCustomizationTest {
    private static final long STUDENT_ID = 42L;
    private final ObjectMapper json = new ObjectMapper();

    private CandidateProfileDao dao;
    private ActorAccess actors;
    private IdentityService identity;
    private FileAssetService files;
    private ProfileActivityAccess activity;
    private CandidateProfileServiceImpl service;

    @BeforeEach
    void setUp() {
        dao = mock(CandidateProfileDao.class);
        actors = mock(ActorAccess.class);
        identity = mock(IdentityService.class);
        files = mock(FileAssetService.class);
        activity = mock(ProfileActivityAccess.class);
        when(actors.lock(STUDENT_ID))
                .thenReturn(new Actor(STUDENT_ID, "s@jobvibe.test", "Student", "STUDENT", 0, 0));
        when(actors.requireId(STUDENT_ID))
                .thenReturn(new Actor(STUDENT_ID, "s@jobvibe.test", "Student", "STUDENT", 0, 0));
        when(identity.me(STUDENT_ID))
                .thenReturn(
                        new Account(
                                Long.toString(STUDENT_ID),
                                "s@jobvibe.test",
                                "Gia Han",
                                "STUDENT",
                                "ACTIVE",
                                1L,
                                CoreValues.tree(
                                        Map.of(
                                                "schoolName",
                                                "HCMUTE",
                                                "educationLevel",
                                                "Bachelor",
                                                "graduationYear",
                                                2026,
                                                "major",
                                                "IT")),
                                List.of()));
        service = new CandidateProfileServiceImpl(dao, actors, identity, files, activity);
    }

    @Test
    void validatesNormalizesPreservesLinksAndSeparatesReservedExtraSections() {
        UUID pubKey = UUID.fromString("12121212-1212-1212-1212-121212121212");
        Profile education = new Profile("HCMUTE", "Bachelor", (short) 2026, "IT", null, null);
        Details initial =
                new Details(
                        "Backend Intern",
                        "Builds APIs",
                        List.of("Java"),
                        List.of(),
                        null,
                        null,
                        pubKey,
                        true,
                        true,
                        1L,
                        "HCMC",
                        "",
                        false,
                        List.of(new Section("Awards", "Scholarship")),
                        "",
                        List.of());
        when(dao.get(STUDENT_ID)).thenReturn(initial);
        when(dao.cvs(STUDENT_ID)).thenReturn(List.of());

        List<ProfileLink> incomingLinks =
                List.of(
                        new ProfileLink(" GitHub ", " https://github.com/giahan ", "GitHub"),
                        new ProfileLink("HuggingFace", "https://huggingface.co/giahan", "UNKNOWN"));

        Edit editWithLinks =
                new Edit(
                        "Gia Han",
                        "Backend Intern",
                        "Builds APIs",
                        List.of("Java"),
                        List.of(),
                        education,
                        null,
                        null,
                        true,
                        true,
                        true,
                        "HCMC",
                        "",
                        false,
                        List.of(new Section("Awards", "Scholarship")),
                        "",
                        incomingLinks);

        service.update(STUDENT_ID, 1L, 1L, editWithLinks);
        ArgumentCaptor<Edit> savedCaptor = ArgumentCaptor.forClass(Edit.class);
        verify(dao)
                .save(eq(STUDENT_ID), savedCaptor.capture(), any(), any(), eq(pubKey), eq(initial));
        assertThat(savedCaptor.getValue().links())
                .containsExactly(
                        new ProfileLink("GitHub", "https://github.com/giahan", "github"),
                        new ProfileLink("HuggingFace", "https://huggingface.co/giahan", "other"));

        // Rejects javascript:, data:, missing-host URLs & >8 links
        for (String unsafeUrl :
                List.of(
                        "javascript:alert(1)",
                        "data:text/html,<script>alert(1)</script>",
                        "vbscript:msgbox(1)",
                        "file:///etc/passwd",
                        "https:///missing-host",
                        "https://github.com/has space")) {
            Edit unsafeEdit =
                    new Edit(
                            "Gia Han",
                            "Backend Intern",
                            "Builds APIs",
                            List.of("Java"),
                            List.of(),
                            education,
                            null,
                            null,
                            true,
                            true,
                            true,
                            "HCMC",
                            "",
                            false,
                            List.of(),
                            "",
                            List.of(new ProfileLink("Bad", unsafeUrl, "website")));
            assertThatThrownBy(() -> service.update(STUDENT_ID, 1L, 1L, unsafeEdit))
                    .isInstanceOfSatisfying(
                            ApiException.class,
                            ex ->
                                    assertThat(ex.getErrorCode())
                                            .isEqualTo(ErrorCode.DOMAIN_VALIDATION));
        }

        // More than 5 custom extraSections + non-empty links MUST fail validation cleanly before DB
        List<Section> sixSections =
                List.of(
                        new Section("S1", "C1"),
                        new Section("S2", "C2"),
                        new Section("S3", "C3"),
                        new Section("S4", "C4"),
                        new Section("S5", "C5"),
                        new Section("S6", "C6"));
        Edit tooManySectionsWithLinks =
                new Edit(
                        "Gia Han",
                        "Backend Intern",
                        "Builds APIs",
                        List.of("Java"),
                        List.of(),
                        education,
                        null,
                        null,
                        true,
                        true,
                        true,
                        "HCMC",
                        "",
                        false,
                        sixSections,
                        "",
                        List.of(new ProfileLink("GitHub", "https://github.com/giahan", "github")));
        assertThatThrownBy(() -> service.update(STUDENT_ID, 1L, 1L, tooManySectionsWithLinks))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.DOMAIN_VALIDATION));

        // splitExtraSections hides PROFILE_LINKS from extraSections
        String storedJson =
                """
                [
                  {"title":"Languages","content":"English"},
                  {"kind":"PROFILE_LINKS","items":[
                    {"label":"GitHub","url":"https://github.com/giahan","platform":"github"},
                    {"label":"XSS","url":"javascript:alert(1)","platform":"website"}
                  ]}
                ]
                """;
        var parsed = CandidateProfileContracts.splitExtraSections(json, storedJson);
        assertThat(parsed.sections()).containsExactly(new Section("Languages", "English"));
        assertThat(parsed.links())
                .containsExactly(new ProfileLink("GitHub", "https://github.com/giahan", "github"));
    }

    @Test
    void sharedProfileExposesQuizHighlightsOnlyWhenShowQuizzesEnabled() {
        UUID pubKey = UUID.fromString("34343434-3434-3434-3434-343434343434");
        Instant now = Instant.parse("2026-12-23T10:00:00Z");
        when(dao.sharedOwner(pubKey)).thenReturn(STUDENT_ID);
        when(dao.cvs(STUDENT_ID)).thenReturn(List.of());
        when(activity.assessmentTypes(STUDENT_ID)).thenReturn(List.of("RIASEC"));
        var highlight =
                new QuizHighlight(
                        "RIASEC",
                        "I · R · A",
                        "Investigative · Realistic · Artistic (I-R-A) — self-reported career exploration interests.",
                        now);
        when(activity.quizHighlights(STUDENT_ID)).thenReturn(List.of(highlight));

        when(dao.get(STUDENT_ID))
                .thenReturn(
                        new Details(
                                "Dev",
                                "",
                                List.of("Java"),
                                List.of(),
                                null,
                                null,
                                pubKey,
                                true,
                                true,
                                2L,
                                "",
                                "",
                                false,
                                List.of(),
                                "",
                                List.of(
                                        new ProfileLink(
                                                "GitHub", "https://github.com/giahan", "github"))));
        Published shown = service.shared(pubKey);
        assertThat(shown.quizHighlights()).containsExactly(highlight);
        assertThat(shown.links())
                .containsExactly(new ProfileLink("GitHub", "https://github.com/giahan", "github"));

        when(dao.get(STUDENT_ID))
                .thenReturn(
                        new Details(
                                "Dev",
                                "",
                                List.of("Java"),
                                List.of(),
                                null,
                                null,
                                pubKey,
                                true,
                                false,
                                3L,
                                "",
                                "",
                                false,
                                List.of(),
                                "",
                                List.of()));
        Published hidden = service.shared(pubKey);
        assertThat(hidden.completedQuizzes()).isEmpty();
        assertThat(hidden.quizHighlights()).isEmpty();
    }
}
