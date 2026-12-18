# Local benchmark

Windows, Node 24, four logical CPUs, real loopback MongoDB. Use scripts/Use-TestCache.ps1 and a disposable TEST_MONGODB_URI then node backend/scripts/local-benchmark.mjs. Synthetic 100 hosts, 1,440 history samples and 1,000 incidents. Three waves per concurrency level, 558 accepted posts per run. Single runs include cold paths and other workstation activity. No production traffic or SLA inference. Idle rule measures a job, not an HTTP request.

List average improved from 11.32 to 8.27 ms. Health fell from 29 to 24 commands. Chart mean improved but p95 rose. Login, monitor and incident means regressed in this run. At 100 concurrent posts throughput increased while p95 rose. Repeat on representative staging infrastructure before drawing capacity conclusions. CPU is process usage relative to one core. RSS is sampled after each case, not peak memory. A dash omits p99 below 100 observations.

## Before

4 initMs 731 · incident keys/docs/sort 1000 1000 true · metricBSON 215

Case | N | Total ms | Mean ms | p50 | p95 | p99 | Ops/s | Bytes/op | Commands/op | CPU % | RSS MiB
---|---|---|---|---|---|---|---|---|---|---|---
login|3|1746.47|582.1|580.95|618.57|-|1.72|88|1|86.75|199.68
post1|3|69.73|23.18|17.43|35.22|-|43.02|19|3|179.27|199.78
post10|30|377.22|118.25|96.09|170.22|-|79.53|19|3|107.89|201.72
post25|75|825.26|254.91|263.98|299.05|-|90.88|19|3|90.88|222.9
post50|150|1279.98|392.59|403.75|432.93|442.39|117.19|19|3|96.41|232.11
post100|300|2183.96|642.59|653.05|700.58|718.62|137.36|19|3|105.22|248.92
me|12|57.68|4.78|3.11|11.19|-|208.04|88|1|107.49|249.15
list|12|136.37|11.32|11.46|16.27|-|88|20903|1|149.59|251.79
detail|12|62.48|5.18|3.72|9.92|-|192.06|218|1|49.62|251.81
latest|12|99.56|8.26|7.02|12.77|-|120.53|284|2|62.27|251.95
chart|12|241.69|20.07|20.05|25.16|-|49.65|11929|5|51.72|252.89
monitors|12|52.5|4.35|2.71|8.04|-|228.59|15|1|30.48|253.18
incidents|12|151.17|12.54|11.89|17.63|-|79.38|24215|1|51.6|254.75
docker|12|114.07|9.46|9.81|14.27|-|105.19|26|3|96.43|255.16
delivery|12|103.86|8.59|8.45|11.38|-|115.54|39|2|30.81|255.31
costs|12|82.49|6.84|5.25|12.16|-|145.46|45|2|76.37|255.37
health|12|987.76|82.28|82.58|95.5|-|12.15|6402|29|52.24|258
idleRule|12|149.28|12.38|11.48|18.64|-|80.39|0|5|42.2|258.23

## After

4 initMs 795 · incident keys/docs/sort 100 100 false · metricBSON 215

Case | N | Total ms | Mean ms | p50 | p95 | p99 | Ops/s | Bytes/op | Commands/op | CPU % | RSS MiB
---|---|---|---|---|---|---|---|---|---|---|---
login|3|2342.44|780.67|715.59|959.42|-|1.28|88|1|72.06|199.58
post1|3|75.79|25.22|26.26|36.44|-|39.58|19|3|83.12|200.88
post10|30|450.18|139.33|135.8|183.98|-|66.64|19|3|83.08|202.27
post25|75|1083.13|330.54|309.45|421.79|-|69.24|19|3|73.58|224.23
post50|150|1369.48|414.72|418.64|483.9|486.9|109.53|19|3|91.35|230.67
post100|300|2031.02|584.77|570.91|720.34|740.78|147.71|19|3|96.11|246.19
me|12|53.7|4.43|4.32|6.18|-|223.45|88|1|115.45|246.43
list|12|99.96|8.27|7.99|11.13|-|120.05|20903|1|78.03|247.19
detail|12|74.86|6.2|5.12|10.04|-|160.3|218|1|62.79|247.22
latest|12|82.21|6.82|6.12|11.29|-|145.98|284|2|57.17|247.78
chart|12|204.27|16.97|16.5|29.97|-|58.75|12122|4|46.02|249.22
monitors|12|115.28|9.57|7.35|18.72|-|104.09|15|1|109.3|249.38
incidents|12|200.55|16.64|15.32|32.87|-|59.83|24215|1|62.83|251.99
docker|12|112.96|9.37|7.85|17.1|-|106.23|26|3|41.61|252.11
delivery|12|58.36|4.82|4.59|7.04|-|205.62|39|1|80.53|252.19
costs|12|82.38|6.82|6.05|11.86|-|145.66|45|2|37.63|252.38
health|12|656.72|54.68|48.84|89.25|-|18.27|6402|24|64.26|253.64
idleRule|12|94.95|7.88|6.41|18.22|-|126.38|0|5|131.65|254.54
