import nodemailer from "nodemailer";
import { User } from "../models/User.js";

export function createIncidentMailer(env) {
  if (!env.SMTP_HOST) return null;

  const secure = env.SMTP_SECURE ?? env.SMTP_PORT === 465;
  const loopback = ["localhost", "127.0.0.1", "::1"].includes(env.SMTP_HOST.toLowerCase());
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure,
    requireTLS: !secure && (!loopback || Boolean(env.SMTP_USER)),
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
    ...(env.SMTP_USER && { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }),
  });

  return async function sendIncident(incident, event) {
    const recipient = await User.findById(incident.owner).select("email").lean();
    if (!recipient) return false;

    const resolved = event === "resolved";
    const subject = `CloudPulse ${resolved ? "recovery" : "alert"} · ${incident.title.replace(/[\r\n]/g, " ")}`;
    const occurred = resolved ? incident.resolvedAt : incident.openedAt;
    const message = resolved ? incident.resolution : incident.detail;
    const delivery = await transport.sendMail({
      from: env.SMTP_FROM,
      to: recipient.email,
      subject,
      messageId: `<${incident._id}.${event}@cloudpulse.local>`,
      text: `${incident.title}\n${message}\n\n${occurred.toISOString()}\n${new URL("/incidents", env.FRONTEND_URL).href}`,
    });

    if (!delivery.accepted.length) throw new Error("SMTP rejected the recipient.");
    return true;
  };
}
