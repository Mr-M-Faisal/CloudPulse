# Defect register

|ID / severity|Observed before correction|Cause and correction in 894e388|Retest|
|---|---|---|---|
|D1 · P1|Logout left both authenticated live connections active.|Cookie clearing alone did not detach sockets. Assign unique JWT identifier, derive a hashed session room, bind signed ticket and disconnect matching room on logout.|AUTH-15 readiness test originally failed. After logout both sockets closed and unrelated login remained active. Shared-context Chrome also passed.|
|D2 · P1|Delayed replacement reading changed current host metadata to an older hostname.|Pending credential bypassed time comparison. Separate credential promotion from latest metadata update.|SH-22 replacement red → green. Older history retained, current hostname intact.|
|D3 · P1|Older sample on a legacy host displaced current metadata.|Absent lastSampleAt treated as new server. For previously seen hosts consult indexed history and conditionally initialize the marker while checking credentials.|SH-22 legacy red → green. Two records, no metadata rollback.|
|D4 · P2|HTTP 408 classified as invalid customer data.|Specific timeout case now precedes general 4xx validation.|quality.test.js red → green. Independent adapter timeout checked separately.|
|T1 · P2 observation|One Next proxy ECONNRESET returned 500 on incidents.|No correlated controller error. Cause unresolved. No relaxation of assertions or speculative retry.|Full unchanged Chrome rerun green. Repeat navigation in staging and correlate proxy and backend logs if repeated.|

No confirmed open P0 or P1 in tested scope. D2 and D3 are distinct reproduction paths in one ordering repair. No existing customer data corrected. T1 remains an intermittent risk. Timing variance in report 05 warrants investigation before scale-up. Test harness corrections in report 04 are excluded from application defect counts.
