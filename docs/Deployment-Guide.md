# Deploy CloudPulse

## Local containers

Use Docker with Compose 2.30 or later. From the repository root, copy `backend/.env.example` to `backend/.env` if it does not exist. Set a random `JWT_SECRET` of at least 32 bytes. Generate a value locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.

```sh
docker compose --profile full up --build -d --wait
docker compose --profile full ps
curl --fail http://localhost:8080/api/v1/health
```

Open [CloudPulse locally](http://localhost:8080). The gateway and MongoDB host ports are bound to loopback. Set `CLOUDPULSE_HTTP_PORT` or `CLOUDPULSE_MONGO_PORT` before starting the stack when their defaults conflict with local services. The internal API and database addresses stay stable. To run just the database for native Node development, use `docker compose up -d --wait mongo`.

Stop the local stack with `docker compose --profile full down`. The MongoDB volume keeps the recordings. The Python agent runs on each monitored Linux host, where it can read that host's metrics. [Agent installation](../agent/README.md)

## GitHub releases

Frontend CI runs lint and a production build. Backend CI runs against MongoDB, and Agent CI tests Python 3.10 and 3.12. Container CI builds both images and checks the gateway, authentication, dashboard, metric ingestion, and a live WebSocket.

Push a `v*` tag to run the release checks and publish Linux x86-64 images to GHCR with a commit SHA tag. You can also run **Release and deploy** from the Actions tab on `main`. Select its **deploy** option to deploy the verified image digests after all checks pass.

## Prepare the production host

Use an always-on Linux x86-64 host with Docker, Compose 2.30 or later, Bash, and `flock`. Install GitHub's deploy SSH public key for a dedicated account that can run Docker and write to `/opt/cloudpulse`. Configure that account's GHCR read access if the images are private.

On the first setup, create `/opt/cloudpulse` and its `releases` subdirectory. Use [the site template](../deploy/site.env.example) for `/opt/cloudpulse/site.env` and [the backend template](../deploy/.env.example) for `/opt/cloudpulse/.env`. Give the backend file mode 0600 and edit it on the host. Configure the following values.

| File | Required settings |
|---|---|
| `site.env` | `CLOUDPULSE_DOMAIN` with the public DNS name |
| `.env` | Managed MongoDB URI and a persistent, random JWT signing secret |

Point the domain's DNS at the host and allow inbound TCP ports 80 and 443. The gateway obtains and renews the TLS certificate and serves the frontend, API, and WebSocket endpoint from the same origin. Keep the API and frontend container ports private. The Compose files configure the API to trust its single Caddy proxy.

Create a GitHub Actions environment named `production`. Set the environment variables `DEPLOY_HOST`, `DEPLOY_USER`, and `DEPLOY_DOMAIN`. Set the environment secrets `DEPLOY_SSH_KEY` and `DEPLOY_KNOWN_HOSTS`. Populate the known-hosts entry with a host key verified through the server console or your hosting provider. Use the same domain in `DEPLOY_DOMAIN` and `CLOUDPULSE_DOMAIN`.

After dispatch, the workflow transfers the release configuration over SSH and waits for the app containers to become healthy. It then checks the public HTTPS health endpoint. The deploy script keeps the previous digest-pinned release and rolls back if a container fails its health check. To roll back manually, run the previous release's `deploy.sh` with `/opt/cloudpulse`, its release ID, and the two recorded image digests from its `image.env`.

Keep MongoDB backups in the managed database service and test restores against an isolated cluster. Retain Caddy's production volumes to preserve certificate state. [Database schema and restore check](Database-Schema.md)

During troubleshooting, run the following on the host as the deploy account.

```sh
CLOUDPULSE_BACKEND_ENV_FILE=/opt/cloudpulse/.env docker compose \
  --project-name cloudpulse-production \
  --env-file /opt/cloudpulse/site.env --env-file /opt/cloudpulse/current/image.env \
  -f /opt/cloudpulse/current/compose.yml ps
```

Replace `ps` with `logs --tail=80 backend gateway` for the API and gateway logs.

## Optional AWS CloudWatch

The Express API can run on EC2 or another supported Docker host. To read native EC2 CPU metrics, set `AWS_CLOUDWATCH_ENABLED=true` and `AWS_REGION` in the backend environment. Set `AWS_CLOUDWATCH_BINDINGS` to a JSON object mapping registered CloudPulse server IDs to EC2 instance IDs in that region. Enter the raw JSON as the variable value in the production environment file.

```text
AWS_CLOUDWATCH_BINDINGS={"0123456789abcdef01234567":"i-0123456789abcdef0"}
```

The API uses the AWS SDK's server-side credential chain. For an EC2 deployment, use an instance profile with permission for `cloudwatch:GetMetricStatistics`. This action uses `Resource: "*"`; restrict the policy to the configured region where appropriate. Require IMDSv2 and confirm that the backend container can reach the instance metadata service. Add bindings only for EC2 instances the owner of the CloudPulse server is authorized to monitor. [AWS permissions reference](https://docs.aws.amazon.com/service-authorization/latest/reference/list_cloudwatch.html) · [EC2 CPU metric example](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/US_SingleMetricPerInstance.html)

The mapped server's detail page gains a **Load last 6 hours** control. CloudWatch sampling is separate from agent alerts and heartbeat detection.

## Separate frontend and backend hosting

For AWS, use the [step-by-step Amplify, Beanstalk and Atlas walkthrough](AWS-Deployment.md).

For the proposal's split deployment, use the frontend project root `frontend/` and backend project root `backend/`. Run the backend continuously so scheduled checks and notifications continue. Set `FRONTEND_URL` to the public HTTPS frontend origin. During frontend build, set `CLOUDPULSE_API_URL` and `NEXT_PUBLIC_API_URL` to the backend's HTTPS API base ending in `/api/v1`. Set `NEXT_PUBLIC_SOCKET_URL` to the backend's HTTPS origin. Keep MongoDB, SMTP, JWT, and AWS workload credentials in the backend environment.
