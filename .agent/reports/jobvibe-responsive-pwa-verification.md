# JobVibe responsive web and PWA verification

2026-12-04 · Working changes on base `75771b8` · [Implementation plan](../plans/foundation-jobvibe-responsive-pwa.md)

## Scope

The responsive foundation traces to Baseline v1 S3/S7 and DESIGN §4/§8. Browser verification exercises the existing UC-02–05 flows and supporting profile and analytics views. Business rules, REST contracts, authentication, Flyway and model runtimes remain as authored. Hosting decisions are deferred.

## Implementation

- Shared mobile styles improve header and menu focus, touch controls, form input sizing, task content and dialog safe areas. Analytics keeps the candidate table semantic and scrollable inside a labeled region. It uses a full-width candidate panel on small screens.
- Vite generates a worker version from the built assets and offline resources. Nginx revalidates the worker and serves the manifest as JSON. The browser registers the worker in production when the context is secure. The offline screen allows retry at the original URL.
- Cache Storage holds the offline HTML, its script and one brand icon. API requests, CVs, drafts, personalized HTML and streams use the existing network paths. A waiting worker becomes active after existing clients close.

## Evidence

- Frontend lint, 488 tests and production build passed with Core and Agent Platform enabled. Four new worker regressions cover the cache allowlist, online/offline navigation, sensitive request bypass and cache cleanup. The Vite bundle-size warning remains.
- Backend Maven verify discovered 590 tests, with 583 passed, 7 skipped and zero failures or errors. Compose configuration passed. A synthetic Docker stack built and served the frontend and returned UP from the gateway health endpoint.
- Playwright Chromium and WebKit passed 122 page/viewport layout checks at widths from 320 to 1280 CSS px. The test also exercised landscape, Vietnamese at 125% text size, menu focus and Escape, sign-in, four quiz cards, quiz history and questions, public Jobs, CV confirmation, task workspace, profile editing, company profile and Analytics with the participant table and drawer.
- Chromium through Nginx reported install eligibility. The test uploaded a synthetic PDF and verified that the actual download was served over the network and absent from Cache Storage. It also verified offline messaging and a same-URL retry, then temporarily served a different worker version to prove that an open form retained its value until the client closed.
- On WebKit, the worker activated and served the Vietnamese offline page during an actual interruption of the isolated Nginx gateway. After the gateway restarted, Retry reopened the original URL. Playwright's simulated offline switch gave an internal WebKit navigation error, so the interruption was tested against the running server instead.

## Remaining verification

Installation and standalone launch on physical Android and iOS devices, accessibility testing with device assistive technology, public HTTPS smoke and human acceptance are pending. The gateway's pre-existing request limit returned HTTP 429 during rapid scripted upload attempts. A paced retry succeeded.
