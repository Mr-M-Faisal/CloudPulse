# Database validation

Seeded 1,440 half-minute samples and 1,000 resolved incidents. For owner plus resolved status ordered by openedAt and _id descending with limit 100, MongoDB executionStats changed from 1,000 keys and documents with SORT on main to 100 keys and documents without SORT. This cuts examined records by 90% for this shape. Verify the compound index exists before expecting that improvement on existing Atlas databases.

A metric measured 215 BSON bytes. At 30-second cadence that is 619,200 raw bytes per host per day (about 59 MiB for 100 hosts), excluding optional fields, indexes, compression, replicas, backups and other collections. Initial metric index allocation of 16,384 bytes is not a growth estimate. The integration test verified expiry exactly two days after sample time for its configured policy. Physical TTL deletion timing, fragmentation and Atlas replication were not measured.

local-restore.mjs serialized two synthetic server documents, restored into another disposable database, compared BSON bytes and checked separate service reads. Both owners saw only their row. Health returned 503 while disconnected. This drill covers serialization and ownership, not a point-in-time Atlas restore. Rehearse that in a separate staging project and record RPO and RTO before rollout.

No new migration or index added by this QA change. Legacy sample ordering is handled on access. Inspect existing duplicate keys and compare deployed index definitions before introducing earlier hardening indexes. Do not drop records or synchronise indexes destructively.
