# Browser journeys

Production Next on 127.0.0.1 port 18303, local Express 18503 and fresh Mongo ui database on 28457. Chrome via Playwright Core. Follow .github/workflows/operations.yml for environment and isolated test dependencies. Run onboarding.cjs and redesign.cjs against this pair with CHROME_PATH, PLAYWRIGHT_CORE, TEST_PYTHON and AXE_PATH configured. Stop the fixture API before recovery.cjs, which owns its own backend. Keep screenshots and downloads in ignored local scratch.

|Journey|Result and test boundary|
|---|---|
|J1–3|Registration, sign-in, redirect, optional hostname, command generation, Python activation, chart ranges and persistence passed. Real HTTP and database, local sender in place of Linux installer.|
|J4–5|Real forms and incidents. Injected monitor 503 → 200 and submitted CPU 95 → 10. Open and resolved states observed.|
|J6–7|Offline and reconnect restored Live. Two tabs in shared context, then one, then zero sockets. Separate API restart drill in report 10.|
|J8|Inventory, costs, deployments and infrastructure health at 360 and 1280. Simulated failed widget recovered. No real provider connection.|
|J9|Appearance, layout, system mode and settings checked. UTC retained after reload, another account defaulted to local.|
|J10|CSV contained UTC and CPU headers and excluded token label. 17 populated groups independently verified. Endpoint history export control present.|

Responsive sweep included 320, 360, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1920 and 2560 pixels. Width and automated accessibility assertions reported zero issues on rerun. No final console errors. This is not a full accessibility or visual audit. An initial Next proxy reset on /api/v1/incidents caused one 500 and failed the console assertion. Unchanged repeat passed. Monitor for recurrence (T1).

Supplementary browser checks verified redirect after cookie loss, failed login feedback, monitor retry, offline agent controls, historical labels and usage 0/55/35. Short JS heap sample 15.12 → 14.75 MB over four searches. No long-running browser or cross-engine claim.
