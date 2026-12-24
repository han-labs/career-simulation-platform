package edu.hcmute.careersim.guidance.recommendation;

import static org.assertj.core.api.Assertions.assertThat;

import edu.hcmute.careersim.common.value.CoreValues;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateJob;
import edu.hcmute.careersim.guidance.recommendation.domain.JobRecommendationEngine.CandidateSignals;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.junit.jupiter.api.Test;

class JobRecommendationEngineTest {
    private static final Instant NOW = Instant.parse("2026-12-13T10:00:00Z");

    private CandidateJob job(
            long id,
            String slug,
            String title,
            String company,
            long companyId,
            String location,
            String workMode,
            String level,
            String expMode,
            String track,
            List<String> skills,
            Instant deadline,
            Instant published) {
        return new CandidateJob(
                id,
                id * 10,
                slug,
                title,
                company,
                companyId,
                location,
                workMode,
                level,
                expMode,
                title,
                track,
                "INTERMEDIATE",
                "Work on real backend services.",
                "JD for " + title,
                skills,
                10_000_000L,
                15_000_000L,
                "VND",
                false,
                60,
                deadline,
                published,
                "RECRUITMENT".equals(expMode),
                CoreValues.tree(Map.of()));
    }

    @Test
    void
            ranksMatchingSkillsCanonicalAliasesLocationRiasecAndDemotesAlreadyAppliedAndExcludesExpired() {
        var signals =
                new CandidateSignals(
                        List.of("Java", "Spring", "Postgres", "ReactJS"),
                        "Software Engineering Intern",
                        "Built REST APIs in Spring Boot and React.",
                        List.of("Order Microservice"),
                        "Software Engineering",
                        "Bachelor",
                        2026,
                        "Ho Chi Minh City",
                        "Backend Java Intern",
                        List.of("Backend"),
                        "Experience with Docker and RESTful microservices.",
                        true,
                        List.of("I", "R"),
                        true,
                        true,
                        "Backend career",
                        "Backend Intern",
                        "TP. Hồ Chí Minh",
                        Set.of(2L),
                        Set.of(),
                        Set.of(),
                        Set.of(3L));

        var bestOpen =
                job(
                        2L,
                        "backend-java-intern",
                        "Backend Java Engineer Intern",
                        "VietCloud Systems",
                        2L,
                        "TP. Hồ Chí Minh",
                        "HYBRID",
                        "Intern",
                        "RECRUITMENT",
                        "BACKEND",
                        List.of("Java", "Spring Boot", "PostgreSQL", "Docker", "Kubernetes"),
                        NOW.plus(20, ChronoUnit.DAYS),
                        NOW.minus(3, ChronoUnit.DAYS));

        var alreadyApplied =
                job(
                        3L,
                        "applied-fullstack-role",
                        "Fullstack React Java Intern",
                        "Datacom",
                        5L,
                        "TP. Hồ Chí Minh",
                        "HYBRID",
                        "Intern",
                        "RECRUITMENT",
                        "FULLSTACK",
                        List.of("Java", "React", "PostgreSQL", "Docker"),
                        NOW.plus(20, ChronoUnit.DAYS),
                        NOW.minus(1, ChronoUnit.DAYS));

        var mismatched =
                job(
                        4L,
                        "senior-figma-ui",
                        "Senior UI/UX Designer",
                        "Design Studio",
                        9L,
                        "Hà Nội",
                        "ONSITE",
                        "Senior",
                        "CV_ONLY",
                        "DESIGN",
                        List.of("Figma", "Illustrator"),
                        NOW.plus(20, ChronoUnit.DAYS),
                        NOW.minus(40, ChronoUnit.DAYS));

        var expired =
                job(
                        5L,
                        "expired-java-intern",
                        "Expired Java Intern",
                        "Old Corp",
                        8L,
                        "TP. Hồ Chí Minh",
                        "REMOTE",
                        "Intern",
                        "RECRUITMENT",
                        "BACKEND",
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        NOW.minus(1, ChronoUnit.DAYS),
                        NOW.minus(10, ChronoUnit.DAYS));

        var ranked =
                JobRecommendationEngine.rank(
                        signals,
                        List.of(mismatched, expired, alreadyApplied, bestOpen),
                        NOW,
                        6,
                        null);

        assertThat(ranked).extracting("slug").doesNotContain("expired-java-intern");
        assertThat(ranked).hasSize(3);
        assertThat(ranked.get(0).slug()).isEqualTo("backend-java-intern");
        assertThat(ranked.get(0).fitTier()).isEqualTo("STRONG_FIT");
        assertThat(ranked.get(0).matchedSkills())
                .containsExactlyInAnyOrder("Java", "Spring Boot", "PostgreSQL", "Docker");
        assertThat(ranked.get(0).missingSkills()).containsExactly("Kubernetes");
        assertThat(ranked.get(0).alreadyApplied()).isFalse();
        assertThat(ranked.get(0).breakdown().location()).isEqualTo(100);
        // Already applied role is cleanly demoted behind unapplied openings
        assertThat(ranked.get(2).slug()).isEqualTo("applied-fullstack-role");
        assertThat(ranked.get(2).alreadyApplied()).isTrue();
    }

    @Test
    void handlesColdStartGracefullyWithoutQuizOrLocationCrash() {
        var emptySignals =
                new CandidateSignals(
                        List.of(), "", "", List.of(), "", "", null, "", "", List.of(), "", false,
                        List.of(), false, false, "", "", "", Set.of(), Set.of(), Set.of(),
                        Set.of());

        var starter =
                job(
                        10L,
                        "starter-role",
                        "QA Intern",
                        "HanRiver Digital",
                        4L,
                        "Đà Nẵng",
                        "REMOTE",
                        "Intern",
                        "RECRUITMENT",
                        "QA",
                        List.of("Playwright", "SQL"),
                        NOW.plus(30, ChronoUnit.DAYS),
                        NOW.minus(2, ChronoUnit.DAYS));

        var preview = JobRecommendationEngine.scoreSingle(emptySignals, starter, NOW);
        assertThat(preview.coldStart()).isTrue();
        assertThat(preview.matchScore()).isBetween(1, 100);
        assertThat(preview.reasons().get(0)).contains("Add skills or take a Career Quiz");
        assertThat(JobRecommendationEngine.redactPii("Contact test@example.com +84 912 345 678"))
                .doesNotContain("test@example.com", "912 345 678");
    }

    @Test
    void cvFirstSymmetryPrefersCvVerifiedSkillsAndJdContentOverlapOverProfileOnly() {
        var cvBackedSignals =
                new CandidateSignals(
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        "Backend Engineer Intern",
                        "Backend development learner",
                        List.of(),
                        "Software Engineering",
                        "Bachelor",
                        2026,
                        "TP. Hồ Chí Minh",
                        "",
                        List.of(),
                        "Built Java and Spring Boot REST microservices with PostgreSQL indexing and automated testing.",
                        true,
                        List.of(),
                        false,
                        false,
                        "",
                        "",
                        "",
                        Set.of(),
                        Set.of(),
                        Set.of(),
                        Set.of());

        var profileOnlySignals =
                new CandidateSignals(
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        "Backend Engineer Intern",
                        "Backend development learner",
                        List.of(),
                        "Software Engineering",
                        "Bachelor",
                        2026,
                        "TP. Hồ Chí Minh",
                        "",
                        List.of(),
                        "",
                        false,
                        List.of(),
                        false,
                        false,
                        "",
                        "",
                        "",
                        Set.of(),
                        Set.of(),
                        Set.of(),
                        Set.of());

        var richJdJob =
                new CandidateJob(
                        77L,
                        770L,
                        "java-microservice-intern",
                        "Java Microservice Intern",
                        "CloudCorp",
                        12L,
                        "TP. Hồ Chí Minh",
                        "HYBRID",
                        "Intern",
                        "RECRUITMENT",
                        "Backend Engineer",
                        "BACKEND",
                        "INTERMEDIATE",
                        "Backend APIs",
                        "Build REST microservices in Java and Spring Boot with PostgreSQL indexing and automated testing.",
                        List.of("Java", "Spring Boot", "PostgreSQL"),
                        10_000_000L,
                        15_000_000L,
                        "VND",
                        false,
                        60,
                        NOW.plus(20, ChronoUnit.DAYS),
                        NOW.minus(2, ChronoUnit.DAYS),
                        true,
                        CoreValues.tree(Map.of()));

        var cvPreview = JobRecommendationEngine.scoreSingle(cvBackedSignals, richJdJob, NOW);
        var profilePreview =
                JobRecommendationEngine.scoreSingle(profileOnlySignals, richJdJob, NOW);

        assertThat(cvPreview.breakdown().skill()).isGreaterThan(profilePreview.breakdown().skill());
        assertThat(cvPreview.matchScore()).isGreaterThan(profilePreview.matchScore());
        assertThat(cvPreview.matchedSkills()).containsExactly("Java", "Spring Boot", "PostgreSQL");
    }
}
