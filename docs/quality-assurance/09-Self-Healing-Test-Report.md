# Recovery behavior

See SH-01–33 in [02](02-Requirements-Traceability-Matrix.md) for individual outcomes and [10](10-Failure-Simulation-Report.md) for timing. The application can contain failures and retry selected work. Host supervision, provider credentials and database restoration remain operator responsibilities.

|Mechanism|Observed result|Evidence|
|---|---|---|
|Retry|Default three attempts, initial 500 ms, cap 4 s, 20 s budget. Custom fixture with four attempts, 100 ms initial, 250 ms cap and random 0.5 requested 80, 160, 200 ms. Permanent 401 stopped. Abort and deadline ended retries.|operations and quality tests. Mock waits are not wall time|
|Provider circuit|Fresh 30 s cache reused. Throttle after expiry enforced 90 s floor. Other binding worked. Exactly one successful concurrent half-open probe. Failed half-open returned to open. Denied or exhausted credentials blocked.|cloud-recovery and policy tests|
|Background processing|Three failing optional jobs suppressed the next call. Advancing clock 60,001 ms permitted a healthy probe. Active worker overlap blocked. Expired ownership permits another network call. Only the winner may persist.|quality and readiness|
|Journal and pressure|Simulated writer failure left processing alive, grouped events capped at 100. Three high samples activated pressure control and three normal cleared it.|operations. No real OOM induced|
|Agent|Same payload reused for retry, provider delays respected, terminal credentials and redirects stopped, shutdown interrupted sleep. Docker errors stayed local.|Python tests. No systemd proof|
|Recovery email|Local mail after temporary failure produced three opening and three resolution messages. Failed state and authorized manual retry tested.|reliability. No real inbox|

OPERATIONS_INTERVAL_SECONDS defaults to 60 (15–900), OPERATIONS_RSS_MB to 400. Tune to actual memory allowance. Do not enable destructive automated repairs. Follow [maintenance](../automated-operations/09-Maintenance-Runbook.md) and [escalation](../automated-operations/11-Escalation-Policy.md).
