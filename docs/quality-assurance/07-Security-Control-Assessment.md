# Security controls

|Control|Actual verification|Residual exposure|
|---|---|---|
|Session|Bcrypt comparison against stored hash, cookie attributes, invalid, tampered and expired sessions, foreign origin POST 403. D1 regression passed.|Logout clears browser cookie and disconnects that session locally. No central denial list for copied 12-hour tokens. Already issued tickets may remain usable up to 60 seconds.|
|Authorization|Two owners, foreign reads and deletes 404, scoped incident retry, account-specific preferences, telemetry and enrollment isolation.|No multi-instance adapter trial|
|Agent|Repeated enrollment refused, key absent from status, bad sender rejected, staged replacement and revocation exercised. Archive tamper and allowlist checks passed.|On-host key permissions still need Linux|
|Outbound connections|Fixture DNS pinning and private target denial, no redirect following, scoped provider credentials, webhook byte verification and tamper rejection.|No real customer endpoints, AWS, GitHub provider accounts or external mail|
|Configuration|Hostile URL and missing asset refusal, proxy/cookie/Atlas/mail preflight fixtures. Diagnostics excluded untrusted input. No canary in compiled browser JS.|Check actual provider settings privately before release|
|Supply chain|npm audit --omit=dev --audit-level=high on both components reported no runtime findings during this run.|Point-in-time registry result only. No assurance for dev dependencies, base images or Python advisories|

Scope was defensive verification on local fixtures. No external security probing or account changes. Continue to treat browser screenshots, server logs, enrollment commands and keys as sensitive. If credentials were shared in earlier screenshots, rotate them separately.
