import { costJob } from "../routes/costs.js";
import { deploymentJob } from "../routes/deliveries.js";
import cron from "node-cron";
import { createIncidentMailer } from "../services/emailService.js";
import { runAlertEvaluation } from "./alertEvaluationJob.js";
import { runHealthChecks } from "./healthCheckJob.js";
import { runNotifications } from "./notificationJob.js";
import { runOfflineDetection } from "./offlineDetectionJob.js";

export function startJobs(env, onStatus) {
  const mailer = createIncidentMailer(env);
  const definitions = [
    ["deployment sync", "*/30 * * * * *", deploymentJob],
    ["cost sync", "*/5 * * * *", costJob],
    ["endpoint health checks", "*/15 * * * * *", () => runHealthChecks()],
    ["offline detection", "*/15 * * * * *", () => runOfflineDetection({
      afterSeconds: env.OFFLINE_AFTER_SECONDS, emailEnabled: env.OFFLINE_EMAIL_ENABLED, onStatus,
    })],
    ["alert evaluation", "*/15 * * * * *", () => runAlertEvaluation(env.OFFLINE_AFTER_SECONDS)],
  ];
  if (mailer) definitions.push(["email delivery", "*/10 * * * * *", () => runNotifications(mailer)]);

  const active = new Set();
  const tasks = definitions.map(([name, interval, run]) => cron.schedule(interval, () => {
    const completion = run().catch(() => {
      console.error(JSON.stringify({ time: new Date().toISOString(), level: "error", event: "job_failed", name }));
    }).finally(() => active.delete(completion));
    active.add(completion);
    return completion;
  }, { name, noOverlap: true }));

  return async () => {
    await Promise.all(tasks.map((task) => task.stop()));
    await Promise.all(active);
  };
}
