# Functional Regression Report

Tested application f41b7ff and test changes 00e0476 on maintenance/responsiveness-performance. Windows tests used scripts/Use-TestCache.ps1 in the same shell, .local-cache storage and disposable loopback data. No production accounts, agents or credentials were used.

| Area | Evidence and limits |
| --- | --- |
| Build and contracts | Production Next build, ESLint, eight workspace and release tests, workflow YAML parsing and tracked-file guard passed locally. Hosted CI pending. |
| Authentication | Registration, expired session redirect, invalid login feedback, persistence and sign-out passed. |
| Monitoring | One-time setup, countdown, token regeneration, actual Python ingestion, activation, dashboard reload, history, reconnect and revocation passed. No Smart Safar access. |
| Dashboard | Chrome verified filters, favorites, search, theme, notifications, dialogs, cancellation and 17 CSV comparisons. Monitor request failure recovered on Retry. |
| Advanced views | Docker, cost, deployments and infrastructure health at 360 and 1280 px passed. Isolated widget retry, pagination, project isolation, deployment details and AWS form validation passed. No live cloud integration was exercised. |
| Recovery | Endpoint failure and recovery, threshold resolution, offline recovery and multi-tab cleanup passed in the browser fixture. The existing backend suite returned 45 passing results. The 14 agent tests, pinned release check, installer syntax and isolated restore passed. |

The resumed onboarding and dashboard tests used the actual Express app, sockets and Mongoose with the job scheduler excluded. Recovery tests invoked the relevant jobs explicitly. The transient backend startup failure occurred during MongoDB model initialization with less than 500 MB free. Startup succeeded after removing a partial test archive. The original error was generic, so disk pressure is a likely contributor, not a confirmed cause.

The previous 16 blocked Linux host cases remain open, including service permissions, real systemd behavior, upgrades and reboot. A sustained host soak, provider incidents, production email delivery and deployment rollback were outside the local verification. No production recovery settings or alert thresholds were changed.
