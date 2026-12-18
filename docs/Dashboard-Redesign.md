# CloudPulse dashboard redesign

## Summary and initial review

The signed-in workspace on `feature/dashboard-redesign` builds on `08ec143`, which already includes the advanced monitoring merge. The prior overview spent the first screen on introductory content. A large server registration card, repetitive empty charts, and mobile navigation left little room for readings. A connected socket could look like evidence of a healthy agent. There was no common search, activity view, or adjustable layout.

The new overview puts attention items and readings first. Public landing, brand, sign-in, registration, middleware, background jobs, session handling, API contracts, and agent packaging are unchanged. No new runtime or repository dependencies, environment variables, database migrations, backend changes or deployment configuration changes. Chrome automation uses external Playwright Core as in the existing onboarding suite. Axe and formatting tools ran from the ignored local cache.

## What changed

- Scoped workspace styles set colors, spacing, typography, density, forms, keyboard focus, tables, loading placeholders, motion preferences and dark, light and system modes. A theme cookie renders the initial theme. Versioned local storage separates preferences, pins, widget layout and read state by account on the device. These preferences do not sync between devices.
- Grouped desktop sidebar, collapsible rail, mobile navigation dialog, breadcrumbs, account actions, shortcut help, search, quick add and a socket connection indicator. Use Ctrl or Command + K to search, ? for shortcuts and Escape to dismiss. Search draws from the current user's available pages, servers, endpoints, recent incidents and projects. Container results are limited to a contextual host or the first host, avoiding an inventory request per machine.
- Overview includes status summaries, problem links, a first-use checklist, optional favorites, telemetry, fleet links, activity and optional inventory, health, delivery and cached cost widgets. Customize to move, hide or restore sections. No provider credentials or sample data are embedded in the UI. The bell shows recent incident openings and recoveries. It does not send new alerts. Recent results are bounded by the existing API.
- Servers supports text search, provider and status filters, sorting, list or grid display and eight rows per page. The full view requests just the newest sample for visible hosts with a last reading and no live sample, two requests at a time. Overview skips these requests. Details links to overview, metrics, alerts, incidents, registration settings and Docker. Removal lives under More actions with confirmation. Manage Agent retains installation, failed attempts, replacement, revoke and recovery. Enrolled offline hosts stay compact.
- Monitoring cards show real values, trends and changes between consecutive intervals in percentage points. Historical or offline samples are labeled separately. A three-minute freshness check is a display safeguard only. Socket connection and backend server status are separate. The existing agent interval and backend offline policy are unchanged.
- Recharts retains four supported windows, gap-aware lines and gradients. Use series buttons to compare traffic, Events to toggle recent incident and deployment markers, and the expand icon for a larger chart. Focus mode requests browser fullscreen with a navigation-free fallback. Enabled server thresholds are labeled. Summary statistics use finite plotted points with equal interval weighting. Usage points are bucket averages, uptime uses the last sample, and throughput uses consecutive counters. Missing values stay blank. CSV times are UTC. CSV exports use selected columns, quote escaping and spreadsheet formula protection.
- Monitors include favorites, recent check retry and CSV. Rules and incidents have stable links. Incident export respects the current filter. Docker includes container links and favorites. Cloud costs and deployments export filtered results, and deployment projects can be pinned. Health links directly to hosts and incidents with category bars. Integrations links to existing configuration workflows. Settings controls theme, widget order, density, timestamps, clock, network units, refresh and notification display.
- Shared components include Dialog, Confirm, Tabs, Stamp, Skeleton, Export, Pin, Preferences, Customize, EventList, Shortcuts, ServerDetail and the enhanced MetricChart. Shared helpers cover preference validation, CSV, statistics, trend paths and requests. The same signed-in provider shares in-flight resource requests and maintains one existing socket provider. Periodic summary reads skip hidden tabs. Manual summary refresh does not suspend agent reports or socket updates.

## Screenshots and verification

Open `.local-cache/screens/index.html` in the local checkout for the before/after gallery. It includes desktop comparisons, mobile captures, light mode, expanded charts, empty workspace and public pages. Settings and Integrations are new. The captures contain disposable fixtures and masked code regions. Scratch screenshots are excluded from Git.

### Local checks

Use PowerShell at the repository root and run `./scripts/Use-TestCache.ps1` in the same process before each group of commands. Keep scratch data under `.local-cache`.

- Clean frontend installation from the lockfile, lint, Next.js production build (18 generated pages), endpoint configuration script, Node syntax checks and production npm audit passed. The audit reported zero vulnerabilities. npm warned that the pinned ESLint 9 release is deprecated.
- `node --test frontend/tests/workspace.test.mjs` passed 5 tests. The backend suite passed 23 and the Python agent suite passed 14. Release verification passed for agent 1.1.0.
- Use a disposable MongoDB listening only on 127.0.0.1 port 28457 and a unique database named `ui_` followed by random lowercase hex. Never point the fixture scripts at a preview or production database. Set MONGODB_URI for the local backend and test process, a throwaway JWT_SECRET, the loopback frontend origin on 18303, the API on 18503 under /api/v1, and the socket origin on 18503. Build and start the local frontend with those origins. Use CHROME_PATH, PLAYWRIGHT_CORE and TEST_PYTHON for local executables and AXE_PATH for axe.min.js. Run `node frontend/tests/onboarding.cjs` and `node frontend/tests/redesign.cjs` from the root. Tests generate temporary users and local data. The optional axe pass requires AXE_PATH.
- Onboarding exercised registration, optional hostname, clipboard, expiry and hidden commands, failure, regeneration, actual Python ingestion, live updates, reconnect, history, reload, mobile drawer, Docker, costs, deployments, health, paginated fixture runs, AWS form validation and revocation. Provider responses were isolated.
- The redesign suite covers layout persistence, widget reset, drawer and sidebar, shortcuts, notifications, light and system themes, view filters, expanded history, focus restoration, CSV content, favorites, cancellation, settings, account isolation, sign-out and login redirection. Browser test fixtures use local MongoDB, including an intentional zero CPU sample. The scenario checks browser errors, document overflow and actual Recharts drawing dimensions.
- Responsive checks cover 13 signed-in views at 320, 360, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1920 and 2560 px. Automated accessibility checks use axe WCAG 2.0 and 2.1 A/AA tags on 13 desktop views plus the light dashboard. Automated results are limited to the rendered states. Keyboard tests use reduced motion in Chrome. No screen reader certification is implied.
- Review caught mislabeled header controls, chart focus loss, invalid definition list markup, search ranking and an overrestrictive chart width rule. The test now checks actual rendered chart dimensions because successful data fetching alone did not guarantee visible plots.
- The final complete redesign run passed all 156 page-width combinations with no document overflow, no detected axe violations and no console errors. A previous run recorded a single HTTP 500 from the local Next.js proxy after ECONNRESET on the incidents endpoint. It did not recur on the full rerun. Monitor proxy errors in staging.
- A separate local Chrome check passed for lost-session redirect, invalid and valid login, reload persistence, an offline host with Manage Agent, historical labeling, CPU 0%, memory 55%, disk 35% and an intentionally aborted monitor request followed by successful Retry. Clearing a session cookie simulates session loss. Natural token expiry was not separately timed.
- A brief Chrome DevTools heap sample measured 15.19 MB before and 14.71 MB after four search dialog cycles with garbage collection. This short sample cannot rule out a slow memory leak.

### Measurements and remaining limits

One local Chrome production-build traversal at 1440 px with a warmed browser cache. DOMContentLoaded is in milliseconds. Requests are browser resources containing /api/v1/ in the screenshot window, excluding server-side reads. Different window lengths, prefetch and local system load affect these figures. This is a spot check, not a performance benchmark.

| View | Baseline ms | Redesigned ms | Baseline requests | Redesigned requests |
| --- | ---: | ---: | ---: | ---: |
| Overview | 130 | 105 | 2 | 7 |
| Servers | 137 | 158 | 1 | 5 |
| Connected detail | 98 | 135 | 2 | 4 |
| Setup | 116 | 118 | 4 | 6 |
| Monitors | 113 | 120 | 1 | 2 |
| Docker | 92 | 92 | 3 | 4 |

Another pass took 221 ms for the overview with eight API resources and 234 ms for the server list with five. No speedup is established. The overview recorded about 319 KiB of encoded JavaScript resources in this run. Summary data, the incident bell and latest per-host readings add requests. The current API lacks a single fleet snapshot endpoint. Consider a batch read before increasing fleet page size. In-flight deduplication is account-scoped. No long-running memory profile, production web vitals or load test was run.

| Verification status | Scope |
| --- | --- |
| Implemented and tested | Workspace shell, navigation, responsive server monitoring, theme and layout persistence, keyboard search, dialog exit, interval charts, CSV and sign-out on Chrome |
| Implemented but partially tested | Individual customizations, advanced filters, opt-in widgets, provider and container favorites, export variants, all failure paths |
| Existing functionality preserved | Public pages, auth and session interfaces, API contracts, agent, Socket.IO provider, monitoring jobs, cloud integrations and deployment settings |
| Awaiting external configuration | Real provider connections, IAM, webhooks and mail delivery in a staging environment |
| Awaiting manual verification | Physical devices, screen readers, Firefox, Safari, long-running sessions, and Vercel preview with Render |
| Incomplete | No cross-browser performance baseline or mobile before screenshots. No custom history windows beyond those supported by the API. Incident history does not provide a complete timeline of every connection or restart. |

### Release and rollback

1. Review the branch and local screenshots. Only after approval, publish the feature branch and open a pull request targeting main. Check hosted CI and preview logs before merging. No hosted workflow was triggered here.
2. Keep Vercel's Next.js root at `frontend` with its existing build and environment settings. Keep the current Render service, validated API URLs, socket origin, cookie settings and Atlas configuration. Use an authorized preview origin and staging data. Do not relax the origin allowlist or expose secrets through public frontend variables.
3. Verify sign-in and sign-out, protected routing, socket reconnect, a test agent, actual history, provider permissions and responsive charts on preview. Obtain release approval before promoting the reviewed revision. Watch request rates and API errors.
4. If regressions appear, restore the last known good Vercel frontend deployment. Revert the frontend commit or merge through a reviewed PR. No database rollback is needed. Per-user UI preferences are ignored by the older frontend. Avoid clearing authentication or agent credentials.

Next, test actual provider accounts in staging, profile a large fleet over an extended session, and evaluate a single authorized latest-readings endpoint. Expand coverage to physical mobile devices and assistive technology before broader release.

## Created files

- `docs/Dashboard-Redesign.md`
- `frontend/src/app/(dashboard)/integrations/page.js`
- `frontend/src/app/(dashboard)/settings/page.js`
- `frontend/src/app/(dashboard)/workspace.css`
- `frontend/src/components/charts/stats.mjs`
- `frontend/src/components/servers/ServerDetail.jsx`
- `frontend/src/components/workspace/Customize.jsx`
- `frontend/src/components/workspace/UI.jsx`
- `frontend/src/components/workspace/preferences.mjs`
- `frontend/src/components/workspace/resources.js`
- `frontend/tests/redesign.cjs`
- `frontend/tests/workspace.test.mjs`

## Modified files

- `frontend/src/app/(dashboard)/alerts/page.js`
- `frontend/src/app/(dashboard)/costs/page.js`
- `frontend/src/app/(dashboard)/deployments/[id]/page.js`
- `frontend/src/app/(dashboard)/deployments/page.js`
- `frontend/src/app/(dashboard)/docker/page.js`
- `frontend/src/app/(dashboard)/incidents/page.js`
- `frontend/src/app/(dashboard)/infrastructure-health/page.js`
- `frontend/src/app/(dashboard)/layout.js`
- `frontend/src/app/(dashboard)/monitors/page.js`
- `frontend/src/app/(dashboard)/servers/[id]/page.js`
- `frontend/src/components/alerts/AlertCard.jsx`
- `frontend/src/components/charts/MetricChart.jsx`
- `frontend/src/components/dashboard/DashboardOverview.jsx`
- `frontend/src/components/dashboard/MonitoringDashboard.jsx`
- `frontend/src/components/dashboard/OverviewCards.jsx`
- `frontend/src/components/incidents/IncidentCard.jsx`
- `frontend/src/components/insights/Shared.jsx`
- `frontend/src/components/layout/Navbar.jsx`
- `frontend/src/components/monitors/MonitorCard.jsx`
- `frontend/src/components/reliability/ManageActions.jsx`
- `frontend/src/components/reliability/RefreshPage.jsx`
- `frontend/src/components/servers/AgentSetup.jsx`
- `frontend/src/components/servers/RemoveServerButton.jsx`
- `frontend/src/components/servers/ServerTable.jsx`
- `frontend/src/hooks/useReliabilityAction.js`
- `frontend/tests/onboarding.cjs`
