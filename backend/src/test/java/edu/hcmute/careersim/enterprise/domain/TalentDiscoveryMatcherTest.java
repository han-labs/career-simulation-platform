package edu.hcmute.careersim.enterprise.domain;

import static org.assertj.core.api.Assertions.assertThat;

import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.CompareSnippet;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.MatchSummary;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SelectedJob;
import edu.hcmute.careersim.enterprise.dto.EnterpriseTalentDiscoveryContracts.SharedCvRef;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.Credential;
import edu.hcmute.careersim.identity.dto.CandidateProfileContracts.ProfileLink;
import java.util.List;
import org.junit.jupiter.api.Test;

class TalentDiscoveryMatcherTest {

    @Test
    void zeroMatchedSkillsCapsScoreAt28AndNeverProducesGoodOrStrongFitTier() {
        SelectedJob backendJob =
                new SelectedJob(
                        "10",
                        "Junior Backend Developer",
                        "Junior Backend Developer",
                        "BACKEND",
                        List.of("Java", "Spring Boot", "PostgreSQL", "Docker"),
                        """
                        Build scalable Java and Spring Boot microservices with PostgreSQL.
                        Nice to have: Redis caching.
                        Location: Ho Chi Minh City.
                        3rd/4th-year CS students welcome.
                        """);

        MatchSummary summary =
                TalentDiscoveryMatcher.evaluateMatch(
                        backendJob,
                        List.of("Figma", "Illustrator"),
                        List.of("UI Design"),
                        2,
                        List.of(new SharedCvRef("1", "Design_CV.pdf")),
                        "Senior UI/UX Designer & Product Lead",
                        "Designed SaaS workflows and conducted user research in Ho Chi Minh City.",
                        "Software Engineering",
                        "Bachelor",
                        List.of("Redesigned checkout flow reducing drop-off by 35% for 20k users"),
                        List.of(new ProfileLink("Portfolio", "https://github.com/designer", "web")),
                        List.of(
                                new Credential(
                                        "IELTS 8.0 Academic",
                                        "British Council",
                                        "2026",
                                        "CERTIFICATION",
                                        ""),
                                new Credential(
                                        "1st Prize Design Hackathon", "VNU", "2026", "AWARD", "")),
                        """
                        EDUCATION: B.Sc Software Engineering, Ho Chi Minh City, GPA 3.92/4.0.
                        EXPERIENCE: UI/UX Intern improved conversion by 40% across 15k users.
                        HONORS: 1st Prize Design Hackathon 2026; AWS Cloud Practitioner; IELTS 8.0.
                        PORTFOLIO: https://github.com/designer/ui-showcase
                        """);

        assertThat(summary.matchedSkills()).isEmpty();
        assertThat(summary.niceToHaveMatched()).isEmpty();
        assertThat(summary.matchPercent()).isLessThanOrEqualTo(28);
        assertThat(summary.fitTier()).isEqualTo("EXPLORING");
        assertThat(summary.fitTier()).isNotIn("GOOD_FIT", "STRONG_MATCH");
        assertThat(
                        summary.breakdown().qualificationScore()
                                + summary.breakdown().distinctionsScore())
                .isEqualTo(summary.breakdown().readinessScore());
        assertThat(
                        summary.breakdown().skillScore()
                                + summary.breakdown().contextScore()
                                + summary.breakdown().readinessScore())
                .isEqualTo(summary.matchPercent());
    }

    @Test
    void bonusOnlyMatchWithoutRequiredSkillsRemainsExploringTier() {
        SelectedJob job =
                new SelectedJob(
                        "11",
                        "Java Backend Engineer",
                        "Java Backend Engineer",
                        "BACKEND",
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        """
                        Required: Java, Spring Boot, PostgreSQL microservices.
                        Nice to have: Redis, Docker, Kubernetes.
                        """);

        MatchSummary summary =
                TalentDiscoveryMatcher.evaluateMatch(
                        job,
                        List.of("Docker", "Redis", "Kubernetes"),
                        List.of("Docker"),
                        1,
                        List.of(new SharedCvRef("2", "Ops_CV.pdf")),
                        "Infrastructure Intern",
                        "Operated Docker and Redis staging clusters.",
                        "Computer Science",
                        "Bachelor",
                        List.of("Automated container rollout reducing deploy time by 50%"),
                        List.of(),
                        List.of(new Credential("CKA", "CNCF", "2026", "CERTIFICATION", "")),
                        "Experience managing Docker containers, Redis cache, and Kubernetes clusters. GPA 3.7/4.0.");

        assertThat(summary.matchedSkills()).isEmpty();
        assertThat(summary.niceToHaveMatched()).contains("Docker", "Redis", "Kubernetes");
        assertThat(summary.fitTier()).isEqualTo("EXPLORING");
        assertThat(summary.matchPercent()).isLessThan(50);
    }

    @Test
    void wordBoundariesPreventGitMatchingGithubComAndChiMatchingHoChiMinhCity() {
        SelectedJob job =
                new SelectedJob(
                        "12",
                        "Backend Engineer Intern",
                        "Backend Engineer Intern",
                        "BACKEND",
                        List.of("Java", "Git", "CI/CD"),
                        """
                        Work location: Ho Chi Minh City.
                        Requirements: Java microservices, Git workflow, and CI/CD pipelines.
                        """);

        MatchSummary noGitCv =
                TalentDiscoveryMatcher.evaluateMatch(
                        job,
                        List.of("Java"),
                        List.of(),
                        0,
                        List.of(new SharedCvRef("3", "Java_CV.pdf")),
                        "Java Backend Intern",
                        "Built Java APIs in Ho Chi Minh City.",
                        "Software Engineering",
                        "Bachelor",
                        List.of(),
                        List.of(),
                        List.of(),
                        """
                        Location: Ho Chi Minh City, Vietnam.
                        Portfolio: https://github.com/student/my-git-project
                        Core skills: Built Java backend services for e-commerce orders.
                        """);

        assertThat(noGitCv.matchedSkills()).containsExactly("Java");
        assertThat(noGitCv.missingSkills()).containsExactly("Git", "CI/CD");

        List<String> cvMatchedTerms =
                noGitCv.cvHighlights().stream().flatMap(s -> s.matchedTerms().stream()).toList();
        assertThat(cvMatchedTerms)
                .noneMatch(
                        t ->
                                t.equalsIgnoreCase("Git")
                                        || t.equalsIgnoreCase("Chi")
                                        || t.equalsIgnoreCase("CI")
                                        || t.equalsIgnoreCase("CI/CD")
                                        || t.equalsIgnoreCase("City")
                                        || t.equalsIgnoreCase("Minh"));
        List<String> jdMatchedTerms =
                noGitCv.jdHighlights().stream().flatMap(s -> s.matchedTerms().stream()).toList();
        assertThat(jdMatchedTerms)
                .noneMatch(
                        t ->
                                t.equalsIgnoreCase("Chi")
                                        || t.equalsIgnoreCase("City")
                                        || t.equalsIgnoreCase("Minh")
                                        || t.equalsIgnoreCase("Ho"));

        MatchSummary explicitGitCv =
                TalentDiscoveryMatcher.evaluateMatch(
                        job,
                        List.of("Java"),
                        List.of(),
                        0,
                        List.of(new SharedCvRef("3b", "Explicit_Git_CV.pdf")),
                        "Java Backend Intern",
                        "",
                        "Software Engineering",
                        "Bachelor",
                        List.of(),
                        List.of(),
                        List.of(),
                        "Core skills: Java, Git workflow, and CI/CD pipelines. Location: Ho Chi Minh City.");
        assertThat(explicitGitCv.matchedSkills()).contains("Java", "Git", "CI/CD");
    }

    @Test
    void multiWordSkillsDeduplicateSubTokensLikeSpringBootAndRestApi() {
        SelectedJob job =
                new SelectedJob(
                        "13",
                        "Java Spring Boot Developer",
                        "Java Spring Boot Developer",
                        "BACKEND",
                        List.of("Spring Boot", "REST API", "PostgreSQL"),
                        """
                        Design Spring Boot microservices exposing REST API endpoints backed by PostgreSQL.
                        """);

        MatchSummary match =
                TalentDiscoveryMatcher.evaluateMatch(
                        job,
                        List.of("Spring Boot", "REST API", "PostgreSQL"),
                        List.of(),
                        0,
                        List.of(new SharedCvRef("4", "Backend_CV.pdf")),
                        "Backend Engineer",
                        "",
                        "Computer Science",
                        "Bachelor",
                        List.of(),
                        List.of(),
                        List.of(),
                        "Delivered production Spring Boot and REST API services using PostgreSQL.");

        assertThat(match.jdHighlights()).isNotEmpty();
        assertThat(match.cvHighlights()).isNotEmpty();

        CompareSnippet cvSnip = match.cvHighlights().get(0);
        assertThat(cvSnip.matchedTerms()).contains("Spring Boot", "REST API", "PostgreSQL");
        assertThat(cvSnip.matchedTerms())
                .doesNotContain("Spring", "spring", "Boot", "boot", "REST", "rest", "API", "api");

        CompareSnippet jdSnip = match.jdHighlights().get(0);
        assertThat(jdSnip.matchedTerms()).contains("Spring Boot", "REST API", "PostgreSQL");
        assertThat(jdSnip.matchedTerms())
                .doesNotContain("Spring", "spring", "Boot", "boot", "REST", "rest", "API", "api");
    }

    @Test
    void snippetSlicingPreservesOrdinalsDotNetAndSnapsStartToWordOrSentenceBoundary() {
        SelectedJob job =
                new SelectedJob(
                        "14",
                        "Fullstack .NET & Java Intern",
                        "Fullstack .NET & Java Intern",
                        "BACKEND",
                        List.of("Java", "Spring Boot", ".NET"),
                        """
                        - 3rd/4th-year Computer Science student building Java and Spring Boot services
                        .NET Core backend services with SQL Server and Redis caching
                        """);

        String longSingleSentenceParagraph =
                "Academic background covering distributed algorithms, operating systems internals, database query optimization, compiler design, computer networking labs, UI prototyping, student club mentorship, and capstone delivery for Java and Spring Boot microservices with PostgreSQL";

        MatchSummary match =
                TalentDiscoveryMatcher.evaluateMatch(
                        job,
                        List.of("Java", "Spring Boot", ".NET"),
                        List.of(),
                        0,
                        List.of(new SharedCvRef("5", "Ordinal_CV.pdf")),
                        "3rd/4th-year SE student",
                        "",
                        "Computer Science",
                        "Bachelor",
                        List.of(),
                        List.of(),
                        List.of(),
                        "- 3rd/4th-year Computer Science student experienced in Java and Spring Boot.\n"
                                + ".NET Core and Spring Boot developer.\n"
                                + longSingleSentenceParagraph);

        List<String> allTexts =
                java.util.stream.Stream.concat(
                                match.jdHighlights().stream(), match.cvHighlights().stream())
                        .map(CompareSnippet::text)
                        .toList();

        assertThat(allTexts)
                .anyMatch(t -> t.startsWith("3rd/4th-year"))
                .anyMatch(t -> t.startsWith(".NET"))
                .noneMatch(t -> t.startsWith("rd/4th-year"))
                .noneMatch(t -> t.startsWith("NET "));

        CompareSnippet longWindow =
                match.cvHighlights().stream()
                        .filter(
                                s ->
                                        s.text().contains("microservices")
                                                || s.text().contains("Java"))
                        .filter(s -> s.text().startsWith("…"))
                        .findFirst()
                        .orElse(null);
        if (longWindow != null) {
            String afterEllipsis = longWindow.text().substring(1);
            assertThat(afterEllipsis).isNotEmpty();
            // Must start on a complete word present in the source paragraph (never mid-word).
            String firstWord = afterEllipsis.split("\\s+")[0];
            assertThat(longSingleSentenceParagraph)
                    .containsPattern("(?<=^|\\s)" + java.util.regex.Pattern.quote(firstWord));
        }
    }
}
