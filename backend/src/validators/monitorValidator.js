import { z } from "zod";

const monitorFields = z.strictObject({
  name: z.string().trim().min(1).max(100),
  url: z.string().trim().max(2048).pipe(z.url({ protocol: /^https?$/ })),
  intervalSeconds: z.int().min(60).max(3600),
  failureThreshold: z.int().min(1).max(5),
  expectedStatus: z.int().min(200).max(599).nullable(),
  emailEnabled: z.boolean(),
  enabled: z.boolean(),
});

export const createMonitorSchema = monitorFields.extend({
  authorized: z.literal(true, { error: "Confirm that you have permission to monitor this endpoint." }),
  intervalSeconds: monitorFields.shape.intervalSeconds.default(60),
  failureThreshold: monitorFields.shape.failureThreshold.default(2),
  expectedStatus: monitorFields.shape.expectedStatus.default(null),
  emailEnabled: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

export const updateMonitorSchema = monitorFields.partial().extend({
  authorized: z.literal(true).optional(),
}).refine(({ url, authorized }) => !url || authorized === true, {
  message: "Confirm that you have permission to monitor the new endpoint.",
});
