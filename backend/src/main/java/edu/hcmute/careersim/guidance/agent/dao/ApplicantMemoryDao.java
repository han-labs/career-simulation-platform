package edu.hcmute.careersim.guidance.agent.dao;

import edu.hcmute.careersim.guidance.agent.dto.StudentAgentContracts.MemorySettings;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class ApplicantMemoryDao {
    private final JdbcTemplate jdbc;

    public ApplicantMemoryDao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public MemorySettings read(long owner, UUID agent) {
        return jdbc
                .query(
                        """
                SELECT revision,enabled,goal,preferred_role,preferred_location
                FROM public.agent_applicant_memory WHERE owner_user_id=? AND agent_id=?
                """,
                        (row, index) ->
                                new MemorySettings(
                                        row.getLong(1),
                                        row.getBoolean(2),
                                        row.getString(3),
                                        row.getString(4),
                                        row.getString(5)),
                        owner,
                        agent)
                .stream()
                .findFirst()
                .orElse(new MemorySettings(0, false, "", "", ""));
    }

    public void save(long owner, UUID agent, MemorySettings next) {
        jdbc.update(
                """
                INSERT INTO public.agent_applicant_memory
                    (owner_user_id, agent_id, revision, enabled, goal, preferred_role, preferred_location)
                VALUES (?,?,?,?,?,?,?)
                ON CONFLICT (owner_user_id, agent_id) DO UPDATE SET
                    revision=EXCLUDED.revision, enabled=EXCLUDED.enabled, goal=EXCLUDED.goal,
                    preferred_role=EXCLUDED.preferred_role, preferred_location=EXCLUDED.preferred_location
                """,
                owner,
                agent,
                next.revision(),
                next.enabled(),
                next.goal(),
                next.preferredRole(),
                next.preferredLocation());
    }
}
