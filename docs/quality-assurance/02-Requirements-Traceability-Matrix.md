# Requirements and evidence matrix

140 planned rows, 121 executed, 121 passed after retest, 0 final failures, 16 blocked, 2 not run and 1 not applicable. Skipped total 3 when including the inapplicable row. Executed pass rate 121/121 (100%). Applicable coverage 121/139 (87.1%).

Read each row with its family fixture below. The left side gives input and action. The right side gives expected observation, matched on PASS. On blocked or unrun rows it is a target only. The last column records defect retests. A dash means no defect attached. F = fully implemented and tested for the stated check. P = implemented but partially tested. E = requires external verification. U = wider scenario unverified. N = not applicable. No production parity implied.

|Module|Implementation and fixture procedure|Limits and detail|
|---|---|---|
|AUTH|backend/src/controllers/authController.js, middleware, sockets. Run identity and readiness integration files against isolated accounts, plus Chrome login and reconnect.|07, 13. One API process|
|SRV|server and metric services, frontend server pages. Seed mixed states, run identity, metrics, reliability, onboarding and redesign.|03, 08. Synthetic prior shape|
|AGT|agent scripts, agent/tests and backend enrollment integration. Issue and exchange scoped tokens, corrupt test archive, run Python once.|03, 15. Linux and existing host gates|
|SH|backend/src/operations, jobs, services and agent. Inject faults via operations, quality, cloud-recovery, advanced, reliability and readiness tests plus disposable process drills.|09–10 provide fault types and limits|
|J|frontend/tests/{onboarding,redesign,recovery}.cjs. Production Next with local API and synthetic owners.|13. Chrome|
|DATA|backend/src/services/{baseline,health}.js, quality tests and frontend workspace counter tests. Chronological synthetic windows.|11. Deterministic examples|
|L|backend/scripts/qa-endurance.mjs. One simultaneous wave per row with scoped sockets.|12. Times are measurements, acceptance requires successful counts and cleanup|
|QA|Build, restore, verifier, audit, probes, workload and deployment procedures.|04–07, 12 and 15. External gates listed separately|

|Case|Requirement|Procedure → result or pending target|Status|Scope|Defect / retest|
|---|---|---|---|---|---|
|AUTH-01|Valid registration.|Register mixed-case owner → 201 normalized, bcrypt verified|PASS|F|—|
|AUTH-02|Duplicate registration.|Repeat normalized email → 409|PASS|F|—|
|AUTH-03|Required field validation.|Empty object → 400|PASS|F|—|
|AUTH-04|Invalid email format.|Invalid address → 400|PASS|F|—|
|AUTH-05|Invalid password input.|Short and over-byte-limit passwords → 400|PASS|F|—|
|AUTH-06|Valid login.|Correct login → 200 same ID|PASS|F|—|
|AUTH-07|Incorrect login.|Wrong password → 401|PASS|F|—|
|AUTH-08|Logout.|POST logout → 204 clearing cookie, dashboard redirects|PASS|F|—|
|AUTH-09|Browser refresh after login.|Reload settings → authenticated preferences persist|PASS|F|—|
|AUTH-10|Expired session handling.|Expired signed session → 401|PASS|F|—|
|AUTH-11|Missing authentication cookie.|No cookie → servers 401|PASS|F|—|
|AUTH-12|Invalid authentication token.|Tampered cookie → me 401|PASS|F|—|
|AUTH-13|Protected API access.|Authenticated me → 200, foreign origin POST → 403|PASS|F|—|
|AUTH-14|Protected dashboard access.|Anonymous dashboard → login|PASS|F|—|
|AUTH-15|Logout socket disconnection.|Two tabs plus separate login → only first two disconnected|PASS|F|D1 passed|
|AUTH-16|Two-user account isolation.|Second user → first server hidden|PASS|F|—|
|AUTH-17|Session security attributes.|Register → HttpOnly, Lax and secure option observed|PASS|F|—|
|AUTH-18|Temporary backend unavailability.|Drop connection then restore → reconnect without new login|PASS|F|—|
|AUTH-19|Existing user compatibility.|Synthetic prior JWT without jti → accepted, normalized login passed|PASS|P|—|
|AUTH-20|Authentication error handling.|Bad login then valid login → feedback and session restored|PASS|F|—|
|SRV-01|Register a server.|Owner submits Worker → created|PASS|F|—|
|SRV-02|Register without optional hostname.|Omit hostname → setup available|PASS|F|—|
|SRV-03|Invalid server details.|Blank name → 400|PASS|F|—|
|SRV-04|Server listing.|Owner fetches fleet → scoped list|PASS|F|—|
|SRV-05|Server details.|Select Gateway API → details visible|PASS|F|—|
|SRV-06|Server search.|Archive query → one result|PASS|F|—|
|SRV-07|Server filtering.|Pending filter → one result|PASS|F|—|
|SRV-08|Server sorting.|Name sort → Archive node first|PASS|F|—|
|SRV-09|Pending installation status.|Enroll before reading → last seen absent|PASS|F|—|
|SRV-10|Online server status.|First accepted sample → online|PASS|F|—|
|SRV-11|Offline server status.|Stale time → historical offline, no Live label|PASS|F|—|
|SRV-12|Server recovery.|Resume samples → offline incident resolves|PASS|F|—|
|SRV-13|Last-seen calculation.|Compare pending and reported → last seen reflects contact|PASS|F|—|
|SRV-14|Agent information visibility.|Reported hostname → node01, status omits key|PASS|F|—|
|SRV-15|Manage Agent interface.|Open offline details → Manage Agent available|PASS|F|—|
|SRV-16|Server removal confirmation.|Remove then cancel → registration retained|PASS|F|—|
|SRV-17|Isolated server deletion.|Foreign delete 404, owner delete 204|PASS|F|—|
|SRV-18|Unauthorized server access prevention.|Foreign credentials → installation status 404|PASS|F|—|
|SRV-19|Server list refresh.|After activation reload → fleet visible|PASS|F|—|
|SRV-20|Existing server compatibility.|Legacy row without sample marker → newest metadata retained|PASS|P|D2 passed|
|AGT-01|Installation command generation.|Create and copy → timed setup command|PASS|F|—|
|AGT-02|Temporary credential expiration.|Force past deadline → 401|PASS|F|—|
|AGT-03|Single-use credential enforcement.|Exchange valid token → only one key returned|PASS|F|—|
|AGT-04|Invalid credential rejection.|Random token → 401|PASS|F|—|
|AGT-05|Consumed credential rejection.|Replay successful token → 401|PASS|F|—|
|AGT-06|Simultaneous credential consumption.|Two simultaneous exchanges → 201 and 401|PASS|F|—|
|AGT-07|Replacement command generation.|Regenerate failed setup → new command|PASS|F|—|
|AGT-08|Previous unused credential invalidation.|Use superseded command → 401|PASS|F|—|
|AGT-09|Agent release download.|GET pinned public archive → successful|PASS|F|—|
|AGT-10|Release integrity verification.|Hash download → matches expected digest|PASS|F|—|
|AGT-11|Invalid archive rejection.|Damaged archive → rejected by installer checks|PASS|F|—|
|AGT-12|Missing dependency handling.|Missing packages → verify actual package installation|BLOCKED|E|—|
|AGT-13|Supported Linux installation.|Install on supported Linux → verify active service|BLOCKED|E|—|
|AGT-14|Unsupported operating system.|Unsupported platform fixture → explicit refusal|PASS|F|—|
|AGT-15|Interrupted installation.|Report interrupted setup → token rejected, host rollback unverified|PASS|P|—|
|AGT-16|Existing installation detection.|Preinstalled service → verify detection|BLOCKED|E|—|
|AGT-17|Reinstallation safety.|Repeat install → verify retained settings|BLOCKED|E|—|
|AGT-18|Secure credential storage.|Inspect installed key → verify ownership and permissions|BLOCKED|E|—|
|AGT-19|Systemd startup.|Start service → verify active singleton|BLOCKED|E|—|
|AGT-20|Automatic startup after reboot.|Reboot disposable guest → verify resumed reporting|BLOCKED|E|—|
|AGT-21|First telemetry submission.|Local Python sample → activation and chart|PASS|F|—|
|AGT-22|Agent upgrade compatibility.|Upgrade installed service → verify existing credential|BLOCKED|E|—|
|AGT-23|Credential revocation.|Revoke → access removed|PASS|F|—|
|AGT-24|Safe uninstallation.|Remove disposable installation → verify cleanup|BLOCKED|E|—|
|AGT-25|Existing deployed agent compatibility.|Observe authorized Smart Safar telemetry across upgrade → confirm continuity|BLOCKED|E|—|
|SH-01|TEMPORARY DATABASE DISCONNECTION|Stop database → 503 including write, restart → health 200 and write 201|PASS|F|—|
|SH-02|EXTENDED DATABASE OUTAGE|Hold outage to escalation → manual intervention then verified recovery|PASS|P|—|
|SH-03|BACKEND PROCESS RESTART|Stop and relaunch local API → dashboard and sender resume|PASS|P|—|
|SH-04|SOCKET.IO DISCONNECTION|Break socket → reconnect and return to Live|PASS|P|—|
|SH-05|INTERNET INTERRUPTION|Browser offline → reconnect without forced login|PASS|P|—|
|SH-06|AGENT DELIVERY FAILURE|Retry transient delivery → same payload and bounded waits|PASS|F|—|
|SH-07|AGENT PROCESS FAILURE|Kill service → verify systemd limits|BLOCKED|E|—|
|SH-08|MONITORING AGENT REBOOT|Reboot guest → verify existing enrollment|BLOCKED|E|—|
|SH-09|OPTIONAL DOCKER COLLECTOR FAILURE|Collector exceptions → optional data unavailable|PASS|F|—|
|SH-10|AWS PROVIDER TIMEOUT|Block mock AWS adapter → abort 8015 ms, independent binding succeeds|PASS|P|D4 passed|
|SH-11|AWS RATE LIMIT|Throttle mock → provider floor and single probe|PASS|F|—|
|SH-12|GITHUB API FAILURE|GitHub 503 then restore → synchronization recovers|PASS|F|—|
|SH-13|NOTIFICATION PROVIDER FAILURE|SMTP throw → queued retry, exhausted attempt marked failed|PASS|F|—|
|SH-14|SCHEDULED JOB INTERRUPTION|Interrupt check and expire ownership → new result accepted|PASS|P|—|
|SH-15|OVERLAPPING BACKGROUND JOBS|Concurrent rule evaluations → one incident|PASS|F|—|
|SH-16|ABANDONED JOB LOCK|Stale worker returns late → current 204 survives|PASS|F|—|
|SH-17|CACHE EXPIRATION|Advance provider clock → refresh and one probe|PASS|F|—|
|SH-18|CACHE REFRESH FAILURE|Expired refresh failure → 503, no false fresh result|PASS|F|—|
|SH-19|INVALID INTEGRATION CREDENTIALS|Denied provider → scoped refusal|PASS|F|—|
|SH-20|INVALID APPLICATION CONFIGURATION|Invalid release or public URL → preflight refuses|PASS|F|—|
|SH-21|DUPLICATE MONITORING DATA|Repeat reading → deduplicated|PASS|F|—|
|SH-22|DELAYED MONITORING DATA|Late reading → history retained, latest metadata unchanged|PASS|F|D2/D3 passed|
|SH-23|MONITORING COUNTER RESET|Counters decrease → gap instead of negative throughput|PASS|F|—|
|SH-24|DASHBOARD WIDGET FAILURE|Fail one widget → targeted retry succeeds|PASS|F|—|
|SH-25|BACKEND MEMORY PRESSURE|Simulated high RSS then normal → gate trips and clears|PASS|P|—|
|SH-26|REPEATED RECOVERY FAILURE|Fail repeatedly → capped retry, cooldown and escalation|PASS|F|—|
|SH-27|RECOVERY HISTORY STORAGE FAILURE|Break journal writer → fallback, bounded history|PASS|F|—|
|SH-28|NOTIFICATION DURING RECOVERY|Recover local SMTP → three opened and three resolved, no repeats|PASS|F|—|
|SH-29|BACKEND COLD START|Delayed release fixture → finite waits, hosting wake latency unknown|PASS|P|—|
|SH-30|COMPLETE BACKEND UNAVAILABILITY|Stop API → unavailable then operator restart restores service|PASS|P|—|
|SH-31|MULTIPLE SIMULTANEOUS FAILURES|API loss plus socket loss → recover together|PASS|P|—|
|SH-32|RECOVERY AFTER LONG INTERRUPTION|Long gap fixture → missing rate, no live claim for stale host|PASS|P|—|
|SH-33|MANUAL INTERVENTION BOUNDARIES|Inspect permitted actions and force exhaustion → escalate, no host restart|PASS|P|—|
|J1|Register, sign in and open dashboard|Register, sign in and open dashboard → sign-out clears access|PASS|F|—|
|J2|Register server and enroll|Register server and enroll → Python telemetry displayed|PASS|F|—|
|J3|Switch chart range and reload|Switch chart range and reload → readings persist|PASS|F|—|
|J4|Monitor 503 then 200|Monitor 503 then 200 → open then resolved|PASS|F|—|
|J5|CPU 95 then 10|CPU 95 then 10 → open then resolved|PASS|F|—|
|J6|Disconnect then reconnect|Disconnect then reconnect → Live|PASS|F|—|
|J7|Two pages then close one and logout|Two pages then close one and logout → two, one, zero sockets|PASS|F|—|
|J8|Seed inventory and integrations|Seed inventory and integrations → details and filters usable|PASS|F|—|
|J9|Change appearance and preferences|Change appearance and preferences → reload retains UTC, second user local|PASS|F|—|
|J10|Download CPU CSV|Download CPU CSV → 17 rows checked against chart inputs|PASS|P|T1 rerun|
|DATA-A|Steady 20|Steady 20 → no warning|PASS|F|—|
|DATA-B|One spike 100|One spike 100 → suppressed|PASS|F|—|
|DATA-C|Sustained 75|Sustained 75 → +55 points|PASS|F|—|
|DATA-D|Growing memory|Growing memory → flagged|PASS|F|—|
|DATA-E|Linear disk|Linear disk → 11 days|PASS|F|—|
|DATA-F|Cleanup|Cleanup → forecast suppressed|PASS|F|—|
|DATA-G|Gap|Gap → suppressed|PASS|F|—|
|DATA-H|Duplicate bucket|Duplicate bucket → suppressed|PASS|P|—|
|DATA-I|Counter reset|Counter reset → gap|PASS|F|—|
|DATA-J|Irregular sawtooth|Irregular sawtooth → suppressed|PASS|F|—|
|DATA-K|Repeated cycle|Repeated cycle → suppressed|PASS|P|—|
|DATA-L|35 samples|35 samples → insufficient|PASS|F|—|
|L01|1 user, 1 agent|1 user, 1 agent → 82 ms p95|PASS|F|—|
|L02|5 users, 10 agents|5 users, 10 agents → 77 ms|PASS|F|—|
|L03|10 users, 25 agents|10 users, 25 agents → 167 ms|PASS|F|—|
|L04|25 users, 50 agents|25 users, 50 agents → 270 ms|PASS|F|—|
|L05|50 users, 100 agents|50 users, 100 agents → 509 ms|PASS|F|—|
|QA-01|Clean installations and builds|Clean installations and builds → both compile|PASS|F|—|
|QA-02|BSON restore|BSON restore → two scoped records identical|PASS|F|—|
|QA-03|Read-only public smoke|Read-only public smoke → web, JSON health and release integrity|PASS|P|—|
|QA-04|Runtime audits|Runtime audits → no reported findings at check time|PASS|F|—|
|QA-05|Five-minute endurance|Five-minute endurance → 476 sends and events including ramp|PASS|F|—|
|QA-06|HTTP fixture|HTTP fixture → status, redirect, interruption, timeout and recovery|PASS|F|—|
|QA-07|Cloud and webhook fixtures|Cloud and webhook fixtures → signature, account and pagination checks|PASS|P|—|
|QA-08|Incident plan comparison|Incident plan comparison → no blocking sort on candidate|PASS|F|—|
|QA-09|Run remote CI|Run remote CI → require green checks|BLOCKED|E|—|
|QA-10|Provider staging|Provider staging → verify integrations with test roles|BLOCKED|E|—|
|QA-11|Atlas recovery|Atlas recovery → restore private snapshot into isolated staging|BLOCKED|E|—|
|QA-12|Container build|Container build → verify both images|BLOCKED|E|—|
|QA-13|Day-scale endurance|Day-scale endurance → assess slow drift|NOT RUN|U|—|
|QA-14|Independent browser engines|Independent browser engines → verify Safari and Firefox|NOT RUN|U|—|
|QA-15|Cross-process delivery|Cross-process delivery → outside singleton topology|NOT APPLICABLE|N|—|
