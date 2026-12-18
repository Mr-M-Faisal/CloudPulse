# What CloudPulse monitors internally

```mermaid
flowchart TD
  A[API completion and ingestion] --> R[Process counters]
  B[MongoDB events and lightweight ping] --> R
  C[Cron outcomes and leases] --> R
  D[Memory and loop delay] --> R
  R --> L[Restricted host logs]
  D --> G[Defer optional sync under pressure]
  E[Provider response] --> F[Per-resource cooldown]
  F --> H[Verify on next eligible sync]
  H --> L
  I[Owned metrics and incidents] --> J[Existing health recommendations]
```

GET /api/v1/health still returns the original minimal connectivity contract. Only the service operator should read the platform logs. No global dashboard, privileged customer role or public diagnostics route was added. User-facing findings are calculated after ownership checks.

Read operations events once per interval. Healthy means the database is connected and no monitored request errors, job degradation or sustained pressure were observed in that window. Degraded means investigate. Unavailable means the database connection is down. Unknown means a job has not run. Recovering means another attempt is underway. Disabled applies to unconfigured mail. A completed scheduler tick does not prove provider health. Use the resource's last successful sync and failure events for that.

The sample includes mean request time, HTTP 5xx fraction, one internal ping duration, active socket count, process RSS, heap, loop p95, accepted new sample count and last receipt. Budget one database ping per minute by default. No outbound heartbeat. An absent process produces no report.

After three consecutive readings over the RSS threshold or 250 ms loop p95, skip optional periodic delivery and cost work. Three healthy readings release the hold. No data eviction, forced restart or forced garbage collection. Only temporary cache entries are evicted. The estimate of 215 bytes per accepted sample comes from the [local benchmark](../production-hardening/09-Performance-Benchmark.md). Multiply interval totals by expected periods only under comparable load. Indexes, metadata, compression, TTL lag and actual free space are unknown. Check Atlas before forecasting exhaustion.
