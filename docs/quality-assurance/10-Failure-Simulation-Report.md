# Controlled failures and timing

|Case|Fault and expected control|Observed|
|---|---|---|
|SH-01/02|Stop only the disposable database. Reject writes while down. Hold until escalation and restart.|Local startup about 3.64 s. Loss detected in 0.524 s, write 503. Health returned 200 after 9.815 s of recovery polling. Next write 201. Detected → Recovering → Manual intervention required → Recovered.|
|SH-03/04/30/31|Stop the disposable Node process after dashboard activation, wait two seconds, relaunch against same test database and submit again.|8.195 s from fixture signal through Live and a successful new Python once run. Includes launch and collection. This verifies client restoration with operator restart, not automatic OS supervision.|
|SH-05/24|Use browser offline mode and independent widget request failure.|Reconnecting → Live without reauthentication. Other content survived. Retry recovered the failed widget.|
|SH-10/11/18|Block mock CloudWatch send until the real abort signal after cache expiry.|8.015 s to timeout, 503 and CONNECTION_TIMEOUT. Same binding cooled, another succeeded. Advancing clock 120 s allowed recovery. Expired data removed rather than displayed as current.|
|SH-12/13/28|Return GitHub fixture 503 and separately throw from mail sender.|Project error recorded with existing run retained, cleared on success. SMTP retries and recovery notifications verified in report 09.|
|SH-14–16|Hold first probe, expire lease and allow a new check. Finish old worker last.|Two claims overall. New 204 at 7 ms retained. Independent removal case did not resurrect records.|
|SH-29/32|Simulate slow release responses and a gap in counters.|Bounded retries and missing throughput verified. Actual Render sleep duration, prolonged multi-day agent outage and historical backfill unverified.|

Timings are individual observations and include polling. No provider SLA inferred. Additional combinations such as a real database outage during a simultaneous provider deadline were not tested. No external service interruption was induced.
