# Production Readiness

## PR 12 follow-up

The [latest measurements](06-Core-Web-Vitals.md) supersede the earlier homepage numbers for this local revision. Keep the release on hold. Median mobile Lighthouse performance is 67 and median TBT is 2493 ms. At widths up to 900 px, use Load 3D for interactive controls. The lighter preview supports rotation and pause.

The follow-up passed the production build, lint, 45 backend tests, isolated restore, 14 agent tests using TEST_BASH set to Git Bash, candidate recovery, release integrity, eight workspace and release tests, and both production npm audits. Chrome passed the normal and throttled public checks, manual WebGL activation, onboarding, live ingestion and dashboard regression. The session probe was rerun against the authenticated workspace after its first selector matched both the loading and loaded states. Chrome, Edge, Firefox and WebKit passed recovery and responsive checks.

The local Docker engine was stopped. The Linux rollback test requires flock, which Git Bash lacks. Repeat Container CI and hosted checks on this revision. Previous green checks cover only 6acc49a. No production or physical-device verification was performed.

**Recommendation — hold production promotion.** The responsive changes passed local functional testing. The mobile performance and blocking targets failed. Physical device testing, field responsiveness and hosted CI remain open.

## Scope and evidence

Branch maintenance/responsiveness-performance starts at 706f926. Application commit f41b7ff and regression commit 00e0476 are local. Reports 01–09 cover the audit, implementation, evidence and remaining risks. No changes to dependencies, lockfiles, backend, database schema, agent protocol, deployment variables or production configuration. Browser binaries and measurement tools were temporary local test dependencies only.

Created the outer error boundary, public-layout and responsive tests and these ten reports. Updated the operations workflow, recovery fixture, dashboard layout, loading, deployments, workspace and global styles, MetricChart, DashboardOverview, MonitoringDashboard, shared insights, Navbar, both infrastructure scene modules, CloudWatchPanel, workspace UI and resources, useSocket and serverApi. Run `git diff --name-status 706f926 00e0476` for the exact application and test paths.

The main gains are fewer speculative requests, lower empty-state transfer and better access to mobile controls. Populated screens transfer more JS, sampled dashboard paint slowed and real device performance is unresolved. See [measured differences](06-Core-Web-Vitals.md), [device checklist](07-Cross-Browser-Testing.md), [screenshots](08-Visual-Regression-Report.md) and [regression results](09-Functional-Regression-Report.md).

## Release and rollback

1. Reprofile script evaluation and layout on matched hardware. Resolve performance regressions and rerun the browser matrix, Linux service cases and physical tests. Review the measured tradeoffs before approval.
2. After authorization, push the branch and open a review against main. Require passing CI. Use a Vercel preview rooted at frontend with npm ci and npm run build. Use isolated staging data and an approved frontend origin. Check NEXT_PUBLIC_API_URL and CLOUDPULSE_API_URL point to the HTTPS API ending in /api/v1 and NEXT_PUBLIC_SOCKET_URL to its origin. Never expose backend credentials.
3. Verify login, navigation, chart freshness, reconnect, install, incident handling and sign-out against staging Render. Verify direct protected URLs and a cold backend. Check console, transfer, speed and error rates. Promote only after approval. No Atlas migration or Smart Safar agent replacement is required.
4. If errors, missing readings or stale sessions appear, restore the previous known-good Vercel deployment. Verify authentication, API health and live readings. Revert the affected commits through review before the next release. Preserve Render, Atlas and agent state. No history rewrite.

No push, merge or deployment was performed.
