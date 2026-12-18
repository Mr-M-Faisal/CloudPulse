# CloudPulse

CloudPulse monitors Linux servers, public websites, and APIs. Its dashboard shows live resource usage alongside endpoint availability, response times, and incident history. You can start with a URL check and add a server agent when you need to investigate what happened on the host.

[Quick start](#quick-start) · [First monitor](#your-first-monitor) · [API reference](docs/API-Documentation.md) · [AWS deployment](docs/AWS-Deployment.md) · [Troubleshooting](#troubleshooting)

## Advanced monitoring candidate

The current checkout adds four dashboards to the existing workspace. The deployed feature set depends on the revision running on Render and Vercel. [Release status and limits](docs/Advanced-Features-Report.md) · [Staging and rollback](docs/Advanced-Features-Deployment.md) · [Test evidence](docs/Advanced-Features-Testing.md)

| Dashboard | What it answers | What you need |
| --- | --- | --- |
| [Infrastructure Health](docs/Infrastructure-Health.md) | Which hosts need attention, and why? | Recent host telemetry. Experimental disk projections require several days of capacity readings |
| [Docker](docs/Docker-Monitoring.md) | Which container is consuming resources, restarting or missing? | [Agent 1.1.0](docs/Agent-Upgrade-Guide.md) and a local administrator's opt-in |
| [Cloud Costs](docs/AWS-Cost-Monitoring.md) | What did AWS report, and how much of a monthly budget has been used? | [Restricted IAM role](docs/AWS-IAM-Integration.md) and approval for potentially billable reads |
| [Deployments](docs/CICD-Monitoring.md) | Did delivery succeed, and what changed around completion? | Authorized [GitHub](docs/GitHub-Integration.md), [Vercel, Render or AWS](docs/Deployment-Provider-Integration.md) access |

Existing agents can keep reporting. After the first authenticated reading, use **Manage Agent** on the server page for installation details, troubleshooting or replacement. External adapters still need live verification. Future improvements include hosted GitHub App authorization and deeper provider history.

## What can I monitor?

| Question | Where to start | What you get |
| --- | --- | --- |
| Is my website responding? | **Monitors** → add a public URL you have permission to check | HTTP status, latency, last check, and the 30 most recent results |
| Is my API healthy? | Add a separate monitor for its public health endpoint | An incident after a configurable number of failed checks |
| Is the host overloaded? | **Servers** → register a host and connect its Python agent | CPU, memory, disk, uptime, and network throughput |
| When did the problem begin? | **Alerts** → define a threshold, then open **Incidents** | Open and resolved events, acknowledgements, and email delivery status |

## Quick start

Install Docker with Compose 2.30+ and Node.js 22.13+ for the commands below. Run these PowerShell commands from the repository root. The setup generates a signing key only when the template's key is empty.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
node -e "const fs=require('node:fs'), p='backend/.env', s=fs.readFileSync(p,'utf8'); if (/^JWT_SECRET=[ \t]*$/m.test(s)) fs.writeFileSync(p,s.replace(/^JWT_SECRET=[ \t]*$/m,'JWT_SECRET='+require('node:crypto').randomBytes(48).toString('hex')))"
docker compose --profile full up --build -d --wait
Invoke-RestMethod http://localhost:8080/api/v1/health
```

Open [CloudPulse on localhost](http://localhost:8080) and create an account. The health check should report `status: ok` and `database: connected`. The full stack uses its own MongoDB volume. Stop it with `docker compose --profile full down` to keep the data for the next run.

## Your first monitor

1. Open **Monitors** and enter a name and a public HTTPS URL you control. Confirm permission to check it.
2. Start with **60 seconds**, **2 failed checks**, and **Any 2xx response**. Choose an exact HTTP status if your service has a stricter health contract. Redirects count as responses from the original endpoint.
3. Save the monitor. After the first scheduled check, review **Response**, **Latency**, and **Show recent checks**.
4. To receive notifications, configure SMTP on the backend and enable email for the monitor. Keep the API running so checks continue.

### Connect a Linux server

Open **Servers → Add Server**, enter a name and select **Continue to Installation**. Copy the single-use command and run it in the target Linux terminal. The dashboard detects the first real reading. No Git checkout or manual token entry is needed. This release candidate requires a verified public HTTPS backend and host testing before rollout.

[Installation and EC2 guide](docs/One-Command-Agent-Installation.md) · [Agent architecture](docs/Agent-Architecture.md) · [Troubleshooting](docs/Agent-Troubleshooting.md) · [Deployment and rollback](docs/Agent-Deployment.md)

- Use Python 3.10+ with venv and pip. For manual installation or a one-shot check, follow the [agent instructions](agent/README.md).
- A remote agent needs a reachable HTTPS API ending in `/api/v1`. On the same host as the local Docker gateway, use `http://localhost:8080/api/v1` with the manual setup.
- The agent reports every 30 seconds by default. The first reading changes **Pending setup** to **Online**. After 120 seconds without readings, the offline job can open an incident. The next reading restores online status.
- Select **1 hour**, **6 hours**, **24 hours**, or **7 days** to inspect history. Network throughput needs two consecutive intervals of cumulative byte counters.

For a sample alert, choose **Alerts** and set CPU usage to **85%** for **3 consecutive readings**. When three qualifying samples arrive, CloudPulse opens an incident. A reading below the threshold resolves it. Acknowledging the incident records when you reviewed it while monitoring continues.

## Architecture

```mermaid
flowchart LR
    Browser[Browser] -->|HTTPS| Web[Next.js dashboard]
    Web -->|REST API| API[Express and scheduled jobs]
    Agent[Linux agent] -->|POST /api/v1/metrics| API
    API -->|Socket.IO| Browser
    API <--> DB[(MongoDB)]
    API -->|HTTP checks| Sites[Websites and APIs]
    API -->|Optional SMTP| Mail[Email relay]
    API -->|Optional CPU history| CW[AWS CloudWatch]
```

| Directory | Technologies and responsibilities |
| --- | --- |
| [frontend](frontend/) | Next.js App Router, React, JavaScript, Tailwind CSS, Axios, Recharts, Three.js, and Socket.IO client |
| [backend](backend/) | Node.js, Express, Mongoose, Zod, bcrypt, JWT, Socket.IO, node-cron, and Nodemailer |
| [agent](agent/) | Python and psutil collect host metrics and send authenticated samples |
| [deploy](deploy/) | Docker Compose, Caddy, release rollback, and the Beanstalk agent hook |
| [Workflows](.github/workflows/) | Component CI, container smoke tests, image publishing, and deployment |

See the [architecture notes](docs/Architecture.md) and [database schema](docs/Database-Schema.md) for storage, data flow, and recovery details.

## APIs and integrations

The REST API accepts JSON under `/api/v1`. Use `http://localhost:8080/api/v1` through Docker or `http://localhost:5000/api/v1` for the standalone backend. Paths below are relative to that base.

| Purpose | Endpoints | Authentication |
| --- | --- | --- |
| Readiness | `GET /health` | Public |
| Accounts | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Registration and login issue an HTTP-only session cookie |
| Servers | `GET` and `POST /servers`, `GET` and `DELETE /servers/:id` | Owner session |
| Agent installation | `POST /servers/:id/enrollment`, `POST /agent/enroll` | Owner session issues a one-use code. Only the installer receives the agent key. |
| Agent ingestion | `POST /metrics` | Server-specific bearer token |
| History | `GET /servers/:id/metrics`, `GET /servers/:id/metrics/chart?range=6h` | Owner session |
| Endpoint checks | `GET` and `POST /monitors`, `PATCH` and `DELETE /monitors/:id`, `GET /monitors/:id/checks` | Owner session |
| Alert rules | `GET` and `POST /alerts`, `PATCH` and `DELETE /alerts/:id` | Owner session |
| Incidents | `GET /incidents?status=open`, `PATCH /incidents/:id/acknowledge` | Owner session |
| Live updates | `POST /auth/socket-ticket` | Session cookie, then a short-lived Socket.IO ticket |
| EC2 metrics | `GET /servers/:id/cloudwatch` | Owner session and an optional AWS binding |

**Example monitor request** — send this JSON to `POST /api/v1/monitors` with your session cookie. Replace the sample URL with an endpoint you are authorized to check.

```json
{
  "name": "Public API",
  "url": "https://api.example.com/health",
  "authorized": true,
  "intervalSeconds": 60,
  "failureThreshold": 2,
  "expectedStatus": 200
}
```

- **Socket.IO** delivers `metric:updated` and `server:status` on the authenticated connection. The dashboard refreshes history after reconnecting.
- **CloudWatch** uses the AWS SDK's `GetMetricStatistics` operation to read average EC2 CPU utilization for explicitly mapped instances. Agent readings drive server alerts and offline detection.
- **SMTP** delivers incident and recovery messages to the account email. Configure `SMTP_HOST`, `SMTP_PORT`, and `SMTP_FROM`, plus `SMTP_USER` and `SMTP_PASS` together for authenticated relays. Set `OFFLINE_EMAIL_ENABLED=true` for offline and recovery emails.
- **MongoDB** stores accounts, server registrations, samples, checks, rules, and incidents. `METRIC_RETENTION_DAYS` defaults to 30 for new samples. Endpoint check history expires after 30 days.

The [full API reference](docs/API-Documentation.md) includes payloads, pagination, response codes, rate limits, and retry behavior.

## Deploy to production

For AWS, use [the deployment walkthrough](docs/AWS-Deployment.md) to configure MongoDB Atlas, Secrets Manager, GitHub OIDC, and the two HTTPS origins. Amplify Gen 3 builds `frontend/` from Git. In **Actions → Release and deploy**, choose `main`, check **deploy**, and select **beanstalk** to release the backend after CI passes.

The Beanstalk configuration uses Node.js 24 and port `5000` behind nginx and the load balancer. Keep minimum and maximum capacity at **one instance**. Scheduled jobs and live connections currently depend on a single backend process. Verify sign-in, live readings, email delivery, and a database restore in staging before going live.

For a standalone Linux host, the [Compose deployment guide](docs/Deployment-Guide.md) covers GHCR images, Caddy HTTPS, and rollback. Keep database credentials, signing secrets, agent tokens, and SMTP passwords in private configuration. Only public addresses belong in `NEXT_PUBLIC_*` variables.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| **Up**, but recent checks fail to load | Check the dashboard's API connection and session. The last recorded HTTP result describes the monitored URL. |
| **Live** with empty charts | Live describes the socket connection. Check **Last seen** and run the agent once to verify delivery. |
| **Pending setup** | Check the terminal and the service logs. Generate a new setup command if the old one expired. |
| Health returns HTTP 503 | Check MongoDB availability, the connection string, and the Atlas network access list. |
| No notification email | Check SMTP settings, the rule's email option, and delivery status under **Incidents**. |

## Run locally

Use Node.js 22.13 or later, npm, and Docker with Compose. Run the following from the repository root in PowerShell.

```powershell
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (!(Test-Path frontend/.env.local)) { Copy-Item frontend/.env.example frontend/.env.local }
docker compose up -d --wait mongo
```

If you already have a local MongoDB server or a MongoDB Atlas cluster, set `MONGODB_URI` in `backend/.env` to its connection string and skip the Compose command. Keep the connection string in the backend environment.

For a new setup, generate a signing secret with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` and set it as `JWT_SECRET` in `backend/.env`. Keep the existing value across restarts so active sessions stay valid.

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

On Windows, run `./scripts/Use-TestCache.ps1` from the repository root in each new PowerShell test session before installing test dependencies or launching test tools. It stores temporary files, npm and pip caches, browser downloads, and MongoDB test binary downloads in the checkout's `.local-cache` directory.

With a local MongoDB server running, use the following PowerShell commands from the repository root. The tests create and remove uniquely named databases and verify authentication, ingestion, chart history, Socket.IO access, reliability jobs, and email delivery to a local SMTP fixture.

```powershell
./scripts/Use-TestCache.ps1
Set-Location backend
$env:TEST_MONGODB_URI = 'mongodb://127.0.0.1:27017'
npm.cmd test
```

Run the Python agent tests with `python -m unittest discover -s tests` from `agent/` after installing its requirements.

Run `node backend/scripts/container-smoke.mjs` from the root with the local full stack running and backend dependencies installed. It creates a synthetic account, registers a server, verifies the authenticated dashboard and WebSocket telemetry, and removes the test server.
