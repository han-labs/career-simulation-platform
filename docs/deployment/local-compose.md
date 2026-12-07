# JobVibe local Docker

Use Docker Desktop with Linux containers and current Compose v2. Run the
tracked script from the checkout containing the integrated JobVibe code.
PowerShell on Windows is required. Docker builds frontend, backend and the
local fixture tools.

```powershell
.\scripts\JobVibe.ps1 Start
.\scripts\JobVibe.ps1 Status
.\scripts\JobVibe.ps1 Stop
```

Open [JobVibe](http://localhost:8080). Start is also the command after an OS
restart or source update. Stop the services before shutting down when possible.
If Docker was closed directly, Start still reuses the same data volumes. It builds the specified checkout and uses its tracked
Compose file, with project `careersimfresh` by default. It waits for the gateway
and provisions the local demo and four reviewed Career Quizzes when required.
The one-off seed service uses the local database and stops after setup.
In Docker Desktop, the `careersimfresh` project groups the four JobVibe services
`gateway`, `frontend`, `backend` and `postgres`. The gateway owns port 8080.
Use the script's Status command to check this project.
User accounts, Quiz attempts and private files remain in their existing volumes
when the stack is stopped. A new clone on a different machine starts with its
own volumes and synthetic fixtures.

## Use the existing data from 8080

1. Confirm the original 8080 project is `careersimfresh` and the database and
   asset volumes are `careersimfresh_career_simulation_postgres_data` and
   `careersimfresh_career_simulation_private_assets`.
2. Reuse the original private `.env` when changing checkouts. Keep its database
   credentials and stable JWT key. The script refuses to initialize an absent
   environment file over an existing database volume.
3. Before applying new migrations, ensure a PostgreSQL dump and private asset
   backup can be restored on an isolated rehearsal stack. Keep provider flags
   disabled on copies. Match Flyway history and validate the new migrations there
   before upgrading the canonical project. If the local database applied V35/V36
   before V34 was available, Start enables Flyway out-of-order for that upgrade
   so V34 and V37 can apply without changing existing migration checksums.
4. When moving to a different checkout, verify that its build includes the
   expected migrations. From the previous owner's checkout, run
   `docker compose -p careersimfresh down` without `-v` to release the old
   containers while keeping the named volumes. Run Start from the new checkout.
   Later Start and Stop commands use the same owner, images and data volumes.

The old preview at 18087 used its own database and private asset volume. Retain
that volume or its archive for recovery. Independently initialized databases
have overlapping IDs and histories. Do not restore the preview dump on top of
the 8080 database or combine rows by ID. Synthetic demo accounts and
participation data are reproducible through Start.

## Configuration and troubleshooting

- Start creates a missing `.env` from `.env.example` and a stable random JWT
  signing key. A fresh file also gets its own PostgreSQL password. Keep the file
  private. Do not paste resolved Compose config, passwords, tokens, or backup
  contents into Git or chat.
- Admin Studio model API keys use a separate backend `AGENT_MODEL_CREDENTIAL_KEY`.
  Local Start generates it when missing. For deployment, inject 32 random bytes as
  Base64 from secret storage. Retain the same key when restoring the database so
  saved model credentials remain readable. Environment-configured models work
  without this additional secret.
- Local startup uses ordinary sign-in, `LOCAL_DEMO_MODE=false`, paired Core and
  Agent Platform flags, and loopback-only ports. Demo accounts are synthetic.
  The default local HTTP cookie setting applies to this local workflow.
  Production uses a separate deployment and HTTPS with secure cookies.
- For a one-off isolated rehearsal, operators may pass `-ProjectName` and
  `-EnvironmentFile` with separate loopback ports and volumes. This is a
  verification path, not a second day-to-day startup method.
- Run `Start` from the integrated checkout after source changes. `docker compose restart`
  reuses the current images. `docker compose ls` shows which checkout started
  `careersimfresh`.
- If an existing tab still shows the old site after Start reports JobVibe is
  ready, reload it with Ctrl+F5. The frontend asks browsers to revalidate its
  HTML on later visits. Files in `backend/target` are build output.
- Enable Google or AI privately only if needed. See [Google identity setup](../testing/google-identity.md).
- Avoid `down -v`, volume prune, Flyway clean and Flyway repair for routine
  startup. They can remove data or change migration history.

## Configure Jobi for local review

1. In **Admin Studio → AI Agents**, create an Agent with **Use Jobi setup**.
   In **Brain → Model priority**, configure a model or add a private
   connection. Test each row independently and reorder optional fallbacks from
   the same provider.
2. To attach platform help, use a Knowledge Base with embeddings configured.
   Upload the [bilingual starter](../ai/jobi-platform-guide.md), review the
   document and publish it. In Jobi's **Integrations**, select that KB and
   explicitly enable `kb.search`. Job and quiz tools read current app data.
3. Save the configuration and use **Preview** on the saved version. Try
   "Explain the job and career experience at /simulations/jobvibe-local-demo".
   Admin Preview supports the public lookup. Publish, activate for **Applicants**,
   and start a new applicant chat to try the application workflow and personal results.
4. For optional speech input, use **Voice** to configure, test and activate a
   separate Groq or OpenAI connection. See the [voice setup](../api/jobi-voice.md#enable-and-check).
