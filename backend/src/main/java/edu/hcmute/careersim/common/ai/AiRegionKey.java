package edu.hcmute.careersim.common.ai;

import java.util.List;
import java.util.Set;

/** Canonical functional AI region keys and validation constants shared across backend modules. */
public final class AiRegionKey {
    public static final String JOBI_AGENT = "JOBI_AGENT";
    public static final String ENTERPRISE_JD_GENERATOR = "ENTERPRISE_JD_GENERATOR";
    public static final String HR_FIT_EVALUATION = "HR_FIT_EVALUATION";
    public static final String JOBI_VOICE = "JOBI_VOICE";
    public static final String CAREER_GUIDANCE = "CAREER_GUIDANCE";

    public static final List<String> ALL =
            List.of(
                    JOBI_AGENT,
                    ENTERPRISE_JD_GENERATOR,
                    HR_FIT_EVALUATION,
                    JOBI_VOICE,
                    CAREER_GUIDANCE);

    public static final Set<String> AGENT_BUILDER_MANAGED = Set.of(JOBI_AGENT, JOBI_VOICE);

    public static final Set<String> VALID_PROVIDERS =
            Set.of("SYSTEM_DEFAULT", "GEMINI", "OPENAI", "GROQ", "DISABLED");

    private AiRegionKey() {}

    public static String managedBy(String regionKey) {
        return AGENT_BUILDER_MANAGED.contains(regionKey) ? "AGENT_BUILDER" : "REGION_CONFIG";
    }
}
