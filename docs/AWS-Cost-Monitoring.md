# Cloud Costs

Use the [IAM wizard](AWS-IAM-Integration.md) first. In the AWS console open Billing and Cost Management → Cost Explorer. Have the billing administrator review availability, account scope and [current API pricing](https://aws.amazon.com/aws-cost-management/aws-cost-explorer/pricing/) before enabling anything. After authorization, use **Accept AWS charges and enable sync** in CloudPulse. This starts recurring requests. Budget alerts cannot cap spending.

## What updates

The Render scheduler claims one due account every five minutes using a two-minute database lease. Sync defaults to every 24 hours, configurable from 12 to 168 hours. A manual sync resets the schedule and enforces six hours between attempts, including failures. Opening or filtering the dashboard reads Atlas only. Up to ten accounts per user and ten budgets per account are supported.

Cost Explorer in us-east-1 returns daily unblended cost by service and monthly totals by region for the previous month and current month through yesterday UTC. The [end date is exclusive](https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_DateInterval.html). There are at most ten combined usage pages and one forecast request per sync before SDK retries, up to three attempts per call. Estimate charges from actual pages, retries and account count. Inventory also calls EC2. Billing updates can lag, include credits and change retrospectively.

- Select an account, dates and service for daily and monthly comparisons. Regional totals and projections remain account-wide. The bar charts show up to eight leading groups. A missing value is unknown. Mixed currencies stop replacement of the cache.
- Month-end projection adds AWS's remaining-period forecast to recorded spend. Without it, the run rate extrapolates elapsed UTC days. Neither predicts a guaranteed bill. The first day may lack readings.
- Create an account-wide monthly budget in the reported currency. Set 0 < warning < critical ≤ 99. The highest crossed level including 100% opens an incident, with optional SMTP. The monthly high-water mark suppresses repeat notifications after credits or corrections. Review consumption on the card. Remove and recreate to change thresholds.
- Compare a service exceeding the prior full month by over 25%. Optional EC2 evidence is a point-in-time sample of available volumes and unassociated addresses in one region, up to 100 each. Check workloads, reservations and recovery plans before taking action. No savings estimates or resource changes.

If stale, check last sync, cooldown, Render uptime, billing permissions, throttling and history size. The last successful cache survives provider failures. A saved role can remain enabled when an initial billing fetch fails. Check its status and disconnect if recurring retries are unwanted. Disconnect removes its cached data and budgets. Existing incident and audit history use their own retention. No live billing, resource or notification delivery was tested against AWS.
