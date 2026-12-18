# Which operations may recover automatically

Classification is internal. Client errors keep their existing response shapes. Classifying a failure does not authorize replaying a write. See the [matrix](03-Failure-Recovery-Matrix.md) for detection, attempts and verification.

Category | Severity | Allowed action and deadline | Fallback and escalation
---|---|---|---
NETWORK_ERROR / CONNECTION_TIMEOUT | Warning | Idempotent startup only, 3 attempts within 20 s plus driver completion | Fail startup, inspect DNS and routing
DATABASE_UNAVAILABLE | Critical | Driver topology monitoring after boot | 503 until connected, investigate after 3 intervals
DATABASE_OPERATION_TIMEOUT / RESOURCE_EXHAUSTION | High | No HTTP write replay, five-second pool checkout | Throttle optional work, investigate slow operations
EXTERNAL_API_UNAVAILABLE / PROVIDER_RATE_LIMITED | Warning | Defer to the next resource probe, honor supplied retry floor | Mark prior sync stale, stop automatic probing after five failures
AUTHENTICATION_FAILED / AUTHORIZATION_FAILED | High | No credential retries | Deny, pause affected sync, require approved access correction
DATA_VALIDATION_FAILED / DATA_INTEGRITY_CONFLICT | Warning | No general retries | Reject or reconcile only by established unique key
INVALID_CONFIGURATION | High | No startup retries | Operator validates settings
UNEXPECTED_INTERNAL_ERROR | High | No blind replay | Sanitized classification, inspect deployment and request ID
Job or notification failure | High | Cron and incident outbox own recovery | See [job rules](07-Background-Job-Recovery.md)
Socket or agent delivery loss | Warning | Client owns retries | Preserve last known data with time and connection status

A recovery moves through Detected, Recovery scheduled, Recovering and Recovered when verification succeeds. Repeated failures can record Recovery failed, Cooldown and Manual intervention required. Synchronous paths may skip scheduling. Manual intervention is an escalation, not a command to stop core monitoring or disable the driver.

The journal groups fixed component and category names, up to 100 keys per process. It records observation counts, first and latest times, retry and recovery counts, mean time to recovery and last verification method. Repeated unresolved failures appear in the interval report. No database log dependency. A failed log writer produces a fixed warning without recursion. Retain host logs for cross-restart investigations. Process counters restart from zero.
