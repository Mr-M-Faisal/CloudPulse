# Maintenance runbook

1. Read the latest operations log from the restricted Render service. Verify the timestamp. If missing, first check whether the service is running. Do not send artificial keep-alive requests.
2. Compare database health and API errors with scheduler timestamps. Search by generated request ID. Never paste environment files, raw headers or customer payloads into tickets.
3. For a failed sync inspect its last successful time. Wait for the indicated cooldown. Check access and quota before manually retrying. Verify the timestamp advances. For a failed incident email inspect the outbox and provider acceptance first.
4. For repeated degradation inspect memory, event loop p95, connections and active jobs. Compare storage estimates with actual Atlas metrics and the [capacity model](../production-hardening/08-Capacity-Planning.md). Use existing retention only. No automatic storage purchases.
5. Weekly review dependency proposals, recurring failure categories and coverage gaps. Confirm backup success and independently monitor availability if continuous monitoring is required.

Optional backend settings are OPERATIONS_INTERVAL_SECONDS (15–900, default 60) and OPERATIONS_RSS_MB (64–65536, default 400 MiB). Choose a threshold below the actual host budget with headroom. Existing variables and ports are unchanged. Increasing the sampling period slows escalation. For a faulty new mechanism use [approved rollback](12-Disaster-Recovery.md). No runtime command interface exists.
