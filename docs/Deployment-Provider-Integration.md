# Deployment providers

These adapters have isolated tests and need live permission checks. Availability depends on your plan, team policy, scopes and quotas. Only supply credentials whose access is appropriate for CloudPulse. If a provider offers only broad write-capable tokens, use a restricted identity with access only to the intended project or leave the integration disconnected.

## Vercel

Open Account Settings → Tokens. Create a short-lived token scoped to the appropriate team with the minimum project and deployment read access available. In CloudPulse → Deployments choose vercel, enter the token and optional team ID, discover and select the project. Compare latest states and timestamps with Vercel → Deployments. The adapter reads [projects](https://vercel.com/docs/rest-api/reference/endpoints/projects/retrieve-a-list-of-projects) and [deployments](https://vercel.com/docs/rest-api/reference/endpoints/deployments/list-deployments). The external link opens the Vercel dashboard. A missing project may indicate an incorrect team ID.

## Render

In Render Account Settings → API Keys, review key scope and create a dedicated key only if acceptable. Use render in the same wizard. Choose the correct service. Verify the latest deployment in Events. The adapter reads [services](https://api-docs.render.com/reference/list-services) and [deploys](https://api-docs.render.com/reference/list-deploys). Dashboard links target web services. Other service types may need navigation from the workspace. No Render management operation is requested.

For either provider use **Replace credentials** before expiry. Verify a successful sync before retiring the old token. For access errors check the token's user, membership and quota. If a provider limits requests, wait before retrying. Stop syncing by disconnecting and revoking access. Provider access, hosting, builds and API usage can incur charges. No deployments are triggered by monitoring.

## AWS CodePipeline and CodeBuild

This version reuses an enabled [Cloud Costs account](AWS-Cost-Monitoring.md), which entails possible billing API fees. Do not enable it without approval. Use [IAM setup](AWS-IAM-Integration.md) and add only necessary statements from [delivery policy](iam/delivery.json). Check the [CodeBuild resource table](https://docs.aws.amazon.com/service-authorization/latest/reference/list_codebuild.html) and [CodePipeline resource table](https://docs.aws.amazon.com/service-authorization/latest/reference/list_awscodepipeline.html). Restrict reads to the correct region and project or pipeline.

Choose codebuild or codepipeline and the AWS account. Discovery uses ListProjects or ListPipelines. History uses ListBuildsForProject and BatchGetBuilds or ListPipelineExecutions. Check the selected AWS console region and compare a known execution ID. A successful pipeline does not by itself add a production deployment marker. If a project appears but sync fails, check the resource ARN and read grant. Disconnect these projects before removing the cost account. No live AWS calls were made in development.
