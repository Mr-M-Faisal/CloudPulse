# Retry ownership and circuit breakers

Use a single retry owner. The reusable retry utility passes a cancellation signal, clamps exponential waits with jitter, observes a total deadline and refuses noneligible failures. It cannot cancel arbitrary work that ignores its signal. Mongo startup relies on the driver's five-second selection timeout. No new automatic HTTP retries for customer writes.

| Component | Admission and limit | How to recover or pause |
|---|---|---|
| Deployment project | Exclusive 90 s claim. After failure wait at least 15 minutes, doubling with up to 10% jitter. Provider Retry-After is a floor. | Verify last sync and previous runs. A verified credential change or a successful manual sync clears the hold. Respect the existing one-minute manual limit. |
| Cost account | Exclusive 120 s claim. Base interval 12–168 hours, normally 24. Failed schedules back off. Manual cooldown at least six hours. | Check role trust, costs and cache date before requesting a paid refresh. |
| CloudWatch binding | Up to four active reads per process and one per binding. Eight-second signal, SDK up to two attempts. Thirty-second cache, 64 keys. | Stale entries removed on access. After a persistent hold verify bindings and restart the service through an authorized rollout. Disable via AWS_CLOUDWATCH_ENABLED. |
| Browser | Eight retries with jitter, delay capped at 30 seconds. | Restore network or return to the tab to resume. Reload if needed. Sign in on session expiry. Close the tab to stop. |

Closed allows normal operation. Open suppresses automatic calls until due. Half-open allows one lease holder or local probe. Successful verification resets failures. Denied access or five consecutive failures pause automatic sync. Explicit owner actions may probe a paused connection within manual limits. Provider records retain the existing cache and error message. Avoid treating a cached result as live. CloudWatch state is process-local. SDK retries happen within one provider operation. Do not add another outer fetch loop.

Website probes always run on their own schedule. A monitored site's failure is meaningful evidence. Never mask it behind an integration breaker. For an emergency stop, disable the affected optional integration using its existing settings where available, or roll back under operator approval. No automatic credential rotation.
