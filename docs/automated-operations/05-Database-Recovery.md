# Database interruption

Startup shares one in-flight connection promise. Temporary selection errors receive at most two additional attempts. Initial delays start at 500 ms with jitter. Only after connection and model initialization does the server listen. Invalid configuration fails closed.

After startup the driver owns reconnects. The pool remains at 20 with five-second selection and checkout limits. Mongoose buffering is disabled on the application connection. Connectivity loss pauses job admission and returns a temporary service response on database-dependent API requests. Existing in-flight operations can still fail. Check /api/v1/health and confirm that new readings and jobs actually resume.

No special MongoDB cluster or migration required. New optional sync fields store failures, blocked state, category and retryUntil. Incident notification metadata can record failedAt, reason and retriedAt. No history rewrites or TTL changes. Metric uniqueness, collection-time watermarks, conditional status changes and open incident uniqueness remain in effect. The offline sweep reconciles derived status from receipt time. Deployment rows use conditional updates against observed provider timestamps. Multiple document writes are not transactional. Investigate partial results against source records instead of replaying entire batches.

For prolonged outages examine Atlas availability, allowlists, DNS, TLS, credentials, pool usage and query times. Avoid creating a second pool. To stop attempts use an approved service stop or revert the startup policy. See [recovery](12-Disaster-Recovery.md).
