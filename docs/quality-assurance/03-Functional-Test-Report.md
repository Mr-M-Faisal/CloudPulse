# Functional outcomes

|Surface|Test path and observations|Boundary|
|---|---|---|
|Account and fleet|identity, readiness and Chrome. Valid login, protected pages, status, search and sorting work. Deletion required confirmation in UI. API tested owner deletion separately.|No real user credentials|
|Enrollment|enrollment integration and onboarding. Concurrent exchanges gave one 201 and one 401. Interrupted state invalidated the setup code. Browser regenerated a command and activated after local telemetry. Revocation passed.|Install scripts were never run against Smart Safar|
|Metrics|metrics and readiness. Current and historical queries, pagination, time-bucket average, empty states, revocation and owner delivery passed.|One backend|
|Endpoint checks|quality and reliability. Local HTTP server covered expected code, interrupted connection, timeout, redirects and recovery. Overlapping probes and delete during check did not undo newer state.|Injected transport for public destinations|
|Alerts and email|Threshold and offline cases appeared as scoped incidents. Recovery triggered resolution. Local SMTP sink received three opening and three resolution messages across repeated dispatcher calls.|External inbox delivery untested|
|Advanced modules|advanced and delivery-regression. Signed webhook bytes, reconciliation after simulated provider failure, encrypted configuration, API pagination, budget and user boundaries tested. Browser exercised run details, invalid AWS form and Docker history.|Provider adapters and seeded data, no billable calls|
|Reports|CPU CSV matched five-minute groups. Endpoint history and export control rendered.|No claim of PDF validation or full file coverage|

Failures corrected in this branch are in [14](14-Defect-Register.md). A successful endpoint check alone does not establish host CPU, disk, memory or uptime. Those require an enrolled sender.
