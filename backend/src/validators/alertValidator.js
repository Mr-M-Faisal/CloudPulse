import { z } from "zod";
import { metricLabels } from "../models/AlertRule.js";

const alertFields = z.strictObject({
  name: z.string().trim().min(1).max(100),
  metric: z.enum(Object.keys(metricLabels)),
  threshold: z.number().min(0).max(100),
  consecutiveReadings: z.int().min(1).max(10),
  emailEnabled: z.boolean(),
  enabled: z.boolean(),
});

export const createAlertSchema = alertFields.extend({
  serverId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid server ID."),
  consecutiveReadings: alertFields.shape.consecutiveReadings.default(2),
  emailEnabled: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

export const updateAlertSchema = alertFields.partial();
