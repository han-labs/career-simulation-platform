# UC-02 local account entry

JobVibe's 8080 gateway serves the SPA and is healthy. The account page redirects existing sessions to Home, and concurrent session/provider reads can compete for the shared gateway limit. Keep ordinary sign-in, OAuth, session isolation and pending simulation navigation intact.

- A direct authenticated visit shows the current account and allows sign-out or navigation. A newly authenticated actor follows the existing redirect.
- Coalesce identical startup reads within one account generation. An initial anonymous session check is expected. A lost established session must still invalidate private UI. Show the existing rate-limit message when the account lookup receives 429.
- Verify anonymous entry, password sign-in, direct signed-in entry and logout through 8080. Use focused frontend checks for account generation and cross-route sign-in.
- Identify and stop verified historical JobVibe UAT stacks without removing containers or volumes. Keep other Compose projects outside the maintenance scope.

## Verification

89 focused tests passed. The frontend image was rebuilt and the existing 8080 gateway was restarted. Edge and WebKit both verified anonymous access, one session/provider startup read each, password sign-in, direct signed-in Account, and sign-out. Both runs completed without HTTP 429. The four historical verification stacks were stopped by their exact Compose project labels.
