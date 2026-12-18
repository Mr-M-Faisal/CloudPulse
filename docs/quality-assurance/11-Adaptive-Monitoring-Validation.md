# Synthetic analytics

|Case|Expected and matched observation|
|---|---|
|A, B|135 completed minutes at 20%, then a single 100% spike in a separate series. No advice. Clean recent health 100, coverage 9/15 = 0.6 for shortened input.|
|C, D|120 minutes at 20%, then 15 at 75%. Evidence +55.0 points. Memory rising from 40% flagged separately.|
|E, F|Six training days with capacity 1,000 and free space 800 to 550. Decline 50/day predicts 11 days remaining. Next free value 500 matched held-out day, absolute error 0 in this synthetic case. Cleanup to 900 suppresses forecast.|
|G, H|Remove bucket 124 or replace 126 with duplicate 125. Both break continuity.|
|I|Counter decrease yields a gap and subsequent valid consecutive readings resume rates. Missing and zero counters remain distinct.|
|J, K|Modulo-100 sawtooth and alternating 30-minute high/low blocks yielded no finding.|
|L|Only 35 buckets yielded no advice.|

backend/tests/quality.test.js calls baseline.js and health.js directly. frontend/tests/workspace.test.mjs covers rates. Minimum 90 of 120 preceding minutes plus 15 consecutive recent minutes. Threshold is historical p90 plus 15 percentage points throughout the recent window. Overlapping incident suppression and future-row exclusion passed. These calculations generate advice without editing user thresholds. Existing billing forecasts and recommendations use separate mock fixtures.

No observed false alert in the specified negative fixtures. The synthetic holdout is exactly linear. It provides no field accuracy estimate. Recurring test blocks do not establish seasonal learning, daily working-hour adaptation, causal diagnosis or model confidence. Validate against consented anonymized data before acting on advice automatically.
