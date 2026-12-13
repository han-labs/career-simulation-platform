package edu.hcmute.careersim.guidance.agent.dao;

import edu.hcmute.careersim.guidance.agent.dao.AgentModelCredentialDao.Entry;
import edu.hcmute.careersim.guidance.agent.dao.AgentModelCredentialDao.VoiceCredential;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class AgentTtsConfigDao {
    public record TtsSelection(
            String mode,
            String modelName,
            String voice,
            UUID credentialId,
            boolean reuseVoiceKey) {}

    private final JdbcTemplate jdbc;

    public TtsSelection selection() {
        return jdbc
                .query(
                        """
                SELECT mode, model_name, voice, credential_id, reuse_voice_key
                FROM public.agent_tts_selection
                WHERE singleton = true
                """,
                        (r, n) ->
                                new TtsSelection(
                                        r.getString("mode"),
                                        r.getString("model_name"),
                                        r.getString("voice"),
                                        r.getObject("credential_id", UUID.class),
                                        r.getBoolean("reuse_voice_key")))
                .stream()
                .findFirst()
                .orElse(new TtsSelection("BROWSER", "gpt-4o-mini-tts", "alloy", null, false));
    }

    public void saveSelection(
            String mode,
            String modelName,
            String voice,
            UUID credentialId,
            boolean reuseVoiceKey,
            long actorId) {
        jdbc.update(
                """
                INSERT INTO public.agent_tts_selection
                    (singleton, mode, model_name, voice, credential_id, reuse_voice_key, updated_by, updated_at)
                VALUES (true, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                ON CONFLICT (singleton) DO UPDATE SET
                    mode = excluded.mode,
                    model_name = excluded.model_name,
                    voice = excluded.voice,
                    credential_id = excluded.credential_id,
                    reuse_voice_key = excluded.reuse_voice_key,
                    updated_by = excluded.updated_by,
                    updated_at = CURRENT_TIMESTAMP
                """,
                mode,
                modelName,
                voice,
                credentialId,
                reuseVoiceKey,
                actorId);
    }

    public Optional<VoiceCredential> findOpenAiTtsCredential() {
        return jdbc
                .query(
                        """
                SELECT id, provider, model_name, encrypted_key
                FROM public.agent_model_credential
                WHERE provider = 'openai' AND purpose = 'TTS'
                """,
                        (r, n) ->
                                new VoiceCredential(
                                        new Entry(
                                                r.getObject("id", UUID.class),
                                                r.getString("provider"),
                                                r.getString("model_name")),
                                        r.getBytes("encrypted_key")))
                .stream()
                .findFirst();
    }

    public UUID upsertOpenAiTtsCredential(UUID entryId, byte[] encryptedKey, long actorId) {
        return jdbc.queryForObject(
                """
                INSERT INTO public.agent_model_credential
                    (id, provider, model_name, encrypted_key, created_by, purpose)
                VALUES (?, 'openai', 'tts', ?, ?, 'TTS')
                ON CONFLICT (provider) WHERE purpose = 'TTS' DO UPDATE SET
                    id = excluded.id,
                    encrypted_key = excluded.encrypted_key
                RETURNING id
                """,
                UUID.class,
                entryId,
                encryptedKey,
                actorId);
    }
}
