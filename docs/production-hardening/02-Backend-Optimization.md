# Backend performance and availability

A1, A2 and A6. The API previously hydrated a server to check ownership and fetched delivery runs for an empty project set. Owner existence checks and explicit public fields now avoid unnecessary work. Independent chart and container queries overlap. A map replaces repeated watch scans. Health reviews run in bounded pairs. Delivery requests with no projects now need one command instead of two. See [measurements](09-Performance-Benchmark.md).

The unparameterized server response remains compatible. Opt into GET /api/v1/servers?page=1&limit=25 for bounded reads. Treat more as an indication that another page exists. Offset paging can drift during registration. Large legacy lists and per-host health work remain scaling constraints.

One process owns the scheduler. SIGINT and SIGTERM mark the app as draining, stop schedules, wait for active jobs and Socket.IO closure, close the cloud client and disconnect MongoDB. Repeated signals are idempotent. After 25 seconds a stuck process exits nonzero. Test the host's termination window and SMTP behavior during rollout. Readiness reports database connectivity, not the freshness of every integration.
