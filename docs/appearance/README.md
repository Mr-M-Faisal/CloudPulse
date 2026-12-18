# CloudPulse appearance review

## Change and scope

The look is available from the public navigation, sign-in and registration, the dashboard header, mobile drawer, command palette and Settings. Select a mode or accent for an immediate preview. Reset to default restores Midnight and Mint Green without changing the timezone, widgets, history range or other preferences. The existing profile, account and dashboard layouts remain in place.

The audit covered the 81 source files in the existing JavaScript App Router frontend, including the Tailwind theme in globals.css, workspace styles, Recharts and the lazy Three.js model. No separate Tailwind configuration was required. The original dark setting still uses the stored identifier dark. The logo asset, WebGL renderer, backend, database, authentication, telemetry, jobs, exports, deployment configuration and dependencies were left intact.

## Design and persistence

| Mode | Canvas | Card | Sidebar | Main text |
| --- | --- | --- | --- | --- |
| Midnight | #080F17 | #101D29 | #0B141F | #F1F5F9 |
| Light | #F8FAFC | #FFFFFF | #FFFFFF | #0F172A |
| AMOLED | #000000 | #0A0A0A | #050505 | #F5F5F5 |
| System | Follows light or dark OS setting | Same | Same | Same |

The seven swatches are Mint Green #5EEAD4, Electric Blue #3B82F6, Royal Purple #8B5CF6, Emerald Green #10B981, Sunset Orange #F97316, Rose Pink #F43F5E and Cyan #06B6D4. The selected swatch maps to a strong tone on light surfaces and a brighter tone on dark surfaces. Existing mint variants remain the default. The settings miniatures show dashboard layouts under their own color schemes.

The stylesheet maps data-theme and data-accent to shared canvas, rail, surface, text, button, hover, focus, form, overlay, grid, axis and tooltip variables. Tailwind utilities read the same variables. Native color-scheme, light-dark() and prefers-color-scheme handle changes without a React remount. Transition rules respect reduced motion. Status tokens remain independent. CPU, memory, disk, uptime and both network directions retain distinct chart tokens. Native dialogs inherit the surrounding theme.

A small constant script in the root head validates identifiers before paint without turning static public pages into dynamic routes. It uses browser storage with a cookie fallback. The root alone tolerates attribute changes before hydration. Existing account preferences in cp:v1:<user> and cp_theme_<user> continue to work. The dashboard reads the accent cookie alongside the existing mode cookie and listens for account-scoped appearance events. The device fallback uses cloudpulse-appearance and cp_look. Settings are browser-local and do not travel between devices. If all persistence is blocked, changes may last only until reload. No auth data is stored by theme code. Existing CSP remains unchanged.

## Visual review

Screenshots use disposable accounts. The Light header and two-column preview grid were corrected after initial review.

| Before | After |
| --- | --- |
| [Original homepage](home-original.png) | [Light homepage](theme-home.png) · [320 px touch](theme-touch.png) |
| [Original registration](register-original.png) | [AMOLED registration](theme-register.png) |
| [Original settings](settings-original.png) | [Midnight](theme-dark.png) · [Light](theme-light.png) · [AMOLED](theme-amoled.png) · [System](theme-system.png) · [Mobile](theme-mobile.png) |

## Verification

All data was synthetic. Tests used the local Next production build, Express and MongoDB on loopback. On Windows run scripts/Use-TestCache.ps1 before the commands in the same process. Use the isolated setup in .github/workflows/operations.yml and run node frontend/tests/appearance.cjs before stopping the local API. Set CP_BROWSER to firefox or webkit with matching Playwright engines, or CHROME_PATH to the installed Chromium browser. THEME_SHOTS=1 writes local screenshots. AXE_PATH points at an installed axe.min.js for optional automated checks.

| Check | Result |
| --- | --- |
| Frontend build and ESLint | Passed |
| Workspace, appearance and release tests | 10 passed, including corrupt and unavailable storage, legacy values and allowlists |
| Backend, synthetic restore and agent | 45 backend tests, isolated restore, 14 Python tests and pinned package check passed |
| Public routes and onboarding | Reduced motion, WebGL fallback and controls, registration, token regeneration, live Python reading, history, dashboard reload, revocation and advanced panels passed |
| Dashboard and authentication | Search, navigation, filters, theme, expanded charts, time range, 17 CSV checks, sign-out, session expiry, persistence, error retry and empty states passed |
| Appearance matrix | Chrome, Firefox, Edge and Playwright WebKit passed all 28 pairs, both OS settings, public and account tab synchronization, reload, reset and denial of localStorage. No captured React hydration or page errors. |
| Accessibility | No axe violations in the checked Chrome Settings states with Rose Pink across the four modes and both System variants. The dashboard sweep also returned zero reported findings. |
| Live recovery | Chrome, Edge, Firefox and WebKit passed endpoint failure and recovery, threshold resolution, offline reconnect and multi-tab cleanup. On a populated chart the Rose Pink and Light switches preserved the selected range and original SVG node without opening a new socket. |

WebKit initially failed the expanded layout check immediately after rotation. The test now checks both sides of expansion after Recharts has resized to its container. All four passed on rerun. This covers settled layouts and does not rule out a transient frame during resize.

The appearance test exercises 320, 360, 375, 390, 414, 480, 768, 1024, 1280, 1440, 1920 and 2560 CSS pixels on public routes and Settings. It exercises 28 combinations on Settings, repeating System with both OS preferences for 35 selections per engine. The width sweep and palette sweep are separate. The first WebKit run exposed a pre-hydration click. The switcher now waits for client initialization. The existing System test now selects the modal control specifically because Settings also has an inline button.

### Accessibility and performance

A separate Chrome probe sampled all 28 combinations under both OS preferences. Minimum measured contrast against card backgrounds was 6.16 to 1 for sampled text and status tokens and 5.83 to 1 for chart strokes. Button foreground versus fill reached at least 6.16 to 1. A 320 px touch-emulated check exercised switching and outside dismissal. Keyboard checks cover Enter, Escape and focus return. These checks do not certify every component, OS or assistive technology.

Initial homepage script transfer in local Chrome with reduced motion changed from 152,842 to 154,687 bytes (+1,845 bytes, about 1.2%). These are resource timing samples, not a Lighthouse score. No WebGL code was changed. No sockets opened during the Settings matrix. Zero client API requests were recorded there on Chrome, Edge and Firefox. WebKit recorded seven during the substantially longer run with automatic refresh enabled. Its count is consistent with periodic polling but attribution was not independently isolated. WebKit automation was slow on this Windows host. Treat physical Safari interaction speed as unverified. The [earlier performance release hold](../frontend-performance/10-Production-Readiness.md) still applies. Physical phones, native Safari, screen readers, full browser restart, hosted CI and live services need separate validation. PDF generation was not present in the reviewed frontend. The existing CSV export was tested.

## Files

- Added frontend/src/app/appearance.css, frontend/src/components/workspace/Appearance.jsx, frontend/src/components/workspace/appearance.mjs and frontend/tests/appearance.cjs, plus this review and screenshots.
- Updated app/layout.js, globals.css, page.js, (auth)/layout.js and (dashboard)/layout.js, workspace.css, settings/page.js, costs/page.js and infrastructure-health/page.js.
- Updated components/layout/Brand.jsx, Navbar.jsx, ProductPreview.jsx, workspace/Customize.jsx, preferences.mjs, charts/MetricChart.jsx, dashboard/DashboardOverview.jsx, MonitoringDashboard.jsx, OverviewCards.jsx, insights/Shared.jsx and servers/CloudWatchPanel.jsx.
- Updated frontend/tests/redesign.cjs, responsive.cjs and workspace.test.mjs.

## Deployment and rollback

1. Review the frontend diff against cd1e413. After authorization, push to a review branch and require hosted CI. Check a Vercel preview with the existing frontend root, build command and a staging API. No new environment variables or Render changes are required.
2. Verify cold visits and reloads, existing account preferences, cross-tab changes, keyboard operation, chart readability and live telemetry in the preview. Check real iOS Safari and Android Chrome, restricted storage and reduced motion. Resolve outstanding release gates before promotion.
3. If visual or session regressions occur, restore the prior known-good Vercel deployment and revert the appearance patch through review. Do not reset the database or clear authentication cookies. The previous build ignores additional accent keys. Users who selected AMOLED can choose Midnight before rollback.
