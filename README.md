# CloudPulse

CloudPulse is an infrastructure monitoring and alerting platform. This repository contains the Next.js frontend, the Express API, and the Linux monitoring agent.

## Phase 1 foundation

- `frontend/` contains the JavaScript Next.js App Router app and a service status page.
- `backend/` contains the Express API, validated environment configuration, and the Mongoose connection.
- `agent/` contains the Python monitoring agent for Linux servers.
- `docker-compose.yml` starts a local MongoDB instance. The frontend and API run separately during development.

## Phase 2 identity

Create an account, sign in, and open **Servers** to register a Linux server. Save the server ID and its one-time agent token for agent setup. A newly registered server shows **Pending setup** until the first reading. You can view and remove your own servers. [API documentation](docs/API-Documentation.md)

## Phase 3 telemetry

Set up the [Python agent](agent/README.md) with the server credentials. The API stores authenticated readings in MongoDB and updates the server's last-seen time. Users can retrieve recent readings for their own servers through the API. Set `METRIC_RETENTION_DAYS` in `backend/.env` to change the default 30-day retention for new readings.

## Phase 4 monitoring dashboard

Open **Overview** and select a server, or open the server's detail page. Use the history controls to view the last hour, 6 hours, 24 hours, or 7 days of CPU, memory, disk, uptime, and network throughput. The latest readings update over Socket.IO and history reloads after a reconnection.

## Phase 5 monitoring and alerts

- Open **Monitors** to check an authorized public website or API. Set the interval, expected HTTP status, and number of failed checks needed to open an incident.
- Open **Alerts** to set CPU, memory, or disk thresholds for a registered server. Rules evaluate consecutive readings received after the rule was enabled or changed.
- Open **Incidents** to see open and resolved events, acknowledge an active incident, and check email delivery status.

The backend runs the scheduled jobs while the API is running. Servers that have sent telemetry are marked offline after `OFFLINE_AFTER_SECONDS` without a reading. The default is 120 seconds. A new reading restores the server to online and the offline check resolves its incident.

Set `SMTP_HOST`, `SMTP_PORT`, and `SMTP_FROM` in `backend/.env` to enable email delivery. Set `SMTP_USER` and `SMTP_PASS` together if the relay requires authentication. Select the email option on each alert rule or monitor. Set `OFFLINE_EMAIL_ENABLED=true` to send offline and recovery emails. Delivery uses the account email address. The worker uses implicit TLS on port 465 and requires STARTTLS for remote relays on other ports by default.

## Phase 6 containers and release workflow

The full Compose stack runs the frontend, API, MongoDB, and an HTTP gateway. After configuring a local `JWT_SECRET` in `backend/.env`, start the stack from the repository root.

```powershell
docker compose --profile full up --build -d --wait
```

Open [the local stack](http://localhost:8080). To send an agent reading to this development stack, use `http://localhost:8080/api/v1` on the same host.

GitHub Actions tests each component. The release workflow also tests the container stack, publishes commit-tagged images to GHCR, and can deploy verified image digests to a configured Linux host. See the [deployment guide](docs/Deployment-Guide.md) for release, rollback, and optional AWS setup.

For Amplify, Elastic Beanstalk and MongoDB Atlas, follow the [AWS deployment walkthrough](docs/AWS-Deployment.md). GitHub Actions deploys the backend and Amplify builds the frontend from Git.

## Run locally

Use Node.js 22.13 or later, npm, and Docker with Compose. Run the following from the repository root in PowerShell.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env.local)) { Copy-Item frontend/.env.example frontend/.env.local }
docker compose up -d --wait mongo
```

If you already have a local MongoDB server or a MongoDB Atlas cluster, set `MONGODB_URI` in `backend/.env` to its connection string and skip the Compose command. Keep the connection string in the backend environment.

For a new setup or an upgrade from Phase 1, generate a signing secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and set it as `JWT_SECRET` in `backend/.env`. Keep the existing value across restarts so active sessions stay valid.

Start the API in a terminal.

```powershell
Set-Location backend
npm.cmd ci
npm.cmd run dev
```

Start the web app in a second terminal from the repository root.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open [CloudPulse](http://localhost:3000). The service status panel shows the API and database connection state. Query the versioned API directly with PowerShell.

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

The API starts after its initial database connection succeeds. The health endpoint returns HTTP 200 when connected and HTTP 503 when the application is running and Mongoose reports a lost connection. The database port is mapped only to the local machine. Run `docker compose stop mongo` from the repository root to stop it while keeping its data.

The frontend proxies account and server requests to `CLOUDPULSE_API_URL` in `frontend/.env.local`. The default works with the local API. For deployment, set this URL before building the frontend, set the public frontend origin as `FRONTEND_URL` on the API, and serve the frontend over HTTPS. The API marks session cookies `Secure` in production.

The dashboard connects directly to the API host for Socket.IO. Set `NEXT_PUBLIC_SOCKET_URL` in `frontend/.env.local` before building for deployment. It defaults to `http://localhost:5000` and should point to your API's public HTTPS origin in production. The API host must serve `/socket.io/` and allow WebSocket upgrades.

## Run integration tests

With a local MongoDB server running, use the following PowerShell commands from the repository root. The tests create and remove uniquely named databases and verify authentication, ingestion, chart history, Socket.IO access, reliability jobs, and email delivery to a local SMTP fixture.

```powershell
Set-Location backend
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017'
npm.cmd test
```

Run the Python agent tests with `python -m unittest discover -s tests` from `agent/` after installing its requirements.

Run `node backend/scripts/container-smoke.mjs` from the root with the local full stack running and backend dependencies installed. It creates a synthetic account, registers a server, verifies the authenticated dashboard and WebSocket telemetry, and removes the test server.
