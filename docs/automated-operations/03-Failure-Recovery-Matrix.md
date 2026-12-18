# Initial audit and recovery matrix

Baseline cd99535 includes [production hardening](../production-hardening/13-Production-Readiness-Report.md). Render runs the API, Socket.IO and six cron definitions together. A sleeping process cannot monitor itself. No verified external watchdog, administrator role or redundant scheduler. Atlas remains the authority. Do not replay customer writes or invent checks for gaps.

Failure / component | Detection and prior behavior | Response and verification | Bound / cooldown | Escalation and risk
---|---|---|---|---
Mongo startup | Selection error ended boot immediately | Retry transient selection only, then await indexes | 3 total, jitter then exit | Host operator checks routing or credentials, API down
Mongo runtime | Driver monitors topology, operations may queue | Refuse persistence while disconnected, verify ready event | No second reconnect loop | Check Atlas on persistent outage, missed samples
API overload | No trend, pool already bounded | Measure RSS and loop lag, defer optional sync until stable | Three bad or three good observations | Review workload, stale caches
Scheduled work | Cron noOverlap and local active set | Track durations and failed runs, resume on normal ticks | No immediate replay | Repeated failure or stale job, lost coverage
Alert evaluation | Rule lease and cursor | Fence updates, replay from persisted data | 60 s claim | Inspect stalled cursor, missed alert
Website check | Four workers, 30 s claim | Reclaim expired work, reject late completion | 20 per tick, no retry inside probe | Verify check times, missing history
Agent offline | Receipt cutoff and status compare | Resolve only with fresh authorized evidence | 15 s sweep | Investigate clock or host, false outage
Telemetry duplicate | Unique key and watermark | Preserve original measurement, verify next heartbeat | No write replay by recovery controller | Flag partial state, stale status
Deployment / costs | Existing schedules and leases, repeated denials | Gate each resource, keep prior cache, verify new sync | Provider floor plus scheduled interval | Repair credentials or quotas, stale dashboard
SMTP | Leased incident outbox, all failures retried | Stop on permanent rejection, verify provider acceptance | Five attempts with backoff, single owner retry | Inspect provider logs, ambiguous acceptance
Socket loss | Eight jittered attempts | Fresh ticket, refresh state, wake on network return | 30 s cap per delay | Sign in on expired session, stale view
Agent interruption | Three sends and systemd restart | Keep published version, isolate candidate recovery | Three sends, candidate restart window | Reenroll only with permission, missing data
Docker collector | Separate optional worker | Keep core measurements, check next snapshot | One pending task | Check daemon access, incomplete inventory
Bad input / authorization | Owner filters and schema validation | Reject without retry, observe status | Zero retries | Correct request or credentials, confidentiality
Failure evidence | Process logs only | Bounded summaries and sanitized logs | No recursive retry | Investigate log loss, limited history
Hosting outage | Local process absent | External operator verifies health and intervenes | No in-process restart | Hosting configuration, service unavailable
