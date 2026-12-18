# Local performance comparison

Same backend/scripts/local-benchmark.mjs copied into a clean main archive. Start disposable Mongo on 127.0.0.1 **port 28457** and set TEST_MONGODB_URI to that exact loopback URI. Match seeds and lockfiles. No frontend, public network or provider calls. Each run completed without HTTP failure. First calls are first route accesses after setup, not hosting cold starts. Nearest-rank p99 only for N ≥ 100. Process CPU relative to one core can exceed 100%. RSS sampled at case end. DB commands are driver operations, not individual records.

## Three comparisons, main → combined

|Measurement|Initial diagnostic pair|Clean comparison pair|Repeat pair|
|---|---|---|---|
|login mean ms|369.65 → 381.34|397.05 → 373.46|375.61 → 379.02|
|list mean ms|6.72 → 4.87|7.9 → 5.1|8.16 → 4.71|
|chart mean ms|10.49 → 8.39|11.79 → 8.83|11.5 → 8.91|
|incidents mean ms|6.75 → 4.64|7.23 → 4.57|6.83 → 4.67|
|health mean ms|46.68 → 29.83|45.39 → 45.91|45.96 → 30.75|
|idleRule mean ms|6.4 → 6.46|6.37 → 10.14|6.22 → 6.64|
|post100 mean ms|336.7 → 353.04|326.28 → 396.62|519.29 → 388.27|
|post100 p95 ms|385.84 → 406.1|378.28 → 576.42|681.32 → 551.88|
|post100 ops/s|264.73 → 251.76|271.54 → 225.8|170.08 → 227.91|

Initial pair preceded final 408 classification change. Final two pairs ran candidate before control. Chart commands dropped from five to four and infrastructure health from 29 to 24. Lists, charts and incidents improved consistently. Health latency and idle evaluation varied. At 100 concurrent writes, the first two comparisons slowed, then main itself reached 681 ms p95. Both paths used three commands per write. Candidate RSS generally higher. Timing alone cannot isolate code cost from scheduler, disk or garbage collection. Profile with more randomized runs on dedicated staging hardware before adopting a capacity target. CSV is client-side and checked for correctness separately. No export throughput claim.

## Main · second pair

cpus 4 initMs 406 · incident keys/docs/sort 1000 1000 true · metricBSON 215 · indexBytes 16384 avgBson 215. loopP95ms 60.030975 poolPeak 20 dbMeanMs 12.698350071736012

|Operation|N|Wall ms|Mean ms|p50|p95|p99|Ops/s|B/op|DB/op|CPU %|RSS MiB|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|firstLogin|1|380.34|380.21|380.21|380.21|-|2.63|88|1|102.8|172.02|
|login|3|1191.27|397.05|380.95|435.55|-|2.52|88|1|97.12|171.99|
|post1|3|124.57|41.48|36.31|75.19|-|24.08|19|3|37.73|172.53|
|post10|30|175.4|54.69|45.72|74.27|-|171.04|19|3|115.17|174.4|
|post25|75|366.72|113.26|109.78|125.84|-|204.51|19|3|110.71|178.27|
|post50|150|626.57|190.41|197.15|216.46|218.58|239.4|19|3|149.7|185.75|
|post100|300|1104.82|326.28|331.69|378.28|380.98|271.54|19|3|137.13|238.9|
|first-me|1|8.69|8.67|8.67|8.67|-|115.11|88|1|184.18|239.03|
|me|20|50.26|2.49|2.31|3.02|-|397.92|88|1|61.68|239.2|
|first-list|1|10.9|10.86|10.86|10.86|-|91.75|20903|1|146.8|239.29|
|list|20|158.9|7.9|7.49|9.86|-|125.86|20903|1|117.68|245.11|
|first-detail|1|4.56|4.55|4.55|4.55|-|219.15|218|1|0|243.74|
|detail|20|61.75|3.06|2.8|4.48|-|323.89|218|1|76.11|244.29|
|first-latest|1|7.28|7.26|7.26|7.26|-|137.41|284|2|0|244.3|
|latest|20|80.44|4|3.7|5.1|-|248.63|284|2|78.32|244.32|
|first-chart|1|25.21|25.19|25.19|25.19|-|39.66|12122|5|0|244.42|
|chart|20|236.63|11.79|10.36|17.17|-|84.52|12122|5|92.13|245.74|
|first-monitors|1|3.3|3.28|3.28|3.28|-|302.95|15|1|0|245.8|
|monitors|20|61.31|3.04|2.59|3.8|-|326.2|15|1|102.75|247.08|
|first-incidents|1|8.11|8.08|8.08|8.08|-|123.3|24215|1|0|247.14|
|incidents|20|145.51|7.23|6.74|9.9|-|137.44|24215|1|85.9|250.06|
|first-docker|1|7.31|7.28|7.28|7.28|-|136.83|26|3|0|250.09|
|docker|20|102.22|5.09|4.95|5.81|-|195.65|26|3|91.96|250.27|
|first-delivery|1|5.13|5.12|5.12|5.12|-|194.98|39|2|0|250.27|
|delivery|20|86.23|4.29|4.31|5.16|-|231.95|39|2|109.01|251.54|
|first-costs|1|4.94|4.93|4.93|4.93|-|202.22|45|2|0|251.54|
|costs|20|84.62|4.2|4.11|5.02|-|236.34|45|2|92.17|251.57|
|first-health|1|50.18|50.16|50.16|50.16|-|19.93|6402|29|61.77|251.68|
|health|20|908.37|45.39|44.42|50.68|-|22.02|6402|29|80.91|252.85|
|idleRule|20|127.84|6.37|5.95|7.54|-|156.45|0|5|11.73|253.07|

## Corrected candidate · second pair

cpus 4 initMs 424 · incident keys/docs/sort 100 100 false · metricBSON 215 · indexBytes 16384 avgBson 215. loopP95ms 62.717951 poolPeak 20 dbMeanMs 15.361226808027263

|Operation|N|Wall ms|Mean ms|p50|p95|p99|Ops/s|B/op|DB/op|CPU %|RSS MiB|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|firstLogin|1|418.24|418.1|418.1|418.1|-|2.39|88|1|104.48|201.43|
|login|3|1120.5|373.46|374.89|379.86|-|2.68|88|1|97.63|201.59|
|post1|3|45.93|15.23|13.33|23.26|-|65.31|19|3|102.32|202.52|
|post10|30|180.93|56.69|50.89|71.14|-|165.81|19|3|129.89|203.66|
|post25|75|409.22|126.19|125.41|143.61|-|183.28|19|3|118.28|225.91|
|post50|150|648.12|197.69|204.92|216.36|216.63|231.44|19|3|142.26|232.27|
|post100|300|1328.59|396.62|344.46|576.42|579.75|225.8|19|3|119.98|248.06|
|first-me|1|8.69|8.67|8.67|8.67|-|115.1|88|1|0|248.09|
|me|20|59.83|2.96|2.75|4.22|-|334.3|88|1|78.56|248.23|
|first-list|1|10.42|10.38|10.38|10.38|-|96.02|20903|1|144.02|248.29|
|list|20|102.94|5.1|4.41|7.53|-|194.29|20903|1|106.86|249.86|
|first-detail|1|5.48|5.47|5.47|5.47|-|182.47|218|1|273.7|249.97|
|detail|20|60.59|3|2.88|3.78|-|330.11|218|1|26.41|250.72|
|first-latest|1|7.84|7.82|7.82|7.82|-|127.52|284|2|0|250.72|
|latest|20|85.41|4.24|3.85|4.59|-|234.17|284|2|73.76|251.92|
|first-chart|1|13.87|13.85|13.85|13.85|-|72.07|11929|4|0|252.04|
|chart|20|177.22|8.83|8.11|10.96|-|112.86|11929|4|61.51|253.24|
|first-monitors|1|4.1|4.08|4.08|4.08|-|243.88|15|1|0|253.28|
|monitors|20|55.79|2.77|2.35|3.97|-|358.49|15|1|111.13|253.48|
|first-incidents|1|7.38|7.35|7.35|7.35|-|135.55|24215|1|0|253.59|
|incidents|20|92.17|4.57|4.27|5.62|-|216.98|24215|1|101.98|256.31|
|first-docker|1|7.29|7.27|7.27|7.27|-|137.18|26|3|219.48|256.41|
|docker|20|124|6.17|5.27|10.61|-|161.29|26|3|87.1|254.83|
|first-delivery|1|5.62|5.59|5.59|5.59|-|178.08|39|1|0|254.95|
|delivery|20|99.22|4.93|4.7|6.81|-|201.58|39|1|63.5|255.1|
|first-costs|1|14.39|14.36|14.36|14.36|-|69.51|45|2|0|255.64|
|costs|20|251.24|12.53|6.75|22.3|-|79.61|45|2|24.68|255.76|
|first-health|1|46.82|46.8|46.8|46.8|-|21.36|6402|24|68.35|255.9|
|health|20|918.96|45.91|39.34|67.36|-|21.76|6402|24|57.78|256.02|
|idleRule|20|203.41|10.14|8.61|17.35|-|98.32|0|5|61.94|257.79|
