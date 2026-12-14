# Deploy CloudPulse on AWS

Use a dedicated CloudPulse Beanstalk environment and Amplify app. Smart Safar keeps its existing deployment. Examples below use Stockholm (`eu-north-1`), `cloudpulse.example.com` for the dashboard and `api.cloudpulse.example.com` for Express. Substitute hostnames you control. AWS and Atlas resources can incur charges.

### 1. Prepare the release

Commit the deployment changes and merge them to GitHub `main`. Confirm the revision includes `frontend/amplify.jsonc`, `backend/Procfile`, `backend/.platform/`, and the updated release workflow. Protect the production branch with required CI checks. Amplify builds frontend changes from Git independently of the manually dispatched backend release.

### 2. Create Atlas and store the secrets

Create an Atlas cluster on AWS in the backend region. Create a database user with `readWrite` on the `cloudpulse` database. From **Connect → Drivers**, copy the SRV URI, set its database path to `/cloudpulse`, and URL-encode special characters in the credentials. Configure an Atlas private endpoint with its matching connection string, or allow the fixed outbound IP of the backend's NAT gateway in Atlas Network Access. Enable backups and test a restore. [Atlas connection instructions](https://www.mongodb.com/docs/atlas/connect-to-cluster/)

In AWS Secrets Manager, create separate plaintext secrets for the complete `MONGODB_URI` and a random, persistent `JWT_SECRET` of at least 32 bytes. Grant the Beanstalk EC2 instance profile permission to read those specific secrets and decrypt them if using a customer-managed KMS key.

### 3. Create the backend and its HTTPS endpoint

Create a Beanstalk web server application named `cloudpulse` and an environment such as `cloudpulse-prod`. Start with the AWS sample application on **Node.js 24 / Amazon Linux 2023**. Use a load-balanced environment with an Application Load Balancer and **minimum 1, maximum 1 instance**. Each backend process schedules monitoring jobs and delivers socket events locally. Coordinate jobs and socket delivery before scaling horizontally.

Configure a public HTTPS listener using an ACM certificate for the API hostname in the same region. Point the API DNS record at the load balancer. Permit HTTPS to the load balancer and permit the load balancer to reach the instances' nginx port. Give the instances outbound access to Atlas, Secrets Manager and the package registry. Set the application process health check to `/api/v1/health` for the CloudPulse rollout. The initial AWS sample can use its default health check until then.

In Beanstalk environment properties set `NODE_ENV=production`, `PORT=5000` and `FRONTEND_URL=https://cloudpulse.example.com`. Map the two Secrets Manager ARNs to environment secrets named `MONGODB_URI` and `JWT_SECRET`. Leave proxy trust at its default until you verify the proxy chain and client IP handling. Set SMTP properties from `deploy/.env.example` if enabling email notifications. The included nginx route forwards Socket.IO upgrades on `/socket.io/`.

### 4. Authorize the GitHub backend deployment

Keep the ALB in append mode for forwarded addresses. Restrict instance port 80 to the ALB security group. The Beanstalk Procfile selects production checks, binds Node to loopback on 5000 and trusts two hops (nginx and ALB). Set `TRUST_SINGLE_PROXY=false`. Use an Atlas SRV URI with a database name. Grant the release role `elasticbeanstalk:DescribeConfigurationSettings` on the target environment for the single-instance release check. Use all-at-once deployments with one process and plan for brief downtime. Keep minimum and maximum capacity at one outside releases too.

Create a private S3 bucket in the Beanstalk region for release bundles. The environment's instance profile needs read access to its `cloudpulse/*` objects. Configure GitHub's OIDC provider in IAM with audience `sts.amazonaws.com`. Create a deployment role with `sts:AssumeRoleWithWebIdentity` trust restricted by exact audience and subject `repo:Mr-M-Faisal/CloudPulse:environment:aws-production`. Restrict the GitHub environment to `main`. [GitHub OIDC configuration](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

Grant the role S3 upload/read access to that release prefix and Beanstalk permissions to create an application version, update the CloudPulse environment and describe environments. Scope writes to CloudPulse's application, application versions and environment. Grant any required dependent read permissions for those resources. In **GitHub → Settings → Environments → aws-production**, create these environment variables:

| Variable | Value |
|---|---|
| AWS_REGION | eu-north-1 |
| AWS_DEPLOY_ROLE_ARN | ARN of the GitHub deployment role |
| EB_APP | Exact CloudPulse Beanstalk application name |
| EB_ENV | Exact CloudPulse Beanstalk environment name |
| EB_BUCKET | Release bucket name |
| API_ORIGIN | HTTPS API origin, without a trailing slash |

### 5. Release the API

In **Actions → Release and deploy → Run workflow**, select `main`, check **deploy**, and select **beanstalk**. The job waits for the frontend, backend, agent and container checks, uploads the backend ZIP, deploys a version labeled with the commit, verifies the active version, then queries the public health endpoint. Expect HTTP 200 with `{"status":"ok","database":"connected"}`. If startup fails, inspect the Beanstalk event stream and application logs, then verify the Atlas network route and secret mappings.

### 6. Connect Amplify to the frontend

Create an **AWS Amplify Gen 3** app in Stockholm, connect the GitHub repository, set its root directory to `frontend`, and configure the production environment to track `main`. Choose hosting only. The checked-in `amplify.jsonc` installs locked app dependencies and runs the Next.js adapter. In the production environment set these public addresses before building:

| Variable | Example |
|---|---|
| CLOUDPULSE_API_URL | https://api.cloudpulse.example.com/api/v1 |
| NEXT_PUBLIC_API_URL | https://api.cloudpulse.example.com/api/v1 |
| NEXT_PUBLIC_SOCKET_URL | https://api.cloudpulse.example.com |

Connect the dashboard hostname to the Amplify production environment and complete DNS and certificate validation. Trigger a build of the same revision as the backend. Rebuild after changing a public URL. The browser signs in through the dashboard's same-origin API rewrite and connects directly to the backend for Socket.IO. The frontend needs only the public endpoint settings. [Amplify Next.js deployment](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html) · [Monorepo root and deployment settings](https://docs.aws.amazon.com/amplify/latest/userguide/amplify-gen3-vs-amplify-hosting.html)

### 7. Verify live monitoring and recovery

On staging, install backend dependencies and run the following from the repository root. Use the two real staging origins. This creates a synthetic account and removes the temporary registered server after the check. The account remains in the staging database.

```sh
CLOUDPULSE_SMOKE_URL=https://cloudpulse.example.com \
CLOUDPULSE_SMOKE_SOCKET_URL=https://api.cloudpulse.example.com \
node backend/scripts/container-smoke.mjs
```

For automatic installation on a single monitored Beanstalk host, copy the tracked contents of the CloudPulse agent directory (including .env.example) into `cloudpulse-agent/` in the monitored app bundle. Copy [the hook](../deploy/beanstalk-agent.sh) to `.platform/hooks/postdeploy/90-cloudpulse.sh` in that same bundle. Use Amazon Linux 2023 with AWS CLI and permission for the instance profile to read one Secrets Manager JSON secret. Store the three strings `CLOUDPULSE_API_URL`, `SERVER_ID`, `AGENT_TOKEN` there. Set `CLOUDPULSE_AGENT_SECRET_ARN` to its ARN. Test on staging before replacing an instance. The hook runs as root and failure can interrupt an application rollout. Use separate registrations for concurrent hosts.

Before promotion, test an Atlas snapshot restore in an isolated cluster following the [restore exercise](Database-Schema.md). Configure a verified SMTP sender and authenticated relay, trigger a controlled staging incident and recovery, and confirm both messages and the incident delivery status. Keep offline email disabled until the relay is configured.

Open `/api/v1/health` on both domains. Sign in on the dashboard and refresh a protected page to verify the session survives server rendering. Register Smart Safar in the production dashboard, save the one-time token privately, and set the agent's API URL, server ID and token on the Smart Safar EC2 instance. Use the [agent instructions](../agent/README.md) to send one reading and then run continuously. Verify **Online**, a recent timestamp, and updates without refreshing. Add the Amplify-hosted Smart Safar URL as a website monitor to verify availability separately.

For rollback, redeploy the previous successful Beanstalk application version and roll Amplify back to its compatible deployment. Reconcile the Git branch before the next automatic frontend build. A failed public health check marks the Actions job failed and requires checking the running version. Application rollback preserves Atlas data. Restore data separately only when required.
