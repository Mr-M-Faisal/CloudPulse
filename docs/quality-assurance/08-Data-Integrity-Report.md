# Integrity checks

- metrics.test.js replay returned duplicate without moving lastSeenAt. Tested expiry, cursor order and the latest pointer. Two readings of 20 and 80 in a minute yielded 50. The last sent counter was 2,000. Validator tests preserved zero while refusing missing and non-finite inputs.
- readiness.test.js injected a sample 60 seconds behind the latest. Two distinct regressions affected a pending credential and a legacy record without lastSampleAt. After correction both histories retained two records, the newer host metadata survived and the credential remained usable. See D2 and D3.
- Owner-constrained reads, foreign deletion rejection and BSON equality were checked separately. The dashboard export parsed timestamps, compared every populated five-minute group to raw MongoDB values within 0.00001 and checked blank groups.
- Repeated webhook produced one receipt. Reconciliation retained one run through 503 and recovery. Simultaneous threshold checks produced one incident. A superseded probe could not overwrite the winning record. Removal during an active check did not recreate the monitor.
- Across the ramp and soak, stored count matched 476 submissions, as did socket event count. This tests ordinary durability and scoped delivery, not exactly-once semantics under arbitrary process failures.

No confirmed irreversible loss in these fixtures. Metric upsert and server update remain distinct writes. A crash between them, cross-process failover and physical retention cleanup need a separate replica-set drill. Do not infer completeness from a green health probe.
