# Capacity estimates

Assume one sample per minute, 30 days, 215 measured BSON bytes per sample and an illustrative 150 additional bytes for all indexes per sample. Decimal GB before replication, compression, TTL lag and free space. More metadata increases size. Divide the interval into 60 to scale the telemetry columns. Two open tabs per user, 200 assumed users in the final scenario. One endpoint check per server per minute, one enabled alert per server evaluated every 15 seconds. No optional cloud integrations in these totals.

Users | Hosts | Posts/min | Rows/day | Data GB/month | Index GB/month | Sockets | HTTP probes/min | Rule evaluations/min
---|---|---|---|---|---|---|---|---
1|1|1|1440|0.0093|0.0065|2|1|4
10|25|25|36000|0.2322|0.1620|20|25|100
50|100|100|144000|0.9288|0.6480|100|100|400
100|500|500|720000|4.6440|3.2400|200|500|2000
200|1000|1000|1440000|9.2880|6.4800|400|1000|4000

Inventory every minute adds up to another host request per minute per opt-in host. Budget provider calls separately using active projects × pages × calls per sync × syncs per hour including retries. Include mail, check history, backups and network egress. Cost sync wakes every five minutes and delivery sync every 30 seconds. Actual API activity depends on eligibility. A 100-client burst does not validate sustained 1,000-host operation.

Track queue age, checkout errors, TTL lag, CPU, memory, query p95, billable calls and socket counts. If jobs exceed their interval, separate scheduling and use a durable queue with idempotent workers. If reads dominate, measure cache hit potential before introducing Redis. Before adding replicas provide shared quota enforcement, cross-node socket rooms and polling affinity plus single job ownership. Consider partitioning or a time-series store only when retention, write volume or history scans exceed measured Atlas budgets. Recheck uniqueness and alert ordering before migration.
