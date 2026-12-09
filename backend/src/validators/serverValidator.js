import { isIP } from "node:net";
import { z } from "zod";

const hostnameLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export const serverRegistrationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  hostname: z.string().trim().min(1).max(253).refine(
    (value) => Boolean(isIP(value)) || value.replace(/\.$/, "").split(".").every((label) => hostnameLabel.test(label)),
    { message: "Enter a hostname or IP address." },
  ),
});
