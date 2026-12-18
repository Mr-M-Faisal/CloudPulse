# Ordering and recovery invariants

A4. Metric inserts remain unique per server and timestamp. A duplicate now reads credentials without touching the heartbeat. A conditional update advances lastSampleAt for ordinary fresh samples. A delayed insert remains queryable but skips the live event and current metadata. The first sample from a pending replacement credential still completes setup. Correct host clocks before rotating. Existing records acquire the optional watermark on the next new delivery. Until then older data can still be accepted as current.

Evaluation tracks evaluatedSampleAt alongside the existing receipt cursor. Readings past the offline window and older collection times cannot reverse a processed transition. Restarting the rule clears both cursors. Clock skew can temporarily suppress readings. Keep NTP enabled. First deliveries and server updates are separate database operations. A process interruption between them can leave a history row without a live update until the next fresh delivery.

A5 was a test gap. Existing notification leases finalize exhausted attempts before claiming recovery. The new test verifies that the original mail is not retried and the queued recovery proceeds. SMTP acceptance before a crash remains ambiguous. Monitor failed delivery states and reconcile against provider message IDs.
