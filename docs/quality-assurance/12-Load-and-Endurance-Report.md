# Bounded workload

Run backend/scripts/qa-endurance.mjs 300 as in report 01. Loopback only. Stop at round boundaries above 512 MiB RSS or requested time plus 120 s. HTTP and connection waits limited to 10 s. Max selectable duration one hour. Each wave opens scoped sockets, posts telemetry, retrieves server lists, charts and incidents, runs rule and offline evaluation and checks event and disconnect counts. No external probes. CSV checked in Chrome separately.

|Step|Users / sockets|Agents|HTTP|Elapsed ms|HTTP p95 ms|RSS MiB|Heap MiB|
|---|---:|---:|---:|---:|---:|---:|---:|
|L01|1|1|4|221|82|155|61|
|L02|5|10|25|217|77|157|72|
|L03|10|25|55|401|167|164|71|
|L04|25|50|125|679|270|180|71|
|L05|50|100|250|1183|509|231|114|

Accelerated ramp followed by 29 waves with five users and ten agents spaced approximately ten seconds apart. Soak 300.502 seconds. Including ramp, 303.728 seconds, 1,184 measured HTTP operations, zero observed HTTP failures, 476 accepted sends, 476 persisted records and 476 received events. No observed wrong-owner event or count mismatch. Realistic cadence was not sustained at peak concurrency.

Peak checked-out connections 20. 6,737 database commands averaged 7.87 ms. Loop delay p95 16.61 ms. Process CPU 13.906 seconds. Soak samples showed 120–129 MiB RSS, 48–60 MiB heap, 2 timers and 0 checked-out connections at each round end. Final RSS 127 MiB, heap 52 MiB. No obvious monotonic growth. Timers do not measure notification backlog. No full queue-depth series, day-scale leak result or hosted throughput estimate. [Machine evidence](results.json).
