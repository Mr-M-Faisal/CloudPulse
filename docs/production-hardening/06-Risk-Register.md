# Operational risk register

Planning estimates, not observed incident frequencies. Likelihood and impact each range from 1 (rare or negligible) to 5 (frequent or severe). Product bands are Low 1–4, Medium 5–9, High 10–16 and Critical 17–25. Residual L/M/H assumes listed active controls only. Role owners are proposed. Review monthly, before any scale change and after incidents. R25 and R30 require an explicit availability decision before promising continuous monitoring.

ID and risk | L | I | Score | Band | Component | Control | Mitigation | Contingency | Detection | Owner | Status | Residual
---|---|---|---|---|---|---|---|---|---|---|---|---|---
R01 – Render free instance sleeping.|4|4|16|High|API|health endpoint|Use always-on service|Wake and reconcile missed checks|heartbeat gaps|Ops|Manual|M
R02 – MongoDB storage exhaustion.|3|5|15|High|Atlas|TTL|Disk alarms at 70/85%|Scale storage before writes fail|disk forecast|DBA|Manual|M
R03 – Excessive telemetry growth.|4|4|16|High|Metrics|unique key and TTL|Review intervals and growth|Throttle noisy senders|daily inserts|DBA|Partial|M
R04 – Database connection exhaustion.|3|4|12|High|Mongo client|20 connection cap|Measure peak checkout|Reduce workers|503 and wait times|API|Implemented|M
R05 – Backend resource exhaustion.|3|4|12|High|API|body and query caps|Profile large fleets|Shed heavy reads|RSS and p95|Ops|Partial|M
R06 – Authentication credential exposure.|2|5|10|High|Auth|hashed passwords and cookies|Restrict logs and rotate keys|Invalidate sessions|401 spikes|Security|Partial|M
R07 – Monitoring agent credential compromise.|2|5|10|High|Host|hashed agent credential|Limit file permissions|Revoke and reenroll|unexpected host details|Ops|Partial|M
R08 – Third-party API failure.|4|3|12|High|Providers|timeouts and sync status|Review quotas|Pause affected sync|last successful sync|Ops|Partial|M
R09 – AWS API cost increases.|3|3|9|Medium|AWS|optional bindings|Set cost alerts|Disable costly polling|billing delta|Finance|Manual|M
R10 – Duplicate background jobs.|3|4|12|High|Scheduler|leases and noOverlap|Single scheduler|Stop extra workers|duplicate events|API|Partial|M
R11 – Socket.IO connection exhaustion.|3|4|12|High|Sockets|owner rooms and backoff|Limit at edge|Drain excess clients|connection count|Ops|Partial|M
R12 – Data inconsistency.|3|4|12|High|Telemetry|watermarks and uniqueness|Reconcile interrupted writes|Refresh with fresh sample|timestamp drift|API|Partial|M
R13 – Unavailable monitoring history.|3|4|12|High|History|TTL and index|Agree retention|Restore isolated copy|history gaps|DBA|Manual|M
R14 – Accidental production deployment.|2|5|10|High|Deploy|PR policy|Protect environments|Revert promotion|unexpected SHA|Release|Manual|L
R15 – Dependency vulnerabilities.|3|4|12|High|Dependencies|lockfiles|Schedule advisory review|Pin patched version|CI audit|Security|Partial|M
R16 – Agent release incompatibility.|2|4|8|Medium|Agent|hash checks|Test separate candidate|Restore known release|install failures|Release|Partial|L
R17 – AWS EC2 instance replacement.|4|3|12|High|EC2|offline detection|Automate approved bootstrap|Reenroll replacement|instance ID changed|Ops|Manual|M
R18 – Agent installation interruption.|3|3|9|Medium|Installer|one-use exchange|Validate service state|Regenerate code|pending setup|Ops|Partial|L
R19 – Incorrect infrastructure health calculations.|3|4|12|High|Analysis|coverage tests|Check stale sources|Use raw samples|score divergence|API|Partial|M
R20 – Notification delivery failure.|3|4|12|High|Mail|leased retries|Alert on exhausted attempts|Manual contact|failed outbox|Ops|Partial|M
R21 – Monitoring false positives.|3|3|9|Medium|Alerts|consecutive breaches|Tune clock and interval|Review and acknowledge|incident churn|Ops|Partial|M
R22 – Unauthorized cross-user resource access.|2|5|10|High|Ownership|owner checks and tests|Extend negative tests per route|Disable access and investigate|audit anomaly|Security|Partial|M
R23 – CI/CD pipeline failure.|3|3|9|Medium|Actions|build and tests|Require checks|Retain last green SHA|failed runs|Release|Partial|L
R24 – Backup restoration failure.|3|5|15|High|Recovery|local rehearsal|Test full Atlas clone|Try older snapshot|restore mismatch|DBA|Manual|H
R25 – Single backend instance failure.|4|5|20|Critical|Render|health and restart|Always-on with external probe|Restore previous instance|external downtime|Ops|Open|H
R26 – Provider API changes.|3|3|9|Medium|Integrations|mock contracts|Monitor deprecations|Suspend affected provider|schema errors|API|Partial|M
R27 – Incorrect timezone handling.|2|3|6|Medium|Charts|UTC tests|Include DST fixtures|Compare UTC export|bucket mismatch|UI|Partial|L
R28 – Oversized report generation.|2|3|6|Medium|Export|bounded chart ranges|Measure large exports|Shorten range|browser memory|UI|Partial|L
R29 – Excessive external monitoring requests.|3|4|12|High|Probes|intervals and create limit|Review aggregate quotas|Pause excess checks|probe traffic|Ops|Partial|M
R30 – Future multi-instance deployment issues.|4|5|20|Critical|Scale-out|local rooms and jobs|Gate replica changes|Return to one worker|missed updates|Ops|Open|H
