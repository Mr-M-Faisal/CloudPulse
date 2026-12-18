import { track } from "../operations/runtime.js";
import { isDatabaseConnected } from "../config/db.js";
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
  const tasks = definitions.map(([name, interval, run]) => {
    let task;
    const execute = track(name, run, {
      optional: name.endsWith(" sync"), ready: isDatabaseConnected, next: () => task?.getNextRun(),
    });
    task = cron.schedule(interval, () => {
      const completion = execute().finally(() => active.delete(completion));
      active.add(completion);
      return completion;
    }, { name, noOverlap: true });
    return task;
  });

  return async () => {
    await Promise.all(tasks.map((task) => task.stop()));
    await Promise.all(active);
  };
}
