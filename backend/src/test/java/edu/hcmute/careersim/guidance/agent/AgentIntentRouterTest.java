package edu.hcmute.careersim.guidance.agent;

import static org.assertj.core.api.Assertions.assertThat;

import edu.hcmute.careersim.guidance.agent.domain.AgentIntentRouter;
import edu.hcmute.careersim.guidance.agent.domain.AgentIntentRouter.Intent;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AgentIntentRouterTest {

    @Test
    void classifiesEnglishAndVietnameseLiveDataQueriesAccurately() {
        assertThat(AgentIntentRouter.classify("Which jobs have I applied to and their status?"))
                .isEqualTo(Intent.PERSONAL_APPLICATIONS);
        assertThat(AgentIntentRouter.classify("Trạng thái các đơn ứng tuyển gần nhất của tôi"))
                .isEqualTo(Intent.PERSONAL_APPLICATIONS);
        assertThat(AgentIntentRouter.classify("trang thai don ung tuyen da nop"))
                .isEqualTo(Intent.PERSONAL_APPLICATIONS);

        assertThat(AgentIntentRouter.classify("Recommend matching backend jobs for my profile"))
                .isEqualTo(Intent.JOB_RECOMMENDATIONS);
        assertThat(AgentIntentRouter.classify("Gợi ý việc làm phù hợp với hồ sơ của em"))
                .isEqualTo(Intent.JOB_RECOMMENDATIONS);

        assertThat(AgentIntentRouter.classify("Analyze my profile and CV skills"))
                .isEqualTo(Intent.PERSONAL_PROFILE);
        assertThat(AgentIntentRouter.classify("Hồ sơ của tôi hiện có kỹ năng nào?"))
                .isEqualTo(Intent.PERSONAL_PROFILE);

        assertThat(AgentIntentRouter.classify("Show my RIASEC quiz assessment results"))
                .isEqualTo(Intent.PERSONAL_ASSESSMENTS);
        assertThat(AgentIntentRouter.classify("Kết quả bài trắc nghiệm nghề nghiệp của mình"))
                .isEqualTo(Intent.PERSONAL_ASSESSMENTS);

        assertThat(AgentIntentRouter.classify("What is my progress on completed tasks?"))
                .isEqualTo(Intent.SIMULATION_EVIDENCE);
        assertThat(AgentIntentRouter.classify("Tiến độ bài trải nghiệm mô phỏng của tôi"))
                .isEqualTo(Intent.SIMULATION_EVIDENCE);

        assertThat(AgentIntentRouter.classify("Xin chào Jobi, cảm ơn bạn!"))
                .isEqualTo(Intent.GENERAL);
        assertThat(AgentIntentRouter.classify("Explain what microservices are"))
                .isEqualTo(Intent.GENERAL);
    }

    @Test
    void requiresLiveToolOnlyWhenAppropriateToolIsEnabledAndSupportsProfileFallback() {
        Set<String> allTools =
                Set.of(
                        "kb.search",
                        "assessment.lookup",
                        "simulation.explore",
                        "simulation.myEvidence",
                        "profile.me",
                        "jobs.recommend");

        assertThat(AgentIntentRouter.requiresLiveTool("Check my application status", allTools))
                .contains("simulation.myEvidence");
        assertThat(AgentIntentRouter.requiresLiveTool("Gợi ý việc làm phù hợp", allTools))
                .contains("jobs.recommend");
        assertThat(AgentIntentRouter.requiresLiveTool("Analyze my profile", allTools))
                .contains("profile.me");
        assertThat(AgentIntentRouter.requiresLiveTool("My RIASEC quiz", allTools))
                .contains("assessment.lookup");
        assertThat(AgentIntentRouter.requiresLiveTool("My simulation progress", allTools))
                .contains("simulation.myEvidence");

        // Fallback to simulation.myEvidence when profile query matches but only evidence tool is
        // enabled
        assertThat(
                        AgentIntentRouter.requiresLiveTool(
                                "Analyze my profile", Set.of("simulation.myEvidence")))
                .contains("simulation.myEvidence");

        // Never requires live tool for general chit-chat or disabled tools
        assertThat(AgentIntentRouter.requiresLiveTool("Hello!", allTools)).isEmpty();
        assertThat(
                        AgentIntentRouter.requiresLiveTool(
                                "Check my application status", Set.of("kb.search")))
                .isEmpty();
        assertThat(AgentIntentRouter.requiresLiveTool("", allTools)).isEmpty();
        assertThat(AgentIntentRouter.requiresLiveTool("Check my application status", Set.of()))
                .isEmpty();
    }
}
