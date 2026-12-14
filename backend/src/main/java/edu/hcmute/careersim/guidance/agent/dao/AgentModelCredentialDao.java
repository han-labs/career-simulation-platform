package edu.hcmute.careersim.guidance.agent.dao;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.agent-platform-enabled", havingValue = "true")
public class AgentModelCredentialDao {
    private final JdbcTemplate jdbc;

    public record Entry(UUID id, String provider, String model) {}

    public record VoiceCredential(Entry entry, byte[] encryptedKey) {}

    public List<Entry> list() {
        return jdbc.query(
                "SELECT id, provider, model_name FROM public.agent_model_credential WHERE purpose = 'CHAT' ORDER BY created_at, id",
                (rs, row) ->
                        new Entry(
                                rs.getObject("id", UUID.class),
                                rs.getString("provider"),
                                rs.getString("model_name")));
    }

    public void insert(Entry entry, byte[] encrypted, long actor) {
        jdbc.update(
                """
                INSERT INTO public.agent_model_credential(id, provider, model_name, encrypted_key, created_by)
                VALUES (?, ?, ?, ?, ?)
                """,
                entry.id(),
                entry.provider(),
                entry.model(),
                encrypted,
                actor);
    }

    public void lockVoiceSelection() {
        jdbc.update(
                "INSERT INTO public.agent_voice_selection(singleton, credential_id) VALUES (true, NULL) ON CONFLICT (singleton) DO NOTHING");
        jdbc.queryForObject(
                "SELECT singleton FROM public.agent_voice_selection FOR UPDATE", Boolean.class);
    }

    public Optional<VoiceCredential> findVoice(String provider) {
        return voiceCredential("AND c.provider = ?", provider);
    }

    public Optional<VoiceCredential> activeVoice() {
        return voiceCredential(
                "AND c.id = (SELECT credential_id FROM public.agent_voice_selection)");
    }

    private Optional<VoiceCredential> voiceCredential(String predicate, Object... args) {
        return jdbc
                .query(
                        "SELECT id, provider, model_name, encrypted_key FROM public.agent_model_credential c WHERE purpose = 'VOICE' "
                                + predicate,
                        (rs, row) ->
                                new VoiceCredential(
                                        new Entry(
                                                rs.getObject("id", UUID.class),
                                                rs.getString("provider"),
                                                rs.getString("model_name")),
                                        rs.getBytes("encrypted_key")),
                        args)
                .stream()
                .findFirst();
    }

    public void saveVoice(Entry entry, byte[] encrypted, long actor) {
        jdbc.update(
                """
                INSERT INTO public.agent_model_credential(id, provider, model_name, encrypted_key, created_by, purpose)
                VALUES (?, ?, ?, ?, ?, 'VOICE')
                ON CONFLICT (id) DO UPDATE SET model_name=EXCLUDED.model_name,
                    encrypted_key=EXCLUDED.encrypted_key, created_by=EXCLUDED.created_by
                """,
                entry.id(),
                entry.provider(),
                entry.model(),
                encrypted,
                actor);
        jdbc.update("UPDATE public.agent_voice_selection SET credential_id = ?", entry.id());
    }

    public Optional<Entry> find(UUID id, String provider) {
        return jdbc
                .query(
                        """
                SELECT model_name FROM public.agent_model_credential WHERE id = ? AND provider = ? AND purpose = 'CHAT'
                """,
                        (rs, row) -> new Entry(id, provider, rs.getString("model_name")),
                        id,
                        provider)
                .stream()
                .findFirst();
    }

    public void rotate(Entry entry, byte[] encrypted) {
        jdbc.update(
                """
                UPDATE public.agent_model_credential SET encrypted_key = ?
                WHERE id = ? AND provider = ? AND model_name = ? AND purpose = 'CHAT'
                """,
                encrypted,
                entry.id(),
                entry.provider(),
                entry.model());
    }

    public Optional<byte[]> encryptedKey(Entry entry) {
        return jdbc
                .query(
                        """
                SELECT encrypted_key FROM public.agent_model_credential
                WHERE id = ? AND provider = ? AND model_name = ? AND purpose = 'CHAT'
                """,
                        (rs, row) -> rs.getBytes("encrypted_key"),
                        entry.id(),
                        entry.provider(),
                        entry.model())
                .stream()
                .findFirst();
    }
}
