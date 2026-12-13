package edu.hcmute.careersim.guidance.agent.service;

import edu.hcmute.careersim.common.exception.*;
import edu.hcmute.careersim.guidance.agent.dao.AgentRegistryDao;
import edu.hcmute.careersim.guidance.agent.dao.ApplicantMemoryDao;
import edu.hcmute.careersim.guidance.agent.domain.AgentInputPolicy;
import edu.hcmute.careersim.guidance.agent.dto.StudentAgentContracts.MemorySettings;
import edu.hcmute.careersim.identity.access.ActorAccess;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class ApplicantMemory {
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern PREFERENCE_REQUEST =
            Pattern.compile(
                    "\\b(?:recommend|suggest|preferences?|suitable|fit|looking for|job|jobs|role|roles|career|intern|internship|fresher|junior|profile|cv|resume|skill|skills|apply|company|work mode|remote|hybrid|salary|riasec|quiz|goi y|so thich|phu hop|tim viec|tim vi tri|viec lam|thuc tap|nghe nghiep|ky nang|ho so|cong ty|lo trinh|muc tieu|uu tien)\\b");

    private final ApplicantMemoryDao dao;
    private final ActorAccess actors;
    private final AgentRegistryDao registry;

    public ApplicantMemory(ApplicantMemoryDao dao, ActorAccess actors, AgentRegistryDao registry) {
        this.dao = dao;
        this.actors = actors;
        this.registry = registry;
    }

    public MemorySettings settings(long owner, UUID agent) {
        ActorAccess.requireRole(actors.requireId(owner), "STUDENT");
        requireAgent(owner, agent);
        return read(owner, agent);
    }

    @Transactional
    public MemorySettings save(long owner, UUID agent, MemorySettings request) {
        ActorAccess.requireRole(actors.lock(owner), "STUDENT");
        requireAgent(owner, agent);
        var current = read(owner, agent);
        if (request == null || current.revision() != request.revision())
            throw new ApiException(
                    ErrorCode.CONFLICT, "Memory settings have changed. Reopen and try again.");
        boolean enabled = request.enabled();
        var next =
                new MemorySettings(
                        current.revision() + 1,
                        enabled,
                        enabled ? field(request.goal()) : "",
                        enabled ? field(request.preferredRole()) : "",
                        enabled ? field(request.preferredLocation()) : "");
        dao.save(owner, agent, next);
        return next;
    }

    public MemorySettings read(long owner, UUID agent) {
        return dao.read(owner, agent);
    }

    public static boolean relevant(String question) {
        String normalized =
                MARKS.matcher(
                                Normalizer.normalize(
                                        question.toLowerCase(Locale.ROOT), Normalizer.Form.NFD))
                        .replaceAll("")
                        .replace('đ', 'd');
        return PREFERENCE_REQUEST.matcher(normalized).find();
    }

    public static Map<String, String> context(MemorySettings settings) {
        var fields = new LinkedHashMap<String, String>();
        if (settings.enabled()) {
            if (!settings.goal().isBlank()) fields.put("goal", settings.goal());
            if (!settings.preferredRole().isBlank())
                fields.put("preferredRole", settings.preferredRole());
            if (!settings.preferredLocation().isBlank())
                fields.put("preferredLocation", settings.preferredLocation());
        }
        return fields;
    }

    private void requireAgent(long owner, UUID agent) {
        var record = registry.get(agent, false);
        String published = record.publishedConfigurationId();
        if (published == null
                || !registry.assignedConfiguration(owner, agent, UUID.fromString(published)))
            throw new NotFoundException("Agent resource unavailable.");
    }

    private String field(String value) {
        return value == null || value.isBlank() ? "" : AgentInputPolicy.minimize(value, 160);
    }
}
