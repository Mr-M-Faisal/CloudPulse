# Agent architecture

```mermaid
sequenceDiagram
  participant U as Dashboard
  participant B as Express on Render
  participant D as MongoDB Atlas
  participant L as Linux host
  U->>B: Register with session cookie
  B->>D: Create pending server for owner
  U->>B: Request enrollment
  B->>B: Verify published HTTPS assets against local manifest
  B->>D: Store code hash and bind generation to owner and server
  B-->>U: Command, script URL and expiration
  U-->>L: Owner pastes command into terminal
  L->>B: Fetch versioned bootstrap and agent package
  L->>L: Verify pins, extract allowlist and prepare dependencies
  L->>B: Exchange code in authorization header
  B->>D: Consume unexpired record and stage hashed key
  B-->>L: Agent key over HTTPS
  L->>B: Service posts validated metrics
  B->>D: Store metric, promote key, mark Online
  B-->>U: Owner room metric event and authenticated status check
```

## Authorization and lifetime

The browser uses the existing same-origin API rewrite, session cookie and owner checks. Neither server registration nor the status endpoint returns a permanent key. The command stays in React memory. Session storage holds only a server ID for the initial redirect. Reload hides previous commands.

The API limits issuance by owner and exchange by IP. It generates 32 random bytes, encodes them as base64url and saves a SHA-256 hash. A separate enrollment record has a TTL index. Exchange requires a matching server and unexpired hash in an atomic find-and-delete. A conditional update checks owner, generation and deadline again. Regeneration, cancellation or revocation invalidates earlier generations. A crash between writes can consume a code without issuing a key. Generate a new one. No MongoDB transactions or replica set are required.

A pending bearer key can deliver the first sample. A stored, validated sample promotes it, replacing any previous active hash. Until then an existing agent can still report. Failed setup can invalidate a staged credential, never set Online. Cancel or regenerate to discard an abandoned staged key. Revocation clears active and staged credentials and sets revoked. Existing installations continue authenticating with their original hash.

## Delivery and status

The Python service reads a root-only environment file via systemd. DynamicUser runs the collector with no new privileges. It sends CPU, memory, disk, cumulative network counters, uptime, hostname, OS and version. The client refuses redirects and uses bounded retry delays. Systemd restarts unexpected failures. Invalid credentials require owner action.

The dashboard uses the existing authenticated owner room and metric:updated / server:status events. It rechecks the installation after a reading, on reconnect and every 12 seconds while waiting. Waiting, expired, failed, enrolled and connected reflect actual state. Package installation output stays in the terminal. No remote shell, SSH credentials or progress-based health updates exist. Service enablement is verified locally, never inferred by the dashboard.

See [API reference](API-Documentation.md) and [release process](Agent-Deployment.md).
