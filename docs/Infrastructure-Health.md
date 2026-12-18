# Infrastructure Health

Open Infrastructure Health and choose the past 15 minutes, hour, day or week. Use Analyze again to refresh. Each page contains up to five owned servers. The displayed mean excludes unscored hosts and covers the current page only. This deterministic calculation is separate from the API readiness route.

## Score version 1

The backend groups actual host samples by UTC minute. Only completed minutes count toward the current score. Pending setup, revoked access, offline status, a last receipt older than 180 seconds or a newest sample bucket older than four minutes preclude a normal score. At least five minutes with data and 60% window coverage are required.

| Component | Weight | Interpretation |
| --- | ---: | --- |
| CPU | 20 | Mean pressure above 60% and fraction of high minutes |
| Memory | 25 | Same formula as CPU |
| Disk | 20 | Pressure begins at 70% |
| Availability | 25 | Percentage of requested minutes observed, a reporting proxy |
| Containers | 10 | Fraction free of restarting, dead or unhealthy flags in a complete snapshot less than four minutes old |

For utilization, pressure is max(0, (mean − floor) / (100 − floor)). The category is 100 × (1 − max(pressure, fraction of minutes at or above 90%)). Round categories and the weighted mean to the nearest integer. Divide by the active weight sum, 90 without a usable container inventory. The greater weight on memory and availability reflects service disruption risk. A single spike affects only a fraction of the window. A mean at 80% or higher generates review advice. Adjacent comparable windows can reveal increases. Open incidents, spending evidence and delivery failures give context without double-counting them in the score.

Excellent begins at 90, Healthy at 75, Needs attention at 60 and Warning at 40. Below 40 is Critical. Missing hours in the rolling 24-hour host-only trend are unknown. Check time sync, collection interval and connectivity for coverage warnings. Acknowledge a recommendation to hide its key for seven days. This leaves incidents and monitoring intact.

## Experimental disk projection

The last five to seven consecutive completed UTC days through yesterday must each have at least 48 byte readings on an unchanged capacity. Growth is mean daily loss of average free bytes. Suppress forecasts after cleanup, capacity changes, gaps, daily deviations over 60% of mean growth, or mean growth below 0.01% of capacity per day. Divide the last daily average free bytes by daily growth and round up. A horizon of 30 days or less suggests a capacity review. Workload changes, reserved space and sparse sampling can invalidate projections. Version 1.0.0 provides utilization only. No cloud changes, paid AI service or stored score snapshots are involved.
