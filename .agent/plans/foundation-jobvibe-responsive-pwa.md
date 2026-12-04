# JobVibe responsive web and PWA

Approved package for implementation on 2026-12-03. Hân owns the request and will review the demo with the team.

## Scope and acceptance

- Foundation Baseline v1 S3/S7 and DESIGN §4/§8. Exercise the existing login, quiz, catalog and simulation flows (current UC-02–05), profiles and Enterprise Analytics (existing UC-11/13). This is a presentation and browser-delivery change.
- From 320 CSS px through desktop, the page fits the viewport. Search, forms, tabs, dialogs and pagination remain usable. Wide analytics tables scroll within a labeled region. Test safe areas, landscape, zoom and keyboard access.
- The production build supplies an installable manifest with JobVibe icons and standalone launch. Supported browsers can install through their native UI.
- Visited installations show an offline explanation on a failed page navigation. Retry opens the same route. Only a fixed set of public PWA resources goes in Cache Storage. API responses, PDFs, user uploads and dynamic HTML stay outside the cache. The normal browser handles online API calls, scoring, uploads, auth and SSE.
- A new worker activates after old tabs/windows close, preserving active form state during an update. The worker and app entry point are revalidated by the static server.
- Preserve existing roles, ownership, API contract, database, AI paths and course scope. Public hosting and full offline work are deferred.

## Flow and responsibilities

Browser opens the existing Nginx/React shell. The production entry registers the worker and the browser reads the manifest. CSS and presentation components adapt the existing views. The worker owns only the offline explanation and its static resources. Network access resumes through the original route on retry. The native installation menu remains available where supported.

## Verification

Run frontend check, backend verify, and Compose validation. Use an isolated synthetic stack for Chromium and WebKit viewport and interaction checks. Check the manifest, registration, offline/reconnect, Cache Storage allowlist and worker update lifecycle independently. Results and pending device checks are tracked in the [verification report](../reports/jobvibe-responsive-pwa-verification.md).
